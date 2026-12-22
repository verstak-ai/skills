import type { Lang } from "../lang.ts";

export interface HolonSliceWords {
  mark: () => string;
  rules: (realm: string, holon: string, n: number) => string;
  unmarked: (realm: string, holon: string) => string;
  checks: (realm: string, holon: string, n: number) => string;
  foot: (realm: string, holon: string, cut: boolean, narrow?: boolean) => string;
}

const EN_MARK = "Verstak · repository holon:";

export const HOLON_SLICE: Readonly<Record<Lang, HolonSliceWords>> = {
  en: {
    mark: () => EN_MARK,
    rules: (realm, holon, n) =>
      `${EN_MARK} holon rules (${realm}, #${holon}; ${n}). Keep them on par with this repository's AGENTS.md and above graph standards and personal mind rules.`,
    unmarked: (realm, holon) =>
      `${EN_MARK} no marked rules in the holon (${realm}, #${holon}). It holds principles, but no active one carries attrs.slice="agents". If some of them are working rules for agents, the holon’s steward marks those.`,
    checks: (realm, holon, n) =>
      `${EN_MARK} holon acceptance — slice:reality kriyas (${realm}, #${holon}; ${n}). Shared inputs can bring in a neighbour’s checks. Confirm the actor is this holon’s steward before using a check, then run it on its carrier.`,
    foot: (realm, holon, cut, narrow = false) =>
      (narrow
        ? `A body — verstak_oracle(realm="${realm}", what="node #N of holon #${holon}: full text", why="apply the holon's rule or acceptance", provenance="holon slice at entry").`
        : `A body — verstak_look(realm="${realm}", node_id="#N").`) +
      (cut ? ` This is the first page; the rest lives in holon #${holon}.` : ""),
  },
};
