// What a client reader of doctor's summary collects (graph @nks/nks-dev, nodes #14823, #14824):
// places of the client's configuration, the delivery's parts found there, and the first file
// that did not read. Files only — no client command, no network, no write; a file's content never
// leaves this module, only its path and the kind of the part.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { BRIDGE_FILE, BRIDGE_NAME, BRIDGE_SKILL } from "../delivery/index.ts";
import { parseJsonc } from "../shared/jsonc.ts";
import { mcpEntryKind } from "../shared/mcp-entry.ts";
import { escapeRe } from "../shared/regex.ts";
import { sharedSkillRoot } from "../shared/skillroots.ts";

export type PartName = "bridge" | "hooks" | "skills";
export type PartKind =
  | "plugin"
  | "package"
  | "extension"
  | "plugin-file"
  | "profile"
  | "mcp"
  | "hooks-file"
  | "skills-dir";

export interface Part {
  part: PartName;
  kind: PartKind;
  path: string;
}
/** One configuration of the client: a second bridge doubles the first only in the same place. */
export interface Place {
  path: string;
  expects: PartName[];
  parts: Part[];
}
export interface Unread {
  path: string;
  /** `format` — read but not understood; else the error code of the read. */
  why: string;
}

export type Json = Record<string, unknown>;
export const isObject = (v: unknown): v is Json =>
  !!v && typeof v === "object" && !Array.isArray(v);

export class Reading {
  readonly places: Place[] = [];
  unread: Unread | null = null;

  place(path: string, expects: PartName[]): Place {
    const p: Place = { path, expects, parts: [] };
    this.places.push(p);
    return p;
  }

  fail(path: string, why: string): void {
    this.unread ??= { path, why };
  }

  /** The file's text; null — there is none, or it did not read and is noted. */
  text(path: string): string | null {
    try {
      return readFileSync(path, "utf8").replace(/^\uFEFF/, "");
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code ?? "";
      if (code !== "ENOENT" && code !== "ENOTDIR") this.fail(path, code || "format");
      return null;
    }
  }

  /** The object of a JSON or JSONC file; an empty file is an empty object, as clients leave it. */
  json(path: string): Json {
    const text = this.text(path);
    if (!text?.trim()) return {};
    try {
      const v = parseJsonc(text);
      if (isObject(v)) return v;
    } catch {
      /* the parser's message quotes the file: only the path is told */
    }
    this.fail(path, "format");
    return {};
  }

  /** A nested object of a file read; of another shape — the file is not understood. */
  object(from: Json, key: string, path: string): Json {
    const v = from[key];
    if (v === undefined || v === null) return {};
    if (isObject(v)) return v;
    this.fail(path, "format");
    return {};
  }

  /** Entries of the delivery's bridge in a map of MCP servers that are not switched off. */
  mcp(place: Place, servers: Json, path: string): void {
    for (const v of Object.values(servers)) if (ownEntry(v)) add(place, "mcp", path, "bridge");
  }
}

export function add(place: Place, kind: PartKind, path: string, ...parts: PartName[]): void {
  for (const part of parts) place.parts.push({ part, kind, path });
}

/** An entry that raises this delivery's bridge for the client itself: not a subagent's satellite. */
export function ownEntry(v: unknown): boolean {
  if (!isObject(v) || v.enabled === false || v.disabled === true) return false;
  return mcpEntryKind(v) === "bridge" && !JSON.stringify(v).includes("--satellite");
}

/** The bridge named in a text no parser here reads whole (TOML, YAML). */
export const BRIDGE_TEXT_RE = new RegExp(`${escapeRe(BRIDGE_NAME)}|\\b${escapeRe(BRIDGE_FILE)}`);

/** The first of the directories holding the delivery's skill set becomes the part. */
export function skillsIn(place: Place, ...roots: string[]): void {
  if (place.parts.some((p) => p.part === "skills")) return;
  const root = roots.find((r) => existsSync(join(r, BRIDGE_SKILL, "SKILL.md")));
  if (root) add(place, "skills-dir", root, "skills");
}
/** For a client that reads ~/.agents/skills itself. */
export const sharedSkills = (place: Place, ...roots: string[]): void =>
  skillsIn(place, sharedSkillRoot(), ...roots);
