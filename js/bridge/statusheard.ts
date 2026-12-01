// The server's late word on a busy line put into the tact (graph @nks/feedback, node #289, per #163): the
// dispatcher answers status_trimmed / status_rejected after the tool already replied, so the word
// rides the next tool reply of the session, once — never a turn of its own (#9320).
import { STATUS_POST } from "../delivery/index.ts";
import type { Frame } from "../shared/channel.ts";
import { words } from "../shared/lang.ts";
import { scoped } from "../shared/scope.ts";
import type { JsonRpcMessage } from "./types.ts";

const S = scoped(() => ({ told: new Set<string>(), later: [] as string[] }));
const MAX = 8;
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** A session-scoped word for the next tool reply, without opening a turn. */
export function hearLater(text: string): void {
  S.later = [...S.later, text];
}

/** A trimmed line the tool reply already named: the server's same word is not said again. */
export function toldTrim(doing: string): void {
  const told = S.told;
  told.add(doing);
  for (const d of told) if (told.size > MAX) told.delete(d);
}

/** status_trimmed / status_rejected of this session's channel: kept for the next tool reply. */
export function heardStatus(f: Frame): void {
  const W = words(STATUS_POST);
  const doing = str(f.doing);
  const message = str(f.message) || str(f.reason);
  let text: string;
  if (f.type === "status_trimmed") {
    if (doing && S.told.delete(doing)) return;
    const max = typeof f.max === "number" && f.max > 0 ? f.max : null;
    text = W.serverTrimmed(doing, max, message);
  } else text = W.serverRejected(str(f.code), message);
  S.later = [...S.later.filter((t) => t !== text), text].slice(-MAX);
}

/** The kept words into this tool reply's content, once. */
export function withHeard(reply: JsonRpcMessage): JsonRpcMessage {
  const content = reply?.result?.content;
  if (!Array.isArray(content) || !S.later.length) return reply;
  for (const text of S.later.splice(0)) content.push({ type: "text", text });
  return reply;
}
