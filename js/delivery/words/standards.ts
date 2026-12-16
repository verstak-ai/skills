// The words that give the working graph's coding standards (a kind:standards holon, graph
// @nks/nks-dev, nodes #12880, #12887): above the human's personal rules, below the repository's own.
import type { Lang } from "../lang.ts";
import { tool } from "../protocol.ts";

export interface StandardsSliceWords {
  mark: () => string;
  head: (realm: string, holon: string, n: number) => string;
  /** The block's tail: where a body is; cut — the listing hit its limit, offset — the next page;
   * narrow — the oracle's narrow profile: the body comes through the oracle. */
  foot: (realm: string, holon: string, cut: boolean, offset: number, narrow?: boolean) => string;
}

const MARK = "Verstak · graph standards:";

export const STANDARDS_SLICE: Readonly<Record<Lang, StandardsSliceWords>> = {
  en: {
    mark: () => MARK,
    head: (realm, holon, n) =>
      `${MARK} shared coding and engineering standards (${realm}, holon #${holon}; ${n}). Keep them below the repository's own explicit rules and linters, and above personal preferences from mind.`,
    foot: (realm, holon, cut, offset, narrow = false) =>
      narrow
        ? `A standard's body — ${tool("oracle")}(realm="${realm}", what="standard #N from standards holon #${holon}: full text and examples", why="apply the graph standard to the task", provenance="delivered graph standards slice").` +
          (cut
            ? ` This is the first page; the rest — ${tool("oracle")}(realm="${realm}", what="remaining standards in holon #${holon} past the first ${offset}", why="check applicable graph standards", provenance="first page of graph standards slice").`
            : "")
        : `A standard's body — ${tool("look")}(realm="${realm}", node_id="#N").` +
          (cut
            ? ` This is the first page; the rest — ${tool("search")}(realm="${realm}", q="", context_holon="#${holon}", offset=${offset}).`
            : ""),
  },
};
