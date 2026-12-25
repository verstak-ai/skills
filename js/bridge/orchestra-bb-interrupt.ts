// Whether a thread's `error` status is the cut of a bb restart (graph @nks/nks-dev, node
// #14888): bb's own host daemon restarting mid-turn ends the turn interrupted while the agent's
// session may live on, so such an error must not end the run. The thread's journal says it; any
// other error — a provider's, a refused thread start, a person's manual stop — ends the run as
// before. The journal is `bb thread log <id> --json --all`: a bare array of events, oldest
// first, running to several megabytes on a long thread — read whole, within its own term.
import { bbRun } from "./orchestra-bb.ts";

/** A long thread's journal is a few MB: the read gets its own term, past the ordinary command's. */
const BB_LOG_TIMEOUT_MS = 30_000;

interface LogEvent {
  type?: unknown;
  createdAt?: unknown;
  data?: unknown;
}

const reasonOf = (e: LogEvent): string => {
  const d = e.data;
  if (!d || typeof d !== "object") return "";
  const r = (d as { reason?: unknown }).reason;
  return typeof r === "string" ? r : "";
};

/**
 * Whether the thread was cut by bb's host restart: a `system/thread/interrupted` with reason
 * `host-daemon-restarted` after the thread's last `turn/started`, with no `path_not_found`
 * after it — a lost environment could not take the continuation anyway. A cut before `since` (the
 * last word told to the thread) is the former life's: it says nothing of this one. null — the
 * journal was not read: nothing is decided this pass.
 */
export async function bbInterrupted(
  bin: string,
  thread: string,
  since: number,
): Promise<boolean | "former" | null> {
  const res = await bbRun(
    bin,
    ["thread", "log", thread, "--json", "--all"],
    undefined,
    BB_LOG_TIMEOUT_MS,
  );
  if (res.code !== 0) return null;
  let events: LogEvent[];
  try {
    const parsed = JSON.parse(res.out) as unknown;
    if (!Array.isArray(parsed)) return null;
    events = parsed;
  } catch {
    return null;
  }
  let started = -1;
  for (let i = 0; i < events.length; i++) if (events[i]?.type === "turn/started") started = i;
  let cut = -1;
  for (let i = started + 1; i < events.length; i++)
    if (
      events[i]?.type === "system/thread/interrupted" &&
      reasonOf(events[i]) === "host-daemon-restarted"
    )
      cut = i;
  if (cut < 0) return false;
  const at = new Date(events[cut].createdAt as string | number).getTime();
  if (at < since) return "former";
  for (let i = cut + 1; i < events.length; i++)
    if (reasonOf(events[i]) === "path_not_found") return false;
  return true;
}
