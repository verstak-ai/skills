// The one line a person sees instead of a frame's text (graph @nks/nks-dev, nodes #14767, #14582):
// who, which case, what is awaited — from the envelope's facts, never the body. The model gets
// the text by the harness's own door; the caption goes where that door shows something. What
// waits for the agent is named first, by the same order the layout puts its sections in.
import { FRAME_CAPTION, LAYOUT_HEAD } from "../delivery/index.ts";
import { addressedToMine } from "./addressed.ts";
import { classifyOrigin, type Frame } from "./channel.ts";
import { uniqueFrames, urgent } from "./frame-layout.ts";
import { caseOf } from "./frame-text.ts";
import { isGraphInbox } from "./graph-inbox.ts";
import { words } from "./lang.ts";
import { personTag, signOf } from "./on-behalf.ts";
import { need, obj, str } from "./room-fields.ts";
import { roomKind } from "./room-kinds.ts";

const W = () => words(FRAME_CAPTION);

/** Characters of a caption: one line of a terminal, not a paragraph. */
export const CAPTION_MAX = 160;

const oneLine = (s: string, max: number): string => {
  const chars = [...s.replace(/\s+/g, " ").trim()];
  return chars.length > max
    ? `${chars
        .slice(0, max - 1)
        .join("")
        .trimEnd()}…`
    : chars.join("");
};

/**
 * The author by one name: a person by the account, a forwarded word by the person it is from and
 * not the seat that carries it, a doer by the seat without its handle.
 */
function whoOf(frame: Frame): string {
  const p = frame.provenance ?? {};
  const sign = signOf(frame);
  const forwarded = sign?.relays ? sign.handle || sign.name : null;
  if (forwarded !== null) return [W().human(), forwarded].filter(Boolean).join(" ");
  if (!sign && (frame.origin ?? classifyOrigin(frame)) === "human")
    return [W().human(), personTag(p.user)].filter(Boolean).join(" ");
  const author = obj(obj(frame.line).author);
  const seat = str(p.from_standing) || str(author.standing) || str(author.name);
  return seat.replace(/^@[^:]+:/, "") || (p.from_karta_seq == null ? "" : `#${p.from_karta_seq}`);
}

function eventOf(frame: Frame): string {
  if (isGraphInbox(frame)) return W().vimarsha(need(obj(frame.body).vimarsha_seq));
  const rk = roomKind(frame);
  const platform = (frame.origin ?? classifyOrigin(frame)) === "platform";
  if (!rk) return platform ? W().wake() : W().word(whoOf(frame));
  return W().record(rk.kind, platform ? "" : whoOf(frame));
}

/**
 * The caption of what enters one turn. Counts and a hello name no event of their own: with
 * nothing addressed the line says so; `text` — a word of the delivery itself, its first line.
 */
export function captionOf(all: readonly Frame[], text = ""): string {
  const frames = uniqueFrames(all.filter((f) => f.type !== "hello"));
  const mine = frames.filter((f) => isGraphInbox(f) || addressedToMine(f));
  const rank = (f: Frame): number => (urgent(f, null) ? 0 : caseOf(f) ? 1 : 2);
  const lead = [...mine].sort((a, b) => rank(a) - rank(b))[0];
  if (!lead) {
    const own = text.split("\n").find((l) => l.trim() && !l.startsWith(LAYOUT_HEAD)) ?? "";
    return oneLine(W().line("", frames.length ? W().counts(frames.length) : own, 0), CAPTION_MAX);
  }
  const c = caseOf(lead);
  const place = c ? W().place(need(c.room), c.zachin) : "";
  return oneLine(W().line(place, eventOf(lead), mine.length - 1), CAPTION_MAX);
}
