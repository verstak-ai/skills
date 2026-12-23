// Whether a case record is addressed to the reader's seat — the delivery rule
// (graph @nks/nks-dev, node #6574): only addressed records enter the turn as text.
import { closesMine, noteAsk, processAsks } from "./askmemory.ts";
import { ASK_KINDS, askedMine, askFromPerson } from "./asks.ts";
import { classifyOrigin, type Frame } from "./channel.ts";
import { errandOf, leftToMe } from "./errand.ts";
import { numberedKey } from "./numbering.ts";
import {
  byKind,
  inviteMine,
  launchStep,
  mineOf,
  obj,
  roomKind,
  seatIs,
  str,
} from "./room-kinds.ts";
import { namesAddress, ownRecord, seatOf } from "./seats.ts";

type Rec = Record<string, unknown>;

/** Kinds important by themselves: they require the reader's action (objection window — #4928). */
const LOUD_KINDS = new Set(["closing", "closed", "objection", "late_objection"]);

/** Words in flight addressed to the seat: key — seat, case, word record. */
const addressedWords = new Set<string>();
const WORDS_KEPT = 512;
/** Key of a two-phase word: a said in flight has its own record, a body the one it belongs to. */
export function wordKeyOf(frame: Frame): string {
  const f = frame as Rec;
  const line = obj(f.line);
  const entry =
    roomKind(frame)?.kind === "body"
      ? str(line.refers_to) || str(f.in_reply_to) || str(obj(f.word).entry_id)
      : str(line.entry_id ?? f.entry_id);
  // Record numbers are per case: the key is in the frame's count, and a renumbering
  // forgets the old keys (#6576).
  return numberedKey(
    frame,
    `${mineOf(f)[0] ?? ""}|${str(obj(f.room).id) || str(obj(f.room).seq)}|${entry}`,
  );
}
/** Memory key of a word in flight to another seat: its body is not mine. */
export const asideKeyOf = (frame: Frame): string => `aside:${wordKeyOf(frame)}`;
function rememberWord(key: string): void {
  addressedWords.add(key);
  for (const old of addressedWords) {
    if (addressedWords.size <= WORDS_KEPT) break;
    addressedWords.delete(old);
  }
}

/** Kinds that close a question to me (askmemory.ts). */
const ASK_CLOSERS = new Set(["ask", "answer", "ack", "progress"]);
/**
 * The question memory decides once per frame: addressing is asked many times
 * (batch, count, folding), while the frame itself changes the memory.
 */
const askDecided = new Map<string, string>();
function askMemory(f: Rec): string {
  // Decided by the bridge (bridge/addressmark.ts, seat memory on disk): its addressed is the answer.
  if (f.asks_decided === true) return "";
  const id = str(f.id) || wordKeyOf(f as Frame);
  const was = askDecided.get(id);
  if (was !== undefined) return was;
  const hit = closesMine(processAsks, f);
  noteAsk(processAsks, f);
  askDecided.set(id, hit);
  for (const old of askDecided.keys()) {
    if (askDecided.size <= WORDS_KEPT) break;
    askDecided.delete(old);
  }
  return hit;
}

/**
 * Whether the frame is addressed to the reader's seat — rule #6574: a word to it
 * (addressee), a reply to its record (in_reply_to_from, #5954) — only a reply without an
 * address of its own (namesAddress) — an invite or its withdrawal to me, or something important: an important word (#4939), closing and
 * objection kinds, a person's word; a two-phase body counts as its word (#5953).
 * An addressed word not to me (#6081) and other case records are counted
 * (frame-text.ts). A frame not from a case goes as text; an old-form case frame
 * without event_kind keeps the old path.
 */
