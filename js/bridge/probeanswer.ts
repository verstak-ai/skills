// A client of a later MCP revision probes the server before it shakes hands: Codex sends
// `server/discover` (revision 2026-07-28) and falls back to initialize only on "Method not found"
// (graph @nks/nks-dev, node #14739). Nothing goes upstream before initialize (preinitialize.ts),
// so the bridge says it itself, at once: the thin bridge at the harness's stdio, whatever the
// daemon's state or release, and the session for a thin bridge of an earlier release.
import { method } from "../delivery/index.ts";
import { type JsonRpcMessage } from "./types.ts";

const OWN = method("");
/** What a session holds until initialize arrives, or answers itself. */
const held = (name: string): boolean =>
  name === "initialize" || name === "ping" || name.startsWith("tools/") || name.startsWith(OWN);

/** The refusal of a request no session serves before initialize; null — the message goes on. */
export function probeAnswer(msg: JsonRpcMessage): JsonRpcMessage | null {
  if (typeof msg?.method !== "string" || msg.id === undefined || msg.id === null) return null;
  if (held(msg.method)) return null;
  return { jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: "Method not found" } };
}
