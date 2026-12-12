// The machine daemon: the daemon side of the thin-bridge/daemon seam (wire
// shared/seam.ts, entrance shared/seam-entrance.ts, host shared/seam-host.ts).
//
//   <bridge>.mjs daemon --auth-dir <dir> [--successor]
//
//   one per grant   life lock and listenSeam socket; a second exits DAEMON_BUSY_EXIT
//   sessions        Map id → engine session in its own scope (session.ts, shared/scope.ts)
//   idle            the last session gone — the daemon leaves after the idle window;
//                   a login awaiting a click holds it only up to a limit (daemon-idle.ts)
//   death           a session ended without an announced absence (away.ts): its seats
//                   no bridge took back close after the window (runend.ts endDeadRun)
//   update          a newer home copy or thin bridge — places are handed to a successor
//                   (resume.ts, suspend.ts, handoff.ts), then the daemon leaves; only the
//                   daemon checks releases. Handover: no new requests (unacked ones are
//                   resent to the successor), in-flight calls awaited, seat doors closed
//                   without "released" and without clearing busy
//   journal         <grant dir>/run/daemon.log; an overfull one moves to daemon.log.1
//                   instead of being erased (store.ts rotateJournal)
import { spawn } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { type Server, type Socket } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { BRIDGE_NAME, envName } from "../delivery/index.ts";
import { apiBase } from "../shared/api/door.ts";
import { homeBridgePath } from "../shared/home.ts";
import { escapeRe } from "../shared/regex.ts";
import { runIn, type Scope } from "../shared/scope.ts";
import { type SeamHello, writeFrame } from "../shared/seam.ts";
import { ownPidAlive, seamRunDir, seamSocketPath } from "../shared/seam-entrance.ts";
import {
  listenSeam,
  type SeamHost,
  type SeamSession,
  serveSeam,
  streamSeamSession,
} from "../shared/seam-host.ts";
import { compareVersions } from "../shared/semver.ts";
import { VERSION, versionIn } from "../shared/version.ts";
import { forgetBridge, noteBridge } from "./bridge-births.ts";
import { BUILD } from "./build.ts";
import { parseArgs } from "./config.ts";
import { idleWatch } from "./daemon-idle.ts";
import { installCrashWords, startEngine } from "./engine.ts";
import { errorMessage } from "./errors.ts";
import { pruneFallbacks } from "./fallback.ts";
import { handoffsSettled } from "./handoff.ts";
import { eraOf, HOLD_RECORD_MAX_AGE_MS, holdRecordsWhere } from "./holdrecord.ts";
import { beginHandover, beginSessionHandover, H } from "./holdstate.ts";
import { foldInto } from "./journal-fold.ts";
import { handleDaemonHook } from "./lifecycle-hook-host.ts";
import { openOrchestra, orchestraLeading, orchestraServe } from "./orchestra.ts";
import { seatNotify } from "./orchestra-notify-seat.ts";
import { flushRefusals } from "./orchestra-refusal-store.ts";
import { pauseForHandover } from "./pauserecord.ts";
import { extraPlaces, seatHolders } from "./places.ts";
import { endDeadRun, endUnreturnedPause } from "./runend.ts";
import { type BridgeSession, openSession } from "./session.ts";
import { watchSessions } from "./sessionlive.ts";
import { sessionSnapshot } from "./snapshot.ts";
import { rotateJournal } from "./store.ts";
import { log, setProcessLog } from "./streams.ts";
import { localSuspend, pauseSettled } from "./suspend.ts";
import { noteSessionLag } from "./thinlag.ts";
import { bearer, letGo, state } from "./transport.ts";
import { startFreshnessWatch, syncHome, tellNotice, updatesDisabled } from "./update.ts";

/** A duration in ms from the environment variable `name`, else `dflt` (thin.ts reads it too). */
export const ms = (name: string, dflt: number): number => {
  const v = Number(process.env[name]);
  return process.env[name]?.trim() && Number.isFinite(v) && v >= 0 ? v : dflt;
};
/** Sessions kept through a handover close upstream once nothing is left for them (graph @nks/nks-dev, node #9174). */
const closeKept = (scopes: Iterable<Scope>, why: string): Promise<unknown> =>
  Promise.allSettled([...scopes].map((scope) => runIn(scope, () => letGo(why))));
