// Graph-reading tools stand outside OpenCode's code mode (graph @nks/nks-dev, nodes #10962,
// #10952): called directly, their answer reaches the model whole — a script cannot keep the
// node's text and drop its arrows. Writing tools stay in code mode, where batches belong.
import { DIRECT_READ_WORD, tool } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { outsideProfile } from "./narrow-catalog.ts";
import type { Context } from "./plugin.ts";

const DIRECT_READ_NAMES = ["look", "orient", "search", "semantic_search", "history"].map(tool);

/** The word, or none; `hidden` — the reads stand in a narrow root's catalog for its children (#13267, #14618). */
export async function directWord(
  tools: Record<string, unknown> | undefined,
  hidden: () => Promise<boolean>,
): Promise<string[]> {
  if (!tools?.execute || !DIRECT_READ_NAMES.some((name) => name in tools)) return [];
  return (await hidden()) ? [] : [words(DIRECT_READ_WORD).word(DIRECT_READ_NAMES.join(", "))];
}

/** Whether the session is a root whose own profile ("raw" or groups) refuses it the graph reads. */
export async function readsHidden(
  session: string,
  rootOf: (s: string) => Promise<string>,
  capsOf: (s: string) => string | undefined,
): Promise<boolean> {
  const profile = capsOf(session);
  if (!profile || profile === "raw" || !outsideProfile(DIRECT_READ_NAMES[0], profile)) return false;
  return (await rootOf(session)) === session;
}

/** A transform after the tools half's own: each graph read the session has is direct-only. */
export const standDirect = (ctx: Context): Promise<unknown> =>
  ctx.tool.transform((editor) => {
    for (const id of DIRECT_READ_NAMES)
      editor.update(id, (t) => void (t.options = { codemode: false }));
  });
