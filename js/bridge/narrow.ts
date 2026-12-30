// What the harness sees of the tool list: the list weighs on every agent request,
// so the bridge narrows only the harness's copy — the shared reply cache keeps the
// full list, and the bridge itself still calls any move on the server. Four narrowings:
// downstream `--capabilities` (e.g. `oracle` hiding raw graph tools behind the server's oracle),
// `--tools a,b,c`, the channel tool's schema without the bridge's internal seat moves, and the
// oracle tool shown in its public form over the server's list of either form (#15557).
import { ACTION_LIST_RE, ID_PREFIX, NARROW, ORACLE_WORDS, tool } from "../delivery/index.ts";
import { SURFACE_CLIENT } from "../shared/clients.ts";
import { words } from "../shared/lang.ts";
import { downstreamCapabilityAllows, hasOracle, hasSecretary } from "./capabilities.ts";
import { CFG } from "./config.ts";
import { harnessAsksFields } from "./fields.ts";
import { oracleEnginePath } from "./oracle-engine-load.ts";
import {
  ORACLE_PUBLIC_FIELDS,
  ORACLE_TOOL_NAME,
  oraclePublicFields,
  oracleTool,
} from "./oracle-tool.ts";
import { SECRETARY_TOOL_NAME } from "./secretary-tool.ts";
import { STAND_TOOL_NAME } from "./standtool.ts";
import { state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";

/** Channel moves the bridge makes itself; removed from the action list. */
const PLACE_MOVES = new Set(["mint", "connect", "sessions"]);
/** Channel schema fields only those moves take (per the server's field descriptions, 0.97.1). */
const PLACE_FIELDS = ["ttl_seconds", "mute_siblings"];

function clientName(): string {
  const info = (state.initParams as { clientInfo?: { name?: unknown } } | null)?.clientInfo;
  return typeof info?.name === "string" ? info.name : "";
}

/** Tool names the harness sees under `--tools`; null — all allowed by capabilities. */
export function toolSet(): Set<string> | null {
  return CFG.tools ? new Set([...CFG.tools, STAND_TOOL_NAME]) : null;
}

/**
 * The bridge's own realm list after a lost seat (lostplaces.ts) passes the session
 * input; matched by the whole call, not the id prefix, so a harness call outside
 * --tools is not let through. The bridge's other own moves (replay, resume) go to the
 * server directly, bypassing the session input, and never meet this check.
 */
const ownRealmList = (msg: JsonRpcMessage): boolean =>
  String(msg.id ?? "").startsWith(`${ID_PREFIX}thin-realms-`) &&
  msg.params?.name === tool("realm") &&
  String(msg.params?.arguments?.action ?? "") === "list";

/** The tools this session's capabilities show, as refusals name them. */
export function visibleCapabilitySummary(): string {
  const shown = [STAND_TOOL_NAME];
  if (hasOracle()) shown.push(ORACLE_TOOL_NAME);
  if (hasSecretary()) shown.push(SECRETARY_TOOL_NAME);
  const hasCap = (c: "graph" | "case" | "settings"): boolean =>
    CFG.capabilities === null || CFG.capabilities.has(c);
  if (hasCap("case")) shown.push(tool("case"), tool("channel"));
  if (hasCap("settings") && !CFG.satellite)
    shown.push(tool("realm"), tool("org"), tool("admin"), tool("me"));
  else if (!CFG.satellite && hasCap("graph")) shown.push(tool("realm"), tool("me"));
  if (hasCap("graph")) shown.push(`${tool("orient")}, …`);
  return shown.sort().join(", ");
}

/** Refusal aloud for a call outside `--capabilities` or `--tools`. */
export function outsideSetRefusal(msg: JsonRpcMessage): JsonRpcMessage | null {
  if (msg?.method !== "tools/call" || msg.id === undefined || msg.id === null) return null;
  if (ownRealmList(msg)) return null;
  const name = String(msg.params?.name ?? "");
  if (!downstreamCapabilityAllows(name)) {
    const caps = CFG.capabilities ? [...CFG.capabilities].join(",") : "default";
    const text = words(ORACLE_WORDS).outsideCapability(name, caps, visibleCapabilitySummary());
    return {
      jsonrpc: "2.0",
      id: msg.id,
      result: { isError: true, content: [{ type: "text", text }] },
    };
  }
  const set = toolSet();
  if (!set || set.has(name)) return null;
  const list = [...set].sort().join(", ");
  const text = words(NARROW).outsideSet(name, list);
  return {
    jsonrpc: "2.0",
    id: msg.id,
    result: { isError: true, content: [{ type: "text", text }] },
  };
}

/**
 * outputSchema reaches only a harness that asked for answer fields (fields.ts, graph
 * @nks/nks-dev, node #6731): the harness checks structuredContent against it.
 */
type Tool = {
  name?: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
};

/** Drops the bridge's moves from the action list "one of: a | b | c" in a description. */
function withoutPlaceMoves(text: string): string {
  return text.replace(
    ACTION_LIST_RE,
    (_, head: string, list: string) =>
      head +
      list
        .split("|")
        .map((s) => s.trim())
        .filter((s) => !PLACE_MOVES.has(s))
        .join(" | "),
  );
}

function withoutSchema(t: Tool): Tool {
  const { outputSchema: _, ...rest } = t;
  return rest;
}

function channelForHarness(t: Tool): Tool {
  const schema = t.inputSchema;
  const props = schema?.properties as Record<string, Record<string, unknown>> | undefined;
  if (!schema || !props) return t;
  const kept: Record<string, Record<string, unknown>> = {};
  for (const [k, v] of Object.entries(props)) if (!PLACE_FIELDS.includes(k)) kept[k] = v;
  const action = kept.action;
  if (action) {
    const a = { ...action };
    if (typeof a.description === "string") a.description = withoutPlaceMoves(a.description);
    if (Array.isArray(a.enum)) a.enum = a.enum.filter((x) => !PLACE_MOVES.has(String(x)));
    kept.action = a;
  }
  const next: Record<string, unknown> = { ...schema, properties: kept };
  if (Array.isArray(schema.required))
    next.required = schema.required.filter((r) => !PLACE_FIELDS.includes(String(r)));
  return { ...t, inputSchema: next };
}

/** The names the call's parts carry on either form; the harness is shown the public three only. */
const REPLACED = new Set(["what", "why", "intention", "text", "provenance"]);
/** The server's field a public one stands for when the server's list is the former one. */
const FORMER: Record<string, string> = { intention: "why", text: "what", provenance: "provenance" };

const objectOf = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/**
 * The harness's copy of the oracle tool (graph @nks/nks-dev, #15557): the three public questions
 * over the server's list of either form — each with the node's words and the constraints of the
 * server's own field — then every other field as the server described it. The cached reply and
 * the upstream schemas keep the server's list untouched: the surface check and the gateway's key
 * support (#13545) read the original.
 */
function oracleForHarness(t: Tool): Tool {
  const schema = t.inputSchema ?? { type: "object" };
  const props = objectOf(schema.properties) as Record<string, Record<string, unknown>>;
  const pub = oraclePublicFields();
  const properties: Record<string, Record<string, unknown>> = {};
  for (const name of ORACLE_PUBLIC_FIELDS) {
    const { description: _, ...constraints } = props[name] ?? objectOf(props[FORMER[name]]);
    properties[name] = { ...constraints, ...pub[name] };
  }
  for (const [k, v] of Object.entries(props)) if (!REPLACED.has(k)) properties[k] = v;
  const mapped = (Array.isArray(schema.required) ? schema.required : []).map((r) => {
    const name = String(r);
    return name === "why" ? "intention" : name === "what" ? "text" : name;
  });
  // The bridge refuses a pair without both halves, whoever lists the tool (oracle-fields.ts).
  const required = [
    "intention",
    "text",
    ...mapped.filter((r) => r !== "intention" && r !== "text"),
  ];
  return {
    ...t,
    description: words(ORACLE_WORDS).description(),
    inputSchema: { ...schema, properties, required },
  };
}

/** The harness's copy of tools/list; the original reply goes to the shared cache untouched. */
export function narrowToolList(reply: JsonRpcMessage): JsonRpcMessage {
  const tools = reply?.result?.tools;
  if (!Array.isArray(tools) || clientName() === SURFACE_CLIENT) return reply;
  const set = toolSet();
  const fields = harnessAsksFields();
  const base = [...(tools as Tool[])];
  if (oracleEnginePath() && hasOracle() && !base.some((t) => t?.name === ORACLE_TOOL_NAME)) {
    base.push(oracleTool());
  }
  const shown = base
    .filter((t) => {
      const name = String(t?.name ?? "");
      return downstreamCapabilityAllows(name) && (!set || set.has(name));
    })
    .map((t) => (t?.name === tool("channel") ? channelForHarness(t) : t))
    .map((t) => (t?.name === ORACLE_TOOL_NAME ? oracleForHarness(t) : t))
    .map((t) => (fields || !t || !("outputSchema" in t) ? t : withoutSchema(t)));
  return { ...reply, result: { ...reply.result, tools: shown } };
}
