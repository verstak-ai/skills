// Which source each skill of a root came from (graph nks-dev: #6226, #14570). A root is shared by
// every set installed into it, and this is what tells them apart: the delivery's own record first
// (skillledger.ts), then, as a legacy, the lock an earlier installer (`skills` 1.7.1 and later)
// keeps — for the global root ~/.agents/skills in $XDG_STATE_HOME/skills/.skill-lock.json when
// that is set, else beside the root; for a project's <dir>/.agents/skills in <dir>/skills-lock.json.
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

import { SKILL_SET } from "../delivery/index.ts";
import { skillLedger } from "./skillledger.ts";
import { sharedSkillRoot } from "./skillroots.ts";

export type SkillLock = Record<string, { source?: unknown; skillFolderHash?: unknown } | undefined>;

const canon = (p: string): string => {
  try {
    return realpathSync(p);
  } catch {
    return resolve(p);
  }
};

/** Where another installer's lock of root may lie, the first that exists speaking for it. */
export function lockPlaces(root: string, stateHome = process.env.XDG_STATE_HOME): string[] {
  const places: string[] = [];
  if (stateHome && canon(root) === canon(sharedSkillRoot()))
    places.push(join(stateHome, "skills", ".skill-lock.json"));
  places.push(join(dirname(root), ".skill-lock.json"));
  if (basename(root) === "skills" && basename(dirname(root)) === ".agents")
    places.push(join(dirname(dirname(root)), "skills-lock.json"));
  return places;
}

/** Our own record's skills of root in the lock's shape; none — null. */
function recorded(root: string): SkillLock | null {
  const at = canon(root);
  const own = Object.entries(skillLedger()?.skills ?? {}).filter(
    ([, r]) => canon(dirname(r.path)) === at,
  );
  if (!own.length) return null;
  return Object.fromEntries(
    own.map(([name, r]) => [name, { source: SKILL_SET, skillFolderHash: r.tree }]),
  );
}

/** Whether anything names the sources of root — readable or not. */
export const hasSkillLock = (root: string, stateHome = process.env.XDG_STATE_HOME): boolean =>
  lockPlaces(root, stateHome).some((p) => existsSync(p)) || !!recorded(root);

/** The skills of root by source; nothing names them, or only a lock that does not parse — null. */
export function skillLock(root: string, stateHome = process.env.XDG_STATE_HOME): SkillLock | null {
  const own = recorded(root);
  const place = lockPlaces(root, stateHome).find((p) => existsSync(p));
  if (!place) return own;
  try {
    const lock = JSON.parse(readFileSync(place, "utf8")) as { skills?: SkillLock };
    return { ...lock.skills, ...own };
  } catch {
    return own;
  }
}
