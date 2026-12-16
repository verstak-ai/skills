// Remove only lock-owned, retired flat directories after a pinned catch-up (#13132).
import { randomBytes } from "node:crypto";
import {
  lstatSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import { retiredLinks, safeRetiredName } from "../shared/retiredskills.ts";
import { envOf } from "../shared/scope.ts";
import { lockPlaces } from "../shared/skilllock.ts";
import { matchesInstalledTree, ownedSkillEntry } from "../shared/skilltree.ts";
import { flatScope } from "./skillcatchup-guard.ts";
import { type SkillManifest } from "./skillcatchup-manifest.ts";

export function removeRetired(
  root: string,
  manifest: SkillManifest,
  allowed: () => void,
): string[] {
  const places = lockPlaces(root, envOf("XDG_STATE_HOME"));
  const path = places.find((p) => {
    try {
      lstatSync(p);
      return true;
    } catch {
      return false;
    }
  });
  if (!path) throw new Error("retired_lock_missing");
  const before = readFileSync(path, "utf8");
  const parsed = JSON.parse(before) as { skills?: Record<string, { source?: unknown }> };
  if (!parsed.skills || typeof parsed.skills !== "object" || Array.isArray(parsed.skills))
    throw new Error("retired_lock_invalid");
  flatScope(root);
  const rootReal = realpathSync(root);
  const candidates = Object.keys(parsed.skills)
    .sort()
    .flatMap((name) => {
      const entry = parsed.skills?.[name];
      if (!safeRetiredName(name) || !ownedSkillEntry(name, entry) || manifest.names.includes(name))
        return [];
      const dest = join(root, name);
      try {
        const stat = lstatSync(dest);
        if (
          !stat.isDirectory() ||
          realpathSync(dest) !== join(rootReal, name) ||
          !matchesInstalledTree(dest, entry)
        )
          return [];
        return [{ name, dest, dev: stat.dev, ino: stat.ino, links: retiredLinks(root, [name]) }];
      } catch {
        return [];
      }
    });
  if (!candidates.length) return [];
  const unchanged = (): void => {
    allowed();
    if (readFileSync(path, "utf8") !== before) throw new Error("retired_lock_changed");
    flatScope(root);
  };
  unchanged();
  for (const item of candidates) {
    if (!matchesInstalledTree(item.dest, parsed.skills[item.name]))
      throw new Error("retired_tree_changed");
    for (const link of item.links) {
      unchanged();
      if (retiredLinks(root, [item.name]).includes(link)) unlinkSync(link);
    }
    unchanged();
    const stat = lstatSync(item.dest);
    if (
      !stat.isDirectory() ||
      stat.dev !== item.dev ||
      stat.ino !== item.ino ||
      realpathSync(item.dest) !== join(rootReal, item.name)
    )
      throw new Error("retired_path_changed");
    if (!matchesInstalledTree(item.dest, parsed.skills[item.name]))
      throw new Error("retired_tree_changed");
    rmSync(item.dest, { recursive: true });
    delete parsed.skills[item.name];
  }
  const indent = /\n([ \t]+)"/.exec(before)?.[1];
  const text = JSON.stringify(parsed, null, indent) + (before.endsWith("\n") ? "\n" : "");
  const temp = `${path}.${randomBytes(8).toString("hex")}.tmp`;
  try {
    const mode = lstatSync(path).mode & 0o777;
    writeFileSync(temp, text, { flag: "wx", mode });
    unchanged();
    renameSync(temp, path);
  } finally {
    try {
      unlinkSync(temp);
    } catch {}
  }
  return candidates.map((item) => item.name);
}
