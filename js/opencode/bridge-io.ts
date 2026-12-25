// Pure helpers of the "tools" half (tools.ts): where the bridge is, the tool list cache
// next to the grant, the handshake that waits for the human's sign-in, paged tools/list.
import {
  accessSync,
  constants,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  BRIDGE_FILE,
  envName,
  HALTS_CAPABILITY,
  HINTS_WAKE_KEY,
  HOME_DIR,
  OPENCODE,
  tool,
} from "../delivery/index.ts";
import { type Bridge, resultToContent } from "../shared/bridge-client.ts";
import { OPENCODE_CLIENT } from "../shared/clients.ts";
import { devOracleCapabilities, pinnedCapabilities } from "../shared/dev-oracle.ts";
import { FIELDS_CAPABILITIES } from "../shared/fields.ts";
import { COMPACT_COUNTS } from "../shared/frame-format.ts";
import { homeBridgePath } from "../shared/home.ts";
import { words } from "../shared/lang.ts";
import { tellsStages } from "../shared/stagecan.ts";
import { buildOf, buildOfFile } from "../shared/version.ts";
import { codeWatch, deviceOf } from "./devicewait.ts";

/** The handshake's own ceiling; when it runs out the handshake is repeated, not given up. */
export const HANDSHAKE_MS = Number(process.env[envName("MCP_HANDSHAKE_MS")] || 600000);
/** How often to ask the bridge again while the human signs in. */
export const AUTH_POLL_MS = Number(process.env[envName("MCP_AUTH_POLL_MS")] || 2000);
/**
 * The pause before the n-th retry of a handshake that failed not on the sign-in: a refusal
 * that repeats is not hammered every AUTH_POLL_MS (in the field that made ~1500 handshakes an hour).
 */
export const retryPause = (n: number): number => Math.min(AUTH_POLL_MS * 2 ** n, 60_000);
/** The bridge's refusal without a grant is a sign-in in progress: killing the bridge kills the sign-in (#4712). */
const AUTH_PENDING = /authorization required/i;
const PROTOCOL = "2025-06-18";

/* eslint-disable @typescript-eslint/no-explicit-any -- bridge answers come without a schema */

/** Where the bridge is: the variable, the package sibling, then the home copy. */
export function findBridge(): { path: string | null; tried: string[] } {
  const tried: string[] = [];
  const env = process.env[envName("BRIDGE_PATH")]?.trim();
  if (env) tried.push(resolve(env));
  tried.push(fileURLToPath(new URL(`./${BRIDGE_FILE}`, import.meta.url)));
  tried.push(homeBridgePath());
  for (const candidate of tried) {
    try {
      accessSync(candidate, constants.R_OK);
      if (!statSync(candidate).isFile()) continue;
      return { path: candidate, tried };
    } catch {
      /* next */
    }
  }
  return { path: null, tried };
}

/**
 * Both builds for the status tool — the bridge's by its file and the plugin's own. Taken
 * once at start: a self-update rewrites both files while the old build keeps running.
 */
export function buildsLine(bridgePath: string, pluginUrl: string): string {
  const W = words(OPENCODE);
  return W.builds(buildOfFile(bridgePath) ?? W.unreadable(), buildOf(pluginUrl));
}

export function authDir(): string {
  return process.env[envName("BRIDGE_AUTH_DIR")] || join(homedir(), HOME_DIR);
}

function cachePath(): string {
  return join(authDir(), "opencode-tools.json");
}

/**
 * The grant's fingerprint — the bridge's stores next to the tool cache. Changed — the human
 * signed in and the handshake is worth repeating; not earlier: asking a bridge without a
 * grant after its sign-in ended would open the browser again.
 */
function grantStamp(): string {
  const dir = authDir();
  try {
    return readdirSync(dir)
      .filter((f) => f.endsWith(".json") && f !== "opencode-tools.json")
      .map((f) => `${f}:${statSync(join(dir, f)).mtimeMs}`)
      .sort()
      .join("|");
  } catch {
    return "";
  }
}

export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/**
 * The one ordering rule of every catalog write (#13267): a list asked at `at` replaces one
 * asked at `held`. An equal asked_at — two instances of a grant can ask in one millisecond —
 * leaves the later-arriving answer the winner; a strictly older one is dropped. The catalog
 * (applyList, writeCache), the known satellite set and the pending doors all order by it.
 */
export const listReplaces = (at: number, held: number): boolean => at >= held;

/** The cached catalog and when its list was asked; ignore pre-mixed catalogs (#15084). */
function readCacheFile(): { askedAt: number; tools: any[] } | null {
  try {
    const v = JSON.parse(readFileSync(cachePath(), "utf8"));
    if (v?.catalogVersion !== 2) return null;
    return Array.isArray(v?.tools) ? { askedAt: Number(v.asked_at) || 0, tools: v.tools } : null;
  } catch {
    return null;
  }
}

export function readCache(dir = process.cwd()): any[] | null {
  // The file is the whole machine's: a launch narrowed alone (#14720) neither starts from its
  // neighbours' catalog nor leaves them its own.
  if (pinnedCapabilities()) return null;
  const list = readCacheFile()?.tools;
  if (!list?.length) return null;
  const caps = process.env[envName("BRIDGE_CAPABILITIES")] || devOracleCapabilities(dir, authDir());
  if (caps && caps !== "graph,case,settings,oracle,collab") return null;
  const names = new Set(list.map((t) => t?.name));
  return ["look", "case", "oracle", "collab"].every((n) => names.has(tool(n))) ? list : null;
}

