// The seat holders inside a headless run's process tree (graph @nks/nks-dev, nodes #12904,
// #12817, #12752), under the two rules of orchestra-proc-state.ts: a holder is a member of the
// tree only by its pair — its bridge's birth as the daemon read it equals the member's on the same
// pid — and the holders are read before and after the tree's snapshot, so a holder counts only
// where both readings agree. A tree member whose holder's birth is not read, or whose holding
// changed between the readings, is unknown: nothing is bound, nothing spared or killed on it, the
// next pass reads again.
import { PROC_IO, type ProcIo, subtreeOf } from "./orchestra-proc-state.ts";
import type { Proc } from "./orchestra-proc-tree.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";

export type TreeHolders =
  { tree: Proc[]; held: SeatHolder[] } | { gone: true } | { unknown: string };

const readHolders = (holders: () => SeatHolder[]): SeatHolder[] | null => {
  try {
    return holders();
  } catch {
    return null;
  }
};

const holding = (h: SeatHolder): string => JSON.stringify([h.born, h.seats, h.ids ?? null]);

/** The holders of the tree each reading names on a member's pid: by pair, or why unknown. */
function members(list: SeatHolder[], tree: Proc[]): Map<number, SeatHolder> | string {
  const out = new Map<number, SeatHolder>();
  for (const h of list) {
    const member = tree.find((p) => p.pid === h.pid);
    if (!member) continue;
    if (!h.born) return `holder_birth_unread ${h.pid}`;
    if (h.born === member.born) out.set(h.pid, h);
  }
  return out;
}

/** The tree of the run's very process (`root`, a pair) and the live seat holders in it. */
export async function treeHolders(
  root: Proc,
  holders: () => SeatHolder[],
  io: ProcIo = PROC_IO,
): Promise<TreeHolders> {
  const first = readHolders(holders);
  if (!first) return { unknown: "seat_holders_unread" };
  const sub = await subtreeOf(root, io);
  if (!("tree" in sub)) return sub;
  const then = readHolders(holders);
  if (!then) return { unknown: "seat_holders_unread" };
  const before = members(first, sub.tree);
  const after = members(then, sub.tree);
  if (typeof before === "string") return { unknown: before };
  if (typeof after === "string") return { unknown: after };
  for (const pid of new Set([...before.keys(), ...after.keys()])) {
    const a = before.get(pid);
    const b = after.get(pid);
    if (!a || !b || holding(a) !== holding(b)) return { unknown: `seat_holders_changed ${pid}` };
  }
  return { tree: sub.tree, held: [...after.values()] };
}
