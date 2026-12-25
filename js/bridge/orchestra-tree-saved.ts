// Whether a tree's commits past its base are already kept by a trunk (graph @nks/nks-dev, #11189):
// then removing the tree loses nothing. Read locally, never fetched; a Git refusal is "not kept".
import type { Git } from "./orchestra-tree-check.ts";
import type { RunTree } from "./orchestra-tree-types.ts";

const OID = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
/** The trunk refs a tree's commits may already live in. */
const TRUNKS = ["refs/remotes/origin/main", "refs/heads/main"];

/** HEAD is an ancestor of a trunk, or every path changed since merge-base (--no-renames) matches
 * trunk byte-for-byte (--literal-pathspecs, #15067). A rename whose old path still exists in trunk,
 * or a merge commit bringing an extra file absent from trunk, fails the diff and keeps the tree. */
async function squashedInTrunk(
  tree: RunTree,
  head: string,
  trunk: string,
  execute: Git,
): Promise<boolean> {
  const mb = await execute(tree.path, ["merge-base", trunk, head]);
  if (mb.code !== 0 || !OID.test(mb.out.trim())) return false;
  const base = mb.out.trim();
  const changed = await execute(tree.path, [
    "--literal-pathspecs",
    "diff",
    "--no-renames",
    "--ignore-submodules=none",
    "--name-only",
    "-z",
    base,
    head,
  ]);
  if (changed.code !== 0) return false;
  if (!changed.out) return false;
  if (!changed.out.endsWith("\0")) return false;
  const paths = changed.out.split("\0").filter(Boolean);
  if (!paths.length) return false;
  const same = await execute(tree.path, [
    "--literal-pathspecs",
    "diff",
    "--no-renames",
    "--ignore-submodules=none",
    "--quiet",
    trunk,
    head,
    "--",
    ...paths,
  ]);
  return same.code === 0;
}

export async function savedInTrunk(tree: RunTree, head: string, execute: Git): Promise<boolean> {
  for (const trunk of TRUNKS) {
    const found = await execute(tree.path, ["rev-parse", "--verify", "-q", `${trunk}^{commit}`]);
    if (found.code !== 0 || !OID.test(found.out.trim())) continue;
    const kept = await execute(tree.path, ["merge-base", "--is-ancestor", head, trunk]);
    if (kept.code === 0) return true;
    if (await squashedInTrunk(tree, head, trunk, execute)) return true;
  }
  return false;
}
