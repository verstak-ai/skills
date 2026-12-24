// A wake laid out from its frames, not from finished texts (graph @nks/nks-dev, nodes #14553,
// #14555, #14708, #14710): every frame gathered for one turn goes through here once, so a case
// is named once with one window of records, and the open cards come from the freshest snapshot
// alone. Top to bottom: a person's words and questions awaiting an answer, the system wake-ups
// under one head, the rest addressed to the seat, then the unaddressed in one line. What is
// addressed is decided by addressed.ts (#6574), not here.
import { caseRealm } from "../delivery/case-label.ts";
import { FRAME_LAYOUT, LAYOUT_HEAD, ROOM } from "../delivery/index.ts";
import { addressedToMine } from "./addressed.ts";
import { classifyOrigin, type Frame } from "./channel.ts";
import { collabWords } from "./frame-door.ts";
import { wakeFragment } from "./frame-parts.ts";
import { caseOf, closingOf, recordText } from "./frame-text.ts";
import { graphInboxKey, isGraphInbox } from "./graph-inbox.ts";
import { superseded } from "./keyfold.ts";
import { words } from "./lang.ts";
import { type OpenCard, type OpenCards, openCards, openCardsText } from "./open-cards.ts";
import { need, obj, str } from "./room-fields.ts";
import { roomKind } from "./room-kinds.ts";
import { splitBatch } from "./seen.ts";

const W = () => words(FRAME_LAYOUT);

/** Record caps tried in turn when the whole does not fit; the last one stays whatever the size. */
const CAPS = [Infinity, 4000, 2000, 1000, 500, 250];

export interface LayoutOptions {
  /** The text's budget: over it the longest records are cut, each with its own mark. */
  maxChars?: number;
  /** Frames read for their card snapshot alone, never shown: what a batch left out stays out. */
  cards?: readonly Frame[];
}

/** One gathered wake carries at most this much; the BB plugin holds the same limit (pump.ts). */
export const WAKE_CHARS = 16_000;

