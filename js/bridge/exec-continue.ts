// The continuation of an OpenCode exec run on a word in its case (graph @nks/nks-dev, nodes
// #12835, #12845): the run sleeps with its TUI gone, but its session lives in the `opencode serve`
// the launcher names (`exec.server` of the row) — while that server answers, its plugin keeps the
// seat and the word reaches the session through the frame door: nothing is raised. Only when the
// server is gone (nothing listens at its address: killed, machine restarted) does the daemon
// raise a new OpenCode process on the same session in the run's tree through Orca —
// `opencode --session <id> <tree>`, no HTTP wake prompt (the free check and the prompt are not
// atomic). The plugin of that process returns the seat and carries the word in. A raise that
// fails ends the run without the session's return.
import { namedFetch } from "../shared/http.ts";
import { execRuntime, parseOrca } from "./exec-preflight.ts";
import { bearBy } from "./orchestra-birth.ts";
import { ORCA_BINS } from "./orchestra-orca.ts";
import type { ReturnPass } from "./orchestra-pass.ts";
import type { Run } from "./orchestra-run-types.ts";
import { runKey } from "./orchestra-runs.ts";
import { temporaryMatches } from "./orchestra-temporary.ts";

export type ServerState = "alive" | "gone" | "unknown";
export interface OcTerminal {
  handle: string;
  incarnation: string;
  runtime: string;
}
export interface OcContinue {
  /** Whether the server at the run's `exec.server` answers: any HTTP answer is alive, a refused
   * connection is gone; anything else proves nothing. */
  probe(server: string): Promise<ServerState>;
  /** The new terminal on the same session in the run's tree, or the refusal's word. */
  raise(r: Run, session: string, pass: ReturnPass): Promise<OcTerminal | string>;
}

export async function serverState(server: string): Promise<ServerState> {
  try {
    await namedFetch(server, { redirect: "manual", signal: AbortSignal.timeout(3_000) });
    return "alive";
  } catch (e) {
    // Node names the refusal in the cause, Bun (the daemon under OpenCode) on the error itself.
    const err = e as { code?: unknown; cause?: { code?: unknown } };
    const code = err.cause?.code ?? err.code;
    return code === "ECONNREFUSED" || code === "ConnectionRefused" ? "gone" : "unknown";
  }
}

const SAFE = /^[A-Za-z0-9_./-]+$/;

async function raiseTerminal(
  r: Run,
  session: string,
  pass: ReturnPass,
): Promise<OcTerminal | string> {
  if (!/^ses_[A-Za-z0-9]+$/.test(session) || !SAFE.test(r.worktree)) return "exec_path_unsupported";
  const runtime = await execRuntime();
  if (!runtime) return "exec_runtime_unverified";
  if (r.tree?.temporary && !temporaryMatches(runKey(r.realm, r.room, r.invite), r))
    return "tree_identity_unverified";
  const made = await bearBy(
    pass,
    ORCA_BINS,
    [
      "terminal",
      "create",
      "--worktree",
      `path:${r.worktree}`,
      "--command",
      `exec opencode --session ${session} ${r.worktree}`,
      "--json",
    ],
    120_000,
  );
  const reply = parseOrca(made.out);
  const t = reply.result?.terminal as
    | { handle?: string; incarnationId?: string; executionHostId?: string; hostPlatform?: string }
    | undefined;
  if (
    made.code !== 0 ||
    reply.ok !== true ||
    reply._meta?.runtimeId !== runtime ||
    !t?.handle ||
    !t.incarnationId ||
    t.executionHostId !== "local" ||
    t.hostPlatform !== process.platform
  )
    return "exec_terminal_create_unknown";
  return { handle: t.handle, incarnation: t.incarnationId, runtime };
}

export const OC_CONTINUE: OcContinue = { probe: serverState, raise: raiseTerminal };

/**
 * One waking word on a sleeping OpenCode exec run: "server_alive" / "server_unknown" — nothing
 * raised, the sleep stands; "continued" — the new terminal is the run's client; anything else —
 * the run ended without return, its word in `why`.
 */
export async function continueOpenCode(
  r: Run,
  /** The waking entry of the call's own case; null — a word of a child case woke it (#14776), and
   * the call's cursor stands: the child's numbering is not the call's. */
  wake: number | null,
  pass: ReturnPass,
  oc: OcContinue = OC_CONTINUE,
): Promise<string> {
  const session = r.exec?.session ?? r.process_end?.session;
  if (!r.exec?.server || !session) return "server_unknown";
  const state = await oc.probe(r.exec.server);
  if (state !== "gone") return `server_${state}`;
  const t = await oc.raise(r, session, pass);
  if (typeof t === "string") {
    r.state = "ended";
    r.why = `dormant_wake_${t}`;
    return t;
  }
  // The continuation's own client life, as a dsh continuation's (orchestra-dsh-run.ts): the
  // slept life's exit marks must not end it at once, and every raise window judges it anew.
  r.wakes = (r.wakes ?? 0) + 1;
  r.terminal = t.handle;
  r.runtime = t.runtime;
  r.exec.incarnation = t.incarnation;
  delete r.exec.exit;
  if (r.tree) r.tree.exit = undefined;
  for (const k of [
    "closed",
    "process_end",
    "stop_outcome",
    "order_id",
    "stopping_at",
    "restop",
    "why",
    "sat",
    "rooms",
    "n",
    "idle_due",
  ] as const)
    delete r[k];
  r.at = new Date().toISOString();
  if (r.dormant && wake !== null) r.dormant = { ...r.dormant, cursor: wake };
  r.state = r.standing_id ? "raised" : "launched";
  return "continued";
}