/** The stamp of a log line (streams.ts): `[<bridge> <time>] `. */
const LOG_MARK = new RegExp(`\\[${escapeRe(BRIDGE_NAME)} [^\\]]*\\] `);
/** How long the daemon lives after the last session leaves. */
const IDLE_MS = ms(envName("BRIDGE_DAEMON_IDLE_MS"), 60_000);
/** How often the home copy is checked (by stat). */
const HOME_CHECK_MS = ms(envName("BRIDGE_DAEMON_HOME_CHECK_MS"), 60_000);
/** How long a successor waits for the leaving daemon to release the entrance. */
const SUCCESSOR_WAIT_MS = ms(envName("BRIDGE_DAEMON_SUCCESSOR_WAIT_MS"), 20_000);
/** How long a session whose seam closed without bye is kept for reattach. */
const GRACE_MS = ms(envName("BRIDGE_DAEMON_GRACE_MS"), 5_000);
/** How long a leaving daemon waits for a live satellite bridge to return to the successor. */
const RETURN_WAIT_MS = ms(envName("BRIDGE_DAEMON_RETURN_WAIT_MS"), 30_000);
/** How long the seat of a session ended without an announced absence waits before it closes (#7493). */
const DEATH_MS = ms(envName("BRIDGE_DEATH_MS"), 60_000);
const JOURNAL_MAX = 256_000;

/** Exit code: this grant's daemon is already alive — the spawner waits for it instead of going full. */
export const DAEMON_BUSY_EXIT = 75;

const tryOf = <T>(fn: () => T, fallback: T): T => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};
const SELF = tryOf(() => fileURLToPath(import.meta.url), process.argv[1] ?? "");
const versionOfFile = (path: string): string | null =>
  tryOf(() => versionIn(readFileSync(path, "utf8")), null);

