// The one list of harness skill directories, for laying links and for clearing them (graph
// @nks/nks-dev, #14570, #13132). The content lies once in the shared root ~/.agents/skills;
// OpenCode, dsh and Codex read it there. `lay` — a harness that reads its own directory and has
// no delivery plugin: it gets a link. The rest carry the set by their plugin or package and are
// here because an earlier installer left links in them.
import { lstatSync, readdirSync, readlinkSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";

export interface HarnessRoot {
  /** The harness may not have made its own directory yet. */
  home: string;
  skills: string;
  lay: "antigravity" | "cursor" | "windsurf" | false;
}

export const sharedSkillRoot = (): string => join(homedir(), ".agents", "skills");

export function harnessRoots(): HarnessRoot[] {
  const at = (path: string, lay: HarnessRoot["lay"] = false): HarnessRoot => {
    const home = join(homedir(), ...path.split("/"));
    return { home, skills: join(home, "skills"), lay };
  };
  return [
    at(".gemini/config", "antigravity"),
    at(".cursor", "cursor"),
    at(".codeium/windsurf", "windsurf"),
    at(".claude"),
    at(".pi/agent"),
    at(".config/opencode"),
    at(".codex"),
    at(".gemini"),
  ];
}

export const safeSkillName = (name: string): boolean =>
  /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name);

/** Every component of dir below the home is a real directory: nothing is reached through a link. */
export function realDirectory(dir: string, allowMissing = false): boolean {
  let at = homedir();
  for (const part of dir.slice(at.length + 1).split(sep)) {
    at = join(at, part);
    try {
      const entry = lstatSync(at, { throwIfNoEntry: false });
      if (!entry) return allowMissing;
      if (!entry.isDirectory()) return false;
    } catch {
      return false;
    }
  }
  return true;
}

/** Whether path is a symlink to the skill directory dest, standing or already gone. */
export function linksTo(path: string, dest: string): boolean {
  try {
    if (!lstatSync(path).isSymbolicLink()) return false;
    if (resolve(dirname(path), readlinkSync(path)) === dest) return true;
    return realpathSync(path) === realpathSync(dest);
  } catch {
    return false; // unknown is not ours
  }
}

/** Symlinks in the harness directories that lead to the skill `name` of root. */
export const linksOf = (root: string, name: string): string[] =>
  harnessRoots()
    .filter((h) => realDirectory(h.skills))
    .map((h) => join(h.skills, name))
    .filter((path) => linksTo(path, join(root, name)));

/** Links in the harness directories to skills of root that are gone. */
export function danglingLinks(root: string): string[] {
  return harnessRoots()
    .filter((h) => realDirectory(h.skills))
    .flatMap((h) => {
      let names: string[] = [];
      try {
        names = readdirSync(h.skills).filter(safeSkillName);
      } catch {
        /* unreadable: nothing is told of it */
      }
      return names
        .filter((n) => !lstatSync(join(root, n), { throwIfNoEntry: false }))
        .map((n) => join(h.skills, n))
        .filter((path) => linksTo(path, join(root, path.slice(h.skills.length + 1))));
    });
}
