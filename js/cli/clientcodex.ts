// Codex for doctor's summary of clients (graph @nks/nks-dev, node #14823): each CODEX_HOME is a
// place of its own. config.toml is read by its sections, without a full TOML parse: a broken file
// that still reads as text is not told from a whole one.
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { PLUGIN_NAME } from "../delivery/index.ts";
import { escapeRe } from "../shared/regex.ts";
import {
  add,
  BRIDGE_TEXT_RE,
  isObject,
  ownEntry,
  type Reading,
  sharedSkills,
} from "./clientreading.ts";
import { codexCopies, codexHomes } from "./codexcache.ts";

interface Section {
  head: string;
  body: string;
}

function sections(toml: string): Section[] {
  const out: Section[] = [];
  for (const line of toml.split(/\r?\n/)) {
    if (/^\s*#/.test(line)) continue;
    const head = /^\s*\[([^[\]]+)\]\s*(?:#.*)?$/.exec(line);
    if (head) out.push({ head: head[1].trim(), body: "" });
    else if (out.length) out[out.length - 1].body += `${line}\n`;
  }
  return out;
}
const on = (s: Section): boolean => !/^\s*enabled\s*=\s*false\b/m.test(s.body);

const PLUGIN_RE = new RegExp(`^plugins\\.["']${escapeRe(PLUGIN_NAME)}@([^"']+)["']$`);
const SERVER_RE = /^mcp_servers\.(?:"[^"]+"|'[^']+'|[^."'\s]+)$/;

function readHome(r: Reading, home: string): void {
  const place = r.place(home, ["bridge", "hooks", "skills"]);
  const config = join(home, "config.toml");
  const all = sections(r.text(config) ?? "").filter(on);
  const markets = all.flatMap((s) => PLUGIN_RE.exec(s.head)?.[1] ?? []);
  for (const market of new Set(markets)) {
    // An update may leave the former version's copy beside the new one: one plugin all the same.
    const copies = codexCopies(home).filter((c) => c.market === market && c.plugin === PLUGIN_NAME);
    for (const { dir } of copies.reverse()) {
      const manifest = join(dir, ".codex-plugin", "plugin.json");
      const servers = r.object(r.json(manifest), "mcpServers", manifest);
      if (!Object.values(servers).some(ownEntry)) continue;
      add(place, "plugin", manifest, "bridge");
      if (existsSync(join(dir, "skills"))) add(place, "plugin", join(dir, "skills"), "skills");
      break;
    }
  }
  for (const s of all)
    if (SERVER_RE.test(s.head) && BRIDGE_TEXT_RE.test(s.body) && !s.body.includes("--satellite"))
      add(place, "mcp", config, "bridge");
  const hooks = join(home, "hooks.json");
  const groups = Object.values(r.object(r.json(hooks), "hooks", hooks)).flat();
  const ours = (h: unknown): boolean =>
    isObject(h) &&
    BRIDGE_TEXT_RE.test(String(h.command)) &&
    / codex-hook\b/.test(String(h.command));
  if (groups.some((g) => isObject(g) && Array.isArray(g.hooks) && g.hooks.some(ours)))
    add(place, "hooks-file", hooks, "hooks");
  sharedSkills(place);
}

export function readCodex(r: Reading): void {
  const homes = codexHomes();
  for (const home of homes.length ? homes : [join(homedir(), ".codex")]) readHome(r, home);
}
