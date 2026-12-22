// Codex counts the bridge a required server: a handshake refused, or silent past its startup
// limit, ends the whole session — and with it the way to sign in (graph @nks/nks-dev, nodes
// #13618, #14517). So Codex's initialize and tools/list never end in an error and never wait past
// a limit: whatever the refusal — login, network, any HTTP or JSON-RPC one, the bridge's own —
// its place is taken here by the last server answer (cacheanswer.ts) or, none saved, a built-in
// one with a single tool. The reason goes to the log; the first tool call meets it again and
// tells the human. The server's own answer that comes past the limit is taken in as usual, only
// not sent under an id already answered. Every other client keeps the refusal and the pace.
import { BRIDGE_NAME, envName, SIGN_IN_TOOL, tool, VERSION } from "../delivery/index.ts";
import { isCodexClient } from "../shared/clients.ts";
import { words } from "../shared/lang.ts";
import { MCP_PROTOCOL } from "../shared/mcpsession.ts";
import { REPLAY_ID_PREFIX } from "../shared/seam.ts";
import { lastServerAnswer } from "./cacheanswer.ts";
import { harnessName } from "./client.ts";
import { CFG } from "./config.ts";
import { narrowToolList } from "./narrow.ts";
import { emit, log } from "./streams.ts";
import { servedSignIn } from "./toolsrecheck.ts";
import { noteServedTools, recheckTools } from "./toolsync.ts";
import { type JsonRpcMessage } from "./types.ts";

export type Emit = (m: JsonRpcMessage) => void;

const LIMIT_MS = Number(process.env[envName("BRIDGE_HANDSHAKE_LIMIT_MS")]) || 10_000;

/** Codex's handshakes answered here, their requests perhaps still in flight upstream. */
const given = new WeakSet<JsonRpcMessage>();

/** Codex's own initialize or first tools/list page; a thin bridge's replay is not Codex's. */
export function codexHandshake(msg: JsonRpcMessage, client = harnessName()): boolean {
  if (msg?.id === undefined || msg.id === null) return false;
  if (String(msg.id).startsWith(REPLAY_ID_PREFIX)) return false;
  if (msg.method === "initialize") return isCodexClient(String(msg.params?.clientInfo?.name ?? "")); // not in the state yet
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
  const cached = lastServerAnswer(msg);
  if (msg.method === "tools/list") servedSignIn(!cached);
  if (cached) return cached;
  const reply: JsonRpcMessage = { jsonrpc: "2.0", id: msg.id, result: signInResult(msg) };
  if (msg.method === "tools/list") noteServedTools(reply.result);
  return reply;
}

/** The last server answer for a client whose refusal is not replaced here. */
export const savedAnswer = (msg: JsonRpcMessage): JsonRpcMessage | null =>
  codexHandshake(msg) ? null : lastServerAnswer(msg);

/**
 * `emit` for one request: a Codex handshake is answered once, never with an error, at the limit
 * at the latest. `initialized` — a refused initialize still opens the way to the calls behind it.
 */
export function withinLimit(
  msg: JsonRpcMessage,
  initialized?: () => void,
): { emit: Emit; end: () => void } {
  if (!codexHandshake(msg)) return { emit, end: () => {} };
  let answered = false;
  const answer = (m: JsonRpcMessage): void => {
    answered = true;
    clearTimeout(timer);
    emit(m);
  };
  const instead = (why: string): void => {
    log(`${msg.method}: ${why} — answered in the server's place`);
    given.add(msg);
    answer(standIn(msg));
  };
  const timer = setTimeout(() => instead(`the server is silent for ${LIMIT_MS}ms`), LIMIT_MS);
  const refused = (why: string): void => {
    if (msg.method === "initialize") initialized?.();
    if (answered) log(`${msg.method}: refused after the answer — ${why}`);
    else instead(why);
  };
  return {
    emit: (m) => {
      if (m.id !== msg.id || m.method !== undefined) emit(m);
      else if (m.error) refused(String(m.error.message ?? JSON.stringify(m.error)));
      else if (answered) log(`${msg.method}: a late answer kept back — the harness has its own`);
      else answer(m);
    },
    end: () => {
      if (!answered) refused("the bridge ended the request without an answer");
    },
  };
}

/** The server's live list for `msg`: served — or, past the limit, compared with what was. */
export function noteLiveList(reply: JsonRpcMessage, msg: JsonRpcMessage): void {
  if (reply.result) servedSignIn(false);
  if (given.has(msg)) void recheckTools(() => Promise.resolve(reply), emit);
  else noteServedTools(reply.result, msg);
}
