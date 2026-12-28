// Server clock facts, not a new frame or case-record kind (graph @nks/nks-dev, #10167).
import { FRAME_TEXT, type PersonDelivery } from "../delivery/index.ts";
import type { Frame } from "./channel.ts";
import { words } from "./lang.ts";

// The readers below are shared with the card snapshot's items (open-cards.ts).
type Rec = Record<string, unknown>;
export const rec = (v: unknown): Rec =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {};
export const text = (v: unknown): string | null =>
  typeof v === "string" &&
  v.length > 0 &&
  v.length <= 256 &&
  [...v].every((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) !== 127)
    ? v
    : null;
export const number = (v: unknown): number | null =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null;
const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);
export const timestamp = (v: unknown): string | null => {
  const s = text(v);
  return s &&
    /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(
      s,
    ) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(`${s.slice(0, 10)}T00:00:00Z`).toISOString().slice(0, 10) === s.slice(0, 10)
    ? s
    : null;
};

function kind(frame: Frame): "card_unanswered" | "line_due" | null {
  const p = frame.provenance;
  return frame.type === "message" &&
    p?.via === "platform" &&
    p.auth === "none" &&
    (p.notice === "card_unanswered" || p.notice === "line_due")
    ? p.notice
    : null;
}

/**
 * A card to a person: the server's delivery to the person's fronts (#11372, #6867) — each front's
 * name as it gave it (or null) and whether it took the frame from the queue; malformed entries are
 * counted, not dropped silently. null — no delivery block arrived.
 */
function deliveryOf(v: unknown): PersonDelivery | null {
  const d = rec(v);
  if (!Array.isArray(d.fronts)) return null;
  const fronts: PersonDelivery["fronts"] = [];
  let malformed = 0;
  for (const e of d.fronts) {
    const x = rec(e);
    const name = x.front === null ? null : text(x.front);
    const taken = bool(x.taken);
    if (taken === null || (name === null && x.front !== null)) malformed++;
    else fronts.push({ front: name, taken });
  }
  return { fronts, malformed, read: text(d.read) };
}

function dataOf(frame: Frame, notice: "card_unanswered" | "line_due") {
  const d = rec(frame.provenance?.notice_data);
  const r = rec(d.room);
  const who = rec(notice === "card_unanswered" ? d.to : d.holder);
  const seat = {
    realm: text(who.realm),
    standing_seq: number(who.standing_seq),
    standing: text(who.standing),
    karta_seq: number(who.karta_seq),
  };
  // A person is no seat: its listening and role-called facts are not carried (#11372).
  const person = notice === "card_unanswered" && who.kind === "person";
  return {
    room: { seq: number(r.seq), realm: text(r.realm) },
    entry_id: number(d.entry_id),
    key: text(d.key),
    ...(notice === "card_unanswered"
      ? person
        ? {
            to: { ...seat, kind: "person" as const },
            last_act_at: timestamp(d.last_act_at),
            delivery: deliveryOf(d.delivery),
          }
        : {
            to: seat,
            listening: bool(d.listening),
            last_act_at: timestamp(d.last_act_at),
            role_called: bool(d.role_called),
          }
      : { holder: seat, due_at: timestamp(d.due_at), escalated: bool(d.escalated) }),
  };
}

/** The same allowlist protects old-bridge readers' details as well as visible text. */
export function clockNoticeFrame(frame: Frame): Frame {
  const notice = kind(frame);
  if (!notice) return frame;
  return {
    ...frame,
    body: "",
    provenance: { ...frame.provenance, notice_data: dataOf(frame, notice) },
  };
}

/** Empty means the existing general dispatch/render path, including unknown notices. */
export function clockNoticeText(frame: Frame): string {
  const notice = kind(frame);
  if (!notice) return "";
  const d = dataOf(frame, notice);
  const seat = "to" in d ? d.to : d.holder;
  return words(FRAME_TEXT).clockNotice(notice, {
    room: d.room.seq,
    realm: d.room.realm,
    entry: d.entry_id,
    key: d.key,
    standing: seat?.standing ?? null,
    standingAddress:
      seat?.realm && seat.standing_seq ? `${seat.realm} s${seat.standing_seq}` : null,
    karta: seat?.karta_seq ?? null,
    listening: "listening" in d ? d.listening : null,
    lastAct: "last_act_at" in d ? d.last_act_at : null,
    roleCalled: "role_called" in d ? d.role_called : null,
    due: "due_at" in d ? d.due_at : null,
    escalated: "escalated" in d ? d.escalated : null,
    person: "delivery" in d ? { delivery: d.delivery } : null,
  });
}
