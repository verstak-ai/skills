// Replacing one skill directory (#14570, @nks/nks-dev): the new tree is written whole beside
// the shared root and checked against the release's tree hash, then two renames put it in
// place. What stood there is judged once more after it was moved away, so an edit made at the
// last moment comes back untouched. A break leaves the stage; the next writer clears it
// (skillpark.ts).
import { randomBytes } from "node:crypto";
import { cpSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { treeOf } from "../shared/skilltree.ts";
import { type SkillManifest } from "./skillcatchup-manifest.ts";
import { discard, park, putBack, stands } from "./skillpark.ts";

/** Write the release's files of a skill into the stage; the tree must be the release's. */
export function stageSkill(
  stage: string,
  name: string,
  manifest: SkillManifest,
  bytes: ReadonlyMap<string, Buffer>,
): string {
  const at = join(stage, "new");
  for (const path of filesOf(manifest, name)) {
    const body = bytes.get(path);
    if (!body) throw new Error(`file_missing: ${path}`);
    const file = join(at, ...path.split("/"));
    mkdirSync(dirname(file), { recursive: true });
    const mode = manifest.executable.includes(path) ? 0o755 : 0o644;
    writeFileSync(file, body, { mode, flush: true });
  }
  const dir = join(at, name);
  if (treeOf(dir) !== manifest.hashes[name]) throw new Error(`staged_tree_mismatch: ${name}`);
  return dir;
}

export const filesOf = (manifest: SkillManifest, name: string): string[] =>
  Object.keys(manifest.files).filter((p) => p.startsWith(`${name}/`));

/** A copy of a standing skill for a harness that cannot take a link. */
export function stageCopy(stage: string, from: string): string {
  const to = join(stage, `copy-${randomBytes(6).toString("hex")}`);
  cpSync(from, to, { recursive: true });
  return to;
}

/**
 * Put `fresh` (null — nothing: a removal) where `dest` stands. `ours` — the trees that may be
 * taken away; false — other bytes stood there, and they stand there still.
 */
export function swap(
  stage: string,
  dest: string,
  fresh: string | null,
  ours: (string | undefined)[],
): boolean {
  const known = ours.filter((t): t is string => !!t);
  const old = stands(dest) ? park(stage, dest, known) : null;
  if (old && !known.includes(treeOf(old) ?? "")) {
    putBack(old, dest); // not returned — it stays parked, and the clearing of the stage names it
    return false;
  }
  try {
    if (fresh) renameSync(fresh, dest);
  } catch (e) {
    if (old) putBack(old, dest);
    throw e;
  }
  if (old) discard(stage, old);
  return true;
}
