// One short MCP session under the bridge's own key, outside any harness session: initialize,
// calls by name, close (graph @nks/nks-dev, nodes #9325, #9174). `prepare` reads the graph
// with it; the daemon's orchestrator reads the human's launcher descriptions (#5042).
import { addressHeader, addressVersion } from "./api/public-version.ts";
import { namedFetch } from "./http.ts";
import { journeyPing } from "./journey.ts";

const TIMEOUT_MS = 8_000;
/** The MCP revision the bridge speaks by itself. */
export const MCP_PROTOCOL = "2025-06-18";

type Rpc = {
  id?: unknown;
  result?: {
    isError?: boolean;
    content?: { type?: string; text?: string }[];
    structuredContent?: unknown;
  };
  error?: unknown;
};

/** The answers a POST carried: one JSON body or the data lines of a stream. */
function answers(text: string): Rpc[] {
  const t = text.trim();
  if (t.startsWith("{")) return [JSON.parse(t) as Rpc];
  return t
    .split(/\r?\n/)
    .filter((l) => l.startsWith("data:"))
    .flatMap((l) => {
      try {
        return [JSON.parse(l.slice(5)) as Rpc];
      } catch {
        return [];
      }
    });
}

export interface McpCallResult {
  isError: boolean;
  text: string;
  structured?: unknown;
}

export interface McpSession {
  prepared: () => Promise<void>;
  open: () => Promise<void>;
  /** The answer's text; a refusal (error or isError) throws. */
  call: (name: string, args: Record<string, unknown>) => Promise<string>;
  /** The answer with refusal text and structuredContent preserved. */
  callResult: (name: string, args: Record<string, unknown>) => Promise<McpCallResult>;
  close: () => Promise<void>;
}

/** A request's way out: the daemon's own down window wraps every one (bridge windowfetch.ts). */
export type Through = (send: () => Promise<Response>) => Promise<Response>;
const direct: Through = (send) => send();

/** One MCP session against the server under the key: initialize, then calls by name. */
export function mcpSession(
  url: string,
  token: string,
  client = "bridge",
  through: Through = direct,
): McpSession {
  let sid: string | null = null;
  let n = 0;
  const post = async (body: Record<string, unknown>): Promise<Rpc | null> => {
    const res = await through(() =>
      namedFetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          authorization: `Bearer ${token}`,
          "mcp-protocol-version": MCP_PROTOCOL,
          [addressHeader]: addressVersion,
          ...(sid ? { "mcp-session-id": sid } : {}),
        },
        body: JSON.stringify({ jsonrpc: "2.0", ...body }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }),
    );
    if (!res.ok) throw new Error(String(res.status));
    sid = res.headers.get("mcp-session-id") ?? sid;
    if (!("id" in body)) return null;
    return answers(await res.text()).find((a) => a.id === body.id) ?? null;
  };
  const callResult = async (
    name: string,
    args: Record<string, unknown>,
  ): Promise<McpCallResult> => {
    const a = await post({ id: ++n, method: "tools/call", params: { name, arguments: args } });
    if (a?.error) {
      const msg = (a.error as { message?: unknown })?.message;
      return { isError: true, text: typeof msg === "string" ? msg : JSON.stringify(a.error) };
    }
    if (!a?.result) return { isError: true, text: "empty response" };
    return {
      isError: Boolean(a.result.isError),
      text: (a.result.content ?? []).map((c) => c.text ?? "").join("\n"),
      structured: a.result.structuredContent,
    };
  };
  return {
    open: async (): Promise<void> => {
      const info = { name: client, version: "1" };
      await post({
        id: ++n,
        method: "initialize",
        params: { protocolVersion: MCP_PROTOCOL, capabilities: {}, clientInfo: info },
      });
      await post({ method: "notifications/initialized" });
    },
    call: async (name: string, args: Record<string, unknown>): Promise<string> => {
      const r = await callResult(name, args);
      if (r.isError) throw new Error("refused");
      return r.text;
    },
    callResult,
    prepared: async () => {
      if (sid) await journeyPing(url, token, sid, MCP_PROTOCOL, "folder_prepared", through);
    },
    /** The session ended on the server too (graph @nks/nks-dev, node #9174); a refusal — no matter. */
    close: async (): Promise<void> => {
      if (!sid) return;
      const headers = {
        authorization: `Bearer ${token}`,
        "mcp-session-id": sid,
        [addressHeader]: addressVersion,
      };
      await through(() =>
        namedFetch(url, { method: "DELETE", headers, signal: AbortSignal.timeout(TIMEOUT_MS) }),
      )
        .then((r) => r.body?.cancel())
        .catch(() => {});
    },
  };
}
