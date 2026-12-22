// The thin bridge's last exit to the harness, and Codex's handshake held to its promise there
// (handshakeanswer.ts), whatever the daemon's release or state: one that hands over takes no
// request for as long as another session's mediator call runs (#13220), an earlier one answers
// the handshake with the login refusal. The request itself lives on — it goes to the successor
// and opens the session there; only its answer is not sent twice.
import { ID_PREFIX } from "../delivery/index.ts";
import {
  answeredInstead,
  answerOnce,
  clientOf,
  codexHandshake,
  type Once,
  THIN_LIMIT_MS,
} from "./handshakeanswer.ts";
import { harnessLine, overLineLimit } from "./linelimit.ts";
import { log, writeTo } from "./streams.ts";
import { toolsPrint } from "./toolsync.ts";
import { type JsonRpcMessage } from "./types.ts";

const LIST_CHANGED = { jsonrpc: "2.0" as const, method: "notifications/tools/list_changed" };
const OWN_LIST = `${ID_PREFIX}thin-tools-`;
const INITIALIZED = "notifications/initialized";

/** `ask` sends the bridge's own request to the session. */
export function thinHandshake(ask: (m: JsonRpcMessage) => void) {
  const open = new Map<string, Once>(); // handshakes asked, by id
  const calls = new Set<string>(); // tool calls in flight, watched while the list is a stand-in
  let client = "";
  let standIn: string | null = null; // print of the list given in the server's place
  let asked = 0;
  const key = (id: unknown) => JSON.stringify(id);
  const line = (m: JsonRpcMessage): void => {
    const text = harnessLine(m, log); // the harness's line limit (linelimit.ts)
    if (text) writeTo(process.stdout, text);
  };
  /** A live list the harness was not given: it is told, if what it holds differs. */
  const compare = (m: JsonRpcMessage): void => {
    const fresh = toolsPrint(m.result);
    if (!standIn || !fresh || overLineLimit(m)) return;
    const same = fresh === standIn;
    // The built-in list again (a single tool) is the daemon's stand-in, not the server's word.
    if (!same || m.result.tools.length > 1) standIn = null;
    if (same) return;
    log("the server's tool list differs from the one given in its place — telling the harness");
    line(LIST_CHANGED);
  };

  return {
    /** A message from the harness, as it came. */
    asked(msg: JsonRpcMessage): void {
      if (msg.method === "initialize") client = clientOf(msg);
      if (standIn && msg.method === "tools/call") calls.add(key(msg.id));
      if (!codexHandshake(msg, client)) return;
      const list = msg.method === "tools/list";
      let live: JsonRpcMessage | null = null; // the daemon's answer under way through `answer`
      const once = answerOnce(msg, THIN_LIMIT_MS, (m) => {
        if (list) standIn = m === live ? null : toolsPrint(m.result);
        line(m);
      });
      open.set(key(msg.id), {
        ...once,
        answer: (m) => {
          live = m;
          open.delete(key(msg.id));
          once.answer(m);
          if (list) compare(m);
        },
      });
    },
    /** Codex's handshake applies nothing and must not fail: it goes again after a broken link. */
    repeats: (msg: JsonRpcMessage): boolean => codexHandshake(msg, client),
    /** Everything the harness gets goes out here. */
    write(m: JsonRpcMessage): void {
      if (m.method !== undefined || m.id == null) return line(m);
      if (String(m.id).startsWith(OWN_LIST)) return compare(m);
      const k = key(m.id);
      const handshake = open.get(k);
      if (handshake) return handshake.answer(m);
      line(m);
      // The session works, the harness still holds the stand-in: an earlier daemon does not say so.
      if (calls.delete(k) && m.result && standIn)
        ask({ jsonrpc: "2.0", id: `${OWN_LIST}${++asked}`, method: "tools/list", params: {} });
    },
    /**
     * Codex, answered in the server's place, has said `initialized` to a daemon that took nothing:
     * the new session hears it after the handshake — unless it still waits in `queue`.
     */
    initializedAgain: (own: JsonRpcMessage, queue: JsonRpcMessage[]): JsonRpcMessage[] =>
      answeredInstead(own) && !queue.some((m) => m.method === INITIALIZED)
        ? [{ jsonrpc: "2.0", method: INITIALIZED }]
        : [],
  };
}
