// File and git helpers for `prepare` (graph @nks/nks-dev, nodes #12877, #12884, #12885):
// writes the workspace binding (COVER.bindingFile or home registry), manages .git/info/exclude
// for stealth work repositories, and derives project titles without touching AGENTS.md or settings.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

import { COVER } from "../delivery/index.ts";
import {
  BINDING_FIELDS,
  bindingDataToMap,
  findBindingUpward,
  type FolderBindingData,
  readDirectBinding,
  renderBindingYaml,
  writeBindingFile,
} from "../shared/binding.ts";
import { readCover } from "../shared/cover.ts";
import { coverBlock, repeatedKeys, ritualsOf } from "../shared/coverblock.ts";
import { originRepository } from "../shared/covermigrate.ts";
import { canonFolder, writeRegistryBinding } from "../shared/folderreg.ts";
import { type Outcome } from "./preparehooks.ts";

export type PrepareMode = "repo" | "stealth" | "registry";

const git = (dir: string, ...args: string[]): string | null => {
  const r = spawnSync("git", ["-C", dir, ...args], { encoding: "utf8", windowsHide: true });
  return r.status === 0 ? r.stdout.trim() : null;
};

export function isExistingDir(dir: string): boolean {
  try {
    return statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

export const repoRoot = (dir: string): string | null => git(dir, "rev-parse", "--show-toplevel");
export const repositoryOf = (root: string): string | null => originRepository(root);

export function deriveFolderTitle(dir: string): string {
  for (const name of ["README.md", COVER.file]) {
    const file = join(dir, name);
    if (!existsSync(file)) continue;
    try {
      const head = /^#\s+(.+)$/m
        .exec(readFileSync(file, "utf8"))?.[1]
        ?.replace(/[`*_~]/g, "")
        .trim();
      if (head) return head.slice(0, 48);
    } catch {}
  }
  return basename(resolve(dir)) || "project";
}

export interface FolderGeometry {
  dir: string;
  gitTop: string | null;
  atGitRoot: boolean;
  repository: string | null;
  subpath?: string;
  parentGraph?: string;
  parentHolon?: string;
  parentRole?: string;
}

export function inspectGeometry(dir: string): FolderGeometry {
  const abs = canonFolder(dir);
  const rawGit = repoRoot(abs);
  const gitTop = rawGit ? canonFolder(rawGit) : null;
  const atGitRoot = gitTop !== null && gitTop === abs;
  const repository = gitTop ? repositoryOf(gitTop) : null;
  const up = dirname(abs);
  const parent = up !== abs ? findBindingUpward(up, { ...COVER, noMigrate: true }) : null;
  const within = parent && (!gitTop || canonFolder(parent.dir).startsWith(gitTop)) ? parent : null;
  // Always measure subpath from gitTop inside a git repo so nested subfolders never collide.
  const relFrom = !atGitRoot && gitTop ? gitTop : within ? canonFolder(within.dir) : null;
  const subpath = relFrom ? relative(relFrom, abs).split(sep).join("/") : undefined;
  return {
    dir: abs,
    gitTop,
    atGitRoot,
    repository,
    ...(subpath ? { subpath } : {}),
    ...(within?.data.graph ? { parentGraph: within.data.graph } : {}),
    ...(within?.data.holon ? { parentHolon: within.data.holon } : {}),
    ...(within?.data.agent_role ? { parentRole: within.data.agent_role } : {}),
  };
}

export function isGitExcluded(
  dir: string,
  gitTop: string,
  bindingFile = COVER.bindingFile,
): boolean {
  const common = git(dir, "rev-parse", "--git-common-dir") ?? git(dir, "rev-parse", "--git-dir");
  if (!common) return false;
  const excludePath = join(isAbsolute(common) ? common : resolve(dir, common), "info", "exclude");
  if (!existsSync(excludePath)) return false;
  const relDir = relative(canonFolder(gitTop), canonFolder(dir)).split(sep).join("/");
  const entry = relDir ? `/${relDir}/${bindingFile}` : `/${bindingFile}`;
  const lines = readFileSync(excludePath, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim());
  return lines.includes(entry) || lines.includes(bindingFile);
}

export function detectExistingMode(geom: FolderGeometry): PrepareMode {
  const prev = readDirectBinding(geom.dir, { ...COVER, noMigrate: true });
  if (prev?.source === "registry") return "registry";
  if (geom.gitTop && isGitExcluded(geom.dir, geom.gitTop, COVER.bindingFile)) return "stealth";
  return "repo";
}

export function ensureGitExclude(
  dir: string,
  gitTop: string,
  bindingFile = COVER.bindingFile,
): boolean {
  if (isGitExcluded(dir, gitTop, bindingFile)) return false;
  const common = git(dir, "rev-parse", "--git-common-dir") ?? git(dir, "rev-parse", "--git-dir");
  if (!common) return false;
  const infoDir = join(isAbsolute(common) ? common : resolve(dir, common), "info");
  const excludePath = join(infoDir, "exclude");
  const relDir = relative(canonFolder(gitTop), canonFolder(dir)).split(sep).join("/");
  const entry = relDir ? `/${relDir}/${bindingFile}` : `/${bindingFile}`;
  mkdirSync(infoDir, { recursive: true });
  const existing = existsSync(excludePath) ? readFileSync(excludePath, "utf8") : "";
  writeFileSync(
    excludePath,
    `${existing}${existing && !existing.endsWith("\n") ? "\n" : ""}${entry}\n`,
  );
  return true;
}

export function mergeBinding(
  dir: string,
  given: FolderBindingData,
  mode: PrepareMode = "repo",
  allowUnsupportedContract = false,
): FolderBindingData {
  const cover =
    mode === "registry"
      ? { ...COVER, noMigrate: true }
      : { ...COVER, allowLinkedWorktree: true, allowUnsupportedContract };
  let prev = readDirectBinding(dir, cover)?.data ?? {};
  if (!prev.graph && !prev.agent_role) {
    let brokenBlock = false;
    try {
      const text = readFileSync(join(dir, COVER.file), "utf8");
      brokenBlock = !!coverBlock(text, COVER.root) || repeatedKeys(text).length > 0;
    } catch {}
    if (!brokenBlock) {
      const legacy = readCover(dir, { ...COVER, noMigrate: true });
      if (legacy && "realm" in legacy) {
        prev = { ...prev, graph: legacy.realm, agent_role: legacy.karta };
      }
    }
  }
  const merged: FolderBindingData = {};
  for (const k of BINDING_FIELDS) {
    const val = given[k] ?? prev[k];
    if (val !== undefined && (k === "rituals" || val !== "")) merged[k] = String(val);
  }
  return merged;
}

export function persistBinding(
  geom: FolderGeometry,
  data: FolderBindingData,
  mode: PrepareMode,
  out: Outcome,
): void {
  const label = mode === "registry" ? COVER.registryFile : COVER.bindingFile;
  const prev = readDirectBinding(
    geom.dir,
    mode === "registry" ? { ...COVER, noMigrate: true } : COVER,
  );
  const nextText = renderBindingYaml(data);
  if (mode === "registry") {
    const existingFile = join(geom.dir, COVER.bindingFile);
    const hadShadowFile = existsSync(existingFile);
    if (hadShadowFile) {
      try {
        unlinkSync(existingFile);
      } catch {}
    }
    if (!hadShadowFile && prev?.source === "registry" && renderBindingYaml(prev.data) === nextText)
      out.kept.push(label);
    else {
      writeRegistryBinding(geom.dir, data);
      out.done.push(label);
    }
  } else {
    const file = join(geom.dir, COVER.bindingFile);
    if (existsSync(file) && readFileSync(file, "utf8") === nextText)
      out.kept.push(COVER.bindingFile);
    else {
      writeBindingFile(geom.dir, data, COVER.bindingFile);
      out.done.push(COVER.bindingFile);
    }
    if (mode === "stealth" && geom.gitTop)
      ensureGitExclude(geom.dir, geom.gitTop, COVER.bindingFile);
  }
  for (const k of ["graph", "holon", "agent_role"] as const)
    if (!data[k]) out.left.push(`cover.${k}`);
  const { unknown } = ritualsOf(bindingDataToMap(data));
  if (unknown.length) {
    out.left.push("cover.rituals");
    out.rituals = unknown;
  }
}
