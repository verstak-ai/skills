// The stand-ins a blocked handshake serves instead of the server (#4790, graph
// @nks/nks-dev): initialize and tools/list answered from the last cached server
// answer when the network or the login is down, and the harness's own name read
// apart — own clients retry handshake refusals themselves and keep the plain
// refusal, so the stand-in is never served to them.
import { OWN_CLIENTS } from "../shared/clients.ts";
import { annotateToolList } from "./moment.ts";
import { narrowToolList } from "./narrow.ts";
import { loadServerCache } from "./store.ts";
import { noteServedTools } from "./toolsync.ts";
import { state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";

// initialize/tools/list blocked by network or login are answered from the last cached server answer (#4790).
export function lastServerAnswer(msg: JsonRpcMessage): JsonRpcMessage | null {
  const cache = loadServerCache();
  const result =
    msg?.method === "initialize"
      ? cache.init
      : msg?.method === "tools/list" && !msg.params?.cursor
        ? cache.tools
        : null;
  if (!result) return null;
  const reply: JsonRpcMessage = { jsonrpc: "2.0", id: msg.id, result };
  if (msg?.method !== "tools/list") return reply;
  annotateToolList(reply);
  const shown = narrowToolList(reply);
  noteServedTools(shown.result);
  return shown;
}

// Own clients retry handshake refusals until login and keep the plain refusal (#4790).
export function ownClient(): boolean {
  const info = (state.initParams as { clientInfo?: { name?: unknown } } | null)?.clientInfo;
  return typeof info?.name === "string" && OWN_CLIENTS.has(info.name);
}
