// The bridge session: everything after stdio — the harness's lines, delivery,
// standing, doors, usage and leaving. The full bridge feeds it the process's
// stdio (main.ts); the thin bridge's fallback and the machine daemon feed it
// streams (thin.ts, shared/seam.ts). A foreign bridge's session lives in its
// own scope (shared/scope.ts).
import "./standwire.ts"; // a taken seat and an own return stand by the same stand tool
import "./stophold.ts"; // the owner's 4001 marks the seat stopped (#7439)
import "./stoporder.ts"; // a stop order stops the seat the same way and is answered (#7519)
import "./lifeanswer.ts"; // the server's life check is the bridge's to answer, never a turn

import { createInterface } from "node:readline";
import { type Writable } from "node:stream";

import { envName, ID_PREFIX } from "../delivery/index.ts";
import { bindScope, newScope, runIn, type Scope } from "../shared/scope.ts";
import { isSessionEnvKey, patShaOf } from "../shared/seam.ts";
import { CFG, readArgs, setConfig } from "./config.ts";
import { deliver } from "./deliver.ts";
import { errorMessage } from "./errors.ts";
import { scheduleServerFlowModeSync } from "./flow-mode-sync.ts";
import { keepHeldRecordFresh } from "./holdkeep.ts";
import { handoverUnderway } from "./holdstate.ts";
import { registerHotConfigWatcher, syncHotConfig } from "./hot-config.ts";
import { startReturnOnListener } from "./leave.ts";
import { isMediatorCall } from "./mediators.ts";
import { clickPending } from "./oauth/flow.ts";
import { ORPHAN_FLOW_MS } from "./oauth/pacing.ts";
import { tokenRequestsInFlight } from "./oauth/tokenrequest.ts";
import { stopPlanner } from "./oracle-plan-run.ts";
import { repeatLater } from "./orderack.ts";
import { ordersSettled } from "./orderflight.ts";
import { startJournal } from "./place-journal.ts";
import {
  beginPreinitialize,
  closePreinitialize,
  initializeArrived,
  settlePreinitialize,
} from "./preinitialize.ts";
import { probeAnswer } from "./probeanswer.ts";
import { holdFromEnv } from "./resume.ts";
import { closeRun, deathPending } from "./runend.ts";
import { releaseSatelliteClaims } from "./satellite.ts";
import { closesSettled } from "./sessionclose.ts";
import { sleep } from "./store.ts";
import {
  debug,
  emit,
  flushStdout,
  guardStream,
  log,
  observeReply,
  setSessionOutput,
} from "./streams.ts";
import { pauseSettled, suspended } from "./suspend.ts";
import { letGo } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";
import { lastAgentWork, noteAgentWork } from "./work.ts";

const envMs = (suffix: string, dflt: number): number => {
  const raw = process.env[envName(suffix)]?.trim();
  const v = Number(raw);
  return raw && Number.isFinite(v) && v >= 0 ? v : dflt;
};
/** How long a daemon session handing seats over waits for calls in flight; the thin bridge answers the rest. */
const HANDOVER_WAIT_MS = envMs("BRIDGE_HANDOVER_WAIT_MS", 10_000);
/** Narrow mediator calls run 12–95s (server ceiling 105s): drain active ones across a handover (#13220). */
const MEDIATOR_HANDOVER_WAIT_MS = envMs("BRIDGE_MEDIATOR_HANDOVER_WAIT_MS", 115_000);

/** Where the session reads the harness's lines and writes its answers. */
export interface SessionIO {
  input: NodeJS.ReadableStream;
  output: Writable;
}

export interface BridgeSession {
  /** Drain in-flight calls before a daemon handover or stop closes seats (#13220). */
  drain(): Promise<void>;
  /** One leave per session: a second caller waits for the first. Does not exit the process. */
  leave(why: string): Promise<void>;
  /** Input closed (or leave called) and everything answered. */
  readonly ended: Promise<void>;
  /** null — this process's own session. */
  readonly origin: SessionOrigin | null;
  /** The daemon runs in this scope what it tells the session on its own. */
  readonly scope: Scope | null;
  /** Last agent tool call, ms epoch (0 — none) (graph @nks/nks-dev, node #6510). */
  lastWork(): number;
}

/** The harness bridge as launched, taken as-is from the seam handshake (shared/seam.ts SeamHello). */
export interface SessionOrigin {
  argv: string[];
  env: Record<string, string>;
  cwd: string;
  pid: number;
  ppid?: number;
  path?: string;
  patSha?: string | null;
}

/** Options of a foreign bridge's session: its id in the journal and where its log goes. */
export interface SessionOptions {
  id?: string;
  log?: (line: string) => void;
}

