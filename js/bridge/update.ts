// Delivery update is a property of the bridge itself (graph @nks/nks-dev, nodes #4509, #4504):
//   • home against self at every start (homealign.ts): the newest of the two runs, and the
//     bytes of a published release go home;
//   • every six hours ask GitHub releases what is fresh; if something is, download the
//     bridge, the OpenCode plugin and SETUP.md home and say so by notification and a tool
//     answer line — skills are updated by the harness channel and the human must be told;
//   • the update subcommand (cli/update.ts) — the same on demand, without the cache.
// Freshness comes only from the delivery repository's releases, never from the graph server:
// another server instance or fork gets no updates from here.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { BRIDGE_FILE, envName, LOGGERS, PLUGIN_FILE, RELEASES, UPDATE } from "../delivery/index.ts";
import { callerEnv } from "../shared/caller.ts";
import { homeBridgePath } from "../shared/home.ts";
import { namedFetch } from "../shared/http.ts";
import { words } from "../shared/lang.ts";
import { scoped } from "../shared/scope.ts";
import { compareVersions } from "../shared/semver.ts";
import { VERSION, versionIn } from "../shared/version.ts";
import { isProductionServer } from "./config.ts";
import { isSymlink, versionOf } from "./homealign.ts";
import { layHomeBridge, layPlugin, opencodePluginPath, pluginState, wasLaid } from "./homelay.ts";
import { asWriter, layFile } from "./homewriter.ts";
import { fetchPublished } from "./published.ts";
import { RateLimitError, RAW_URL, resolveTag, writeAtomic } from "./releases.ts";
import { SKILLS_ROOT_ENV, skillsRoot } from "./skillset.ts";
import { emit, log } from "./streams.ts";

const uw = () => words(UPDATE);

const envMs = (name: string, dflt: number): number => {
  const v = Number(process.env[name]);
  return process.env[name]?.trim() && Number.isFinite(v) && v >= 0 ? v : dflt;
};
/** The release-check period; the variable is for probes only. */
export const CHECK_INTERVAL_MS = envMs(envName("BRIDGE_CHECK_INTERVAL_MS"), 6 * 60 * 60 * 1000);
/** A failed check without a named reset is retried after this, not after six hours. */
export const FAILED_RETRY_MS = 15 * 60 * 1000;
/** Each next check's spread around the cache's expiry: ±10% of the period (#11337). */
const CHECK_SPREAD_MS = CHECK_INTERVAL_MS / 10;
/** The first check after start over an expired cache waits a random pause up to this. */
const FIRST_SPREAD_MS = 10 * 60 * 1000;
/**
 * Retry after a failure: not before a floor (the machine clock may run ahead of GitHub's
 * reset; without the floor the retry would fire every second) and with a per-bridge spread
 * so bridges do not hit the API in one second. The variables are for probes only.
 */
export const RETRY_FLOOR_MS = envMs(envName("BRIDGE_RETRY_FLOOR_MS"), 60_000);
export const RETRY_JITTER_MS = envMs(envName("BRIDGE_RETRY_JITTER_MS"), 60_000);
/** Probes and CI: neither touch home nor go to the network. */
export const updatesDisabled = (): boolean => !!process.env[envName("BRIDGE_NO_UPDATE")];

export const setupPathOf = (authDir: string): string => join(authDir, "SETUP.md");
export const latestPathOf = (authDir: string): string => join(authDir, "latest.json");

/**
 * Restart with a fresher copy: same runtime, args and stdio, signals forwarded, exit code
 * back. The loop guard is an env variable: the child never restarts again.
 */
export function reexec(path: string, argv: string[]): void {
  log(uw().reexecNewer(versionOf(path) ?? "?", VERSION, path));
  // Home lies outside the skill set: this copy's set root goes to it by env (graph @nks/nks-dev, node #6226).
  const root = skillsRoot();
  const child = spawn(process.execPath, [path, ...argv], {
    stdio: "inherit",
    windowsHide: true,
    env: {
      ...process.env,
      [envName("BRIDGE_REEXEC")]: "1",
      ...callerEnv(),
      ...(root ? { [SKILLS_ROOT_ENV]: root } : {}),
    },
  });
  for (const sig of ["SIGTERM", "SIGINT", "SIGHUP"] as const) {
    process.on(sig, () => child.kill(sig));
  }
  child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
  child.on("error", (e) => {
    log(uw().restartFailed(e.message));
    process.exit(1);
  });
}

export interface Latest {
  checked_at: number;
  version: string | null;
  tag: string | null;
  /** What this check downloaded home. */
  downloaded: string[];
  /** What the download had to say beside what it laid: a plugin of no readable version (#11531). */
  notes?: string[];
  error?: string;
  /** Refusal by an exhausted GitHub API limit: pointless to ask before this (epoch ms). */
  rate_limited_until?: number;
  /** Refusal by a GitHub API limit (primary or secondary), reset named or not. */
  rate_limited?: boolean;
}

