// Both routes must survive a client's first tools/list cache (#15084, graph @nks/nks-dev).
// A satellite never requests settings. Graph and case also carry the bridge's own seat calls.
import { tool } from "../delivery/index.ts";
import { scoped } from "../shared/scope.ts";
import { CFG } from "./config.ts";
import { UpstreamError } from "./errors.ts";
import { log } from "./streams.ts";
import { type CapabilityGroup, type JsonRpcMessage } from "./types.ts";

export const CAPABILITIES_HEADER = "x-capabilities";
export const SATELLITE_CAPABILITIES = "graph,case,collab,oracle";
const mixed = (): boolean => !CFG.capabilities && !CFG.tools;

const directFallback = scoped(() => ({ unlocked: false }));

/** Whether a 402 balance exhaustion unlocked direct classic tools in this session (#13192 v4). */
export const isDirectFallbackUnlocked = (): boolean => directFallback.unlocked;

/** Unlock direct classic graph/case tools after terminal mediator 402 (#13192 v4). Returns true on transition. */
export function unlockDirectToolsOnQuota(): boolean {
  if (CFG.satellite || !CFG.capabilities || directFallback.unlocked) return false;
  if (!hasOracle() && !hasSecretary()) return false;
  directFallback.unlocked = true;
  return true;
}

const KNOWN_CAPABILITIES = new Set<CapabilityGroup>([
  "oracle",
  "secretary",
  "graph",
  "case",
  "settings",
]);
const CASE_TOOLS = new Set([tool("case"), tool("channel")]);
const SETTINGS_TOOLS = new Set([tool("realm"), tool("org"), tool("admin"), tool("me")]);

/** Parse a comma-separated capability string; null when empty or containing unknown group names. */
export function parseCapabilities(raw: string): Set<CapabilityGroup> | null {
  const parts = raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (!parts.length) return null;
  const out = new Set<CapabilityGroup>();
  for (const p of parts) {
    const canon = p === "collab" ? "secretary" : p;
    if (!KNOWN_CAPABILITIES.has(canon as CapabilityGroup)) return null;
    out.add(canon as CapabilityGroup);
  }
  return out;
}

type Heard = (m: JsonRpcMessage) => void;
type PostOnce = (msg: JsonRpcMessage, heard: Heard, caps: string | null) => Promise<void>;

/** Whether this session's MCP tools include the settings group (the realm tool among them). */
export const hasSettings = (): boolean =>
  !CFG.satellite &&
  (CFG.capabilities ? CFG.capabilities.has("settings") || CFG.capabilities.has("graph") : true);

/** Whether this session exposes the local graph oracle tool downstream. */
export const hasOracle = (): boolean =>
  mixed() || Boolean(CFG.capabilities?.has("oracle") || CFG.tools?.has(tool("oracle")));

/** Frame hints name the secretary only when direct coordination is hidden (#15084). */
export function collabOnly(): boolean {
  const shows = (name: string) =>
    downstreamCapabilityAllows(name) && (CFG.tools?.has(name) ?? true);
  return shows(tool("collab")) && !(shows(tool("case")) && shows(tool("channel")));
}

/** A narrow oracle session (#13150): the oracle is shown, the raw graph read tool is hidden. */
export const isNarrowOracle = (): boolean =>
  hasOracle() &&
  (!downstreamCapabilityAllows(tool("look")) ||
    (CFG.tools !== null && !CFG.tools.has(tool("look"))));

/** Whether this session exposes the local agent-secretary tool downstream. */
export const hasSecretary = (): boolean =>
  mixed() || Boolean(CFG.capabilities?.has("secretary") || CFG.tools?.has(tool("collab")));

/** Keep the transport groups distinct from the harness filter. */
export function upstreamCapabilities(): string {
  if (CFG.satellite && mixed()) return SATELLITE_CAPABILITIES;
  const groups = ["graph", "case"];
  if (hasSettings()) groups.push("settings");
  if (hasOracle()) groups.push("oracle");
  if (hasSecretary()) groups.push("collab");
  return groups.join(",");
}

/** Whether a tool is permitted on the downstream harness surface under `--capabilities`. */
export function downstreamCapabilityAllows(name: string): boolean {
  if (name === tool("stand")) return true;
  if (name === tool("oracle")) return hasOracle();
  if (name === tool("collab")) return hasSecretary();
  if (directFallback.unlocked) {
    if (CASE_TOOLS.has(name)) return true;
    if (SETTINGS_TOOLS.has(name))
      return (
        !CFG.satellite &&
        (Boolean(CFG.capabilities?.has("settings")) ||
          name === tool("realm") ||
          name === tool("me"))
      );
    return true;
  }
  const caps = CFG.capabilities;
  if (!caps) return !CFG.satellite || !SETTINGS_TOOLS.has(name);
  if (CASE_TOOLS.has(name)) return caps.has("case");
  if (SETTINGS_TOOLS.has(name))
    return (
      !CFG.satellite &&
      (caps.has("settings") ||
        (caps.has("graph") && (name === tool("realm") || name === tool("me"))))
    );
  return caps.has("graph");
}

const refusedWord = (set: string, why: string, satellite: boolean): string =>
  satellite
    ? `the server refused the satellite's capability set ${set} on initialize: ${why}`
    : `the server refused capability set ${set} on initialize: ${why}`;

/**
 * One message under the session's capabilities: a narrowed initialize carries X-Capabilities, and
 * its refusal (a JSON-RPC error or a 4xx) comes back naming the refused set — never a retry.
 */
export async function withCapabilities(
  msg: JsonRpcMessage,
  heard: Heard,
  once: PostOnce,
): Promise<void> {
  const upstream = msg?.method === "initialize" ? upstreamCapabilities() : null;
  if (!upstream) return once(msg, heard, null);
  const sat = CFG.satellite;
  const named = (m: JsonRpcMessage): void => {
    if (m.id !== msg.id || !m.error) return heard(m);
    const message = refusedWord(upstream, String(m.error.message ?? JSON.stringify(m.error)), sat);
    log(message);
    heard({ ...m, error: { ...m.error, message } });
  };
  try {
    await once(msg, named, upstream);
  } catch (e) {
    if (!(e instanceof UpstreamError) || e.kind !== "http" || e.outcome !== UpstreamError.NOT_SENT)
      throw e;
    const message = refusedWord(upstream, e.message, sat);
    log(message);
    throw new UpstreamError(message, e.kind, e.presented, e.outcome, false);
  }
}

/** Effective request timeout: upstream mediator calls take >= 240s when timeoutMs is at its 120s default (#13185). */
export function requestTimeoutMs(msg: JsonRpcMessage): number {
  const called =
    msg.method === "tools/call" && typeof (msg.params as { name?: unknown })?.name === "string"
      ? String((msg.params as { name: string }).name)
      : "";
  const isMediator = called === tool("oracle") || called === tool("collab");
  return isMediator && CFG.timeoutMs === 120_000 ? 240_000 : CFG.timeoutMs;
}
