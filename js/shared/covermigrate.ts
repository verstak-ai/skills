// Invisible one-way translation of the legacy YAML front matter cover into the
// dedicated binding file (graph @nks/nks-dev, nodes #12884, #12888). Runs only when
// the binding file is absent and outside linked git worktrees; uses atomic exclusive
// creation (`wx`), refuses non-flat or unknown nested structures so zero data is lost,
// and modifies the markdown file in place to preserve its inode and symlinks (CLAUDE.md).
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { CONTRACT_SUPPORT } from "../delivery/contract.ts";
import { COVER } from "../delivery/patterns/cover.ts";
import { CHILD, coverBlock, fences, repeatedKeys, TOP, unquote } from "./coverblock.ts";
import { type FolderBindingData, recordCoverMigrationNotice } from "./folderreg.ts";

export interface MigratableKeys {
  readonly bindingFile?: string;
  readonly noMigrate?: boolean;
  readonly allowLinkedWorktree?: boolean;
  readonly allowUnsupportedContract?: boolean;
  readonly file: string;
  readonly root: string;
  readonly forms: Readonly<
    Record<
      string,
      {
        readonly graph: string;
        readonly graphJoins?: readonly string[];
        readonly role: string;
        readonly roleQuotes: readonly [string, string];
        readonly stamp: RegExp;
      }
    >
  >;
  readonly stampShape: RegExp;
}

const GRAPH_RE = /^(?:r\d+|@[\w.-]+\/[\w.-]*\w)$/;
const SAFE_LEGACY_KEYS = new Set([
  "graph",
  "holon",
  "agent_role",
  "contract",
  "stamp",
  "rituals",
  "repository",
  "subpath",
]);

export function yamlScalar(v: string | number): string {
  const s = String(v);
  if (s === "") return "''";
  return /^[A-Za-z0-9_][\w/.-]*$/.test(s) ? s : `'${s.replace(/'/g, "''")}'`;
}

export const BINDING_FIELDS = [
  "graph",
  "repository",
  "subpath",
  "holon",
  "agent_role",
  "rituals",
] as const;

export function renderBindingYaml(data: FolderBindingData): string {
  const lines = BINDING_FIELDS.filter((k) =>
    k === "rituals" ? data.rituals !== undefined : data[k] !== undefined && data[k] !== "",
  ).map((k) => `${k}: ${yamlScalar(data[k] as string)}`);
  if (data.experimental) lines.push(`experimental: ${yamlScalar(data.experimental)}`);
  return `${lines.join("\n")}\n`;
}

