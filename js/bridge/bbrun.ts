// What the harness's environment says of the run behind this session (case №6388). bb raises
// `opencode acp` once per thread with BB_THREAD_ID; its model-catalogue refresh raises a short
// `opencode acp` without it (bb's daemon strips the variable) that makes no turn and is killed
// in seconds. The thread id is today's carrier of the harness session behind the process, not a
// contract: the target carrier is the daemon's binding (graph @nks/nks-dev, #6552).
import { envOf, scoped } from "../shared/scope.ts";

export const BB_THREAD_ENV = "BB_THREAD_ID";
/** The bb CLI of this thread's BB install; the bridge runs it to wake the thread. */
export const BB_CLI_ENV = "BB_CLI";
/** Where the thread's BB host answers; a bb child needs it when the bridge runs outside BB's env. */
export const BB_SERVER_URL_ENV = "BB_SERVER_URL";
export const BB_HOST_DAEMON_PORT_ENV = "BB_HOST_DAEMON_PORT";
export const ACP_CLIENT_ENV = "OPENCODE_CLIENT";

/** The bb thread the session runs for; null — not under bb. */
export const bbThread = (): string | null => envOf(BB_THREAD_ENV)?.trim() || null;

const T = scoped(() => ({ turned: false }));

/** The session's first turn came (seatlessgate.ts): from now on it is any OpenCode session. */
export function noteTurn(): void {
  T.turned = true;
}

/**
 * An ACP run of OpenCode with no bb thread that has made no turn yet — bb's catalogue probe
 * looks so, and so does an editor's ACP session (Zed, JetBrains) before its first use: it takes
 * no seat (no return from disk, no watchdog return), so it evicts none, and its death ends none.
 * Its first turn lifts it.
 */
export const seatless = (): boolean =>
  !T.turned && envOf(ACP_CLIENT_ENV)?.trim() === "acp" && !bbThread();
