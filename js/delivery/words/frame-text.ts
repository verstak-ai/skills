// Case count lines and the pointer to read in full (FRAME_TEXT), the platform author and
// reply quotes (CASE_LINE).
import type { Lang } from "../lang.ts";
import { tool } from "../protocol.ts";

/** A server clock notice's facts, already checked by the core; null — absent or malformed. */
export interface ClockNoticeFacts {
  room: number | null;
  realm: string | null;
  entry: number | null;
  key: string | null;
  standing: string | null;
  standingAddress: string | null;
  karta: number | null;
  listening: boolean | null;
  lastAct: string | null;
  roleCalled: boolean | null;
  due: string | null;
  escalated: boolean | null;
  /** A card to a person: its seat facts are none; delivery — null, none arrived. */
  person: { delivery: PersonDelivery | null } | null;
}

/** The server's delivery of a card to a person's fronts; `malformed` — entries not shown. */
export interface PersonDelivery {
  fronts: { front: string | null; taken: boolean }[];
  malformed: number;
  read: string | null;
}

export interface OpenCardFacts {
  room: string;
  entry: number;
  key: string;
  standing: string | null;
  karta: number | null;
  askedAt: string;
}

function openCard(c: OpenCardFacts): string {
  const role = c.karta === null ? null : `role ${c.karta}`;
  const who = c.standing && role ? `${c.standing} (${role})` : (c.standing ?? role ?? "unknown");
  return `  case ${c.room} [${c.entry}], key ${c.key}: asked by ${who}, since ${c.askedAt}`;
}

/**
 * A card to a person: the person, then the server's delivery to their fronts as it came — no seat
 * facts, nothing inferred; whether it was read the server does not know, and says so.
 */
function personCard(f: ClockNoticeFacts, head: string): string {
  const role = f.karta === null ? "" : ` (role #${f.karta})`;
  const who = `addressee — a person${role}`;
  const d = f.person?.delivery ?? null;
  const lastAct = f.lastAct ? [`last move: ${f.lastAct}`] : [];
  if (!d) return [head, who, ...lastAct, "delivery: unknown"].join("; ");
  const fronts = d.fronts.map(
    (x) => `${x.front ?? "unnamed"}: ${x.taken ? "took it" : "did not take it"}`,
  );
  if (!d.fronts.length && !d.malformed) fronts.push("taken by no front");
  if (d.malformed) fronts.push(`malformed fronts: ${d.malformed}`);
  const read = !d.read || d.read === "unknown" ? "unknown" : d.read;
  return [head, who, ...lastAct, ...fronts, `read: ${read}`].join("; ");
}

function clockNotice(kind: "card_unanswered" | "line_due", f: ClockNoticeFacts): string {
  const unknown = "unknown";
  const flag = (v: boolean | null) => (v === null ? unknown : v ? "yes" : "no");
  const card = kind === "card_unanswered";
  const ref = `case #${f.room ?? unknown} (graph: ${f.realm ?? unknown}) [${f.entry ?? unknown}], key: ${f.key ?? unknown}`;
  const head = `${card ? "card unanswered" : "line due"}: ${ref}`;
  if (card && f.person) return personCard(f, head);
  const who = `${card ? "addressee" : "holder"}: ${f.standing ?? unknown} (role: ${f.karta ?? unknown})`;
  // A card's listening facts are printed only as they arrived: an absent one is no "no".
  const facts = card
    ? [
        f.listening === null ? "" : `listening: ${flag(f.listening)}`,
        f.lastAct === null ? "" : `last move: ${f.lastAct}`,
        f.roleCalled === null ? "" : `role called: ${flag(f.roleCalled)}`,
      ]
    : [`due: ${f.due ?? unknown}`, `passed to the assigner: ${flag(f.escalated)}`];
  return [head, who, ...facts.filter(Boolean)].join("; ");
}

