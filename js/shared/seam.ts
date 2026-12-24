// The "thin bridge ↔ machine daemon" seam — NDJSON over a 0600 unix socket (named pipe on Windows),
// graph @nks/nks-dev, nodes #8414, #11375.
//
//   • Entrance: seam-entrance.ts; daemon: seam-host.ts; thin bridge: bridge/thin.ts.
//   • Handshake: thin sends `hello` (seam version, delivery product, build, argv, env without PAT,
//     patSha fingerprint, session id for reattach or probe/snapshot/hook); daemon answers `welcome`
//     (same seam version) or `refuse` (reason, seam version).
//   • Traffic: `rpc` carries opaque JSON-RPC messages both ways; `ack` confirms kernel receipt;
//     `log` forwards stderr lines; `handover` transfers held seats to a newer daemon; `bye`/`bye-ok`
//     close cleanly (unexpected socket drop holds the session for SEAM_REATTACH_GRACE_MS).
//   • Extensibility: unknown frame types and additive fields are ignored so rolling updates keep
//     live thin bridges attached without dropping to in-process fallback.
import { createHash } from "node:crypto";
import { connect, type Socket } from "node:net";

import { ENV_PREFIX, envName, PRODUCT, SHARED_SERVER_ENV } from "../delivery/product.ts";
import { ID_PREFIX } from "../delivery/protocol.ts";
import { HARNESS_ENV } from "./harness-env.ts";
import { SEAM_PROTOCOL } from "./seam-protocol.ts";
import { type MachineSnapshot } from "./snapshot.ts";

export { SEAM_PROTOCOL };

/** How long the daemon keeps a session whose socket closed without bye, awaiting reattach. */
export const SEAM_REATTACH_GRACE_MS = 5_000;

/**
 * The id prefix of the harness's initialize a thin bridge replays to a daemon session that is
 * new to it (a successor after a handover or a self-update): the daemon reads such an
 * initialize as a return, not a session's first handshake (graph @nks/nks-dev, node #11375).
 */
export const REPLAY_ID_PREFIX = `${ID_PREFIX}thin-replay-`;

/** Thin bridge by default; `0` switches to a full in-process bridge (probes, people). */
export const DAEMON_ENV = envName("BRIDGE_DAEMON");
/** The old-name switch: a full in-process bridge regardless. */
export const NO_DAEMON_ENV = envName("BRIDGE_NO_DAEMON");

/** A JSON-RPC message — the wire carries it without parsing. */
export interface RpcMessage {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: unknown;
}

export interface SeamHello {
  t: "hello";
  seam: number;
  /**
   * The thin bridge's delivery (graph @nks/nks-dev, node #6815). An additive field of
   * protocol 1: a hello without it comes from an earlier release of this delivery, and a
   * daemon of an earlier release ignores it — so an update never drops a thin bridge to full.
   */
  product?: string;
  /** Thin bridge build, `vX.Y.Z+hash`. */
  build: string;
  /** The thin bridge's file — which copy the harness launched. */
  path: string;
  /** Bridge argv after the subcommand: --satellite, --client-name, --auth-dir, server address… */
  argv: string[];
  /** Harness environment the session needs (seamEnv), without the personal token. */
  env: Record<string, string>;
  cwd: string;
  pid: number;
  /** The thin bridge's parent — the harness process; one per harness session (#11593). */
  ppid?: number;
  /** Personal token fingerprint (sha256, 16 chars); null — OAuth login. A daemon with another refuses. */
  patSha?: string | null;
  /** Local session id for reattach; absent — a new session. */
  session?: string | null;
  /** Only ask the daemon's build (--version): open no session. */
  probe?: boolean;
  /** Sessionless machine inventory; used together with probe for old daemon compatibility. */
  snapshot?: boolean;
  /** Sessionless harness hook message (e.g. Antigravity); used together with probe for old daemon compatibility. */
  hook?: SeamHookRequest;
}
export interface SeamHookRef {
  /** Server standing_id UUID of the seat life. */
  id: string;
  /** 16-hex holder generation fingerprint (rotates on take/socket reissue). */
  gen: string;
}
/**
 * A Claude Code hook naming its session (#12751): the session id from the hook's input and the
 * pids above the hook process — the Claude Code process among them is the parent of its bridge.
 */
export interface SeamSessionHookRequest extends Pick<
  SeamLifecycleHookRequest,
  "user_prompt" | "non_user" | "delegated"
> {
  harness: "claude-code";
  event: string;
  session_id: string;
  ancestors: number[];
}
export type SeamHookRequest =
  SeamAgyHookRequest | SeamSessionHookRequest | SeamLifecycleHookRequest;
