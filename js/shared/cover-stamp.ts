// Pure read-only cover stamp and presence checks without binding migration or seat slot parsing.
import { COVER } from "../delivery/patterns/cover.ts";
import { coverBlock, foreignBlock, frontMatter, stamped } from "./coverblock.ts";

/** One language's flat form: the slots of the graph and the agent role, the role's quotes, the stamp. */
export interface CoverForm {
  readonly graph: string;
  /** Words listing equal graphs in the graph slot; none — only separators list them. */
  readonly graphJoins?: readonly string[];
  readonly role: string;
  readonly roleQuotes: readonly [string, string];
  /** The delivery's alignment stamp in this language; capture 1 is its contract number. */
  readonly stamp: RegExp;
  /** Older numeric stamps, where distinct from the stamped form; capture 1 is the contract. */
  readonly contractStamp?: RegExp;
}

/** A delivery's cover: the file, its root key, the flat forms by language, another delivery's stamp. */
export interface CoverKeys {
  readonly bindingFile?: string;
  readonly noMigrate?: boolean;
  readonly file: string;
  readonly root: string;
  readonly forms: Readonly<Record<string, CoverForm>>;
  readonly stampShape: RegExp;
}

/** The forms whose graph or role key stands in the front matter. */
export const formsIn = (pairs: Map<string, string>, cover: CoverKeys): [string, CoverForm][] =>
  Object.entries(cover.forms).filter(([, f]) => pairs.has(f.graph) || pairs.has(f.role));

/** Whose stamp the cover file carries: the delivery's own, another delivery's, or none. */
export function stampOf(text: string, cover: CoverKeys = COVER): "own" | "foreign" | null {
  const block = coverBlock(text, cover.root);
  if ((block && stamped(block)) || Object.values(cover.forms).some((f) => f.stamp.test(text)))
    return "own";
  if (block) return null;
  return foreignBlock(text, cover.root) || cover.stampShape.test(text) ? "foreign" : null;
}

/** Whether the front matter carries the delivery's cover, in its block or a flat form. */
export function hasCover(text: string, cover: CoverKeys = COVER): boolean {
  if (coverBlock(text, cover.root)) return true;
  const pairs = frontMatter(text);
  return !!pairs && formsIn(pairs, cover).length > 0;
}