export function readLatest(authDir: string): Latest | null {
  try {
    return JSON.parse(readFileSync(latestPathOf(authDir), "utf8")) as Latest;
  } catch {
    return null;
  }
}

/** The installer text of a release; the manifest lists only skills/, so its bytes are not checked. */
export function fetchSetup(tag: string): Promise<string>;
/** `missing` — a release without it is null, not an error. */
export function fetchSetup(tag: string, missing: true): Promise<string | null>;
export async function fetchSetup(tag: string, missing = false): Promise<string | null> {
  const url = `${RAW_URL}/${tag}/SETUP.md`;
  const res = await namedFetch(url, { signal: AbortSignal.timeout(15_000) });
  if (missing && res.status === 404) return null;
  if (!res.ok) throw new Error(words(RELEASES).httpFrom(res.status, url));
  return res.text();
}

/**
 * Download a release home: the bridge (only over an older home), the OpenCode plugin (if
 * installed), SETUP.md. Everything is fetched and the executables are checked against the
 * release's manifest before the first byte is written: a break leaves the previous whole.
 */
export async function downloadRelease(
  tag: string,
  version: string,
  authDir: string,
  notes: string[] = [],
  bridgeToo = true,
): Promise<string[]> {
  const bridge = bridgeToo ? await fetchPublished(version, BRIDGE_FILE) : null;
  const got = bridge && versionIn(bridge.toString("utf8"));
  if (bridge && got !== version) throw new Error(uw().versionMismatch(got ?? "?", version));
  const plugin = ["older", "unread"].includes(pluginState(version))
    ? await fetchPublished(version, PLUGIN_FILE)
    : null;
  const setup = await fetchSetup(tag);
  return asWriter(() => {
    const written: string[] = [];
    if (bridge && wasLaid(layHomeBridge(version, bridge))) written.push(homeBridgePath());
    const was = plugin && layPlugin(version, plugin);
    if (was === "older" || was === "unread") written.push(opencodePluginPath());
    if (was === "unread") notes.push(uw().pluginUnread(opencodePluginPath(), version));
    if (["laid", "same"].includes(layFile(setupPathOf(authDir), setup)))
      written.push(setupPathOf(authDir));
    return written;
  });
}

/**
 * When a recorded check stops being an answer: a success after six hours; a failure is
 * not "checked" — a limit holds until its reset, any other failure a quarter hour.
 */
export function checkExpiresAt(latest: Latest): number {
  if (!latest.error) return latest.checked_at + CHECK_INTERVAL_MS;
  if (latest.rate_limited_until) return latest.rate_limited_until;
  return latest.checked_at + FAILED_RETRY_MS;
}

/**
 * What is fresh: from the cache while valid (checkExpiresAt), otherwise from releases
 * (resolveTag: the machine-wide tag, the API, the releases page). Something fresh is
 * downloaded home in the same move. A network failure is no bridge error: it is cached as
 * a word and retried soon. `earlyMs` — the watch's spread: a cache expiring within it is due.
 */
export async function checkLatest(
  authDir: string,
  force = false,
  earlyMs = 0,
): Promise<Latest | null> {
  const cached = readLatest(authDir);
  if (!force && cached && Date.now() + earlyMs < checkExpiresAt(cached)) return cached;
  const latest: Latest = { checked_at: Date.now(), version: null, tag: null, downloaded: [] };
  const notes: string[] = [];
  try {
    const tag = await resolveTag(force);
    latest.tag = tag;
    latest.version = tag ? tag.replace(/^v/, "") : null;
    if (latest.version && compareVersions(latest.version, VERSION) > 0) {
      latest.downloaded = await downloadRelease(tag as string, latest.version, authDir, notes);
    } else if (force && tag) {
      // On demand the installer is always taken: install steps may change without a new bridge
      // build; and the plugin, which may lag the bridge (#11531).
      const v = latest.version ?? VERSION;
      latest.downloaded = await downloadRelease(tag, v, authDir, notes, v === VERSION);
    }
    if (notes.length) latest.notes = notes;
  } catch (e) {
    latest.error = (e as Error).message;
    if (e instanceof RateLimitError) {
      latest.rate_limited = true;
      if (e.resetAt) latest.rate_limited_until = e.resetAt;
    }
  }
  try {
    writeAtomic(latestPathOf(authDir), JSON.stringify(latest, null, 2));
  } catch {
    /* home not writable — said by the line, no cache */
  }
  return latest;
}

