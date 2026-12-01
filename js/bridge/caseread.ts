// A case history this session read is delivered (graph @nks/nks-dev, node #11594): the entries a
// successful case history call returned are marked in the memory of every door of
// the session, so the ring never replays them to a watchdog re-armed after the read. Only ring
// frames past `since` whose number the reply names: a page that did not reach them leaves them.
import { tool } from "../delivery/index.ts";
import { type Frame } from "../shared/channel.ts";
import { obj, str } from "../shared/room-fields.ts";
import { deliveryKeys, noteSeen } from "../shared/seen.ts";
import { structuredOf } from "./fields.ts";
import { doors } from "./hold.ts";
import { overLineLimit } from "./linelimit.ts";
import { otherRealm } from "./realms.ts";
import { replyText } from "./standing.ts";
import { log } from "./streams.ts";
import { type JsonRpcMessage } from "./types.ts";

/** "#102", "\u2116102", " 102 " are one number; a case id stays as is. */
export const roomNo = (room: unknown): string =>
  str(room)
    .trim()
    .replace(/^[#\u2116]\s*/, "");

/** The frame is a record of the case named by a call's realm and room (seq or id). */
export function inCase(frame: Frame | null | undefined, realm: unknown, room: string): boolean {
  const r = obj((frame as Record<string, unknown> | null | undefined)?.room);
  if (!room || (room !== str(r.seq) && room !== str(r.id))) return false;
  return !otherRealm(realm, str(r.realm) || str((frame as Record<string, unknown>).realm));
}

const entryOf = (frame: Frame): number =>
  Number(str((frame as Record<string, unknown>).entry_id) || str(obj(frame.line).entry_id));

/**
 * An entry header of the history reply's text: indentation, `[N] <timestamp> ·`. A `[N]` in a
 * body is a reference, not a returned entry: marking it would hide an unread record.
 */
const ENTRY_HEAD = /^[ \t]*\[(\d+)\][ \t]+[^\s·]+[ \t]+·/gm;

/** Entry numbers a history reply returned: structured items when present, else entry headers. */
function returned(reply: JsonRpcMessage): Set<number> {
  const items = obj(structuredOf(reply)).items;
  const nums = Array.isArray(items)
    ? items.map((i) => Number(str(obj(i).n) || str(obj(i).entry_id) || str(obj(i).id)))
    : [...replyText(reply).matchAll(ENTRY_HEAD)].map((m) => Number(m[1]));
  return new Set(nums.filter((n) => Number.isSafeInteger(n) && n > 0));
}

/**
 * A successful history read marks the ring frames of its case it returned. `reply` is the one
 * the harness gets — after notices and the fields cut (deliver.ts); one over the harness's line
 * limit reaches it as an error (linelimit.ts) and marks nothing.
 */
export function noteCaseRead(name: unknown, args: unknown, reply: JsonRpcMessage): void {
  if (name !== tool("case") || reply.error || reply.result?.isError) return;
  if (overLineLimit(reply)) return;
  const a = obj(args);
  if (a.action !== "history" || a.view != null) return;
  const room = roomNo(a.room);
  const since = Number(str(a.since)) || 0;
  const got = returned(reply);
  if (!room || !got.size) return;
  for (const d of doors()) {
    let n = 0;
    for (const { frame } of d.ring) {
      if (frame?.type !== "message" || !inCase(frame, a.realm, room)) continue;
      const e = entryOf(frame);
      if (!(e > since) || !got.has(e)) continue;
      for (const k of deliveryKeys(frame)) noteSeen(d.seenPath, k, d.seen);
      n++;
    }
    if (n) log(`case ${room}: ${n} ring record(s) read by history — not replayed (#11594)`);
  }
}