/**
 * The catalog to disk, shared by every instance of the grant (#12111): a list asked earlier than
 * the one the file holds is not written — an older answer that arrives last never overwrites a
 * newer list. `askedAt` — taken before the request. Written through a rename: never half a file.
 */
export function writeCache(tools: any[], askedAt: number): void {
  if (pinnedCapabilities()) return;
  try {
    if (!listReplaces(askedAt, readCacheFile()?.askedAt ?? 0)) return;
    mkdirSync(join(cachePath(), ".."), { recursive: true, mode: 0o700 });
    const tmp = `${cachePath()}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify({ catalogVersion: 2, asked_at: askedAt, tools }), {
      mode: 0o600,
    });
    renameSync(tmp, cachePath());
  } catch {
    /* the cache is a convenience, not an obligation */
  }
}

/** The sign-in link from the bridge's refusal, if it named one. */
function loginUrlOf(message: string): string | null {
  return /open in a browser: (\S+)/.exec(message)?.[1] ?? null;
}

/**
 * The handshake. To "sign-in needed" the bridge answers at once and waits for the sign-in in
 * the background; the handshake repeats when the grant lands, ceiling HANDSHAKE_MS. A changed
 * or expired device code (devicewait.ts) is a reason to repeat too. Success always clears the
 * sign-in flag: the grant may have landed from outside (a token file, another bridge).
 */
export async function handshake(
  b: Bridge,
  onLogin: (url: string | null, device: string | null) => void,
  onReady: () => void,
): Promise<void> {
  const deadline = Date.now() + HANDSHAKE_MS;
  for (;;) {
    const stamp = grantStamp();
    try {
      await b.request(
        "initialize",
        {
          protocolVersion: PROTOCOL,
          // answer fields — for this client too (#6637); the stop's interrupt is confirmed (#7519);
          // its wakes close with the missed hints (channel.ts, #6751) — the bridge-local key: the
          // server key is the bridge's to send, an earlier bridge forwards this one to no effect
          capabilities: {
            experimental: {
              ...FIELDS_CAPABILITIES.experimental,
              ...COMPACT_COUNTS,
              [HALTS_CAPABILITY]: {},
              [HINTS_WAKE_KEY]: {},
              ...tellsStages(undefined, "kept"), // the start is kept by startrules.ts
            },
          },
          clientInfo: { name: OPENCODE_CLIENT, version: "1" },
        },
        { timeoutMs: Math.max(1, deadline - Date.now()) },
      );
      break;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (!AUTH_PENDING.test(message)) throw e;
      onLogin(loginUrlOf(message), deviceOf(message));
      const code = codeWatch(authDir(), message);
      while (grantStamp() === stamp) {
        if (Date.now() + AUTH_POLL_MS > deadline) throw e;
        await sleep(AUTH_POLL_MS);
        if (code.moved()) break;
      }
    }
  }
  onReady();
  b.notify("notifications/initialized");
}

/** A slot's handshake (shake) and its readiness, which repeats a failed one at once, once. */
export function slotReady<S extends { bridge: Bridge; ready: Promise<unknown> }>(login: {
  on: (url: string | null, device: string | null) => void;
  done: () => void;
}) {
  const shake = (slot: S): void => {
    slot.ready = handshake(slot.bridge, login.on, login.done);
    slot.ready.catch(() => {});
  };
  const readyFor = async (slot: S): Promise<void> => {
    try {
      await slot.ready;
    } catch {
      shake(slot);
      await slot.ready;
    }
  };
  return { shake, readyFor };
}

export async function listTools(b: Bridge): Promise<any[]> {
  const tools: any[] = [];
  let cursor: string | undefined;
  do {
    const page = await b.request("tools/list", cursor ? { cursor } : {}, {
      timeoutMs: HANDSHAKE_MS,
    });
    for (const t of page?.tools ?? []) tools.push(t);
    cursor = page?.nextCursor;
  } while (cursor);
  return tools;
}

export function textOf(result: any): string {
  return resultToContent(result)
    .map((c) => (c.type === "text" ? c.text : "[image]"))
    .join("\n");
}

/* eslint-enable @typescript-eslint/no-explicit-any */

/** An instance's catalog; `askedAt` — when its list was asked (0 — the cache or nothing). */
export interface Catalog {
  listed: unknown[];
  source: string;
  askedAt: number;
}

/**
 * The one choke point of the catalog (#12111): the first list and every relist land here. A list
 * asked earlier than the one the catalog holds never replaces it — in memory as on disk. A changed
 * list is committed only once `reload` published it: a reload that fails puts the catalog back —
 * only if nothing newer was published meanwhile — and throws, so a retry still sees the change.
 * Called through an instance's one publish queue (relist.ts).
 */
export async function applyList(
  state: Catalog,
  list: unknown[],
  askedAt: number,
  reload: () => Promise<void>,
): Promise<"older" | "same" | "changed"> {
  if (!listReplaces(askedAt, state.askedAt)) return "older";
  const was = { listed: state.listed, askedAt: state.askedAt, source: state.source };
  Object.assign(state, { askedAt, source: words(OPENCODE).fromServer() });
  if (JSON.stringify(list) === JSON.stringify(state.listed)) {
    writeCache(list, askedAt);
    return "same";
  }
  state.listed = list;
  try {
    await reload(); // the transform reads state.listed
  } catch (e) {
    if (state.askedAt === askedAt && state.listed === list) Object.assign(state, was);
    throw e;
  }
  writeCache(list, askedAt);
  return "changed";
}