/** Number of the record in its case; null — the frame names none. */
function entryOf(frame: Frame): number | null {
  const n = Number(frame.entry_id ?? obj(frame.line).entry_id);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** A record's identity on every copy: the case and its number (#4939); "" — not a case record. */
function recordId(frame: Frame): string {
  const room = obj(frame.room);
  const id = str(room.id) || `${str(room.realm)}|${str(room.seq)}`;
  const entry = entryOf(frame);
  return caseOf(frame) && entry !== null ? `${id}|${entry}` : "";
}

/** Each record and each frame once; of two copies the addressed one, else the later. */
export function uniqueFrames(all: readonly Frame[]): Frame[] {
  const by = new Map<string, Frame>();
  splitBatch(all, Infinity, () => false).kept.forEach((f, i) => {
    const key = recordId(f) || str(f.id) || `?${i}`;
    const was = by.get(key);
    if (!was || addressedToMine(f) || !addressedToMine(was)) by.set(key, f);
  });
  return [...by.values()];
}

const at = (f: Frame): string => (typeof f.received_at === "string" ? f.received_at : "");

/** The freshest snapshot among the frames: by the platform's time, then by arrival. */
function freshestCards(frames: readonly Frame[]): Frame | null {
  return frames
    .filter((f) => f.my_open_cards !== undefined)
    .reduce<Frame | null>((a, f) => (a && at(a) > at(f) ? a : f), null);
}

const isCard = (c: OpenCard, f: Frame): boolean => {
  const room = obj(f.room);
  return (
    c.entry_id === entryOf(f) &&
    (str(room.id) ? c.room.id === str(room.id) : String(c.room.number) === str(room.seq))
  );
};

/** The snapshot names every open card and this question is not among them. */
function settled(f: Frame, cards: OpenCards | null): boolean {
  if (!cards || (cards.count > 0 && cards.items?.length !== cards.count)) return false;
  return !(cards.items ?? []).some((c) => isCard(c, f));
}

/** Kinds in which a person speaks; their joining or leaving a case is no word. */
const SPOKEN = new Set(["said", "body", "ask", "answer", "ack", "retract", "objection"]);

/** A person's word or a question awaiting an answer: what a wake and its caption name first. */
export function urgent(f: Frame, cards: OpenCards | null): boolean {
  const kind = roomKind(f)?.kind;
  if (kind === "ask") return !settled(f, cards);
  return (f.origin ?? classifyOrigin(f)) === "human" && (!kind || SPOKEN.has(kind));
}

/** A system wake-up: the platform's word outside a case (#14710). */
const platformWake = (f: Frame): boolean =>
  !caseOf(f) && (f.origin ?? classifyOrigin(f)) === "platform";

/** A seat as the envelopes name it: graph, place and role. */
interface Seat {
  realm: string;
  place: string;
  karta: string;
}

const NO_SEAT: Seat = { realm: "", place: "", karta: "" };

/**
 * The seats of the frames in order of first appearance: one channel may hold places of
 * several graphs, and the head names them all, never the first one's alone (#14708). A seat
 * is told by its id, else by place and role.
 */
function seatsOf(frames: readonly Frame[]): Seat[] {
  const first = (fs: readonly Frame[], read: (f: Frame) => string): string =>
    fs.map(read).find(Boolean) ?? "";
  const by = new Map<string, Frame[]>();
  for (const f of frames) {
    if (!str(f.to_standing) && !str(f.karta_seq)) continue;
    const key = str(f.to_standing_id) || `${str(f.to_standing)}|${str(f.karta_seq)}`;
    by.set(key, [...(by.get(key) ?? []), f]);
  }
  return [...by.values()].map((fs) => ({
    realm: first(fs, (f) => str(f.realm)) || first(fs, (f) => str(obj(f.room).realm)),
    place: first(fs, (f) => str(f.to_standing)),
    karta: first(fs, (f) => str(f.karta_seq)),
  }));
}

const sameRealm = (a: string, b: string): boolean =>
  a === b || a.endsWith(`/${b}`) || b.endsWith(`/${a}`);

/** `[product · graph · seat (#role)]`, a further seat after a semicolon; "" — no seat named. */
function headOf(seats: readonly Seat[]): string {
  const parts = seats.map((s) =>
    [s.realm, [s.place, s.karta && `(#${s.karta})`].filter(Boolean).join(" ")]
      .filter(Boolean)
      .join(" · "),
  );
  return parts.length ? `${LAYOUT_HEAD}${parts.join("; ")}]` : "";
}

function cutText(text: string, cap: number, since: number | null): string {
  const chars = [...text];
  if (chars.length <= cap) return text;
  return chars.slice(0, cap).join("").trimEnd() + W().cut(chars.length - cap, since);
}

/** Cases of the frames in order of first appearance; records by number. */
function byCase(frames: readonly Frame[]): Frame[][] {
  const by = new Map<string, Frame[]>();
  for (const f of frames) {
    const c = caseOf(f);
    if (!c) continue;
    const key = JSON.stringify([c.realm, c.room]);
    by.set(key, [...(by.get(key) ?? []), f]);
  }
  return [...by.values()].map((g) => g.sort((a, b) => (entryOf(a) ?? 0) - (entryOf(b) ?? 0)));
}

function vimarshaLine(f: Frame): string {
  const b = obj(f.body);
  const [realm, seq] = JSON.parse(graphInboxKey(f) as string) as [string, number];
  const version = Number(b.vimarsha_version);
  return W().vimarsha({
    seq,
    realm,
    version: Number.isSafeInteger(version) && version > 0 ? version : null,
    name: str(b.vimarsha_name) || str(b.name),
    posed: b.event_kind === "posed_to",
  });
}

/**
 * The snapshot's lines without the cards shown above as questions; nothing open — nothing said.
 * The seat's own graph is in the head and not repeated by each card.
 */
function cardLines(carrier: Frame | null, shown: readonly Frame[], realm: string): string {
  if (!carrier) return openCardsText({}); // no snapshot is not a zero: it says «unknown» (#14591)
  const cards = openCards(carrier.my_open_cards);
  if (!cards) return openCardsText(carrier);
  if (!cards.count) return "";
  const items = cards.items?.filter((c) => !shown.some((f) => isCard(c, f)));
  const text = openCardsText({
    ...carrier,
    my_open_cards: { ...cards, ...(items ? { items } : {}) },
  });
  return realm ? text.replaceAll(caseRealm("", realm), "") : text;
}

/** The text of one wake over all its frames; "" — nothing to say (a hello with no open card). */
export function layoutText(all: readonly Frame[], o: LayoutOptions = {}): string {
  const frames = uniqueFrames(all.filter((f) => f.type !== "hello"));
  // Of equal times the last wins, so the given ones keep their order and stand last.
  const given = new Set(o.cards ?? []);
  const carrier = freshestCards([...all.filter((f) => !given.has(f)), ...given]);
  const seats = seatsOf(all);
  if (!frames.length) {
    if (!carrier) return "";
    const open = cardLines(carrier, [], seats[0]?.realm ?? "");
    return open && [headOf(seats), open].filter(Boolean).join("\n\n");
  }
  const cards = carrier ? openCards(carrier.my_open_cards) : null;
  const seat = seats[0] ?? NO_SEAT;
  const graph = frames.filter(isGraphInbox);
  const platform = frames.filter((f) => !isGraphInbox(f) && platformWake(f));
  const mine = frames.filter(
    (f) => !isGraphInbox(f) && !platform.includes(f) && addressedToMine(f),
  );
  const rest = frames.filter((f) => !isGraphInbox(f) && !platform.includes(f) && !mine.includes(f));
  const top = mine.filter((f) => urgent(f, cards));
  const groups = byCase(frames);

  const label = (f: Frame): string => {
    const c = caseOf(f);
    const own = !c?.realm || sameRealm(c.realm, seat.realm);
    return caseRealm(words(ROOM).case(need(c?.room)), own ? "" : c?.realm);
  };
  const windowOf = (f: Frame): string => {
    const entries = (groups.find((g) => g.includes(f)) ?? []).flatMap((x) => entryOf(x) ?? []);
    const [min, max] = [Math.min(...entries), Math.max(...entries)];
    return entries.length && min !== max ? ` [${min}..${max}]` : "";
  };

  const render = (cap: number): string => {
    const introduced = new Set<string>();
    const record = (f: Frame): string => {
      const entry = entryOf(f);
      const text = cutText(recordText(f), cap, entry === null ? null : entry - 1);
      const gone = roomKind(f)?.kind === "ask" && !top.includes(f);
      return gone ? `${text} ${W().askSettled()}` : text;
    };
    const section = (title: string, part: readonly Frame[]): string => {
      if (!part.length) return "";
      const cases = byCase(part).map((g) => {
        const name = label(g[0]);
        const zachin = caseOf(g[0])?.zachin;
        const first = !introduced.has(name);
        introduced.add(name);
        const head = first ? `${name}${zachin ? ` «${zachin}»` : ""}${windowOf(g[0])}` : name;
        // With one case in the wake its records need no second label in the next section.
        return [...(first || groups.length > 1 ? [head] : []), ...g.map(record)].join("\n");
      });
      return [title, ...part.filter((f) => !caseOf(f)).map(record), ...cases].join("\n");
    };
    // System wake-ups are one section under one head (#14710): each fragment as it came, no
    // «who» line of its own; a run of another graph is tagged once, when there are several.
    const platformSection = (): string => {
      if (!platform.length) return "";
      const several = new Set(platform.map((f) => str(f.realm)).filter(Boolean)).size > 1;
      let current = seat.realm;
      const lines: string[] = [];
      for (const f of platform) {
        const realm = str(f.realm);
        if (several && realm && !sameRealm(realm, current)) {
          lines.push(`(realm=${JSON.stringify(realm)})`);
          current = realm;
        }
        lines.push(cutText(wakeFragment(f), cap, null));
      }
      return [W().platform(), ...lines].join("\n");
    };
    const quiet = byCase(rest).map((g) => {
      const entries = g.flatMap((f) => entryOf(f) ?? []);
      const since = entries.length ? Math.min(...entries) - 1 : null;
      const n = g.length - superseded(g).size;
      return W().backgroundCase(label(g[0]), n, since) + g.map(closingOf).join("");
    });
    return [
      headOf(seats),
      section(W().urgent(), top),
      platformSection(),
      section(
        W().yours(),
        mine.filter((f) => !top.includes(f)),
      ),
      [
        ...(quiet.length
          ? [W().background(quiet.join(", "), collabWords(rest)?.background())]
          : []),
        ...graph.map(vimarshaLine),
      ].join("\n"),
      cardLines(carrier, top, seat.realm),
    ]
      .filter(Boolean)
      .join("\n\n");
  };

  let text = "";
  for (const cap of CAPS) {
    text = render(cap);
    if (text.length <= (o.maxChars ?? Infinity)) break;
  }
  return text;
}
