// Codex counts the bridge a required server: a handshake refused, or silent past its startup
// limit, ends the whole session — and with it the way to sign in (graph @nks/nks-dev, nodes
// #13618, #14517). So Codex's initialize and tools/list never end in an error and never wait past
// a limit: whatever the refusal — login, network, any HTTP or JSON-RPC one, the bridge's own —
// its place is taken here by the last server answer (cacheanswer.ts) or, none saved, a built-in
// one with a single tool. The reason goes to the log; the first tool call meets it again and
// tells the human. Every other client keeps the refusal and the pace.
//
// Two callers: the engine (earlyanswer.ts), and the thin bridge at the harness's stdio
// (thin-handshake.ts) — the engine may live in a daemon that takes no requests while it hands
// over, or in a release that knows nothing of this.
import { BRIDGE_NAME, envName, SIGN_IN_TOOL, tool, VERSION } from "../delivery/index.ts";
import { isCodexClient } from "../shared/clients.ts";
import { words } from "../shared/lang.ts";
import { MCP_PROTOCOL } from "../shared/mcpsession.ts";
import { REPLAY_ID_PREFIX } from "../shared/seam.ts";
import { lastServerAnswer } from "./cacheanswer.ts";
import { CFG } from "./config.ts";
import { overLineLimit } from "./linelimit.ts";
import { narrowToolList } from "./narrow.ts";
import { log } from "./streams.ts";
import { servedSignIn } from "./toolsrecheck.ts";
import { noteServedTools } from "./toolsync.ts";
import { type JsonRpcMessage } from "./types.ts";

export type Emit = (m: JsonRpcMessage) => void;

/** The engine's limit; the thin bridge's is a fifth longer, so that the engine answers first. */
export const ENGINE_LIMIT_MS = Number(process.env[envName("BRIDGE_HANDSHAKE_LIMIT_MS")]) || 10_000;
export const THIN_LIMIT_MS = ENGINE_LIMIT_MS * 1.2;

/** Requests answered in the server's place, perhaps still in flight upstream. */
const given = new WeakSet<JsonRpcMessage>();
export const answeredInstead = (msg: JsonRpcMessage): boolean => given.has(msg);

export const clientOf = (init: JsonRpcMessage): string =>
  String(init.params?.clientInfo?.name ?? "");

/** Codex's own initialize or first tools/list page; a thin bridge's replay is not Codex's. */
export function codexHandshake(msg: JsonRpcMessage, client: string): boolean {
  if (msg?.id === undefined || msg.id === null) return false;
  if (String(msg.id).startsWith(REPLAY_ID_PREFIX)) return false;
  if (msg.method === "initialize") return isCodexClient(clientOf(msg));
  return msg.method === "tools/list" && !msg.params?.cursor && isCodexClient(client);
}

/** One tool this session may call (narrow.ts): any call meets the login or the refusal. */
function signInTools(): Record<string, unknown>[] {
  const rest = ["orient", "case", "oracle", "collab", "stand"].map((name) => tool(name));
  const known = [tool("me"), ...(CFG.tools ?? []), ...rest];
  const asked = { jsonrpc: "2.0" as const, result: { tools: known.map((name) => ({ name })) } };
  const name: unknown = narrowToolList(asked).result?.tools?.[0]?.name;
  if (!name) return [];
  const inputSchema = { type: "object", additionalProperties: true };
  return [{ name, description: words(SIGN_IN_TOOL).description(), inputSchema }];
}

function signInResult(msg: JsonRpcMessage): Record<string, unknown> {
  if (msg.method !== "initialize") return { tools: signInTools() };
  const asked: unknown = msg.params?.protocolVersion;
  return {
    protocolVersion: typeof asked === "string" && asked ? asked : MCP_PROTOCOL,
    capabilities: { tools: { listChanged: true } },
    serverInfo: { name: BRIDGE_NAME, version: VERSION },
  };
}

/** The answer in the server's place. The built-in one is never saved as the server's. */
function standIn(msg: JsonRpcMessage): JsonRpcMessage {
  const saved = lastServerAnswer(msg);
  const cached = saved && !overLineLimit(saved) ? saved : null;
  if (msg.method === "tools/list") servedSignIn(!cached);
  if (cached) return cached;
  const reply: JsonRpcMessage = { jsonrpc: "2.0", id: msg.id, result: signInResult(msg) };
  if (msg.method === "tools/list") noteServedTools(reply.result);
  return reply;
}

export interface Once {
  /** What came for the request: written if it is the first answer and no refusal. */
  answer: Emit;
  /** Nothing more will come. */
  end: () => void;
}

/** One Codex handshake: `write` gets exactly one answer, at the limit at the latest. */
export function answerOnce(
  msg: JsonRpcMessage,
  limitMs: number,
  write: Emit,
  onRefused?: () => void,
): Once {
  let answered = false;
  const first = (m: JsonRpcMessage): void => {
    answered = true;
    clearTimeout(timer);
    write(m);
  };
  const instead = (why: string): void => {
    log(`${msg.method}: ${why} — answered in the server's place`);
    given.add(msg);
    first(standIn(msg));
  };
  const timer = setTimeout(() => instead(`no answer for ${limitMs}ms`), limitMs);
  const refused = (why: string): void => {
    onRefused?.();
    if (answered) log(`${msg.method}: refused after the answer — ${why}`);
    else instead(why);
  };
  return {
    answer: (m) => {
      if (m.error) refused(String(m.error.message ?? JSON.stringify(m.error)));
      else if (answered) log(`${msg.method}: a late answer kept back — the harness has its own`);
      else if (overLineLimit(m)) refused("the answer is over the harness's line limit");
      else first(m);
    },
    end: () => {
      if (!answered) refused("the bridge ended the request without an answer");
    },
  };
}
