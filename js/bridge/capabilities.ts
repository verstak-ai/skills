// The session's tool groups, named by the client on initialize (graph @nks/nks-dev, nodes #12111,
// #12113, #12951): a satellite seat opens with graph and case only; a root session names none — all
// groups. Under `--capabilities` (e.g. `oracle` or `oracle,case`), the bridge opens upstream with
// `graph,case` (unless `settings` is also included) so the server accepts standing headers and the
// server's oracle signs its writes with the seat, while narrowing the downstream harness tool list.
import { tool } from "../delivery/index.ts";
import { scoped } from "../shared/scope.ts";
import { CFG } from "./config.ts";
import { UpstreamError } from "./errors.ts";
import { log } from "./streams.ts";
import { type CapabilityGroup, type JsonRpcMessage } from "./types.ts";

export const CAPABILITIES_HEADER = "x-capabilities";
export const SATELLITE_CAPABILITIES = "graph,case";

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
  Boolean(CFG.capabilities?.has("oracle") || CFG.tools?.has(tool("oracle")));

/** A narrow oracle session (#13150): the oracle is shown, the raw graph read tool is hidden. */
export const isNarrowOracle = (): boolean =>
  hasOracle() && !downstreamCapabilityAllows(tool("look"));

/** Whether this session exposes the local agent-secretary tool downstream. */
export const hasSecretary = (): boolean =>
  Boolean(CFG.capabilities?.has("secretary") || CFG.tools?.has(tool("collab")));

/** Upstream X-Capabilities header: null means all groups; mediator sessions ask for server oracle/collab first (#12111, #12990). */
export function upstreamCapabilities(includeMediators = true): string | null {
  if (CFG.satellite && !CFG.capabilities) return SATELLITE_CAPABILITIES;
  if (!CFG.capabilities) return null;
  const wantMediators = includeMediators && (hasOracle() || hasSecretary());
  if (!wantMediators)
    return !CFG.satellite && (CFG.capabilities.has("settings") || CFG.capabilities.has("graph"))
      ? "graph,case,settings"
      : SATELLITE_CAPABILITIES;
  const groups = ["graph", "case"];
  if (!CFG.satellite && (CFG.capabilities.has("settings") || CFG.capabilities.has("graph")))
    groups.push("settings");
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
  if (!caps) return true;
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
  const upstream = msg?.method === "initialize" ? upstreamCapabilities(true) : null;
  if (!upstream) return once(msg, heard, null);
  const sat = CFG.satellite;
  const fallback = hasOracle() || hasSecretary() ? upstreamCapabilities(false) : undefined;
  let rpcRefused: JsonRpcMessage | null = null;
  const named = (m: JsonRpcMessage): void => {
    if (m.id !== msg.id || !m.error) return heard(m);
    if (fallback !== undefined) {
      rpcRefused = m;
      return;
    }
    const message = refusedWord(upstream, String(m.error.message ?? JSON.stringify(m.error)), sat);
    log(message);
    heard({ ...m, error: { ...m.error, message } });
  };
  try {
    await once(msg, named, upstream);
    if (rpcRefused && fallback !== undefined) {
      log(`server has no ${upstream} capability yet — falling back to ${fallback ?? "default"}`);
      await once(msg, heard, fallback);
    }
  } catch (e) {
    if (!(e instanceof UpstreamError) || e.kind !== "http" || e.outcome !== UpstreamError.NOT_SENT)
      throw e;
    if (fallback !== undefined) {
      log(`server has no ${upstream} capability yet — falling back to ${fallback ?? "default"}`);
      await once(msg, heard, fallback);
      return;
    }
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
