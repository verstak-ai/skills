// The words that give the working graph's coding standards (a kind:standards holon, graph
// @nks/nks-dev, nodes #12880, #12887): above the human's personal rules, below the repository's own.
import type { Lang } from "../lang.ts";
import { tool } from "../protocol.ts";

export interface StandardsSliceWords {
  mark: () => string;
  head: (realm: string, holon: string, n: number) => string;
  foot: (realm: string, holon: string, cut: boolean, offset: number) => string;
}

const MARK = "Verstak · graph standards:";

export const STANDARDS_SLICE: Readonly<Record<Lang, StandardsSliceWords>> = {
  en: {
    mark: () => MARK,
    head: (realm, holon, n) =>
      `${MARK} shared coding and engineering standards (${realm}, holon #${holon}; ${n}). Keep them below the repository's own explicit rules and linters, and above personal preferences from mind.`,
    foot: (realm, holon, cut, offset) =>
      `A standard's body — ${tool("look")}(realm="${realm}", node_id="#N").` +
      (cut
        ? ` This is the first page; the rest — ${tool("search")}(realm="${realm}", q="", context_holon="#${holon}", offset=${offset}).`
        : ""),
  },
};