export async function daemonMain(argv: string[]): Promise<void> {
  const successor = argv.includes("--successor");
  const cfg = parseArgs(argv.filter((a) => a !== "--successor"));
  const authDir = cfg.authDir;
  const run = seamRunDir(authDir);
  const journalPath = join(run, "daemon.log");
  const journal = (line: string): void => {
    try {
      mkdirSync(run, { recursive: true, mode: 0o700 });
      rotateJournal(journalPath, JOURNAL_MAX);
      // The journal line already starts with time and build, so the log stamp is dropped.
      const lines = foldInto(journalPath, line.trimEnd().replace(LOG_MARK, ""));
      const at = `${new Date().toISOString()} pid=${process.pid} ${BUILD}`;
      if (lines.length)
        appendFileSync(journalPath, lines.map((l) => `${at} ${l}\n`).join(""), { mode: 0o600 });
    } catch {} // an unwritable journal never kills the daemon
  };
  setProcessLog(journal);
  installCrashWords();

  // Home against self: a newer own build goes home; a newer home copy rises as successor.
  if (!updatesDisabled()) {
    const sync = syncHome();
    for (const p of sync.copied) log(`home updated by this build: ${p}`);
    if (sync.reexec) {
      log(`the home copy is newer — the daemon rises from it: ${sync.reexec}`);
      spawnDaemon(sync.reexec, authDir, successor);
      process.exit(0);
    }
  }

  const sessions = new Map<string, SeamSession>();
  const engines = new Map<string, BridgeSession>();
  /** Sessions whose thin bridge is attached now. */
  const attached = new Set<string>();
  /** Thin bridge pid per session: seam cut but bridge alive means it is within the reattach window. */
  const bridgePids = new Map<string, number>();
  const bridgeBuilds = new Map<string, string>();
  const sockets = new Set<Socket>();
  /** Scopes of sessions handed to the successor: a pause asked during handover is answered there. */
  const handed = new Map<string, Scope>();
  const answering = new Set<Promise<unknown>>();
  /** Death windows of ended sessions by scope (runend.ts endDeadRun): the daemon stays for them. */
  const dying = new Map<Promise<void>, Scope>();
  watchSessions(engines, attached, bridgePids); // a dying instance's window spares a live session's seat
  let draining = false;
  let counter = 0;
  let lastNotice: string | null = null;
  let server: Server | null = null;
  let door: Server | null = null;

  const idle = idleWatch(
    IDLE_MS,
    () => draining || sessions.size > 0 || dying.size > 0 || orchestraLeading(authDir),
    () => {
      flushRefusals(authDir);
      server?.close();
      process.exit(0);
    },
  );
  const armIdle = idle.arm;

  const handover = async (to: string, why: string): Promise<void> => {
    if (draining) return;
    draining = true;
    idle.hold();
    log(`handing over to ${to}: ${why} — ${sessions.size} session(s)`);
    beginHandover(why);
    server?.close();
    door?.close();
    // Thin bridges wait for the successor instead of raising a daemon themselves.
    for (const so of sockets) writeFrame(so, { t: "handover", why });
    spawnDaemon(to, authDir, true); // the successor waits for this one to release the entrance
    // A satellite with a live thin bridge is paused, not ended (pauserecord.ts); one whose
    // bridge died ends as before.
    const paused: [Scope, number][] = [];
    for (const [id, e] of engines) {
      if (!e.scope) continue;
      handed.set(id, e.scope);
      const pid = bridgePids.get(id) ?? 0;
      if (!attached.has(id) && !ownPidAlive(pid)) continue;
      runIn(e.scope, () => pauseForHandover(why));
      paused.push([e.scope, pid]);
    }
    await Promise.allSettled([...sessions.values()].map((s) => s.end(`daemon handover: ${why}`)));
    await Promise.allSettled([...answering]); // handover pause answers go out before the cut
    for (const so of sockets) so.end();
    // Seat sockets stay until the successor evicts them; frames are spooled (#6586).
    await handoffsSettled();
    await Promise.allSettled([...answering]); // pauses asked after the cut, too
    // A bridge gone during handover without returning ends its paused run (runend.ts).
    await Promise.allSettled(
      paused.map(([scope, pid]) => runIn(scope, () => endUnreturnedPause(pid, RETURN_WAIT_MS))),
    );
    await closeKept([...handed.values(), ...dying.values()], `daemon handover: ${why}`);
    flushRefusals(authDir);
    log("handed over — leaving");
    setTimeout(() => process.exit(0), 300);
  };

  // Newer by version only: builds of one version differ by hash, which has no order.
  const newer = (v: string | null): boolean => !!v && compareVersions(v, VERSION) > 0;
  let homeSeen = "";
  const checkHome = (): void => {
    if (draining || updatesDisabled()) return;
    const home = homeBridgePath();
    let stamp: string;
    try {
      const st = statSync(home);
      stamp = `${st.ino}:${st.size}:${st.mtimeMs}`;
    } catch {
      return;
    }
    if (stamp === homeSeen) return;
    homeSeen = stamp;
    const v = versionOfFile(home);
    if (newer(v)) void handover(home, `the home copy is v${v}, this daemon v${VERSION}`);
  };

  // A newer thin bridge: its session is accepted (else its call would wait), then all are
  // handed to the newest of the home copy and that bridge's file.
  const newerBridge = (hello: SeamHello): void => {
    if (updatesDisabled()) return;
    const theirs = /^v(\d+\.\d+\.\d+)/.exec(hello.build)?.[1] ?? null;
    if (!newer(theirs)) return;
    const home = homeBridgePath();
    const homeV = versionOfFile(home);
    const to = homeV && compareVersions(homeV, theirs) >= 0 ? home : hello.path;
    if (!to || !newer(versionOfFile(to))) return;
    setImmediate(() => void handover(to, `a thin bridge ${hello.build} is newer than this daemon`));
  };

  const host: SeamHost = {
    build: BUILD,
    path: SELF,
    log: (m) => log(m),
    count: () => sessions.size,
    snapshot: () => ({
      daemon: { pid: process.pid, build: BUILD, path: SELF },
      sessions: [...engines].map(([id, e]) =>
        sessionSnapshot(
          id,
          e,
          bridgePids.get(id) ?? 0,
          attached.has(id),
          bridgeBuilds.get(id) ?? "",
        ),
      ),
    }),
    hook: (req) => handleDaemonHook(engines, (id) => attached.has(id), authDir, req),
    draining: () => draining,
    // A pause asked during handover becomes a harness pause (suspend.ts), not a refusal.
    answerDraining(id, msg) {
      const scope = handed.get(id);
      const p = scope ? runIn(scope, () => localSuspend(msg)) : null;
      if (scope && p) {
        // Settled before the daemon exits, even past the reply ceiling.
        const settled = p.then(() => runIn(scope, pauseSettled));
        answering.add(settled);
        void settled.finally(() => answering.delete(settled)).catch(() => {});
      }
      return p;
    },
    find: (id) => sessions.get(id) ?? null,
    open(hello) {
      const id = `s${++counter}-${process.pid}`;
      let engine: BridgeSession | null = null;
      let s: SeamSession;
      try {
        s = streamSeamSession(
          id,
          (io, logTo) =>
            (engine = openSession(
              io,
              {
                argv: hello.argv,
                env: hello.env ?? {},
                cwd: hello.cwd,
                pid: hello.pid,
                ...(typeof hello.ppid === "number" && hello.ppid > 0 ? { ppid: hello.ppid } : {}),
                path: hello.path,
                patSha: hello.patSha ?? null,
              },
              { id, log: logTo },
            )),
          (msg) =>
            log(
              `session ${id}: said while no thin bridge was attached — lost: ${JSON.stringify(msg).slice(0, 160)}`,
            ),
          (line) => journal(`[${id}] ${line}`),
        );
      } catch (e) {
        return errorMessage(e);
      }
      const opened = engine as BridgeSession | null;
      const traced: SeamSession = {
        ...s,
        deliver: (msg) => {
          if (process.env[envName("BRIDGE_DAEMON_TRACE")])
            journal(`[${id}] rpc ${msg.method ?? "reply"} ${JSON.stringify(msg.id ?? null)}`);
          s.deliver(msg);
        },
        attach: (sink, logSink) => {
          if (sink) attached.add(id);
          else attached.delete(id);
          s.attach(sink, logSink);
        },
        end: (why) => {
          attached.delete(id);
          forgetBridge(bridgePids, id);
          bridgeBuilds.delete(id);
          return s.end(why).then(() => {
            if (sessions.get(id) !== traced) return;
            sessions.delete(id);
            engines.delete(id);
            log(`session ${id} ended: ${why}`);
            if (opened?.scope) {
              const death: Promise<void> = runIn(opened.scope, () => endDeadRun(DEATH_MS))
                .catch((e: unknown) =>
                  log(`session ${id}: the death window failed: ${errorMessage(e)}`),
                )
                .finally(() => {
                  dying.delete(death);
                  armIdle();
                });
              dying.set(death, opened.scope);
            }
            armIdle();
          });
        },
      };
      sessions.set(id, traced);
      noteBridge(bridgePids, id, hello.pid); // and its birth: a seat holder is its pair
      bridgeBuilds.set(id, hello.build);
      if (opened) engines.set(id, opened);
      idle.hold();
      log(
        `session ${id} for pid ${hello.pid} (${hello.build}, ${hello.path}) argv=${JSON.stringify(hello.argv)}`,
      );
      // The release lag, and a thin bridge older than this daemon (#11593), in the first tool reply.
      const last = lastNotice;
      if (opened?.scope) runIn(opened.scope, () => noteSessionLag(last, hello.build));
      newerBridge(hello);
      return traced;
    },
  };

  const started = Date.now();
  for (;;) {
    try {
      server = await listenSeam(authDir, (socket) => {
        sockets.add(socket);
        socket.on("close", () => sockets.delete(socket));
        serveSeam(socket, host, GRACE_MS);
      });
      break;
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code;
      // Only a successor waits for the entrance; others leave — a daemon already exists.
      if (code === "EADDRINUSE" && successor && Date.now() - started < SUCCESSOR_WAIT_MS) {
        await new Promise((r) => setTimeout(r, 100));
        continue;
      }
      log(`the daemon does not rise: ${errorMessage(e)}`);
      process.exit(code === "EADDRINUSE" ? DAEMON_BUSY_EXIT : 3);
    }
  }
  log(`listening ${seamSocketPath(authDir)}${successor ? " (successor)" : ""}`);
  // The orchestration door (bridge/orchestra-door.ts): on, off, status, step; no daemon — refusal.
  // It listens with the seam. The tact reads the api BESIDE THE CHANNEL with the daemon's bearer:
  // a live session's channel, else the freshest hold record; neither — "" and refusal, never mcp url
  // (live probe 2026-10-20: api beside the channel answers, mcp origin does not).
  try {
    const serve = orchestraServe(authDir, {
      mcp: (): string => cfg.serverUrl,
      // The flag moved: off with no session lets the idle window run again.
      changed: armIdle,
      base: (): string => {
        for (const e of engines.values()) {
          const url = e.scope ? runIn(e.scope, (): string | null => H.currentUrl) : H.currentUrl;
          if (url) return apiBase(url);
        }
        const records = holdRecordsWhere(() => true);
        const freshest = records.reduce<(typeof records)[number] | null>(
          (best, r) => (!best || eraOf(r) > eraOf(best) ? r : best),
          null,
        );
        return freshest?.url ? apiBase(freshest.url) : "";
      },
      token: bearer,
      seats: () => seatHolders(engines, bridgePids, attached),
      notify: seatNotify(() => engines.values()),
      // The discovered half of the boundary (#8202): realms of live sessions' places plus hold records
      // live by age or departure, spelled as written (rN resolves downstream); a dead record leaves by liveness.
      realms: (): string[] => {
        const found = new Set<string>();
        const ofSession = (): string[] => {
          const own = new Set<string>();
          if (state.standing?.realm) own.add(state.standing.realm);
          for (const x of extraPlaces()) if (x.standing?.realm) own.add(x.standing.realm);
          return [...own];
        };
        for (const e of engines.values()) {
          for (const r of e.scope ? runIn(e.scope, ofSession) : ofSession()) if (r) found.add(r);
        }
        // Liveness is the record's heartbeat r.at, as readHoldRecord reads it (not stoodAt); none — not live.
        for (const r of holdRecordsWhere(() => true))
          if (
            r.realm &&
            r.at !== undefined &&
            r.left !== true &&
            Date.now() - r.at < HOLD_RECORD_MAX_AGE_MS
          )
            found.add(r.realm);
        return [...found];
      },
    });
    const doorWait = successor ? SUCCESSOR_WAIT_MS : 0; // the former daemon may still hold the name
    door = await openOrchestra(authDir, serve, () => draining, log, doorWait);
  } catch (e) {
    log(`the orchestration door does not open: ${errorMessage(e)}`);
  }
  // Marks of sessions run past the daemon and killed without exit (doctor, fallback.ts).
  pruneFallbacks(authDir);

  // One process engine for all sessions; the release check tells every session and
  // a fresh downloaded copy raises a successor.
  startEngine(cfg, { freshness: false });
  startFreshnessWatch(
    authDir,
    cfg.serverUrl,
    (notice) => {
      lastNotice = notice;
      for (const e of engines.values()) if (e.scope) runIn(e.scope, () => tellNotice(notice));
    },
    checkHome,
  );
  const homeTimer = setInterval(checkHome, HOME_CHECK_MS);
  homeTimer.unref();
  checkHome();
  armIdle();

  const stop = (sig: string): void => {
    if (draining) return;
    draining = true;
    log(`${sig} — ending ${sessions.size} session(s)`);
    server?.close();
    door?.close();
    // A session whose bridge is alive is a holder change, not a leave; a dead
    // bridge's seat is released (graph @nks/nks-dev, node #6485). A live bridge (attached or
    // in the reattach window) raises a new daemon and returns the seat by its hold record.
    const kept: Scope[] = [];
    for (const id of sessions.keys()) {
      if (!attached.has(id) && !ownPidAlive(bridgePids.get(id))) continue;
      const scope = engines.get(id)?.scope;
      if (!scope) continue;
      runIn(scope, () => beginSessionHandover(`daemon ${sig}`));
      kept.push(scope);
    }
    void Promise.allSettled([...sessions.values()].map((s) => s.end(sig)))
      .then(() => {
        for (const so of sockets) so.destroy();
        return handoffsSettled();
      })
      .then(() => closeKept([...kept, ...dying.values()], `daemon ${sig}`))
      .then(() => {
        flushRefusals(authDir);
        process.exit(0);
      });
  };
  process.on("SIGTERM", () => stop("SIGTERM"));
  process.on("SIGINT", () => stop("SIGINT"));
}

/** Spawn a detached daemon from this file. */
function spawnDaemon(file: string, authDir: string, successor: boolean): void {
  try {
    const child = spawn(
      process.execPath,
      [file, "daemon", "--auth-dir", authDir, ...(successor ? ["--successor"] : [])],
      {
        detached: true,
        stdio: "ignore",
        cwd: seamRunDir(authDir),
        env: process.env,
        windowsHide: true,
      },
    );
    child.on("error", (e) => log(`the successor did not start: ${e.message}`));
    child.unref();
  } catch (e) {
    log(`the successor did not start: ${errorMessage(e)}`);
  }
}
