// Conservative identification of stale links left by the flat installer (#13132).
import { lstatSync, readdirSync, readlinkSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

export const safeRetiredName = (name: string): boolean =>
  /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name);

export function agentSkillRoots(): string[] {
  const home = homedir();
  return [
    ".claude/skills",
    ".pi/agent/skills",
    ".config/opencode/skills",
    ".codex/skills",
    ".gemini/skills",
  ].map((path) => join(home, path));
}

function safeRoot(root: string): boolean {
  const home = homedir();
  let at = home;
  for (const part of root.slice(home.length + 1).split("/")) {
    at = join(at, part);
    try {
      if (!lstatSync(at).isDirectory()) return false;
    } catch {
      return false;
    }
  }
  return true;
}

export function retiredLinks(root: string, names?: string[], danglingOnly = false): string[] {
  const found: string[] = [];
  for (const agent of agentSkillRoots()) {
    if (!safeRoot(agent)) continue;
    let candidates: string[];
    try {
      candidates = names ?? readdirSync(agent);
    } catch {
      continue;
    }
    for (const name of candidates) {
      if (!safeRetiredName(name)) continue;
      const path = join(agent, name);
      try {
        let absent = false;
        try {
          lstatSync(join(root, name));
        } catch (e) {
          absent = (e as NodeJS.ErrnoException).code === "ENOENT";
        }
        if (!lstatSync(path).isSymbolicLink() || (danglingOnly && !absent)) continue;
        const target = resolve(dirname(path), readlinkSync(path));
        let matches = target === join(root, name);
        if (!matches && !absent) {
          try {
            matches = realpathSync(path) === realpathSync(join(root, name));
          } catch {
            // An unreadable target is not evidence.
          }
        }
        if (matches) found.push(path);
      } catch {
        // Unknown is not ownership.
      }
    }
  }
  return found;
}

export const danglingRetired = (root: string): string[] => retiredLinks(root, undefined, true);