let counter = 0;

// Session keys (isSessionEnvKey) come from the harness bridge, the rest from the process, as
// does env read at module load (probe *_MS knobs).
// The personal token is not a session key: the daemon has its own, and a different one is refused.
function applyOrigin(origin: SessionOrigin): void {
  const cfg = readArgs(origin.argv);
  if (origin.patSha !== undefined && patShaOf(cfg.pat) !== origin.patSha)
    throw new Error(
      "this daemon signs in otherwise than the bridge asking (its personal token differs)",
    );
  setConfig(cfg);
}

/**
 * Open a bridge session over streams. Without origin — this process's session
 * (setConfig already called); with origin — a foreign bridge's session in its
 * own scope, throwing on bad argv or a foreign token. End of input is the session's
 * leave (like stdin closing); whether the process exits is the owner's call.
 */
export function openSession(
  io: SessionIO,
  origin?: SessionOrigin,
  opts: SessionOptions = {},
): BridgeSession {
  if (!origin) return openIn(io, null, null);
  const scope = newScope(
    opts.id ?? `s${++counter}`,
    {
      env: origin.env,
      cwd: origin.cwd,
      pid: origin.pid,
      ...(origin.ppid ? { ppid: origin.ppid } : {}),
      path: origin.path ?? "",
    },
    isSessionEnvKey,
  );
  scope.log = opts.log ?? null;
  return runIn(scope, () => {
    applyOrigin(origin);
    scheduleServerFlowModeSync({ throttleMs: 60_000 });
    return openIn(io, origin, scope);
  });
}

