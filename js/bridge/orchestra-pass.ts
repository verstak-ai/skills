// The one measure of who is raised, and the pass it gives (graph @nks/nks-dev, nodes #14646,
// #14655). Every way an agent's process or thread is made — bb, Orca, exec, the bridge's own — asks
// for a LaunchPass, and a pass is made only here: `passNew` for an agent that was not there,
// `passOn` for the return to a session that already ran. A new branch that launches does not
// compile without one of them. A pass is no snapshot: the call is taken, its tree laid, the harness
// asked meanwhile, and the person's root may leave — orchestra-birth.ts calls `withheld` in the very
// tick of the birth, for every try of every maker.
import { authorOf, sameAccount } from "./orchestra-account.ts";
import type { Launcher, Launchers } from "./orchestra-launcher-types.ts";
import { AUTO_WITHDRAWN, type BirthMode, birthMode } from "./orchestra-modes.ts";
import type { Run } from "./orchestra-runs.ts";

declare const passed: unique symbol;
export interface LaunchPass {
  readonly [passed]: "new" | "return";
  /** Why the agent may not be born now; null — it may. Looks at this very moment, at once. */
  withheld: () => string | null;
  /** The permission mode this birth is told, by the machine's permission (orchestra-modes.ts). */
  readonly mode: string | null;
  /** The same as the run's row keeps it. */
  readonly permission: NonNullable<Run["permission"]>;
}
/** The pass back to a slept session: the ways that only return take no other. */
export interface ReturnPass extends LaunchPass {
  readonly [passed]: "return";
}

/** Where a new agent is raised while only the default switched the orchestrator on; null — the
 * person's word: the whole boundary, a card's callers and all. */
export type DefaultScope = {
  /** The graphs as they are now, in full addresses; null — the person gave their word since. */
  open: () => string[] | null;
} | null;

/** `roots` — the graphs where a root of the person's lives now, as written; its short names are
 * resolved here once: one first seen later waits for the next tact. `on` — switched off since,
 * nobody new is raised anywhere. */
export async function defaultScope(
  roots: () => string[] | null,
  on: () => boolean,
  canon: (name: string) => Promise<string | null>,
): Promise<DefaultScope> {
  const first = roots();
  if (!first) return null;
  const known = new Map<string, string | null>();
  for (const r of first) if (!r.startsWith("@")) known.set(r, await canon(r));
  const open = (): string[] | null =>
    on() ? (roots()?.flatMap((r) => (r.startsWith("@") ? r : (known.get(r) ?? []))) ?? null) : [];
  return { open };
}

export const OUTSIDE_DEFAULT = "outside_default";
/** No root agent of the person's lives in the call's graph now: nobody new there by the default. */
export const outsideDefault = (row: { realm?: unknown }, scope: DefaultScope): boolean =>
  scope?.open()?.includes(String(row.realm)) === false;

/** An agent that was not there: a call's first launch, and its repeat when the first never began.
 * By the default — in the person's living graphs, by their own account alone. `row` names the
 * launcher and the harness; `permitted` — whether the machine lets its agents work without
 * confirmations: the mode is chosen here, and a permission taken back before the birth withholds it. */
export function passNew(
  row: Record<string, unknown>,
  ls: Launchers,
  scope: DefaultScope,
  permitted: () => boolean,
): { pass: LaunchPass } | { code: string } {
  if (outsideDefault(row, scope)) return { code: OUTSIDE_DEFAULT };
  if (scope) {
    const author = authorOf(row);
    const self = { id: ls.accountId ?? "", handle: ls.account };
    if (!author || sameAccount(author, self) !== true) return { code: "caller_not_allowed" };
  }
  const harness = String(row.harness ?? "").trim();
  const own = ls?.own.get(String(row.launcher));
  const offered = own?.harnesses[harness] ? own : undefined;
  const free = !!offered && permitted();
  const born = offered ? birthMode(offered, harness, free) : AS_IT_IS;
  if ("code" in born) return born;
  const turns = !!offered && turnsOn(offered, harness);
  const { realm } = row;
  const withheld = (): string | null => {
    if (outsideDefault({ realm }, scope)) return OUTSIDE_DEFAULT;
    return free && turns && !permitted() ? AUTO_WITHDRAWN : null;
  };
  const { mode } = born;
  const permission = { mode, permitted: free, turns };
  return { pass: { withheld, mode, permission } as LaunchPass };
}
const AS_IT_IS: BirthMode = { mode: null, unasked: false };

/** Whether the permission changes anything for this launch: the mode it is told, or its being
 * raised at all. One its own card narrows is born alike either way. */
function turnsOn(own: Launcher, harness: string): boolean {
  const [careful, free] = [false, true].map((p) => birthMode(own, harness, p));
  return "code" in careful || "code" in free || careful.mode !== free.mode;
}

/** The return to a session already raised here, given for its row's sleep alone. No scope cuts it:
 * the agent was raised under the measure of its time and is led to its end — in the mode it was
 * born with, whatever the machine permits now. A row of an earlier build has none written: it is
 * told what a new launch would be. */
export function passOn(
  _sleep: NonNullable<Run["dormant"]>,
  run: Run,
  own?: Launcher,
  permitted = false,
): ReturnPass {
  const now = own?.harnesses[run.harness] ? birthMode(own, run.harness, permitted) : AS_IT_IS;
  // No careful mode is there to be told: it was born, and is continued, in the only one.
  const told =
    own && "code" in now ? (birthMode(own, run.harness, true) as BirthMode) : (now as BirthMode);
  const turns = !!own?.harnesses[run.harness] && turnsOn(own, run.harness);
  const permission = run.permission ?? { mode: told.mode, permitted, turns };
  return { withheld: () => null, mode: permission.mode, permission } as ReturnPass;
}
