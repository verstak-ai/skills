// What a graph name is, asked by the plugin (graph @nks/nks-dev, node #8191): a cover names
// the graph rN, a seat holds it as @owner/slug, and only the bridge knows they are one. The
// bridge's table answers without the network; a name it does not know costs one graph list.
// A name the list does not resolve comes back as given: the plugin keeps it uncompared.
import { ID_PREFIX, method, tool } from "../delivery/index.ts";
import { realmList } from "./call.ts";
import { canonicalRealm, resolveShortRealm } from "./realms.ts";
import { type JsonRpcMessage } from "./types.ts";

/** The id prefix of the thin bridge's own graph list call (thin.ts). */
export const THIN_REALMS_ID = `${ID_PREFIX}thin-realms-`;

/**
 * The thin bridge's own graph list (lostplaces.ts `realmListAsk`) comes from the one source,
 * `realmList` (#12113) — the api first, so a satellite without settings tools resolves too.
 * Only the bridge's own id: a harness's call of the realm tool goes upstream as it is.
 */
export function localRealmList(msg: JsonRpcMessage): Promise<JsonRpcMessage> | null {
  const args = msg?.params?.arguments;
  if (msg?.method !== "tools/call" || msg.params?.name !== tool("realm")) return null;
  if (!String(msg.id ?? "").startsWith(THIN_REALMS_ID)) return null;
  if (args?.action !== "list" || Object.keys(args).length !== 1) return null;
  return realmList().then((text) => ({
    jsonrpc: "2.0",
    id: msg.id,
    result: text
      ? { content: [{ type: "text", text }] }
      : { isError: true, content: [{ type: "text", text: "graph list unread" }] },
  }));
}

/**
 * `method("realm") {realm}` → `{realm}`: @owner/slug where known, else the name as given.
 * With `short: true` — `{realm, short}` too: the public rN a launch pair is compared by
 * (#15405); null — the list does not name it.
 */
export function localRealm(msg: JsonRpcMessage): Promise<JsonRpcMessage> | null {
  if (msg?.method !== method("realm")) return null;
  const asked = msg.params?.short === true;
  return canonicalRealm(msg.params?.realm, realmList).then(async (realm) => ({
    jsonrpc: "2.0",
    id: msg.id,
    result: { realm, ...(asked ? { short: await resolveShortRealm(realm, realmList) } : {}) },
  }));
}
