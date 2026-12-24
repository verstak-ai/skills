import { CLIENTS, envName } from "../delivery/index.ts";

// Own bridge clients that read a handshake refusal with a login link themselves and
// wait for the login, repeating the handshake: the OpenCode plugin and the surface
// export (`make surface`) (graph @nks/nks-dev, nodes #4664, #4790). Every other
// handshake is a harness's. The plugin raises the bridge lazily and again after idle;
// a surface snapshot written from a cached answer on a dead grant would pass for live.
// The pi extension reads the refusal too but is left out on purpose (js/extension/tools.ts,
// node #4795): like a harness it gets the cache on a dead grant, so its tools stand at once
// and the first call carries the login link; it meets the refusal only on an empty cache.
export const OPENCODE_CLIENT = CLIENTS.opencode;
export const SURFACE_CLIENT = "export-surface"; // scripts/export-surface.mjs, literal: .mjs cannot import TS
export const OWN_CLIENTS: ReadonlySet<string> = new Set([OPENCODE_CLIENT, SURFACE_CLIENT]);

// Clients that get the standing frame as an MCP notification rather than through a
// local watchdog (graph @nks/nks-dev, node #4895). Others hear only through the watchdog;
// without it the bridge is deaf and leaves the seat itself (bridge/leave.ts).
export const PI_CLIENT = CLIENTS.pi;
export const NOTIFIED_CLIENTS: ReadonlySet<string> = new Set([PI_CLIENT, OPENCODE_CLIENT]);

// Host version for attrs.harness_version (graph @nks/nks-dev, node #6226): the plugin
// and the extension pass the host's version in this variable at launch, since their
// handshake clientInfo.version is their own, not the host's.
export const HARNESS_VERSION_ENV = envName("HARNESS_VERSION");
// Skill set root for attrs.skills (#6226): a bridge outside the set learns it only from this variable.
export const SKILLS_ROOT_ENV = envName("SKILLS_ROOT");
// A set is recognised by the delivery bridge inside it, at `<root>/<BRIDGE_SKILL>/scripts/<BRIDGE_FILE>`
// (bridge/skillset.ts, opencode/skillread.ts, #6847).
export const HOSTED_CLIENTS: ReadonlySet<string> = new Set([PI_CLIENT, OPENCODE_CLIENT]);

/** Antigravity harness (CLI, App, IDE): hooks deliver usage and confirm stop via the daemon (#11537). */
export const isAntigravityClient = (name: string): boolean => /antigravity|\bagy\b/i.test(name);

/** Codex harness: its handshake names it "codex-mcp-client" (codex-cli 0.154.0). */
export const isCodexClient = (name: string): boolean => /codex/i.test(name);

/** Clients whose usage snapshots the bridge accepts into attrs.usage. */
export const usageClient = (name: string): boolean =>
  HOSTED_CLIENTS.has(name) || isAntigravityClient(name);

/**
 * The session a Codex tool call belongs to — the number its hooks carry as `session_id` (observed on
 * codex-cli 0.179.0); another client or an older Codex names none.
 */
export function codexSession(params: unknown): string | null {
  const meta = (params as { _meta?: Record<string, unknown> } | null)?._meta;
  const turn = meta?.["x-codex-turn-metadata"] as { session_id?: unknown } | null | undefined;
  return typeof turn?.session_id === "string" ? turn.session_id : null;
}
