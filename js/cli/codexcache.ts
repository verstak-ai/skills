// Copies of this delivery's plugin in the Codex cache: `<home>/plugins/cache/<market>/<plugin>/`,
// other plugins add a version level (`…/<plugin>/<version>/`); both layouts are read.
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { PRODUCT_RE } from "./installnames.ts";

/** The Codex homes standing on this machine: CODEX_HOME, the default one, Orca's own. */
export function codexHomes(): string[] {
  const homes = [
    process.env.CODEX_HOME?.trim() || "",
    join(homedir(), ".codex"),
    ...(process.platform === "darwin"
      ? [join(homedir(), "Library", "Application Support", "orca", "codex-runtime-home", "home")]
      : []),
  ].filter(Boolean);
  return [...new Set(homes)].filter((h) => existsSync(h));
}

export interface CodexCopy {
  market: string;
  plugin: string;
  dir: string;
}

const list = (d: string): string[] => {
  try {
    return readdirSync(d);
  } catch {
    return [];
  }
};

const isCopy = (d: string): boolean => existsSync(join(d, ".codex-plugin", "plugin.json"));

export function codexCopies(home: string): CodexCopy[] {
  const cache = join(home, "plugins", "cache");
  const out: CodexCopy[] = [];
  for (const market of list(cache))
    for (const plugin of list(join(cache, market))) {
      if (!PRODUCT_RE.test(plugin)) continue;
      const dir = join(cache, market, plugin);
      const versions = isCopy(dir) ? [] : list(dir).filter((v) => isCopy(join(dir, v)));
      if (!versions.length) out.push({ market, plugin, dir });
      for (const v of versions) out.push({ market, plugin, dir: join(dir, v) });
    }
  return out;
}