export type SeamLifecycleEvent =
  | "SessionStart"
  | "UserPromptSubmit"
  | "PersonSaid"
  | "PreToolUse"
  | "PostToolUse"
  | "PreInvocation"
  | "PostInvocation"
  | "Stop"
  | "SessionEnd";
export interface SeamLifecycleHookRequest {
  harness: "claude-code" | "antigravity" | "opencode" | "pi" | "codex" | "dsh";
  event: SeamLifecycleEvent;
  cwd?: string;
  lang?: string;
  source?: string;
  user_prompt?: string;
  tool_name?: string;
  tool_input?: Record<string, unknown>;
  shell_calls?: { command: string; output: string; exit?: number | null }[];
  transcript_path?: string;
  stop_hook_active?: boolean;
  continuation_active?: boolean;
  session_id?: string;
  ancestors?: number[];
  conversation_id?: string;
  standing_refs?: SeamHookRef[];
  usage?: Record<string, unknown>;
  termination_reason?: string;
  context_restored?: boolean;
  capabilities?: string;
  delegated?: boolean;
  non_user?: boolean;
  observed_at?: string;
  /** This hook asks before the calls too, and this one is the root session's own (#14597). */
  stages?: boolean;
}
export interface SeamAgyHookRequest {
  harness: "antigravity";
  event: "SessionStart" | "PreToolUse" | "PreInvocation" | "PostInvocation" | "Stop";
  conversation_id: string;
  cwd?: string;
  lang?: string;
  tool_name?: string;
  tool_input?: Record<string, unknown>;
  shell_calls?: { command: string; output: string; exit?: number | null }[];
  /** Seat life + holder generation pairs observed strictly in this conversation's own stand answers, newest first. */
  standing_refs?: SeamHookRef[];
  /** Usage snapshot parsed from the conversation transcript. */
  usage?: Record<string, unknown>;
  /** Stop hook terminationReason reported by the harness (e.g. TERMINAL_CUSTOM_HOOK). */
  termination_reason?: string;
  /** Optional conversation transcript path for background memory hooks (#12994). */
  transcript_path?: string;
  /** True once on the first PreInvocation after a new CHECKPOINT compaction entry (#12141, #12944). */
  context_restored?: boolean;
  capabilities?: string;
  delegated?: boolean;
}

export interface SeamHookResponse {
  /** True when the daemon matched conversation_id to a live harness session. */
  bound: boolean;
  person_refused?: boolean;
  /** A session hook: how many bridges of that harness process took the session id. */
  named?: number;
  /** True when the usage snapshot was taken by the bound session. */
  usage_pushed?: boolean;
  /** Present when the bound session was stopped by an order or the owner. */
  stop?: {
    order?: string;
    text: string;
  };
  /** True when the daemon evaluated lifecycle rituals/guards (absent on pre-lifecycle daemons). */
  evaluated?: boolean;
  /** Permission decision for PreToolUse ("allow" | "deny"). */
  decision?: "allow" | "deny";
  /** Refusal reason when decision === "deny". */
  reason?: string;
  /** Additional context lines to inject into the session or turn. */
  messages?: string[];
  /** System warning message for Stop / turn-end notice. */
  system_message?: string;
}

export interface SeamWelcome {
  t: "welcome";
  seam: number;
  build: string;
  pid: number;
  /** Local session id; null — a probe answer. */
  session: string | null;
  /** The same session as named in hello: initialize is not replayed. */
  resumed: boolean;
  /** The daemon confirms requests with ack; absent — the fate of any sent request is unknown. */
  ack?: boolean;
  /** Probe answer: how many sessions the daemon holds (doctor). */
  sessions?: number;
  /** Probe answer: the daemon's file. */
  path?: string;
  snapshot?: MachineSnapshot;
  snapshot_error?: "snapshot failed";
  hook?: SeamHookResponse;
}

export interface SeamLog {
  t: "log";
  line: string;
}

export interface SeamHandover {
  t: "handover";
  why?: string;
}

export interface SeamAck {
  t: "ack";
  id: string | number;
}

export interface SeamRefuse {
  t: "refuse";
  seam: number;
  build: string;
  reason: string;
}

export interface SeamRpc {
  t: "rpc";
  msg: RpcMessage;
}

export interface SeamBye {
  t: "bye";
  why?: string;
}

export interface SeamByeOk {
  t: "bye-ok";
}

export type SeamFrame =
  | SeamHello
  | SeamWelcome
  | SeamRefuse
  | SeamRpc
  | SeamAck
  | SeamBye
  | SeamByeOk
  | SeamLog
  | SeamHandover;

