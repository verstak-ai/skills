// Words of the missed-hints block in a seat's wake (shared/hints.ts; graph @nks/nks-dev, #6751).
import type { Lang } from "../lang.ts";

export interface HintWords {
  /** The block's head: hints whose move is not made yet. */
  head: () => string;
  /** The hint's nodes line — where to go. */
  nodes: (list: string) => string;
  /** Mark of a hint shown again before it is acknowledged: the same hint, not a new debt. */
  again: () => string;
}

export const HINTS: Readonly<Record<Lang, HintWords>> = {
  en: {
    head: () => "Missed hints — their move is not made yet:",
    nodes: (list) => `  nodes: ${list}`,
    again: () => "again",
  },
};
