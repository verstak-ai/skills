// Clients whose connection is a JSON file or a plugin directory, for doctor's summary (graph
// @nks/nks-dev, node #14823): Claude Code, OpenCode, Antigravity, Cursor, Windsurf, Claude Desktop.
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";

import { PLUGIN_COPY_FILE, PRODUCT } from "../delivery/index.ts";
import { claudeStorePackage } from "./clientprograms.ts";
import { add, isObject, ownEntry, type Reading, sharedSkills, skillsIn } from "./clientreading.ts";
import { agyHome, hookFiles, ourEvents } from "./doctoragy.ts";
import { PLUGIN_KEY_RE, PRODUCT_RE } from "./installnames.ts";

const at = (...parts: string[]): string => join(homedir(), ...parts);

export function readClaudeCode(r: Reading): void {
  const place = r.place(at(".claude"), ["bridge", "hooks", "skills"]);
  const registry = at(".claude", "plugins", "installed_plugins.json");
  const settings = at(".claude", "settings.json");
  const switched = r.object(r.json(settings), "enabledPlugins", settings);
  for (const [key, v] of Object.entries(r.object(r.json(registry), "plugins", registry))) {
    if (!PLUGIN_KEY_RE.test(key) || switched[key] === false) continue;
    const installs = (Array.isArray(v) ? (v as unknown[]) : []).filter(isObject);
    const root = (installs.find((i) => i.scope === "user") ?? installs[0])?.installPath;
    if (typeof root !== "string") {
      r.fail(registry, "format");
      continue;
    }
    const manifest = join(root, ".mcp.json");
    if (Object.values(r.object(r.json(manifest), "mcpServers", manifest)).some(ownEntry))
      add(place, "plugin", manifest, "bridge");
    const hooks = join(root, "hooks", "hooks.json");
    if (existsSync(hooks)) {
      r.json(hooks); // a file that does not parse is noted as unread
      add(place, "plugin", hooks, "hooks");
    }
    if (existsSync(join(root, "skills"))) add(place, "plugin", join(root, "skills"), "skills");
  }
  const user = at(".claude.json");
  r.mcp(place, r.object(r.json(user), "mcpServers", user), user);
  skillsIn(place, at(".claude", "skills"));
}

/** The delivery named as a package in OpenCode's configuration (cli/installsteps.ts). */
const PACKAGE_RE = new RegExp(`@${PRODUCT}/opencode|${PRODUCT}-opencode-\\d`);

export function readOpenCode(r: Reading): void {
  const dir = at(".config", "opencode");
  const place = r.place(dir, ["bridge", "hooks", "skills"]);
  const copy = join(dir, "plugins", PLUGIN_COPY_FILE);
  if (existsSync(copy)) add(place, "plugin-file", copy, "bridge", "hooks");
  for (const file of ["opencode.json", "opencode.jsonc"].map((f) => join(dir, f))) {
    const cfg = r.json(file);
    const plugins = [cfg.plugin, cfg.plugins].flat().filter((p) => p !== undefined);
    for (const p of plugins)
      if (PACKAGE_RE.test(JSON.stringify(p))) add(place, "package", file, "bridge", "hooks");
    const mcp = r.object(cfg, "mcp", file);
    r.mcp(place, isObject(mcp.servers) ? mcp.servers : mcp, file);
  }
  sharedSkills(place, at(".claude", "skills"));
}

export function readAntigravity(r: Reading): void {
  const home = agyHome();
  const place = r.place(home, ["bridge", "hooks", "skills"]);
  const config = join(home, "mcp_config.json");
  r.mcp(place, r.object(r.json(config), "mcpServers", config), config);
  // The neighbouring delivery's plugin runs a hook.mjs too: ours is told by its directory.
  const own = hookFiles(home).filter((f) => PRODUCT_RE.test(basename(dirname(f))));
  for (const f of own) r.json(f); // ourEvents is silent about a file that does not parse
  const hooks = own.find(
    (f) => ourEvents(f).length > 0 && existsSync(join(dirname(f), "hook.mjs")),
  );
  if (hooks) add(place, "plugin", hooks, "hooks");
  skillsIn(place, join(home, "skills"));
}

function servers(r: Reading, dir: string, name: string): void {
  const place = r.place(dir, ["bridge", "skills"]);
  const file = join(dir, name);
  r.mcp(place, r.object(r.json(file), "mcpServers", file), file);
  skillsIn(place, join(dir, "skills"));
}
export const readCursor = (r: Reading): void => servers(r, at(".cursor"), "mcp.json");
export const readWindsurf = (r: Reading): void =>
  servers(r, at(".codeium", "windsurf"), "mcp_config.json");

function desktopDir(): string {
  if (process.platform === "darwin") return at("Library", "Application Support", "Claude");
  if (process.platform !== "win32") return at(".config", "Claude");
  const store = claudeStorePackage();
  return store
    ? join(store, "LocalCache", "Roaming", "Claude")
    : join(process.env.APPDATA ?? at("AppData", "Roaming"), "Claude");
}

/** Its skills are uploaded by the person to the account: no file says so, and none is expected. */
export function readClaudeDesktop(r: Reading): void {
  const dir = desktopDir();
  const place = r.place(dir, ["bridge"]);
  const file = join(dir, "claude_desktop_config.json");
  r.mcp(place, r.object(r.json(file), "mcpServers", file), file);
}
