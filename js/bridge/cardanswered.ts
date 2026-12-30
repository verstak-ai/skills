// A card this session already answered (graph @nks/nks-dev, node #10328): the bridge saw its
// own case-tool answer go out and succeed, so a later repeat of that card (repeat: true) enters
// no turn — the agent would answer twice. Only what this process saw; the case is not read. A card
// is its case (id, or graph and number) and its entry — the ask the answer names by in_reply_to,
// which the surface requires of an answer (#6876): the same number in another graph is another
// card, and another card on the same key — a clarification asked under it — is another too (#11647).
import { tool } from "../delivery/index.ts";
import { type Frame } from "../shared/channel.ts";
import { scoped } from "../shared/scope.ts";
import { canonRealm } from "./realms.ts";
import { log } from "./streams.ts";
import type { JsonRpcMessage } from "./types.ts";

const MAX = 500;
const S = scoped(() => ({ answered: new Set<string>() }));

const digits = (v: unknown): string => {
  const m = /^(?:№|#)?([1-9]\d*)$|^\[([1-9]\d*)\]$/.exec(String(v ?? "").trim());
  const n = m?.[1] ?? m?.[2];
  return n && Number.isSafeInteger(Number(n)) ? n : "";
};
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : {};

function mark(k: string): void {
  const a = S.answered;
  a.add(k);
  for (const x of a) if (a.size > MAX) a.delete(x);
}

const casesOf = (realm: unknown, room: unknown): string[] => {
  const r = canonRealm(realm);
  const n = digits(room);
  return r && n ? [`${r}#${n}`] : [];
};

/** After the reply: a successful answer of this session marks the ask it named by in_reply_to. */
export function noteCardAnswer(msg: JsonRpcMessage, reply: JsonRpcMessage): void {
  if (msg.params?.name !== tool("case") || reply.error || reply.result?.isError) return;
  const a = obj(msg.params?.arguments);
  const entry = digits(a.in_reply_to);
  if (a.action !== "answer" || !entry) return;
  for (const c of casesOf(a.realm, a.room)) mark(`${c}|e:${entry}`);
}

/** A server repeat of a card this session answered: logged, and true — it goes to no one. */
export function answeredRepeat(frame: Frame | null): boolean {
  if (frame?.type !== "message" || frame.repeat !== true || !S.answered.size) return false;
  const f = frame as Record<string, unknown>;
  const r = obj(f.room);
  // case records name the case by seq, and its graph on the room (the envelope's as a fallback)
  const cases = casesOf(r.realm, r.seq);
  const entry = digits(r.entry_id ?? f.entry_id ?? obj(f.line).entry_id);
  const hit = !!entry && cases.some((c) => S.answered.has(`${c}|e:${entry}`));
  if (hit)
    log(`card repeat ${String(frame.id ?? "?")} of a card this session answered — not raised`);
  return hit;
}
