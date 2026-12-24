// pi and dsh for doctor's summary of clients (graph @nks/nks-dev, node #14823): the delivery comes
// to pi as a package or a lone extension file, to dsh as entries of a profile's patch layer.
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

import { DSH_PLUGIN, PI_EXTENSION_FILE, SKILL_SET } from "../delivery/index.ts";
import { escapeRe } from "../shared/regex.ts";
import {
  add,
  BRIDGE_TEXT_RE,
  isObject,
  type Reading,
  sharedSkills,
  skillsIn,
} from "./clientreading.ts";

const SET_RE = new RegExp(`github\\.com[/:]${escapeRe(SKILL_SET)}(?:\\.git)?(?:[@#].*)?$`);
const none = (v: unknown): boolean => Array.isArray(v) && !v.length;

/** pi: the package in settings.json, its checkout under git/, a lone file in extensions/. */
export function readPi(r: Reading): void {
  const dir = process.env.PI_CODING_AGENT_DIR?.trim() || join(homedir(), ".pi", "agent");
  const place = r.place(dir, ["bridge", "hooks", "skills"]);
  const file = join(dir, "settings.json");
  const { packages } = r.json(file);
  if (packages !== undefined && !Array.isArray(packages)) r.fail(file, "format");
  for (const p of Array.isArray(packages) ? (packages as unknown[]) : []) {
    const source = isObject(p) ? p.source : p;
    if (typeof source !== "string") continue;
    const root = SET_RE.test(source)
      ? join(dir, "git", "github.com", ...SKILL_SET.split("/"))
      : resolve(dir, source.replace(/^~(?=[\\/])/, homedir()));
    const extension = join(root, "extensions", PI_EXTENSION_FILE);
    if (!existsSync(extension)) continue;
    if (!isObject(p) || !none(p.extensions)) add(place, "package", extension, "bridge", "hooks");
    if (!isObject(p) || !none(p.skills)) skillsIn(place, join(root, "skills"));
  }
  const lone = join(dir, "extensions", PI_EXTENSION_FILE);
  if (existsSync(lone)) add(place, "extension", lone, "bridge", "hooks");
  sharedSkills(place, join(dir, "skills"));
}

function profiles(home: string): string[] {
  try {
    return readdirSync(join(home, "profiles"))
      .map((n) => join(home, "profiles", n))
      .filter((d) => existsSync(join(d, "cordis.yml")));
  } catch {
    return [];
  }
}

/** The entries of a patch layer as blocks of text: YAML with `!!js` tags, no parser here reads it. */
const entries = (yaml: string): string[] =>
  yaml
    .split(/\r?\n/)
    .filter((l) => !/^\s*#/.test(l))
    .join("\n")
    .split(/^\s*-\s+(?=\{?\s*["']?(?:id|name|insert)\b)/m)
    .filter((b) => !/\bdisabled:\s*true\b/.test(b));

/** dsh: each profile of $DSH_HOME is a place of its own; the plugin carries the hooks. */
export function readDsh(r: Reading): void {
  const home = process.env.DSH_HOME?.trim() || join(homedir(), ".dsh");
  const found = profiles(home);
  for (const dir of found.length ? found : [home]) {
    const place = r.place(dir, ["bridge", "hooks", "skills"]);
    const patch = join(dir, "cordis.patch.yml");
    const blocks = entries(r.text(patch) ?? "");
    for (const b of blocks)
      if (b.includes("dsh-mcp-client") && BRIDGE_TEXT_RE.test(b))
        add(place, "profile", patch, "bridge");
    const manifest = join(dir, "package.json");
    const profile = r.object(r.object(r.json(manifest), "dsh", manifest), "profile", manifest);
    const bundled = Array.isArray(profile.bundles) && profile.bundles.includes(DSH_PLUGIN);
    if (bundled) add(place, "plugin", manifest, "hooks");
    else if (blocks.some((b) => b.includes(DSH_PLUGIN))) add(place, "plugin", patch, "hooks");
    sharedSkills(place);
  }
}
