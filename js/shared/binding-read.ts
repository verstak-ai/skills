// Read-only lookup of the workspace binding file (COVER.bindingFile) or its home-registry
// entry (shared/folderreg.ts), free of on-disk legacy cover migration so thin hook bundles
// stay small and never rewrite project files (graph @nks/nks-dev, nodes #12877, #12885).
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";

import { COVER } from "../delivery/patterns/cover.ts";
import { coverBlock, unquote } from "./coverblock.ts";
import { type FolderBindingData, readRegistryBinding } from "./folderreg.ts";

export type { FolderBindingData } from "./folderreg.ts";

export interface ReadBindingKeys {
  readonly bindingFile?: string;
  readonly root: string;
}

export interface ResolvedBinding {
  dir: string;
  source: "file" | "registry";
  data: FolderBindingData;
  /** Relative POSIX path from dir to the queried folder when inherited from an ancestor. */
  inheritedSubpath?: string;
}

export type BindingFinder<K extends ReadBindingKeys = ReadBindingKeys> = (
  dir: string,
  cover: K,
  authDir?: string,
  ceiling?: string | null,
) => ResolvedBinding | null;

const PAIR_RE = /^\s*('(?:[^']|'')*'|"(?:[^"\\]|\\.)*"|[^\s'"#][^:]*?)\s*:(?:\s+(.*))?$/;

const stripComment = (v: string): string =>
  unquote(
    /^['"]/.test(v.trim())
      ? v.trim().replace(/^('(?:[^']|'')*'|"(?:[^"\\]|\\.)*")\s+#.*$/, "$1")
      : v.replace(/\s+#.*$/, ""),
  );

export function parseBindingYaml(text: string, rootKey: string = COVER.root): Map<string, string> {
  const block = coverBlock(`---\n${text.replace(/^---\r?\n|\r?\n---\s*$/g, "")}\n---`, rootKey);
  if (block && block.size > 0) return block;
  const map = new Map<string, string>();
  for (const line of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t === "---" || t.startsWith("#") || /^\s/.test(line)) continue;
    const m = PAIR_RE.exec(line);
    if (!m) continue;
    const key = unquote(m[1] as string);
    if (key) map.set(key, stripComment(m[2] ?? ""));
  }
  return map;
}

export function mapToBindingData(map: Map<string, string>): FolderBindingData {
  const out: FolderBindingData = {};
  for (const k of [
    "graph",
    "repository",
    "subpath",
    "holon",
    "agent_role",
    "experimental",
  ] as const) {
    const v = map.get(k)?.trim();
    if (v) out[k] = v;
  }
  const rituals = map.get("rituals");
  if (rituals !== undefined) out.rituals = rituals;
  return out;
}

export function bindingDataToMap(data: FolderBindingData): Map<string, string> {
  const map = new Map<string, string>();
  for (const k of [
    "graph",
    "repository",
    "subpath",
    "holon",
    "agent_role",
    "rituals",
    "experimental",
  ] as const) {
    if (data[k] !== undefined) map.set(k, data[k] as string);
  }
  return map;
}

/** Direct read-only binding of dir itself without migrating legacy covers. */
export function readDirectBindingOnly(
  dir: string,
  cover: ReadBindingKeys = COVER,
  authDir?: string,
): { source: "file" | "registry"; data: FolderBindingData; raw?: Map<string, string> } | null {
  if (!cover.bindingFile) return null;
  const file = join(dir, cover.bindingFile);
  if (existsSync(file)) {
    try {
      const raw = parseBindingYaml(readFileSync(file, "utf8"), cover.root);
      return { source: "file", data: mapToBindingData(raw), raw };
    } catch {
      return { source: "file", data: {} };
    }
  }
  const reg = readRegistryBinding(dir, authDir);
  return reg ? { source: "registry", data: reg, raw: bindingDataToMap(reg) } : null;
}

/** Read-only upward binding search (stopping before $HOME when outside git). */
export function findBindingUpwardOnly(
  dir: string,
  cover: ReadBindingKeys = COVER,
  authDir?: string,
  ceiling?: string | null,
  beforeStep?: (at: string, canMigrate: boolean) => void,
): ResolvedBinding | null {
  if (!cover.bindingFile) return null;
  const start = resolve(dir);
  const stop = ceiling ? resolve(ceiling) : null;
  const home = resolve(homedir());
  let at = start;
  for (;;) {
    if (!stop && at !== start && (at === home || at === dirname(at))) return null;
    beforeStep?.(at, Boolean(stop || at === start));
    const hit = readDirectBindingOnly(at, cover, authDir);
    if (hit) {
      const rel = at === start ? "" : relative(at, start).split(sep).join("/");
      return {
        dir: at,
        source: hit.source,
        data: hit.data,
        ...(rel ? { inheritedSubpath: rel } : {}),
      };
    }
    if (stop && at === stop) return null;
    const up = dirname(at);
    if (up === at) return null;
    at = up;
  }
}
