// Whether a dsh run's process still serves another live session (graph @nks/nks-dev, nodes
// #12817, #12719): one harness process may carry many sessions, so the stop of the run's seat
// puts the process out only when no bridge inside its group stands another seat. What is not
// read keeps the process — the session alone stopped. A headless harness leads no group (#12904):
// its run's processes are its tree, and a bridge inside the tree is what counts — by its pair,
// the holders read before and after the tree in agreement (orchestra-tree-holders.ts).
import { execFile } from "node:child_process";

import { isHeadless } from "./orchestra-headless.ts";
import { PROC_IO, type ProcIo } from "./orchestra-proc-state.ts";
import type { Proc } from "./orchestra-proc-tree.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";
import type { Run } from "./orchestra-runs.ts";
import { treeHolders } from "./orchestra-tree-holders.ts";

/** The process group of a pid as ps tells it; null — no such process; undefined — not read. */
const groupOf = (pid: number): Promise<number | null | undefined> =>
  new Promise((done) =>
    execFile(
      "ps",
      ["-o", "pgid=", "-p", String(pid)],
      { windowsHide: true, timeout: 5_000 },
      (e, out) => {
        const n = Number(String(out).trim());
        if (e) return done(e.code === 1 && !String(out).trim() ? null : undefined);
        done(Number.isInteger(n) && n > 0 ? n : undefined);
      },
    ),
  );

/** A holder that stands only the run's own seats (a seat of unknown id counts as another). */
const ownOnlyOf = (r: Run): ((h: SeatHolder) => boolean) => {
  const own = new Set([r.standing_id, ...(r.dormant?.seats ?? [])].filter((s) => !!s));
  return (h) => !!h.ids && h.ids.every((id) => !!id && own.has(id));
};

/** A headless run's tree as checked: why it is kept, or the very snapshot the check judged —
 * the run's tree by its very process and the holders in it by their pairs, read before and after
 * the tree in agreement (R1); a reading that failed or disagreed keeps the process (R2). The
 * stop signals this snapshot and no other: a member that came after it is not judged, so it is
 * not signalled — the next pass takes it with its own check. */
export async function checkedTree(
  r: Run,
  holders: () => SeatHolder[],
  io: ProcIo = PROC_IO,
): Promise<{ kept: string } | { tree: Proc[] }> {
  const born = r.dsh?.born;
  if (!r.dsh || !born) return { kept: "process_birth_unrecorded" };
  const th = await treeHolders({ pid: r.dsh.pid, born }, holders, io);
  if ("unknown" in th) return { kept: th.unknown };
  if (!("tree" in th)) return { kept: "process_changed" };
  const ownOnly = ownOnlyOf(r);
  const other = th.held.find((h) => !ownOnly(h));
  return other ? { kept: `serves_other_session ${other.pid}` } : { tree: th.tree };
}

/** Why the run's process group must not be put out: a live session of this daemon whose bridge
 * lies in the group stands a seat other than the run's (a seat of unknown id counts as
 * another), or that was not read; null — the process serves no other session. */
export async function servesOther(
  r: Run,
  holders: () => SeatHolder[],
  group: (pid: number) => Promise<number | null | undefined> = groupOf,
  io: ProcIo = PROC_IO,
): Promise<string | null> {
  if (!r.dsh) return null;
  if (isHeadless(r.harness)) {
    const checked = await checkedTree(r, holders, io);
    return "kept" in checked ? checked.kept : null;
  }
  const ownOnly = ownOnlyOf(r);
  let list: SeatHolder[];
  try {
    list = holders();
  } catch {
    return "seat_holders_unread";
  }
  for (const h of list) {
    if (ownOnly(h)) continue;
    const g = await group(h.pid);
    if (g === undefined) return `process_group_unread ${h.pid}`;
    if (g === r.dsh.pid) return `serves_other_session ${h.pid}`;
  }
  return null;
}
