// The run's lasting end cause (graph @nks/nks-dev, node #11556): written once, when the row
// first lies terminal in the registry, before the tree cleanup overwrites `why` with the tree's
// reason. The cause is the class of the end; `why` beside it is the reason as it stood then.
import { OWN_TAGS } from "./orchestra-headless.ts";
import type { Run } from "./orchestra-run-types.ts";

export type EndCause =
  | "stopped_by_person"
  | "need_exhausted"
  | "claimed_lost"
  | "no_seat"
  | "session_lost"
  | "client_exited"
  | "other";

const TERMINAL = new Set<Run["state"]>(["ended", "no_seat", "refused"]);
export const terminalState = (state: Run["state"]): boolean => TERMINAL.has(state);
const NEED_DONE = new Set([
  "dormant_window",
  "dormant_case_closed",
  "dormant_no_open_share",
  "dormant_seat_left",
]);
// The bridge's own process ended with no seat — dsh's or a headless harness's (#12904).
const NO_SEAT = new Set(
  [...OWN_TAGS, "bb"].flatMap((tag) => [
    `${tag}_no_seat_terminated`,
    `${tag}_no_session`,
    `${tag}_no_seat_case_closed`,
    `${tag}_no_seat_invite_withdrawn`,
  ]),
);

/** The reason our own last stop order was issued with: composition_empty, no_join, client_exited. */
const lastSent = (r: Run): string | undefined => r.sent?.[r.sent.length - 1]?.reason;

export function endCause(r: Run): EndCause {
  const why = r.why ?? "";
  if (r.foreign_stop || why === "seat_revoked" || why.endsWith("_elsewhere"))
    return "stopped_by_person";
  if (why === "dormant_share_claimed") return "claimed_lost";
  if (NEED_DONE.has(why)) return "need_exhausted";
  if (why.startsWith("dormant_wake_") || why.startsWith("wake_failed_")) return "session_lost";
  const seated = !!r.standing_id || !!r.dormant?.seats?.length;
  if (r.state !== "ended" || NO_SEAT.has(why) || !seated) return "no_seat";
  const sent = lastSent(r);
  if (sent === "composition_empty") return "need_exhausted";
  if (sent === "no_join") return "no_seat";
  if (sent === "client_exited" || r.closed === "client_exited" || r.process_end)
    return "client_exited";
  return "other";
}

/** Lay the end on every terminal row that has none yet; a laid end is never rewritten. */
export function markEnds(runs: Record<string, Run>, now = Date.now()): void {
  for (const r of Object.values(runs))
    if (terminalState(r.state) && !r.end)
      r.end = {
        cause: endCause(r),
        at: new Date(now).toISOString(),
        ...(r.why ? { why: r.why } : {}),
      };
}