/** The lag line the agent must pass to the human; null — the delivery is fresh or unknown. */
export function staleNotice(latest: Latest | null, authDir: string): string | null {
  if (!latest?.version || compareVersions(latest.version, VERSION) <= 0) return null;
  const self = String(process.argv[1]);
  const bridgeWord = latest.downloaded.some((p) => p === homeBridgePath())
    ? uw().bridgeDownloaded()
    : latest.error
      ? uw().downloadFailed(latest.error, self)
      : isSymlink(homeBridgePath())
        ? uw().homeSymlink()
        : versionOf(homeBridgePath()) &&
            compareVersions(versionOf(homeBridgePath()), latest.version) >= 0
          ? uw().bridgeAlreadyHome()
          : uw().bridgeNotHome(self);
  const m = skillMoves();
  return uw().stale(
    VERSION,
    latest.version,
    bridgeWord,
    m.claude,
    m.flat,
    m.pi,
    m.codex,
    setupPathOf(authDir),
  );
}

/** Skill-set update moves per harness channel — one copy for the lag line and doctor. */
export const skillMoves = () => ({
  claude: uw().moveClaude(),
  flat: uw().moveFlat(),
  pi: uw().movePi(),
  codex: uw().moveCodex(),
});

const N = scoped(() => ({ pending: null as string | null })); // one line per session

/** The lag line for the first tool answer — given once. */
export function takeNotice(): string | null {
  const n = N.pending;
  N.pending = null;
  return n;
}

/** The lag line into this session's next tool answer, without a notification (the session just opened). */
export function pendNotice(notice: string): void {
  N.pending = notice;
}

/** Tell the session about the lag: an MCP notification now and a line in the next tool answer. */
export function tellNotice(notice: string): void {
  N.pending = notice;
  emit({
    jsonrpc: "2.0",
    method: "notifications/message",
    params: { level: "warning", logger: LOGGERS.bridge, data: { kind: "stale", text: notice } },
  });
}

/**
 * When the watch looks next after a good check (#11337): at the cache's own expiry, spread by
 * ±10% of the period — a fixed beat from start fired just before the expiry, read the cache
 * and checked every second period; a shared beat sent every bridge at once.
 */
const nextCheckIn = (latest: Latest | null): number =>
  (latest ? checkExpiresAt(latest) - Date.now() : CHECK_INTERVAL_MS) +
  (Math.random() * 2 - 1) * CHECK_SPREAD_MS;

/** The first look: the override; a cache still good — read in a couple of seconds; else spread. */
function firstCheckIn(authDir: string): number {
  const delay = process.env[envName("BRIDGE_UPDATE_DELAY_MS")];
  if (delay?.trim() && Number.isFinite(Number(delay))) return Number(delay);
  const cached = readLatest(authDir);
  if (cached && Date.now() + CHECK_SPREAD_MS < checkExpiresAt(cached)) return 2000;
  return Math.random() * FIRST_SPREAD_MS;
}

/**
 * Background release check, only for a bridge on a production server (another server —
 * another delivery) and never under BRIDGE_NO_UPDATE: from the cache's expiry each time
 * (nextCheckIn), the first over an expired cache after a random pause up to ten minutes.
 * `tell` — whom: the full bridge its session; the machine daemon each of its sessions, and
 * it updates itself (daemon.ts). `onChecked` — after every check.
 */
export function startFreshnessWatch(
  authDir: string,
  serverUrl: string,
  tell: (notice: string) => void = tellNotice,
  onChecked: () => void = () => {},
): void {
  if (updatesDisabled()) return;
  const explicit = !!process.env[envName("BRIDGE_RELEASES_URL")]?.trim();
  if (!explicit && !isProductionServer(serverUrl)) {
    log(
      `releases not watched: ${serverUrl} is not a production address — another instance is another delivery`,
    );
    return;
  }
  let timer: ReturnType<typeof setTimeout> | null = null;
  let told: string | null = null;
  const spread = Math.floor(Math.random() * RETRY_JITTER_MS); // per bridge
  const plan = (ms: number): void => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void tick(), Math.max(0, ms));
    timer.unref();
  };
  const tick = async (): Promise<void> => {
    const latest = await checkLatest(authDir, false, CHECK_SPREAD_MS);
    // A failure is not "checked": retry after the limit reset or a quarter hour, not on the
    // period (+1 s: the reset is named in seconds), above the floor, spread.
    if (latest?.error)
      plan(
        Math.min(
          CHECK_INTERVAL_MS,
          Math.max(RETRY_FLOOR_MS, checkExpiresAt(latest) - Date.now() + 1000) + spread,
        ),
      );
    else plan(nextCheckIn(latest));
    onChecked();
    const notice = staleNotice(latest, authDir);
    if (!notice) return;
    if (latest?.error && notice === told) return; // a short retry of the same failure does not repeat the word
    told = notice;
    log(notice);
    tell(notice);
  };
  const first = firstCheckIn(authDir);
  log(`release check: the first in ${Math.round(first / 1000)} s`);
  plan(first);
}
