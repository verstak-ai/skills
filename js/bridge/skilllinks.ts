// How the harnesses that do not read the shared root see a skill (#14570, @nks/nks-dev): a
// relative symlink, or a copy of the directory where a link cannot be made (Windows asks for a
// privilege). What stands under the name and is not ours stays.
import { lstatSync, mkdirSync, symlinkSync, unlinkSync } from "node:fs";
import { join, relative } from "node:path";

import { LINK_PROGRAMS, programStands } from "../cli/clientprograms.ts";
import { type SkillLink, type SkillRecord } from "../shared/skillledger.ts";
import { harnessRoots, linksOf, realDirectory } from "../shared/skillroots.ts";
import { treeOf } from "../shared/skilltree.ts";
import { stageCopy, swap } from "./skillstage.ts";

const isCopy = (l: SkillLink): boolean => l.kind === "copy" && !!l.tree;

/** Plan and apply agree even before a client's first launch (#14823). */
export const linkRoots = () =>
  harnessRoots().filter(
    (h) =>
      h.lay &&
      realDirectory(h.skills, true) &&
      (realDirectory(h.home) || programStands(LINK_PROGRAMS[h.lay])),
  );

/** Our links and copies of one skill after laying the missing ones; idempotent. */
export function layLinks(
  root: string,
  name: string,
  record: SkillRecord,
  stage: () => string,
  platform: string,
  roots: ReturnType<typeof linkRoots>,
) {
  const dest = join(root, name);
  let changed = false;
  const links = new Map<string, SkillLink>();
  for (const h of roots) {
    if (!realDirectory(h.skills, true)) continue;
    const path = join(h.skills, name);
    const known = record.links.find((l) => l.path === path && isCopy(l));
    const there = lstatSync(path, { throwIfNoEntry: false });
    if (there && treeOf(path) === record.tree) {
      // The very bytes of the skill: a copy laid before a break, recorded or not yet.
      links.set(path, { path, kind: "copy", tree: record.tree });
      continue;
    }
    if (there && !known) continue; // a link of ours is found below; anything else is not ours
    mkdirSync(h.skills, { recursive: true });
    if (!there && platform !== "win32") {
      try {
        symlinkSync(relative(h.skills, dest), path, "dir");
        changed = true;
        continue;
      } catch {
        /* a file system without links: a copy */
      }
    }
    const at = stage();
    if (swap(at, path, stageCopy(at, dest), [known?.tree])) {
      changed = true;
      links.set(path, { path, kind: "copy", tree: record.tree });
    }
  }
  for (const path of linksOf(root, name)) links.set(path, { path, kind: "link" });
  return { changed, links: [...links.values()].sort((a, b) => (a.path < b.path ? -1 : 1)) };
}

/** Take away a removed skill's links, found while it stood, and its copies still as laid. */
export function dropLinks(
  links: string[],
  record: SkillRecord | undefined,
  stage: () => string,
): void {
  for (const path of links) unlinkSync(path);
  for (const copy of record?.links.filter(isCopy) ?? [])
    swap(stage(), copy.path, null, [copy.tree]);
}