function openIn(io: SessionIO, origin: SessionOrigin | null, scope: Scope | null): BridgeSession {
  setSessionOutput(io.output);
  guardStream(io.output); // before the first write: a broken pipe is news, not a crash
  // A socket from env without connect (debug), or the seat returned by the session dir
  // (graph @nks/nks-dev, node #5140).
  holdFromEnv();
  // Outcomes of stop orders the api has not taken: an answer is a POST, no seat or socket needed (#7510).
  repeatLater(true);
  // A watchdog attaching to a left seat returns it (graph @nks/nks-dev, node #4895); with nobody
  // listening the seat stays held — the server decides (node #11362). A satellite's seat signs the
  // run's writes and never returns from disk, so it keeps no such return.
  if (!CFG.satellite) startReturnOnListener();

  const rl = createInterface({ input: io.input, terminal: false });
  const pending = new Set<Promise<void>>();
  let mediatorInFlight = 0;
  beginPreinitialize();
  let generation = 0;
  let previousInit: Promise<void> | null = null;
  // Lines arrive in the writer's scope (the daemon's seam socket): run them in the session's.
  rl.on(
    "line",
    bindScope((line: string) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      let msg: JsonRpcMessage;
      try {
        msg = JSON.parse(trimmed) as JsonRpcMessage;
      } catch {
        log(`unparseable line from harness: ${trimmed.slice(0, 120)}`);
        return;
      }
      const probe = generation ? null : probeAnswer(msg);
      if (probe) return emit(probe);
      // Only an agent's tool call counts as work, not the bridge's or plugin's own calls (graph @nks/nks-dev, node #6510).
      let finish: (() => void) | undefined;
      if (msg.method === "tools/call" && !String(msg.id ?? "").startsWith(ID_PREFIX)) {
        noteAgentWork();
        finish = observeReply(msg.id, startJournal(msg));
      }
      // Local answers run at once; the MCP exit holds upstream messages until initialize (#4308).
      let initialized = false;
      const run = () =>
        deliver(msg, () => (initialized = true)).catch((e) =>
          log(`unexpected: ${(e as Error)?.stack || errorMessage(e)}`),
        );
      let p: Promise<void>;
      if (msg.method === "initialize") {
        const current = ++generation;
        if (current > 1) beginPreinitialize();
        initializeArrived();
        p = (previousInit ? previousInit.then(run) : run()).then(() => {
          if (current === generation) settlePreinitialize(initialized);
        });
        previousInit = p;
        void p.finally(() => {
          if (previousInit === p) previousInit = null;
        });
      } else p = run();
      const mediator = msg.method === "tools/call" && isMediatorCall(msg);
      if (mediator) mediatorInFlight++;
      pending.add(p);
      void p.finally(() => {
        finish?.();
        pending.delete(p);
        if (mediator) mediatorInFlight--;
      });
    }),
  );
  // A human may be mid-click on OUR authorize URL (the loopback link opened):
  // dying now kills the callback server and silently loses their login, and the click is not repeatable —
  // the human sees a browser error, not a retry. So a bridge asked to go away
  // outlives a pending flow, and a token rotation already in flight must land
  // on disk before exit; each request's own timeout bounds the wait. A harness
  // that will not wait that long may kill us outright. That is survivable for
  // the browser flow: the next bridge finds no listener on the callback port
  // and takes the flow over. It is NOT survivable for an in-flight rotation:
  // the killed bridge leaves the machine holding a retired refresh token. That
  // is the price SIGKILL always pays; SIGTERM, stdin-close, and SIGINT no longer do.
  // The harness closes stdin AND sends SIGTERM: the second leave waits for the first (graph @nks/nks-dev, node #5140).
  // Otherwise it exits before the first takes busyness off the board. A daemon session's
  // input is not its process: the daemon awaits it.
  let drainingCalls: Promise<void> | null = null;
  const drain = bindScope(
    (): Promise<void> =>
      (drainingCalls ??= new Promise<void>((r) => setImmediate(r)).then(() => {
        if (pending.size === 0) return undefined;
        const ms = mediatorInFlight > 0 ? MEDIATOR_HANDOVER_WAIT_MS : HANDOVER_WAIT_MS;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const cap = new Promise<void>((r) => {
          timer = setTimeout(r, ms);
        });
        return Promise.race([Promise.allSettled([...pending]), cap]).then(
          () => {
            if (timer !== undefined) clearTimeout(timer);
          },
          () => {
            if (timer !== undefined) clearTimeout(timer);
          },
        );
      })),
  );
  let leaving: Promise<void> | null = null;
  let markEnded!: () => void;
  const ended = new Promise<void>((resolve) => (markEnded = resolve));
  void ended.then(keepHeldRecordFresh());
  const stopHotConfigWatch = registerHotConfigWatcher(
    bindScope(() => {
      if (pending.size > 0 || leaving || io.output.writableEnded || io.output.destroyed) return;
      syncHotConfig(emit, false);
    }),
  );
  void ended.then(stopHotConfigWatch);
  const leave = bindScope(
    (why: string): Promise<void> => (leaving ??= windDown(why).finally(markEnded)),
  );
  const windDown = async (why: string) => {
    stopHotConfigWatch();
    debug(`${why} — winding down`);
    closePreinitialize();
    stopPlanner();
    // Handover to a successor daemon (daemon.ts): the seat is kept, calls in flight get a bounded drain.
    const handover = !!origin && handoverUnderway();
    const paused = suspended();
    if (handover) await drain();
    // A failure of the run's end does not break the leave; a stop order in flight is answered first.
    await Promise.all([
      closeRun(why, handover).catch((e: Error) => {
        if (CFG.satellite && !paused) releaseSatelliteClaims(true);
        log(`the run's end failed: ${e.message}`);
      }),
      ordersSettled(),
    ]);
    if (!handover) await Promise.allSettled([...pending, ...tokenRequestsInFlight]);
    if (paused) await pauseSettled(); // a late re-arm of the pause turned the address — wait for its write
    // The upstream session ends with the bridge's (graph @nks/nks-dev, node #9174), bounded; a
    // session handed over still answers pauses and ends unreturned runs — the daemon closes it then.
    // A death window still to run (daemon.ts, endDeadRun) closes it after the window instead.
    if (!handover && !(origin && deathPending())) await letGo(why);
    await closesSettled();
    await flushStdout(io.output); // an answer half-written is an answer not given
    if (origin) {
      // A daemon session: login and token rotation belong to the daemon process, which outlives it;
      // satellite names are freed with the session.
      releaseSatelliteClaims();
      return;
    }
    const flow = clickPending();
    if (flow) {
      // The login has no deadline while a harness holds us; once it is gone,
      // the click is waited for only so long — nothing is left hanging forever.
      // A login whose link nobody opened — a code polled for another device —
      // is not waited for: the record keeps link and code, the next bridge takes
      // both over, and a harness stopping us is not made to kill us.
      log(
        `${why}, but an authorization flow is pending — staying up for the human's click, ` +
          `at most ${Math.round(ORPHAN_FLOW_MS / 1000)}s`,
      );
      await Promise.race([flow.catch(() => {}), sleep(ORPHAN_FLOW_MS)]);
    }
    await Promise.allSettled([...tokenRequestsInFlight]); // a tick may have started one while we waited
    await flushStdout(io.output);
  };
  rl.on(
    "close",
    bindScope(() => void leave("stdin closed, the harness is gone")),
  );
  return { drain, leave, ended, origin, scope, lastWork: bindScope(lastAgentWork) };
}
