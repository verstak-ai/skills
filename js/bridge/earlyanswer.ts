// The engine's side of Codex's handshake (handshakeanswer.ts): the server's own answer that comes
// past the limit is taken in as usual — session, cache — only not sent under an id already
// answered; a list that differs from the one served goes out as tools/list_changed.
import { lastServerAnswer } from "./cacheanswer.ts";
import { harnessName } from "./client.ts";
import {
  answeredInstead,
  answerOnce,
  codexHandshake,
  type Emit,
  ENGINE_LIMIT_MS,
} from "./handshakeanswer.ts";
import { emit } from "./streams.ts";
import { servedSignIn } from "./toolsrecheck.ts";
import { noteServedTools, recheckTools } from "./toolsync.ts";
import { type JsonRpcMessage } from "./types.ts";

/** The last server answer for a client whose refusal is not replaced. */
export const savedAnswer = (msg: JsonRpcMessage): JsonRpcMessage | null =>
  codexHandshake(msg, harnessName()) ? null : lastServerAnswer(msg);

/** `emit` for one request; `initialized` — a refused initialize still opens the way to the calls behind it. */
export function withinLimit(
  msg: JsonRpcMessage,
  initialized?: () => void,
): { emit: Emit; end: () => void } {
  if (!codexHandshake(msg, harnessName())) return { emit, end: () => {} };
  const once = answerOnce(msg, ENGINE_LIMIT_MS, emit, () => {
    if (msg.method === "initialize") initialized?.();
  });
  return {
    emit: (m) => (m.id === msg.id && m.method === undefined ? once.answer(m) : emit(m)),
    end: once.end,
  };
}

/** The server's live list for `msg`: served — or, past the limit, compared with what was. */
export function noteLiveList(reply: JsonRpcMessage, msg: JsonRpcMessage): void {
  if (reply.result) servedSignIn(false);
  if (answeredInstead(msg)) void recheckTools(() => Promise.resolve(reply), emit);
  else noteServedTools(reply.result, msg);
}
