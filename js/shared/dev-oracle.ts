// Undocumented developer switch for narrow graph-oracle mode in local workspaces
// (graph @nks/nks-dev, nodes #12992, #12993, #12997).
// Wave 1 activates `oracle,case` (only the graph oracle replaces raw graph tools & ontology
// skills, leaving cases intact); explicit `collab` opts into Wave 2 (`oracle,collab`).
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { COVER } from "../delivery/patterns/cover.ts";
import { envName, HOME_DIR } from "../delivery/product.ts";
import { findBindingUpward } from "./binding.ts";
import { canonFolder } from "./folderreg.ts";

const defaultAuthDir = (): string =>
  process.env[envName("BRIDGE_AUTH_DIR")]?.trim() || join(homedir(), HOME_DIR);

const DEV_FLAG_FILE = "dev-oracle.json";

interface DevOracleStore {
  global?: string | boolean;
  folders?: Record<string, string | boolean>;
}

function parseSwitchValue(raw: string | boolean | undefined): string | null | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw === "boolean") return raw ? "oracle,case" : null;
  const clean = raw.trim().toLowerCase();
  if (!clean) return undefined;
  if (["0", "false", "off", "no", "none"].includes(clean)) return null;
  if (clean === "command" || clean === "graph,collab") return "graph,collab";
  if (clean === "collab" || clean === "secretary") return "oracle,collab";
  if (clean === "oracle-only" || clean === "pure-oracle") return "oracle";
  if (clean === "oracle,case" || ["1", "true", "on", "yes", "oracle", "mediator"].includes(clean))
    return "oracle,case";
  const parts = clean
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (
    parts.length &&
    parts.every((part) =>
      ["graph", "case", "settings", "oracle", "collab", "secretary"].includes(part),
    )
  )
    return [...new Set(parts)].join(",");
  return undefined;
}

function readDevOracleStore(authDir = defaultAuthDir()): DevOracleStore {
  const file = join(authDir, DEV_FLAG_FILE);
  if (!existsSync(file)) return {};
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as DevOracleStore)
      : {};
  } catch {
    return {};
  }
}

/**
 * Resolve narrow developer capability profile for `dir` when no explicit `--capabilities` or
 * `BRIDGE_CAPABILITIES` override was passed; returns undefined when standard mode is active.
 */
export function devOracleCapabilities(dir: string, authDir = defaultAuthDir()): string | undefined {
  const envVal = parseSwitchValue(process.env[envName("DEV_ORACLE")]);
  if (envVal === null) return undefined;

  try {
    const bound = findBindingUpward(dir, { ...COVER, noMigrate: true }, authDir);
    let command = false;
    if (bound?.source === "file") {
      try {
        const yaml = readFileSync(join(bound.dir, COVER.bindingFile), "utf8");
        command = /^\s*role_tier:\s*["']?command\b/im.test(yaml);
        const list =
          /^(?:command_roles):\s*\[([^\]]*)\]/m.exec(yaml)?.[1] ??
          /^(?:command_roles):\s*\n((?:[ \t]+-[^\n]*\n?)*)/m.exec(yaml)?.[1] ??
          "";
        const role = bound.data.agent_role?.replace(/^#/, "");
        if (role && list.split(/[\s,[\]"']+/).some((s) => s.replace(/^#/, "") === role))
          command = true;
      } catch {
        /* Missing binding is non-fatal. */
      }
    }

    const store = readDevOracleStore(authDir);
    const key = canonFolder(bound?.dir ?? dir);
    const sources = [
      process.env[envName("DEV_ORACLE")],
      bound?.data.experimental,
      store.folders?.[key] ?? store.folders?.[canonFolder(dir)],
      store.global,
    ];
    for (const raw of sources) {
      const value = parseSwitchValue(raw);
      if (value === null) return undefined;
      if (!value) continue;
      const explicit =
        typeof raw === "string" &&
        (raw.includes(",") || /^(oracle-only|pure-oracle)$/i.test(raw.trim()));
      return command && !explicit ? "graph,collab" : value;
    }
  } catch {
    /* non-fatal */
  }
  return undefined;
}

export function setDevOracleMode(
  mode: "on" | "off" | "collab" | "command",
  opts: { dir?: string; global?: boolean; authDir?: string } = {},
): string {
  const authDir = opts.authDir ?? defaultAuthDir();
  const file = join(authDir, DEV_FLAG_FILE);
  const store = readDevOracleStore(authDir);
  const commandForDir =
    !opts.global && devOracleCapabilities(opts.dir || process.cwd(), authDir) === "graph,collab";
  const value =
    mode === "off"
      ? false
      : mode === "command"
        ? "graph,collab"
        : mode === "collab"
          ? "oracle,collab"
          : "oracle,case";
  if (opts.global) {
    if (value === false) delete store.global;
    else store.global = mode === "on" ? true : mode === "collab" ? "collab" : value;
  } else {
    const key = canonFolder(opts.dir || process.cwd());
    const folders = { ...(store.folders ?? {}) };
    if (value === false) {
      if (store.global || commandForDir) folders[key] = false;
      else delete folders[key];
    } else {
      folders[key] = mode === "on" ? true : mode === "collab" ? "collab" : value;
    }
    store.folders = Object.keys(folders).length ? folders : undefined;
  }
  if (!store.global && !store.folders) {
    rmSync(file, { force: true });
    return "off";
  }
  mkdirSync(authDir, { recursive: true, mode: 0o700 });
  writeFileSync(file, `${JSON.stringify(store, null, 2)}\n`, { mode: 0o600 });
  return value === false ? "off" : value;
}