// --- handshake ---------------------------------------------------------------

/** The personal token never crosses the seam: the same user's daemon takes it from its env or grant file. */
export const TOKEN_ENV = envName("BRIDGE_TOKEN");

/** Personal token fingerprint — to check the daemon uses the same token; null — no token. */
export const patShaOf = (pat: string | null | undefined): string | null =>
  pat ? createHash("sha256").update(pat).digest("hex").slice(0, 16) : null;

// Environment a daemon session needs: everything under the delivery prefix but the
// token, plugin root, skill lock place (shared/skilllock.ts), proxies and CA certs.
const PASS_ENV = new Set([
  "CLAUDE_PLUGIN_ROOT",
  "XDG_STATE_HOME",
  "NODE_EXTRA_CA_CERTS",
  "NODE_USE_ENV_PROXY",
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "NO_PROXY",
  "ALL_PROXY",
  "http_proxy",
  "https_proxy",
  "no_proxy",
  "all_proxy",
]);

/** The harness session a harness raising a bridge per session names in its env (#12751): the session's, never the daemon's. */
export const HARNESS_SESSION_ENV = envName("HARNESS_SESSION");
/** Optional harness conversation transcript file path for the local graph oracle (#12952). */
export const HARNESS_TRANSCRIPT_ENV = envName("HARNESS_TRANSCRIPT");
/** Optional per-session capability group override (#12951): session-scoped, never inherited by a daemon. */
export const BRIDGE_CAPABILITIES_ENV = envName("BRIDGE_CAPABILITIES");
/** Optional undocumented developer oracle switch (#12993): session-scoped, never inherited by a daemon. */
export const DEV_ORACLE_ENV = envName("DEV_ORACLE");
/** Background worker launch basis (#13173): session-scoped, never inherited by a daemon. */
export const SPAWNED_FOR_ENV = envName("SPAWNED_FOR");

/** A session environment key: its value is the harness's, not the daemon's. */
export const isSessionEnvKey = (k: string): boolean =>
  k !== TOKEN_ENV && (k.startsWith(ENV_PREFIX) || PASS_ENV.has(k) || HARNESS_ENV.has(k));

export function seamEnv(env: NodeJS.ProcessEnv = process.env): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(env)) if (v !== undefined && isSessionEnvKey(k)) out[k] = v;
  return out;
}

// A daemon raised by a thin bridge gets the session env, the token and the process
// basics (home, paths, tmp, runtime), not the whole harness env.
const BASE_ENV = [
  "HOME",
  "USERPROFILE",
  "PATH",
  "TMPDIR",
  "TMP",
  "TEMP",
  "SystemRoot",
  "LANG",
  "LC_ALL",
  "BUN_BE_BUN",
  TOKEN_ENV,
];

export function daemonEnv(env: NodeJS.ProcessEnv = process.env): Record<string, string> {
  const out = seamEnv(env);
  for (const k of HARNESS_ENV) delete out[k];
  delete out[HARNESS_SESSION_ENV];
  delete out[HARNESS_TRANSCRIPT_ENV];
  delete out[BRIDGE_CAPABILITIES_ENV];
  delete out[DEV_ORACLE_ENV];
  for (const k of [SPAWNED_FOR_ENV, SHARED_SERVER_ENV]) delete out[k]; // the session's (#14886)
  for (const k of BASE_ENV) if (env[k] !== undefined) out[k] = env[k]!;
  return out;
}

export function helloFrame(o: {
  build: string;
  path: string;
  argv: string[];
  session?: string | null;
  probe?: boolean;
  patSha?: string | null;
}): SeamHello {
  return {
    t: "hello",
    seam: SEAM_PROTOCOL,
    product: PRODUCT,
    build: o.build,
    path: o.path,
    argv: o.argv,
    env: seamEnv(),
    cwd: process.cwd(),
    pid: process.pid,
    ppid: process.ppid,
    session: o.session ?? null,
    patSha: o.patSha ?? null,
    ...(o.probe ? { probe: true } : {}),
  };
}

/** Handshake refusal reason; null — accepted. */
export function checkHello(f: unknown): string | null {
  const h = f as Partial<SeamHello> | null;
  if (!h || h.t !== "hello") return "the first frame is not a hello";
  if (h.seam !== SEAM_PROTOCOL)
    return `seam protocol ${String(h.seam)} is not spoken here (this side speaks ${SEAM_PROTOCOL})`;
  if (h.product !== undefined && h.product !== PRODUCT)
    return `the thin bridge belongs to the delivery ${String(h.product)} (this side is ${PRODUCT})`;
  if (!Array.isArray(h.argv) || typeof h.cwd !== "string" || typeof h.pid !== "number")
    return "the hello lacks argv, cwd or pid";
  return null;
}

