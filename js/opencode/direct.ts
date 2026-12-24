// Graph-reading tools stand outside OpenCode's code mode (graph @nks/nks-dev, nodes #10962,
// #10952): called directly, their answer reaches the model whole — a script cannot keep the
// node's text and drop its arrows. Writing tools stay in code mode, where batches belong.
import { DIRECT_READ_WORD, tool } from "../delivery/index.ts";
import { pinnedCapabilities } from "../shared/dev-oracle.ts";
import { words } from "../shared/lang.ts";
import { outsideProfile } from "./narrow-catalog.ts";
import type { Context } from "./plugin.ts";
import { STATUS_TOOL } from "./status.ts";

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

/** Outside a launch's own profile (#14720), yet in the plugin's one catalog for its children. */
const CHILDREN_ONLY = [...DIRECT_READ_NAMES, tool("case"), tool("channel"), STATUS_TOOL];

/**
 * A transform after the tools half's own: each graph read the session has is direct-only. In the
 * process of a launch narrowed alone the rest its root must not see stands direct as well: a
 * request's tools are cut per session (hideFromRoot), the code mode catalog is not.
 */
export const standDirect = (ctx: Context): Promise<unknown> =>
  ctx.tool.transform((editor) => {
    for (const id of pinnedCapabilities() ? CHILDREN_ONLY : DIRECT_READ_NAMES)
      editor.update(id, (t) => void (t.options = { codemode: false }));
  });

/** Takes what the narrowed launch's root may not call out of its model request (#14720). */
export async function hideFromRoot(
  session: string,
  tools: Record<string, unknown> | undefined,
  rootOf: (s: string) => Promise<string>,
  capsOf: (s: string) => string | undefined,
): Promise<void> {
  if (!tools || !pinnedCapabilities() || !(await readsHidden(session, rootOf, capsOf))) return;
  for (const name of CHILDREN_ONLY) delete tools[name];
}
