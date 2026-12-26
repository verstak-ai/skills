// Undocumented developer switch for narrow graph-oracle mode in local workspaces
// (graph @nks/nks-dev, nodes #12992, #12993, #12997).
// Wave 1 activates `oracle,case` (only the graph oracle replaces raw graph tools & ontology
// skills, leaving cases intact); explicit `collab` opts into Wave 2 (`oracle,collab`).
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

import { COVER } from "../delivery/patterns/cover.ts";
import { envName, GLOBAL_PREFIX, HOME_DIR } from "../delivery/product.ts";
import { findBindingUpward } from "./binding.ts";
import { readServerFlowMode } from "./flow-mode.ts";
import { canonFolder } from "./folderreg.ts";
import { envHookCapabilities, isCommandBinding, parseSwitchValue } from "./hook-client-caps.ts";
import { envOf } from "./scope.ts";

const defaultAuthDir = (): string =>
  envOf(envName("BRIDGE_AUTH_DIR"))?.trim() || join(homedir(), HOME_DIR);

const DEV_FLAG_FILE = "dev-oracle.json";
const MIXED_CAPS = "graph,case,settings,oracle,collab";

interface DevOracleStore {
  global?: string | boolean;
  folders?: Record<string, string | boolean>;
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
 * Resolve the canonical main repository root for a linked git worktree (`<worktree>/.git` file
 * pointing at `<main>/.git/worktrees/<name>` or `<main>/.worktrees/<name>` path convention), so
 * folder-scoped `dev-oracle.json` entries on `<main>` apply inside `.worktrees/orchestra-*` and
 * branch worktrees unless the worktree path itself has an explicit override in `store.folders`.
 */
function parentRepoForWorktree(candidateDir: string): string | null {
  const clean = canonFolder(candidateDir);
  try {
    const dotGit = join(clean, ".git");
    if (existsSync(dotGit) && statSync(dotGit).isFile()) {
      const first = readFileSync(dotGit, "utf8").split(/\r?\n/)[0]?.trim() ?? "";
      const m = /^gitdir:\s*(.+)$/i.exec(first);
      if (m?.[1]) {
        const gitDir = resolve(clean, m[1].trim());
        const parent = dirname(gitDir);
        if (parent.endsWith("/worktrees") || parent.endsWith("\\worktrees")) {
          const commonGit = dirname(parent);
          const repo =
            commonGit.endsWith("/.git") || commonGit.endsWith("\\.git")
              ? dirname(commonGit)
              : commonGit;
          const canon = canonFolder(repo);
          if (canon && canon !== clean) return canon;
        }
      }
    }
  } catch {
    /* fall through to path convention */
  }
  const marker = "/.worktrees/";
  const idx = clean.indexOf(marker);
  if (idx > 0) return canonFolder(clean.slice(0, idx));
  return null;
}

function lookupFolderMode(
  folders: Record<string, string | boolean> | undefined,
  boundDir: string,
  rawDir: string,
): string | boolean | undefined {
  if (!folders) return undefined;
  const k1 = canonFolder(boundDir);
  if (k1 in folders) return folders[k1];
  const k2 = canonFolder(rawDir);
  if (k2 in folders) return folders[k2];
  for (const parent of [parentRepoForWorktree(k1), parentRepoForWorktree(k2)]) {
    if (parent && parent in folders) return folders[parent];
  }
  return undefined;
}

// On globalThis: a plugin reloaded in the same process is another copy of this module.
const PIN = `${GLOBAL_PREFIX}BbProfile`;
const pins = globalThis as unknown as Record<string, { thread?: string; caps: string } | undefined>;
/** The profile of the one launch this harness process serves (bb-profile.ts, #14720), kept with
 * the bb thread it was called for. */
export const pinCapabilities = (caps: string): void =>
  void (pins[PIN] = { thread: process.env.BB_THREAD_ID?.trim(), caps });
export function pinnedCapabilities(): string | undefined {
  const pin = pins[PIN];
  return pin?.thread && pin.thread === process.env.BB_THREAD_ID?.trim() ? pin.caps : undefined;
}

/**
 * Resolve narrow developer capability profile for `dir` when no explicit `--capabilities` or
 * `BRIDGE_CAPABILITIES` override was passed; returns undefined when standard mode is active.
 */
export function devOracleCapabilities(
  dir: string,
  authDir = defaultAuthDir(),
  expectedServerUrl?: string,
  mixedForBoundHook = false,
): string | undefined {
  const pinned = pinnedCapabilities();
  if (pinned) return pinned;
  const envVal = parseSwitchValue(envOf(envName("DEV_ORACLE")));
  if (envVal === null) return undefined;

  try {
    const bound = findBindingUpward(dir, { ...COVER, noMigrate: true }, authDir);
    const command = isCommandBinding(bound);

    const store = readDevOracleStore(authDir);
    const serverMode = readServerFlowMode(authDir, expectedServerUrl);
    const folderVal = lookupFolderMode(store.folders, bound?.dir ?? dir, dir);
    const sources = [
      envOf(envName("DEV_ORACLE")),
      bound?.data.experimental,
      folderVal,
      store.global,
      // #15084: the account selects mediation, only a local profile can hide tools.
      serverMode === "mediated" ? MIXED_CAPS : undefined,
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
    if (bound && mixedForBoundHook) return MIXED_CAPS;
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
    if (value === false) {
      if (readServerFlowMode(authDir) === "mediated") store.global = false;
      else delete store.global;
    } else store.global = mode === "on" ? true : mode === "collab" ? "collab" : value;
  } else {
    const key = canonFolder(opts.dir || process.cwd());
    const folders = { ...(store.folders ?? {}) };
    if (value === false) {
      if (store.global || commandForDir || readServerFlowMode(authDir) === "mediated")
        folders[key] = false;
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

/**
 * Compute explicit per-client capability override when the hook client's environment sets
 * `BRIDGE_CAPABILITIES`, `DEV_ORACLE`, or `BRIDGE_URL` (returning `"raw"` when disabled via `0`,
 * so a live machine daemon does not fall back to `<authDir>/server-flow-mode.json`).
 */
export function hookClientCapabilities(
  dir: string,
  authDir = defaultAuthDir(),
): string | undefined {
  const fromEnv = envHookCapabilities(dir, authDir);
  if (fromEnv) return fromEnv;
  if (!envOf(envName("BRIDGE_URL"))?.trim()) return undefined;
  return devOracleCapabilities(dir, authDir, undefined, true) ?? "raw";
}