export interface FrameTextWords {
  secretary: (recipient?: number) => string;
  sourceEntry: (realm: string, room: number, entry: number) => string;
  sourceWord: (realm: string, standing: string, message: number) => string;
  /** A server clock notice (an unanswered card, a line past due) as one line of facts. */
  clockNotice: (kind: "card_unanswered" | "line_due", facts: ClockNoticeFacts) => string;
  /** The server marked the card a repeat; n — its repeat number, null — not given. */
  cardRepeat: (n: number | null) => string;
  /** The server's snapshot of the seat's unanswered cards; malformed — the field was unreadable. */
  openCards: (
    count: number | null,
    oldest: string | null,
    malformed?: boolean,
    legacy?: boolean,
  ) => string;
  /** One card of the snapshot, under the count line; the time as the server sent it. */
  openCard: (card: OpenCardFacts) => string;
  /** How many cards of the snapshot are not shown: malformed. */
  cardsMalformed: (n: number) => string;
  myCases: () => string;
  frame: (id: string) => string;
  yoursBelow: () => string;
  noneYours: () => string;
  count: (head: string, n: number, mine: number) => string;
  supersededLines: (gone: number) => string;
  /** Another seat's record closed the question to me [n]: who answered — without its text. */
  askAnswered: (n: string, by: string) => string;
  /** The question to me [n] re-asked on its key of another addressee. */
  askMoved: (n: string, to: string) => string;
  inFull: (cases: string) => string;
  caseHistory: (args: string, since: number | string) => string;
  /** Below the text of a life check: how to answer it. */
  lifeCheckReply: () => string;
  /** The seat a life check warned; empty — the platform named none. */
  lifeCheckSeat: (name: string) => string;
  /**
   * The reply line under a direct word — a person's from the window or a doer's: the full send
   * that puts the answer under it. realm — the frame's graph, karta — the author's role,
   * standing — their seat, id — the word's.
   */
  directWordReply: (realm: string, karta: string, standing: string, id: string) => string;
  /** No address to reply: true marks each missing part; person — the author is a person. */
  noReplyAddress: (
    missing: {
      realm: boolean;
      karta: boolean;
      standing: boolean;
      id: boolean;
    },
    person: boolean,
  ) => string;
}

export const FRAME_TEXT: Readonly<Record<Lang, FrameTextWords>> = {
  en: {
    clockNotice: (kind, facts) => clockNotice(kind, facts),
    secretary: (recipient) =>
      recipient ? `Secretary (service) for role #${recipient}` : "Secretary (service)",
    sourceEntry: (realm, room, entry) => `Reply in ${realm}, case #${room}, to entry [${entry}].`,
    sourceWord: (realm, standing, message) =>
      `Reply in ${realm} to ${standing} with in_reply_to=${message}.`,
    cardRepeat: (n) => `card repeated: ${n ?? "repeat number unknown"}`,
    openCards: (count, oldest, malformed = false, legacy = false) =>
      `${legacy ? "unanswered cards" : "your unanswered cards"}: ${count ?? "unknown"}${oldest ? `; the oldest since ${oldest}` : ""}${malformed ? " (my_open_cards unreadable)" : ""}`,
    openCard: (c) => openCard(c),
    cardsMalformed: (n) => `  malformed cards not shown: ${n} (my_open_cards.items)`,
    myCases: () => `${tool("case")}(action="mine"), then read each`,
    frame: (id) => `frame ${id}`,
    yoursBelow: () => ` — yours in the lines below; `,
    noneYours: () => ` — none of them yours; `,
    count: (head, n, mine) => `${head}: ${n} records, yours ${mine}`,
    supersededLines: (gone) => `, ${gone} superseded lines of a key`,
    askAnswered: (n, by) => `; your question [${n}] is closed: answered by ${by}`,
    askMoved: (n, to) => `; your question [${n}] is re-asked of ${to}`,
    inFull: (cases) => `in full — ${cases || FRAME_TEXT.en.myCases()}`,
    // since a string, as the tool's schema takes it: the printed call runs as printed.
    caseHistory: (args, since) => `${tool("case")}(${args}, since="${since}")`,
    lifeCheckReply: () =>
      `Answer with an action: update your status — ${tool("stand")}(realm, status=<what you are doing>) — or say a word in the case.`,
    lifeCheckSeat: (name) => `Seat warned: ${name || "the platform did not name the seat"}.`,
    directWordReply: (realm, karta, standing, id) =>
      `reply: ${tool("channel")}(action="send", realm=${realm}, karta=${karta}, standing=${standing}, in_reply_to=${id}, text=…)`,
    noReplyAddress: (m, person) =>
      `no address to reply: missing ${[
        m.realm && "the graph",
        m.karta && (person ? "the person's role" : "the author's role"),
        m.standing && (person ? "the person's seat" : "the author's seat"),
        m.id && "the word's id",
      ]
        .filter(Boolean)
        .join(", ")}`,
  },
};

export interface CaseLineWords {
  platform: () => string;
  quote: (s: string) => string;
}

export const CASE_LINE: Readonly<Record<Lang, CaseLineWords>> = {
  en: {
    platform: () => "platform",
    quote: (s) => `“${s}”`,
  },
};
