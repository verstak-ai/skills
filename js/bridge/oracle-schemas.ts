// Upstream schema compaction and trace logging helpers for the local graph oracle
// (graph @nks/nks-dev, nodes #12953, #12956).
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

import { envName, ID_PREFIX } from "../delivery/index.ts";
import { type ChatToolDef } from "../shared/api/models.ts";
import { envOf } from "../shared/scope.ts";
import { CFG } from "./config.ts";
import { annotateToolList } from "./moment.ts";
import { OWN_CALL_PREFIX } from "./repeat.ts";
import { ensureStanding } from "./standing.ts";
import { loadServerCache, saveServerCache } from "./store.ts";
import { type CachedToolSchema, noteToolSchemas, upstreamToolSchemas } from "./toolsync.ts";
import { post, state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";

export const ESCALATE_TOOL: ChatToolDef = {
  type: "function",
  function: {
    name: "escalate_to_critique",
    description: "Escalate mid-navigation to the stronger cross-holon critique model.",
    parameters: {
      type: "object",
      properties: { reason: { type: "string" } },
      required: ["reason"],
    },
  },
};

export const extractRefs = (text: string): string[] => [
  ...new Set([...text.matchAll(/#(\d+)/g)].map((m) => m[1])),
];

function trimSchema(s: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!s || typeof s !== "object") return { type: "object", properties: {} };
  const props = s.properties as Record<string, Record<string, unknown>> | undefined;
  if (!props) return { type: "object", properties: {} };
  const next: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(props)) {
    if (!v || typeof v !== "object") continue;
    const copy: Record<string, unknown> = { ...v };
    if (typeof copy.description === "string") copy.description = copy.description.slice(0, 140);
    if (copy.items && typeof copy.items === "object")
      copy.items = trimSchema(copy.items as Record<string, unknown>);
    next[k] = copy;
  }
  return {
    type: "object",
    properties: next,
    ...(Array.isArray(s.required) ? { required: s.required } : {}),
  };
}

export function toToolDef(schema: CachedToolSchema): ChatToolDef {
  const firstLine =
    (schema.description ?? schema.name).split("\n")[0]?.slice(0, 180) ?? schema.name;
  return {
    type: "function",
    function: {
      name: schema.name,
      description: firstLine,
      parameters: trimSchema(schema.inputSchema),
    },
  };
}

export async function ensureUpstreamSchemas(): Promise<Map<string, CachedToolSchema>> {
  const map = upstreamToolSchemas();
  if (map.size > 0) return map;
  const cached = loadServerCache().tools;
  if (cached) noteToolSchemas(cached);
  if (map.size > 0) return map;
  const id = `${ID_PREFIX}oracle-tools-${++state.reinitCounter}`;
  let got: JsonRpcMessage | null = null;
  await post(
    { jsonrpc: "2.0", id, method: "tools/list", params: {} },
    (m) => {
      if (m.id === id) got = m;
    },
    true,
  );
  const reply = got as JsonRpcMessage | null;
  if (reply?.result) {
    annotateToolList(reply);
    saveServerCache({ tools: reply.result });
  }
  return map;
}

let mediatorSeq = 0;

/**
 * Forward a mediator call directly to upstream nks-mcp when the server already advertises
 * that tool (#12984, #12993). Returns null when the server lacks the tool or local-only override is set.
 */
export async function callUpstreamMediator(
  name: string,
  args: Record<string, unknown>,
  callerId: string | number | null | undefined,
): Promise<JsonRpcMessage | null> {
  if (envOf(envName("ORACLE_LOCAL_ONLY"))?.trim() === "1") return null;
  const schemas = await ensureUpstreamSchemas();
  if (!schemas.has(name)) return null;
  await ensureStanding();
  const id = `${OWN_CALL_PREFIX}med-${++mediatorSeq}`;
  let got: JsonRpcMessage | null = null;
  await post(
    { jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } },
    (m) => {
      if (m.id === id) got = m;
    },
  );
  const reply = got as JsonRpcMessage | null;
  if (!reply) return null;
  if (reply.error) {
    return {
      jsonrpc: "2.0",
      id: callerId ?? null,
      result: {
        isError: true,
        content: [
          { type: "text", text: String(reply.error.message ?? JSON.stringify(reply.error)) },
        ],
      },
    };
  }
  return { jsonrpc: "2.0", id: callerId ?? null, result: reply.result };
}

export function recordOracleTrace(row: Record<string, unknown>): void {
  try {
    mkdirSync(CFG.authDir, { recursive: true, mode: 0o700 });
    appendFileSync(join(CFG.authDir, "oracle-traces.jsonl"), JSON.stringify(row) + "\n", {
      mode: 0o600,
    });
  } catch {
    /* non-fatal */
  }
}
