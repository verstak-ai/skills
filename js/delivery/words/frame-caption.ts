// The words of a frame's one-line caption (the core's shared/frame-caption.ts; graph @nks/nks-dev,
// node #14767): the person sees this line, the model gets the whole text.
import type { Lang } from "../lang.ts";

type Said = (who: string) => string;

export interface FrameCaptionWords {
  /** The whole caption: the case, the event, how many more are addressed to the seat. */
  line: (place: string, event: string, more: number) => string;
  place: (room: string, zachin: string) => string;
  human: () => string;
  /** A word outside a case: a user's or an agent's. */
  word: Said;
  wake: () => string;
  counts: (n: number) => string;
  vimarsha: (seq: string) => string;
  /** A case record by its kind; an unknown kind is just a record. */
  record: (kind: string, who: string) => string;
}

const by =
  (what: string, tail = ""): Said =>
  (who) =>
    [what, who && ` — ${who}`, tail && `, ${tail}`].join("");

const RECORDS: Readonly<Record<string, Said>> = {
  said: by("message"),
  body: by("message"),
  ask: by("question", "awaits an answer"),
  answer: by("answer"),
  ack: by("answer accepted"),
  retract: by("answer taken back"),
  invite: by("invitation to the case"),
  withdraw: by("invitation withdrawn"),
  closing: by("closing proposed"),
  closed: by("case closed"),
  objection: by("objection to closing"),
  late_objection: by("late objection"),
  progress: by("progress of an assignment"),
  left: by("a participant left"),
};
const OTHER = by("case record");

export const FRAME_CAPTION: Readonly<Record<Lang, FrameCaptionWords>> = {
  en: {
    line: (place, event, more) =>
      `Verstak · ${[place, event].filter(Boolean).join(" · ")}${more > 0 ? ` · and ${more} more` : ""}`,
    place: (room, zachin) => `case #${room}${zachin ? ` “${zachin}”` : ""}`,
    human: () => "user",
    word: by("message"),
    wake: () => "platform wake-up",
    counts: (n) => `new case records: ${n}`,
    vimarsha: (seq) => `graph question #${seq}`,
    record: (kind, who) => (Object.hasOwn(RECORDS, kind) ? RECORDS[kind] : OTHER)(who),
  },
};
