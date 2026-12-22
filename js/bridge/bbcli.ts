// Which bb runs a BB thread wake and with what (graph @nks/nks-dev, #4057, #13626):
// the session's own CLI and address, how a tell enters the thread, and when it ends.
import { isAbsolute, resolve } from "node:path";

import { envOf, sessionCwd } from "../shared/scope.ts";
import { BB_CLI_ENV, BB_HOST_DAEMON_PORT_ENV, BB_SERVER_URL_ENV } from "./bbrun.ts";
import { bbBin } from "./orchestra-bb.ts";
import { binOf, runnable } from "./orchestra-bin.ts";

/**
 * How a wake enters the thread. `queue` never steers or interrupts a turn the human is
 * in: the message waits in the thread's queue, and an idle thread takes it at once as a
 * new turn. `auto` may steer a running turn, so it is not used for a bridge wake.
 */
export const TELL_MODE = "queue";

/**
 * Only the thread itself gone ends the wake; "command not found", a 404 of an absent host
 * or any other failure is transient and leaves the frames unmarked. Observed on bb 0.52.0
 * (`bb thread tell <missing> --json`, exit 1): `{"ok":false,"error":{"code":"thread_not_found",
 * "message":"HTTP 404: Thread not found"}}`; "already archived" is the orchestrator's
 * observed archive refusal (orchestra-bb-proc.ts).
 */
export const threadGone = (said: string): boolean =>
  /"code"\s*:\s*"thread_not_found"/.test(said) || /already archived/i.test(said);

/** The bb CLI of this session: BB_CLI (possibly renamed by a wrapper), else bb on PATH. */
export function bbCli(): string | null {
  const named = envOf(BB_CLI_ENV)?.trim();
  if (named) {
    if (isAbsolute(named)) return runnable(named) ? named : null;
    if (named.includes("/") || named.includes("\\")) {
      const path = resolve(sessionCwd(), named);
      return runnable(path) ? path : null;
    }
    return binOf(null, named);
  }
  return bbBin();
}

/** The session's BB address for the CLI child; never its thread id or token. */
export function bbChildEnv(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of [BB_SERVER_URL_ENV, BB_HOST_DAEMON_PORT_ENV]) {
    const v = envOf(k)?.trim();
    if (v) out[k] = v;
  }
  return out;
}
