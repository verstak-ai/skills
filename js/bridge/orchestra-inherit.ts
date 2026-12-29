// The platform's own call after a seat's end inherits the admission of our ended run (graph
// @nks/nks-dev, node #12741): an invite with no author is raised only when the registry holds an
// ended row of the same role in the same case — raised by an admitted call, not stopped by
// another hand. Launcher, harness and model, and the author the caller gate reads, come from that
// row; without one the platform's call raises nobody. A new call's own rule (#5042) is untouched.
import type { Run } from "./orchestra-run-types.ts";

type Row = Record<string, unknown>;

/** A stop by a hand other than ours: a foreign order on the seat, the run ended by it. */
const stoppedElsewhere = (r: Run): boolean =>
  !!r.foreign_stop || /_elsewhere$/.test(r.why ?? "") || r.why === "seat_revoked";

/** The platform's call: no author at all, neither address nor account id. */
export const platformCall = (source: Row): boolean =>
  !source.author && source.author_user_seq == null && !("author_user_id" in source);

/** Every seat the run is known to have had. */
const seatsOf = (r: Run): unknown[] =>
  [r.standing_id, ...(r.dormant?.seats ?? []), ...(r.sent ?? []).map((s) => s.seat)].filter(
    Boolean,
  );

/** The call with the inherited row's admission, or why there is none. */
export function inheritCall(
  source: Row,
  runs: Record<string, Run>,
): { row: Row } | { code: string } {
  const room = String(source.room).toLowerCase();
  const same = Object.values(runs)
    .filter(
      (r) =>
        r.state === "ended" &&
        r.realm === source.realm &&
        r.room.toLowerCase() === room &&
        r.karta === Number(source.karta),
    )
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const heir = same[0];
  if (!heir) return { code: "caller_unknown (platform_call, no_own_run)" };
  if (stoppedElsewhere(heir))
    return { code: "caller_unknown (platform_call, own_run_stopped_elsewhere)" };
  // The row's author passes the caller gate again: a description no longer naming it refuses.
  if (!heir.author && !heir.author_user_seq)
    return { code: "caller_unknown (platform_call, own_run_without_author)" };
  // The bb thread above is the ended seat's own run's (#14523): the case may have had several runs
  // of the role, called from different threads. The seat named by none of them — a root thread.
  const parent = same.find((r) => seatsOf(r).includes(source.gone_standing))?.bb_parent;
  return {
    row: {
      ...source,
      launcher: heir.launcher,
      harness: heir.harness,
      model: heir.model,
      // The platform names no profile of its own: without the ended run's one its replacement
      // would rise broad and nobody would hear of it (#14720).
      ...(heir.bb_capabilities ? { capabilities: heir.bb_capabilities } : {}),
      repository: source.repository ?? (heir.repository || null),
      author: heir.author ?? null,
      ...(heir.author_user_seq ? { author_user_seq: heir.author_user_seq } : {}),
      ...(parent ? { bb_parent: parent } : {}),
    },
  };
}
