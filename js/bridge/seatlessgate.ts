// A seatless run (bbrun.ts) until its first turn: the plugin's return and watchdog are answered
// here, before any upstream session or socket. The return is deferred, not refused: the harness
// session it names is bound now, the answer says `deferred`, and the return runs at the first
// turn, before anything that turn asks — the plugin's own return marked `turn` (its root seating
// asks it before a fresh stand), else the deferred one ahead of the turn's first message. A turn:
// the agent's own tool call, a stand or a raw take (only a turn asks for one: the plugin seats a
// root on its prompt), the human's word (person_said), the harness's turn in a pulse, or a
// return marked `turn`.
import { ID_PREFIX, method, tool } from "../delivery/index.ts";
import { scoped } from "../shared/scope.ts";
import { noteTurn, seatless } from "./bbrun.ts";
import { noteHarnessSession } from "./holdrecord.ts";
import { resumeWords } from "./resumewords.ts";
import { type JsonRpcMessage } from "./types.ts";

const TAKES = new Set(["connect", "mint", "register"]);

const isBack = (msg: JsonRpcMessage): boolean =>
  msg?.method === method("resume") || msg?.method === method("check");

function turns(msg: JsonRpcMessage): boolean {
  if (isBack(msg)) return msg.params?.turn === true;
  if (msg?.method === method("person_said")) return true;
  if (msg?.method === method("pulse")) return !!msg.params?.turn_at;
  if (msg?.method !== "tools/call") return false;
  if (!String(msg.id ?? "").startsWith(ID_PREFIX)) return true;
  const name = msg.params?.name;
  if (name === tool("stand")) return true;
  return name === tool("channel") && TAKES.has(String(msg.params?.arguments?.action));
}

/** The last return deferred before the first turn; null — none, or it ran. */
const D = scoped(() => ({ pending: null as JsonRpcMessage | null, at: false }));

export function localSeatless(msg: JsonRpcMessage): Promise<JsonRpcMessage> | null {
  if (turns(msg) && seatless()) {
    noteTurn();
    D.at = true;
  }
  if (!isBack(msg) || !seatless()) return null;
  const session = msg.params?.session;
  if (typeof session === "string" && session.trim()) noteHarnessSession(session.trim());
  if (msg.method === method("resume")) D.pending = msg;
  const result = {
    resumed: false,
    holding: false,
    seatless: true,
    deferred: true,
    word: resumeWords.seatless(),
  };
  return Promise.resolve({ jsonrpc: "2.0", id: msg.id, result });
}

/**
 * The deferred return due ahead of `msg`, the first turn's message: once. A return of the turn
 * itself runs on its own, the deferred one is dropped.
 */
export function deferredReturn(msg: JsonRpcMessage): JsonRpcMessage | null {
  if (!D.at) return null;
  D.at = false;
  const prior = D.pending;
  D.pending = null;
  if (!prior || isBack(msg)) return null;
  return { ...prior, id: `${ID_PREFIX}deferred-return` };
}
