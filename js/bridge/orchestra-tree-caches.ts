// Reproducible caches may go before an ended tree's content is judged (graph @nks/nks-dev, #11189).
import { lstatSync, readdirSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";

import { directory, type Git, git } from "./orchestra-tree-check.ts";
import type { RunTree } from "./orchestra-tree-types.ts";

export const REPRODUCIBLE_BUILD_DIRS = [
  "target",
  "node_modules",
  ".next",
  "dist",
  ".turbo",
  ".mastra",
  ".parcel-cache",
  ".vite",
] as const;

const hasNestedGit = (dir: string): boolean => {
  try {
    lstatSync(join(dir, ".git"));
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException)?.code !== "ENOENT";
  }
};

const touchesPrefix = (paths: readonly string[], relLower: string): boolean =>
  paths.some((p) => p === relLower || p.startsWith(`${relLower}/`));

function porcelainPathsLower(zOut: string): string[] {
  const out: string[] = [];
  const tokens = zOut.split("\0");
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.length < 4) continue;
    const xy = tok.slice(0, 2);
    out.push(tok.slice(3).toLowerCase());
    if ((xy[0] === "R" || xy[0] === "C" || xy[1] === "R" || xy[1] === "C") && i + 1 < tokens.length)
      out.push(tokens[++i].toLowerCase());
  }
  return out;
}

/** Only ignored, entirely untracked canonical directories at depth 1–2 are disposable. */
export async function evictReproducibleBuildCaches(
  tree: RunTree,
  current: () => boolean,
  execute: Git = git,
): Promise<void> {
  const names: ReadonlySet<string> = new Set(REPRODUCIBLE_BUILD_DIRS);
  let top: string[];
  try {
    top = readdirSync(tree.path);
  } catch {
    return;
  }
  const candidates: [string, string][] = [];
  for (const entry of top) {
    if (!current()) return;
    const abs = join(tree.path, entry);
    if (names.has(entry)) {
      candidates.push([entry, abs]);
      continue;
    }
    if (entry.startsWith(".") || entry.startsWith(":") || !directory(abs) || hasNestedGit(abs))
      continue;
    // Never descend into an already-ignored user directory (e.g. backups/, scratch/), fail-closed on git error.
    if ((await execute(tree.path, ["check-ignore", "-q", "--", entry])).code !== 1) continue;
    let children: string[];
    try {
      children = readdirSync(abs);
    } catch {
      continue;
    }
    for (const child of children)
      if (names.has(child)) candidates.push([`${entry}/${child}`, join(abs, child)]);
  }
  if (!candidates.length || !current()) return;
  const tracked = await execute(tree.path, ["ls-files", "-z"]);
  if (tracked.code !== 0) return;
  const status = await execute(tree.path, [
    "status",
    "--porcelain=v1",
    "-z",
    "--untracked-files=all",
  ]);
  if (status.code !== 0) return;
  const trackedLower = tracked.out
    .split("\0")
    .filter(Boolean)
    .map((p) => p.toLowerCase());
  const statusLower = porcelainPathsLower(status.out);
  for (const [rel, abs] of candidates) {
    if (!current()) return;
    if (!directory(abs) || hasNestedGit(abs)) continue;
    const relLower = rel.toLowerCase();
    if (touchesPrefix(trackedLower, relLower) || touchesPrefix(statusLower, relLower)) continue;
    if ((await execute(tree.path, ["check-ignore", "-q", "--", rel])).code !== 0) continue;
    if (!current()) return;
    try {
      await rm(abs, { recursive: true, force: true });
    } catch {
      /* treeContent judges whatever remains on disk */
    }
  }
}
