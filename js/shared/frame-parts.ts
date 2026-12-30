// Parts of a frame's text shared by the record line (frame-text.ts) and the word of a frame
// outside a case: its body, the tail of its first line, the reply line under a direct word, the
// life check's advice and a platform wake-up as a fragment of the layout (frame-layout.ts).
import { FRAME_TEXT, ROOM } from "../delivery/index.ts";
import { classifyOrigin, type Frame, type FrameOrigin, isDirectWord } from "./channel.ts";
import { clockNoticeText } from "./clock-notices.ts";
import { collabWords } from "./frame-door.ts";
import { words } from "./lang.ts";
import { cardRepeatText } from "./open-cards.ts";
import { positiveSeq, publicRealm, seatKey } from "./public-address.ts";
import { need, obj, str } from "./room-fields.ts";
import { roomKind } from "./room-kinds.ts";
import { isLifeCheck } from "./seen.ts";

const W = () => words(ROOM);
const T = () => words(FRAME_TEXT);

/** Frame text: a line as is, a JSON body (graph event) in one line. */
export function textOf(frame: Frame): string {
  const rk = roomKind(frame);
  if (rk?.aside || rk?.bodyInWords) return "";
  const b = frame.body;
  return typeof b === "string"
    ? b.replace(/^\[stack:defer\]\r?\n/, "")
    : b === undefined
      ? ""
      : JSON.stringify(b);
}

/** Tail of the first line: reply to a record, staleness, fate of the body. */
export function tail(frame: Frame, withReply: boolean): string {
  const f = frame as Record<string, unknown>;
  const parts: string[] = [];
  const to = str(f.in_reply_to) || str(frame.provenance?.in_reply_to);
  if (withReply && to) parts.push(W().replyTo(need(to)));
  if (frame.stale === true) parts.push(W().stale());
  const repeat = cardRepeatText(frame);
  if (repeat) parts.push(repeat);
  if (typeof frame.body_read === "string" && frame.body_read !== "history")
    parts.push(W().bodyRead(need(frame.body_read)));
  return parts.length ? `, ${parts.join(", ")}` : "";
}

/** The seat a life check warned — the name of its to_standing (the bridge fills it by id); "" — none. */
export const warnedSeat = (frame: Frame): string =>
  typeof frame.to_standing === "string" ? frame.to_standing.replace(/^.*:/, "") : "";

/**
 * The reply line under a direct word (#9128): the answer reaches its author under the word
 * only as send with in_reply_to, and send is executable only in full — the frame's graph,
 * the author's role (from_karta_seq, a person's else user_karta_seq) and the NAME of their
 * seat (from_standing; an id does not name a seat for send). A person's word and a doer's
 * alike: without the line a doer answered by opening a case. A part missing is said aloud
 * instead of silence, so the reader does not hunt for an address.
 */
function directWordReply(frame: Frame, origin: FrameOrigin): string {
  if (frame.provenance?.from_seat_kind === "service") {
    const { realm, room, entry, from, from_standing, message_seq } = obj(frame.provenance.about);
    if (!publicRealm(realm)) return "";
    if (room != null || entry != null)
      return positiveSeq(room) && positiveSeq(entry) ? T().sourceEntry(realm, room, entry) : "";
    return positiveSeq(message_seq) &&
      seatKey(from) &&
      seatKey(from) !== seatKey(frame.from) &&
      typeof from_standing === "string" &&
      /^@\S+$/.test(from_standing)
      ? T().sourceWord(realm, from_standing, message_seq)
      : "";
  }
  if (!isDirectWord({ ...frame, origin })) return "";
  const person = origin === "human";
  const f = frame as Record<string, unknown>;
  const p = obj(frame.provenance);
  const karta = str(p.from_karta_seq) || (person ? str(p.user_karta_seq) : "");
  const missing = {
    realm: !publicRealm(f.realm),
    karta: !karta,
    standing: !str(p.from_standing),
    id: !positiveSeq(frame.message_seq),
  };
  return Object.values(missing).every((x) => !x)
    ? (collabWords([frame]) ?? T()).directWordReply(
        need(f.realm),
        need(karta),
        need(p.from_standing),
        need(frame.message_seq),
      )
    : T().noReplyAddress(missing, person);
}

/** The word of a frame outside a case: its text, then the lines naming how to answer it. */
function looseLines(frame: Frame, origin: FrameOrigin, text: string): string[] {
  const lines = [text];
  const reply = directWordReply(frame, origin);
  if (reply) lines.push(reply);
  if (isLifeCheck(frame)) lines.push(T().lifeCheckSeat(warnedSeat(frame)), T().lifeCheckReply());
  return lines.filter(Boolean);
}

/** A direct word's or a wake-up's lines under the «who» line frame-text.ts prints first. */
export const looseText = (frame: Frame, origin: FrameOrigin, text: string): string[] =>
  looseLines(frame, origin, text);

/**
 * A platform wake-up as a fragment of the layout's platform section (graph @nks/nks-dev, node
 * #14710): its marks, its text and the lines naming how to answer it — without the «who» line,
 * which the layout prints once for all its fragments (#14708).
 */
export const wakeFragment = (frame: Frame): string => {
  const notice = clockNoticeText(frame);
  if (notice) return notice;
  const marks = tail(frame, true).slice(2);
  return [
    ...(marks ? [`(${marks})`] : []),
    ...looseLines(frame, frame.origin ?? classifyOrigin(frame), textOf(frame)),
  ].join("\n");
};