// --- framing -----------------------------------------------------------------

/** Read frames from the socket: a line is a frame; a line that is not JSON goes to onBad. */
export function readFrames(
  socket: Socket,
  onFrame: (f: SeamFrame) => void,
  onBad: (line: string) => void = () => {},
): void {
  socket.setEncoding("utf8");
  let buf = "";
  socket.on("data", (chunk: string) => {
    buf += chunk;
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      let f: SeamFrame;
      try {
        f = JSON.parse(line) as SeamFrame;
      } catch {
        onBad(line);
        continue;
      }
      onFrame(f);
    }
  });
}

/** Write a frame; cb — when the bytes reached the kernel (err — they did not). */
export function writeFrame(
  socket: Socket,
  frame: SeamFrame,
  cb?: (err?: Error | null) => void,
): boolean {
  if (socket.destroyed || !socket.writable) {
    cb?.(new Error("the seam socket is closed"));
    return false;
  }
  return socket.write(JSON.stringify(frame) + "\n", cb);
}

// --- thin bridge side --------------------------------------------------------

/** Why the daemon link failed: no daemon, refused, broken before welcome. */
export class SeamError extends Error {
  kind: "absent" | "refused" | "broken";
  readonly protocol?: number;
  constructor(kind: "absent" | "refused" | "broken", message: string, protocol?: number) {
    super(message);
    this.kind = kind;
    this.protocol = protocol;
  }
}

/** The thin bridge's link to the daemon after welcome. */
export interface SeamLink {
  readonly welcome: SeamWelcome;
  send(frame: SeamFrame, cb?: (err?: Error | null) => void): boolean;
  /** Daemon frames; those that came before subscribing are kept. */
  onFrame(cb: (f: SeamFrame) => void): void;
  /** The link broke (daemon gone, socket closed). Once. */
  onClose(cb: () => void): void;
  close(): void;
  destroy(): void;
}

const ABSENT = new Set(["ENOENT", "ECONNREFUSED", "ENOTSOCK", "ENOTDIR"]);

/** Connect to the daemon and pass the handshake. Failure — SeamError. */
export function connectSeam(path: string, hello: SeamHello, timeoutMs: number): Promise<SeamLink> {
  return new Promise((resolveLink, reject) => {
    const socket = connect(path);
    let welcome: SeamWelcome | null = null;
    const early: SeamFrame[] = [];
    let frameCb: ((f: SeamFrame) => void) | null = null;
    let closeCb: (() => void) | null = null;
    let closed = false;
    const fail = (e: SeamError) => {
      clearTimeout(timer);
      socket.destroy();
      reject(e);
    };
    const timer = setTimeout(
      () => fail(new SeamError("broken", `no welcome from the daemon in ${timeoutMs}ms`)),
      timeoutMs,
    );
    timer.unref?.();
    socket.on("error", (e: NodeJS.ErrnoException) => {
      if (welcome) return; // after welcome an error is a close, reported by close
      fail(new SeamError(ABSENT.has(e.code ?? "") ? "absent" : "broken", `${e.code ?? e.message}`));
    });
    socket.on("close", () => {
      if (!welcome) {
        fail(new SeamError("broken", "the daemon closed the seam before its welcome"));
        return;
      }
      if (closed) return;
      closed = true;
      closeCb?.();
    });
    socket.on("connect", () => writeFrame(socket, hello));
    readFrames(socket, (f) => {
      if (!welcome) {
        if (f.t === "refuse") return fail(new SeamError("refused", f.reason, f.seam));
        if (f.t !== "welcome") return fail(new SeamError("broken", `expected welcome, got ${f.t}`));
        if (f.seam !== SEAM_PROTOCOL)
          return fail(new SeamError("refused", "the daemon speaks another seam protocol", f.seam));
        welcome = f;
        clearTimeout(timer);
        resolveLink({
          welcome: f,
          send: (frame, cb) => writeFrame(socket, frame, cb),
          onFrame: (cb) => {
            frameCb = cb;
            for (const e of early.splice(0)) cb(e);
          },
          onClose: (cb) => {
            closeCb = cb;
            if (closed) cb();
          },
          close: () => {
            socket.end();
            setTimeout(() => socket.destroy(), 1000).unref?.();
          },
          destroy: () => socket.destroy(),
        });
        return;
      }
      if (frameCb) frameCb(f);
      else early.push(f);
    });
  });
}
