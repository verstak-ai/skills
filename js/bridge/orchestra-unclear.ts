import { platformCall } from "./orchestra-inherit.ts";
import { processGone } from "./orchestra-process-end.ts";
import type { Run } from "./orchestra-runs.ts";
import { markHolds } from "./orchestra-terminal-mark.ts";

export function unresolvedLaunch(r: Run): boolean {
  const why = r.why ?? "";
  const unclear =
    r.launch_unclear ||
    (r.relaunch && why === "bb_threads_unreadable") ||
    (r.state === "ambiguity" &&
      (/^launch_(?:timeout|exit_|refused_)/.test(why) ||
        ["prompt_not_submitted", "bb_spawn_timeout", "bb_spawn_unparsed"].includes(why) ||
        r.relaunch?.unsure));
  return (
    !!unclear &&
    !r.standing_id &&
    !(r.terminal && markHolds(r)) &&
    !["ended", "refused", "no_seat"].includes(r.state) &&
    !processGone(r)
  );
}

/** A second call must not create another agent while the first launch might have started. */
export function unclearLaunch(source: Record<string, unknown>, runs: Record<string, Run>): boolean {
  if (
    platformCall(source) &&
    typeof source.gone_standing === "string" &&
    source.gone_standing.trim()
  )
    return false;
  return Object.values(runs).some(
    (r) =>
      r.realm === String(source.realm) &&
      r.room.toLowerCase() === String(source.room).toLowerCase() &&
      r.karta === Number(source.karta) &&
      unresolvedLaunch(r),
  );
}