export function addressedToMine(frame: Frame | null | undefined): boolean {
  if (!frame) return false;
  const f = frame as Rec;
  const room = obj(f.room);
  if (!str(room.seq) && !str(room.id)) return true; // not a case record
  if (!byKind(frame)) return true; // old form — old path
  const line = obj(f.line);
  const fields = obj(line.fields);
  const rk = roomKind(frame);
  if (rk?.aside) {
    // A word not to me (#6081): a fact without a body; in flight, its body is not mine either.
    if (f.body_pending === true) rememberWord(asideKeyOf(frame));
    return false;
  }
  // Question memory before any decision: an accepted answer to me closes the key even if addressed above.
  const closed = rk && ASK_CLOSERS.has(rk.kind) ? askMemory(f) : "";
  if (ownRecord(frame)) return false; // the seat's own record is an echo (#11594)
  // A call taken and a seat's entry are steps of a launch: they answer my invite, yet ask nothing
  // of me — counted, never a wake (#14553). A launch that failed says so by `refused` and by the
  // platform's notice of an unanswered card (#10167), and those wake.
  if (launchStep(frame)) return false;
  // What the seat waits for as the one who gave the work: its errand's end, a case left to it alone.
  if (rk && (errandOf(f) || leftToMe(f))) return true;
  // The named seat, by id first (seatIs): mine, another's, or none named. Another's wins
  // over importance and a reply (#6574); my own question to my seat is an echo.
  const seat = rk ? seatOf(frame, rk.kind) : null;
  if (rk?.kind === "body") {
    // A body's in_reply_to_from is the author of the word itself (#5893 §4.6) and the
    // word's kind is in word.line: the body is addressed when its word was, as
    // remembered at the said phase; the bridge, seeing both phases, marks addressed
    // (bridge/addressmark.ts) for a watchdog that gets the body in a new process —
    // false when its word went to another seat.
    const word = obj(f.word);
    if (f.addressed === false || addressedWords.has(asideKeyOf(frame))) return false;
    if (
      f.addressed === true ||
      seat === true ||
      (seat === null && str(obj(obj(word.line).fields).kind) === "important") ||
      addressedWords.has(wordKeyOf(frame))
    )
      return true;
  } else if (
    // A word to me, a reply to my record without an address of its own (#5954, #6574),
    // marked important; a word in flight is remembered, since its body comes as a second
    // phase without these marks.
    seat === true ||
    (seat === null &&
      ((seatIs(f, f.in_reply_to_from) === true && !namesAddress(f, rk?.kind ?? "")) ||
        str(f.said) === "important" ||
        str(fields.kind) === "important"))
  ) {
    if (rk?.phase === "pending") rememberWord(wordKeyOf(frame));
    return true;
  }
  // A question to my seat (#6867); the withdrawal of a question to me is mine in words.
  // Another's record that closes it (an answer by another seat, a re-ask to another) is
  // not: a closing line in the count, without its text (frame-text.ts, #6574).
  if (rk?.kind === "ask" && askedMine(f, fields)) return true;
  if (closed && rk?.kind === "progress") return true;
  if (closed) f.closes_mine = closed;
  if (rk && ASK_CLOSERS.has(rk.kind) && f.addressed === true) return true;
  if (rk?.kind === "invite" || rk?.kind === "withdraw") return inviteMine(f);
  // A closing of a case the seat left is marked not addressed by the bridge (caseleft.ts).
  if (rk && LOUD_KINDS.has(rk.kind)) return f.addressed !== false;
  // Question kinds have an addressee (#6867): a person's answer to someone else is not a word to me.
  // A retract names the answer it takes back (#8074): like the answer, it is the asker's word, not everyone's.
  if ((rk && (ASK_KINDS.has(rk.kind) || rk.kind === "retract")) || askFromPerson(f)) return false;
  // The bridge marks origin on a person's body (roomstack.ts, #5953): its provenance does not carry it.
  return (frame.origin ?? classifyOrigin(frame, str(f.karta_seq) || undefined)) === "human";
}

/**
 * The number of my question another's record closes, "" — none (#6867). The decision is
 * made here, not read off the frame: closes_mine is set by the addressing decision itself
 * (this process's question memory) or by the bridge, so a reader in any order gets it.
 */
export function closedQuestion(frame: Frame): string {
  return addressedToMine(frame) ? "" : (frame.closes_mine ?? "");
}
