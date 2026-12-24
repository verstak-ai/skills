// The steps of `uninstall` (#14570, @nks/nks-dev): one thing taken away at a time, under the home
// writer's lock, and told; bytes the person changed stay.
import { existsSync, readdirSync, realpathSync, rmdirSync, rmSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, sep } from "node:path";

import { errorMessage } from "../bridge/errors.ts";
import { opencodePluginPath } from "../bridge/homelay.ts";
import { asWriter, keptFiles, record } from "../bridge/homewriter.ts";
import { removeSkills } from "../bridge/skilllay.ts";
import { setupPathOf } from "../bridge/update.ts";
import { homeBridgePath } from "../shared/home.ts";
import { homeLedgerPath, type PathEdit } from "../shared/homeledger.ts";
import { skillLedgerPath } from "../shared/skillledger.ts";
import { sharedSkillRoot } from "../shared/skillroots.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { iw, type Reporter } from "./installsay.ts";
import { dropBlock } from "./shellpath.ts";
import { shimFiles } from "./shim.ts";
import { dropDir, powershell, readUserPath, type RunScript, writeUserPath } from "./winpath.ts";

export type Outcome = "removed" | "edited" | "absent";

/** Takes one thing away and tells of it; false — it could not. */
export async function take(
  say: Reporter,
  part: string,
  path: string,
  how: () => Outcome,
): Promise<boolean> {
  try {
    const got = await asWriter(how);
    if (got === "absent") return true;
    say.event("step", `${part}.${got}`, { path });
    say.words(got === "removed" ? iw().removed(path) : iw().edited(path));
    return true;
  } catch (e) {
    say.event("step", `${part}.failed`, { path, needs: "person" });
    say.words(iw().notRemoved(path, errorMessage(e)));
    return false;
  }
}

export function dropPathEdit(edit: PathEdit, run: RunScript = powershell): Outcome {
  let got: Outcome = "absent";
  if (edit.kind === "shell") got = dropBlock(edit, (file) => rmSync(file));
  else {
    const now = readUserPath(run);
    const next = now && dropDir(now, edit.dir);
    if (now && next !== now) {
      writeUserPath(now, next?.value || !edit.made ? next : null, run);
      got = "removed";
    }
  }
  const key = JSON.stringify(edit);
  record((l) => void (l.path = l.path.filter((e) => JSON.stringify(e) !== key)));
  return got;
}

export async function takeSkills(
  say: Reporter,
  namedBefore: readonly string[] = [],
): Promise<boolean> {
  try {
    const { root, removed, edited, stranded } = await removeSkills();
    if (removed.length) {
      say.event("step", "skills.removed", { path: root });
      say.words(iw().removed(`${root} — ${removed.join(", ")}`));
    }
    // A skill an earlier run left as the person's was named before, with the kept files: once a run.
    const left = edited
      .filter((n) => !namedBefore.includes(join(root, n)))
      .map((n) => join(root, n));
    for (const path of [...left, ...stranded.map((s) => s.path)]) {
      say.event("step", "skills.edited", { path });
      say.words(iw().edited(path));
    }
    return true;
  } catch (e) {
    say.event("step", "skills.failed", { path: skillLedgerPath(), needs: "person" });
    say.words(iw().notRemoved(skillLedgerPath(), errorMessage(e)));
    return false;
  }
}

/** The files left as the person's by earlier runs: named by this one too. */
export async function nameKept(say: Reporter): Promise<string[]> {
  const kept = await asWriter(keptFiles);
  for (const path of kept) {
    say.event("step", `${partOf(path)}.edited`, { path });
    say.words(iw().edited(path));
  }
  return kept;
}

export function partOf(path: string): string {
  if (path === homeBridgePath()) return "bridge";
  if (path === opencodePluginPath()) return "opencode";
  if (path === setupPathOf(authDirFromEnv())) return "setup";
  if (shimFiles(process.platform).some((f) => f.path === path)) return "command";
  if (dirname(path) === sharedSkillRoot()) return "skills";
  return /[\\/]agents[\\/]/.test(path) ? "roles" : "path"; // the fish file is the rest
}

/** Where a file lies, whatever links its directory is reached by; the file's own link is not followed. */
const placeOf = (path: string): string => join(realpathSync(dirname(path)), basename(path));

/** Take away everything below dir but the files that stay; a directory goes only once it is empty. */
function sweep(dir: string, stay: ReadonlySet<string>): void {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, e.name);
    if (stay.has(path)) continue;
    if (!e.isDirectory()) rmSync(path, { force: true });
    else {
      sweep(path, stay);
      if (!readdirSync(path).length) rmdirSync(path);
    }
  }
}

/**
 * The sign-in and the state: everything of the home but what is the person's — a bridge file that
 * still stands, the files left as theirs, at any depth — and the record that says so.
 */
export function purgeHome(): Outcome {
  const kept = keptFiles();
  const bridge = homeBridgePath();
  const stay = [bridge, ...kept, ...(kept.length ? [homeLedgerPath()] : [])];
  sweep(
    realpathSync(dirname(bridge)),
    new Set(stay.filter((p) => existsSync(dirname(p))).map(placeOf)),
  );
  return "removed";
}

/** A directory that is not the home and not in it: --purge does not sweep it. */
export function outsideHome(dir: string): boolean {
  const home = dirname(homeBridgePath());
  if (!existsSync(dir) || !existsSync(home)) return existsSync(dir);
  const way = relative(realpathSync(home), realpathSync(dir));
  return way === ".." || way.startsWith(`..${sep}`) || isAbsolute(way);
}

/** Directories nothing is left in; `levels` — how many up. */
export function emptyDirs(dir: string, levels: number): void {
  try {
    for (let at = dir; levels > 0; levels--, at = dirname(at)) rmdirSync(at);
  } catch {
    /* something of the person's is there, or nothing was */
  }
}
