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
const RATE_LIMIT_RE = /\b429\b|rate.?limit|limit exhausted|quota/i;

function providerErrorFrom(events: LogEvent[], fromIndex: number): string | undefined {
  for (let i = Math.max(0, fromIndex); i < events.length; i++) {
    const e = events[i];
    if (e?.type !== "provider/error") continue;
    try {
      if (RATE_LIMIT_RE.test(JSON.stringify(e.data ?? ""))) return "provider_429";
    } catch {
      /* ignore unserializable data */
    }
  }
  return undefined;
}

/**
 * Inspects a BB thread's error status: whether it was cut by bb's host restart (`interrupted`),
 * or a provider error such as 429 rate-limit (`providerError`, #15067).
 */
export async function bbErrorKind(
  bin: string,
  thread: string,
  since: number,
): Promise<{ interrupted: boolean | "former" | null; providerError?: string }> {
  const res = await bbRun(
    bin,
    ["thread", "log", thread, "--json", "--all"],
    undefined,
    BB_LOG_TIMEOUT_MS,
  );
  if (res.code !== 0) return { interrupted: null };
  let events: LogEvent[];
  try {
    const parsed = JSON.parse(res.out) as unknown;
    if (!Array.isArray(parsed)) return { interrupted: null };
    events = parsed;
  } catch {
    return { interrupted: null };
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
  if (cut < 0) return { interrupted: false, providerError: providerErrorFrom(events, started + 1) };
  const at = new Date(events[cut].createdAt as string | number).getTime();
  if (at < since) return { interrupted: "former" };
  for (let i = cut + 1; i < events.length; i++)
    if (reasonOf(events[i]) === "path_not_found") return { interrupted: false };
  return { interrupted: true };
}

export async function bbInterrupted(
  bin: string,
  thread: string,
  since: number,
): Promise<boolean | "former" | null> {
  return (await bbErrorKind(bin, thread, since)).interrupted;
}
