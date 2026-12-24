// Service reads of a plugin older than this bridge (#9817, #13152): under a narrowed profile (e.g.
// oracle,collab) its own SERVICE_ID-prefixed read-only calls (whoami, realm list, search, look)
// bypass outsideSetRefusal over a short-lived full-capability MCP session. The present plugin asks
// the bridge for the start's word instead (stagestart.ts).
import { tool } from "../delivery/index.ts";
import { rememberMindRealmList } from "../shared/mindslice.ts";
import { SERVICE_ID } from "../shared/serviceid.ts";
import { downstreamCapabilityAllows } from "./capabilities.ts";
import { toolSet } from "./narrow.ts";
import { burstFullCapCall } from "./ownmind.ts";
import { learnRealmList } from "./realms.ts";
import type { JsonRpcMessage } from "./types.ts";

function isServiceSliceRead(name: string, args: Record<string, unknown>): boolean {
  if (name === tool("me")) return args.action === "whoami";
  if (name === tool("realm")) return args.action === "list";
  if (name === tool("search")) return true;
  // A slice row's whole body by its number (#13631): a read, never a write.
  if (name === tool("look")) return true;
  return false;
}

export function localServiceSlice(msg: JsonRpcMessage): Promise<JsonRpcMessage> | null {
  if (msg?.method !== "tools/call" || typeof msg.id !== "string" || !msg.id.startsWith(SERVICE_ID))
    return null;
  const name = String(msg.params?.name ?? "");
  const set = toolSet();
  const hidden = !downstreamCapabilityAllows(name) || Boolean(set && !set.has(name));
  if (!hidden) return null;
  const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
  if (!isServiceSliceRead(name, args)) return null;
  return (async () => {
    try {
      const got = await burstFullCapCall(name, args);
      if (!got.isError && name === tool("realm") && args.action === "list") {
        learnRealmList(got.text);
        rememberMindRealmList(got.text, got.structured);
      }
      return {
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          ...(got.isError ? { isError: true } : {}),
          content: [{ type: "text", text: got.text }],
          ...(got.structured !== undefined ? { structuredContent: got.structured } : {}),
        },
      };
    } catch (e) {
      return {
        jsonrpc: "2.0",
        id: msg.id,
        result: { isError: true, content: [{ type: "text", text: (e as Error).message }] },
      };
    }
  })();
}