/** origin as host/owner/repo, without scheme, user, port or ".git"; none — null. */
export function originRepository(dir: string): string | null {
  const r = spawnSync("git", ["-C", dir, "remote", "get-url", "origin"], {
    encoding: "utf8",
    windowsHide: true,
  });
  if (r.status !== 0) return null;
  const url = r.stdout.trim();
  if (!url) return null;
  const scp = /^(?:[^/:]+@)?([^/:]+):(?![/])(.+)$/.exec(url);
  const path = scp
    ? `${scp[1]}/${scp[2]}`
    : url
        .replace(/^[a-z][\w+.-]*:\/\//i, "")
        .replace(/^[^/@]+@/, "")
        .replace(/:\d+\//, "/");
  return path.replace(/\.git$/, "").replace(/\/+$/, "") || null;
}

function isLinkedWorktree(dir: string): boolean {
  try {
    return lstatSync(join(dir, ".git")).isFile();
  } catch {
    return false;
  }
}

/** Verify every raw indented line under `root:` is a known flat scalar key (no lists/objects). */
function hasOnlySafeFlatChildren(text: string, root: string): boolean {
  const f = fences(text);
  if (!f) return false;
  const inner = f.lines.slice(1, f.end);
  const seen = new Set<string>();
  for (let i = 0; i < inner.length; i++) {
    const top = TOP.exec(inner[i] as string);
    if (!top || unquote(top[1] as string) !== root) continue;
    if (top[2] && !/^#/.test(top[2].trim())) return false;
    while (i + 1 < inner.length) {
      const next = inner[i + 1] as string;
      if (/^\s*(?:#|$)/.test(next)) {
        if (/^\s*$/.test(next) && !CHILD.test(inner[i + 2] ?? "")) break;
        i++;
        continue;
      }
      if (!/^\s/.test(next)) break;
      const m = CHILD.exec(next);
      if (!m) return false;
      const key = unquote(m[1] as string);
      const rawVal = (m[2] ?? "").trim();
      if (!SAFE_LEGACY_KEYS.has(key) || seen.has(key) || /^[[\]{}|>-]/.test(rawVal)) return false;
      seen.add(key);
      i++;
    }
  }
  return seen.size > 0;
}

function stripBlock(text: string, root: string): string {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const bom = text.startsWith("\uFEFF") ? "\uFEFF" : "";
  const f = fences(text);
  if (!f) return text;
  const inner = f.lines.slice(1, f.end);
  const kept: string[] = [];
  for (let i = 0; i < inner.length; i++) {
    const line = inner[i] as string;
    const top = TOP.exec(line);
    if (top && unquote(top[1] as string) === root) {
      while (i + 1 < inner.length && /^(\s+\S|\s*$)/.test(inner[i + 1] as string)) {
        if (/^\s*$/.test(inner[i + 1] as string) && !CHILD.test(inner[i + 2] ?? "")) break;
        i++;
      }
      continue;
    }
    kept.push(line);
  }
  const hasContent = kept.some((l) => !/^\s*(?:#|$)/.test(l));
  const tail = f.lines.slice(f.end + 1);
  if (!hasContent) {
    while (tail.length > 0 && tail[0]?.trim() === "") tail.shift();
    return bom + tail.join(eol);
  }
  return bom + ["---", ...kept, "---", ...tail].join(eol);
}

/** Migrate legacy YAML cover block in dir into bindingFile in place; true when migrated. */
export function migrateLegacyCover(
  dir: string,
  cover: MigratableKeys = COVER,
  authDir?: string,
): boolean {
  if (
    !cover.bindingFile ||
    cover.noMigrate ||
    (!cover.allowLinkedWorktree && isLinkedWorktree(dir))
  )
    return false;
  const target = join(dir, cover.bindingFile);
  if (existsSync(target)) return false;
  const agentsPath = join(dir, cover.file);
  let text: string;
  try {
    text = readFileSync(agentsPath, "utf8");
  } catch {
    return false;
  }
  if (!hasOnlySafeFlatChildren(text, cover.root) || repeatedKeys(text).length > 0) return false;
  const block = coverBlock(text, cover.root);
  if (!block) return false;

  const contractRaw = block.get("contract")?.trim();
  if (
    !cover.allowUnsupportedContract &&
    contractRaw &&
    /^\d+$/.test(contractRaw) &&
    Number(contractRaw) < CONTRACT_SUPPORT.minimum
  ) {
    return false;
  }
  const graph = block.get("graph")?.trim();
  const holon = block.get("holon")?.trim();
  const role = block.get("agent_role")?.trim();
  const rituals = block.get("rituals");
  if (!graph || !GRAPH_RE.test(graph)) return false;
  if (holon && !/^\d+$/.test(holon)) return false;
  if (role && !/^\d+$/.test(role)) return false;
  const data: FolderBindingData = {
    graph,
    ...(holon ? { holon } : {}),
    ...(role ? { agent_role: role } : {}),
    ...(rituals !== undefined ? { rituals } : {}),
  };
  const repository = existsSync(join(dir, ".git")) ? originRepository(dir) : null;
  if (repository && !data.repository) data.repository = repository;
  const boundSet = new Set<string>(BINDING_FIELDS);
  const dropped = [...block.keys()].filter((k) => !boundSet.has(k));
  try {
    writeFileSync(target, renderBindingYaml(data), { flag: "wx" });
  } catch {
    return false;
  }
  try {
    writeFileSync(agentsPath, stripBlock(text, cover.root));
    try {
      recordCoverMigrationNotice(dir, dropped, authDir);
    } catch {}
    return true;
  } catch {
    try {
      unlinkSync(target);
    } catch {}
    return false;
  }
}
