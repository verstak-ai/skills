// The human mark on a seat (graph @nks/nks-dev, nodes #12604, #12635): person_said_at rides a
// register only when it is newer than the mark the server accepted for that seat, and a refusal
// naming the field never blocks the seat — the register goes again once without it. A value
// refused by a register is never the session's high-water mark: the mark falls back to the last
// accepted one, so the next human signal (a corrected clock's stamp too) goes; the refused value
// is only kept from being sent again by itself. A tick refusal names no line: it refuses nothing,
// its marks only go back to pending.
import { OPENCODE_CLIENT } from "../shared/clients.ts";
import { scoped } from "../shared/scope.ts";
import { normKarta } from "../shared/seat.ts";
import { harnessName } from "./client.ts";
import { type HoldRecord, keyOf, readHoldRecord, writeHoldRecord } from "./holdrecord.ts";
import { H } from "./holdstate.ts";
import { log } from "./streams.ts";

const M = scoped(() => ({
  /** Marks the server took per seat, newest last (a refusal arriving later withdraws one). */
  accepted: new Map<string, string[]>(),
  /** Marks queued for the tact, not on the wire yet: memory only, never written as accepted. */
  handed: new Map<string, string>(),
  refused: new Set<string>(),
}));

type Seat = { realm?: unknown; karta?: unknown; name?: unknown };
type Said = Pick<HoldRecord, "person_said_at" | "person_said_accepted" | "person_said_refused">;
// An agent's register may name the role "#N": the seat's own key holds it as "N" (case №6368).
const seatKey = (p: Seat | string): string =>
  typeof p === "string"
    ? p
    : keyOf(String(p.realm ?? ""), normKarta(p.karta), String(p.name ?? ""));

/** The seat's taken marks: this session's, else its hold record's (a restored seat). */
function takenOf(key: string): string[] {
  let v = M.accepted.get(key);
  if (!v) {
    const rec = readHoldRecord(key, true);
    M.accepted.set(key, (v = rec?.person_said_accepted ? [rec.person_said_accepted] : []));
    if (rec?.person_said_refused) M.refused.add(rec.person_said_refused);
  }
  return v;
}
const acceptedOf = (key: string): string => takenOf(key).at(-1) ?? "";

/** The seat's hold record keeps what the server said of its mark; no record — memory only. */
function keep(
  key: string,
  said: Pick<HoldRecord, "person_said_accepted" | "person_said_refused" | "person_tracked">,
) {
  const rec = readHoldRecord(key, true);
  if (rec) writeHoldRecord(key, { ...rec, ...said }, false, rec.at);
}

/**
 * The session's client reports the human's typed word (#12604): the OpenCode plugin, by its
 * handshake (clientInfo.name — the one client whose prompt hook sends person_said), or any
 * client that has sent person_said in this session. Else the field is not sent at all.
 */
const tracked = (): boolean => harnessName() === OPENCODE_CLIENT || !!H.personSaidAt;

const T = scoped(() => ({ handed: new Set<string>(), taken: new Set<string>(), refused: false }));

/** The server has taken person_tracked for the seat: this session's word, else its hold record's. */
const trackedTaken = (key: string): boolean =>
  T.taken.has(key) || !!readHoldRecord(key, true)?.person_tracked;

/**
 * person_tracked=true once per seat: a register carries it until the server took it (register
 * answered, or a tact frame carrying it sent); the hold record keeps that, so a return or a
 * successor daemon does not send it again. A client that does not report — no field, never false.
 */
export function trackedFor(p: Seat | string): { person_tracked?: true } {
  const key = seatKey(p);
  return tracked() && !T.refused && !T.handed.has(key) && !trackedTaken(key)
    ? { person_tracked: true }
    : {};
}

function noteTrackedTaken(key: string): void {
  T.handed.delete(key);
  if (trackedTaken(key)) return;
  T.taken.add(key);
  keep(key, { person_tracked: true });
}

/** person_tracked queued for the tact with `mark`: taken once its frame is sent (noteMarkSent). */
export function noteTrackedHanded(key: string): () => void {
  T.handed.add(key);
  return () => void T.handed.delete(key);
}

/**
 * What a new mark must be newer than: the accepted one — unless it is later than the clock now (the
 * clock went back; api 0.218.1 stored such a mark as its own now()): then a fresh mark goes all
 * the same.
 */
const barOf = (key: string): string => {
  const taken = acceptedOf(key);
  return taken > new Date().toISOString() ? "" : taken;
};

/**
 * The mark a register of the seat carries: newer than the accepted and the queued one; else none.
 * A mark the seat already had taken never goes again, whatever the clock: the empty bar after the
 * clock went back lets only a different, fresh stamp through (risk #12638).
 */
export function markFor(p: Seat): { person_said_at?: string } {
  const key = seatKey(p);
  const bar = barOf(key);
  const mark = H.personSaidAt;
  return mark && mark > bar && !takenOf(key).includes(mark) && mark > (M.handed.get(key) ?? "")
    ? { person_said_at: mark }
    : {};
}

/**
 * A hold record's marks return with its seat: the session's mark is the greatest of its own, the
 * record's accepted one and the record's last one — never a refused value, never backwards; an
 * observation not newer than it is then ignored (person-said.ts). After the clock went back, a
 * mark later than the clock does not compete while one not later than it is there: the accepted
 * future mark stays only taken (markFor never resends it) and a fresh unsent stamp wins (#12638).
 */
export function adoptMark(rec: Said): void {
  const now = new Date().toISOString();
  const marks = [H.personSaidAt, rec.person_said_accepted, rec.person_said_at].filter(
    (m): m is string => !!m && m !== rec.person_said_refused && !M.refused.has(m),
  );
  const due = marks.filter((m) => m <= now);
  const best = (due.length ? due : marks).reduce<string | null>(
    (a, m) => (!a || m > a ? m : a),
    null,
  );
  if (best) H.personSaidAt = best;
}

/** The server took `mark` for the seat (a register answered, a tick sent); the hold record keeps it. */
export function noteMarkAccepted(p: Seat | string, mark: unknown): void {
  const key = seatKey(p);
  if (typeof mark !== "string" || !mark || mark <= barOf(key)) return;
  const taken = takenOf(key);
  if (taken.includes(mark)) return;
  taken.push(mark);
  if (taken.length > 8) taken.shift();
  keep(key, { person_said_accepted: mark });
}

/**
 * A mark queued for the tact: a register meanwhile does not carry it again, but it is not taken
 * until its frame is on the wire (noteMarkSent) — a daemon stopping first leaves the record as it
 * was, and the successor sends the mark. `undo` — it never left (no dispatcher after all).
 */
export function noteMarkHanded(key: string, mark: string): () => void {
  M.handed.set(key, mark);
  return () => {
    if (M.handed.get(key) === mark) M.handed.delete(key);
  };
}

/** The tact frame carrying `mark` went on the wire: taken by the seats it was queued for. */
export function noteMarkSent(mark: string): void {
  for (const [key, m] of [...M.handed]) {
    if (m !== mark) continue;
    M.handed.delete(key);
    noteMarkAccepted(key, mark);
    if (T.handed.has(key)) noteTrackedTaken(key);
  }
}

/** `mark` was not taken after all: the seat's accepted mark is the one before it. */
function withdraw(key: string, mark: string): string {
  for (const [k, m] of [...M.handed]) if (m === mark) M.handed.delete(k);
  const taken = takenOf(key);
  const at = taken.indexOf(mark);
  if (at >= 0) taken.splice(at, 1);
  return acceptedOf(key);
}

/**
 * A register of the seat `key` was refused for its `mark` — the one exactly correlated refusal
 * (one journal line): the session's mark falls back to the last accepted one, and the hold record
 * keeps the refused value so no return or successor sends it by itself.
 */
function noteMarkRefused(mark: string, key: string): void {
  const accepted = withdraw(key, mark);
  if (H.personSaidAt === mark) H.personSaidAt = accepted || null;
  if (!M.refused.has(mark))
    log(`person_said_at ${mark} refused by the server (register) — it goes no more by itself`);
  M.refused.add(mark);
  keep(key, { person_said_accepted: accepted, person_said_refused: mark });
}

/**
 * A tick refusal (`why`: its code) under the sub these `marks` went under (muxmarks.ts): it names
 * no line, so no value is refused and the mark is not rolled back — they are only no longer taken,
 * and the next register carries the session's mark again. The tact carries the main seat's mark.
 */
export function noteMarksPending(marks: string[], why: string, key = H.currentKey): void {
  if (!key || !marks.length) return;
  let accepted = acceptedOf(key);
  for (const mark of marks) accepted = withdraw(key, mark);
  keep(key, { person_said_accepted: accepted });
  log(`person_said_at: a tick line refused (${why}) — ${marks.length} mark(s) pending again`);
}

/** A refusal naming the field (api 0.218.0: person_said_at_in_future; 0.218.1: _invalid). */
export const namesMark = (...said: unknown[]): boolean =>
  said.some((x) => typeof x === "string" && x.includes("person_said_at"));

/** The line was not stored, the seat not active at write time (api 0.218.1). */
export const notStored = (...said: unknown[]): boolean =>
  said.some((x) => typeof x === "string" && x.includes("not_stored"));

/**
 * The answer to a register that carried `args.person_said_at`: taken — the seat's accepted mark;
 * refused by the mark — true, and the field is gone from `args` for the one retry.
 */
export function settleMark(
  args: Record<string, unknown>,
  ok: boolean,
  ...said: unknown[]
): boolean {
  if (args.person_tracked === true) {
    if (ok) noteTrackedTaken(seatKey(args));
    // An api without the field refuses it by name: the register goes again once without it, and
    // the session sends it no more (#12604).
    else if (said.some((x) => typeof x === "string" && x.includes("person_tracked"))) {
      if (!T.refused) log("person_tracked refused by the server (register) — not sent again");
      T.refused = true;
      delete args.person_tracked;
      return true;
    }
  }
  const mark = args.person_said_at;
  if (typeof mark !== "string") return false;
  if (ok) return (noteMarkAccepted(args, mark), false);
  if (!namesMark(...said)) return false;
  noteMarkRefused(mark, seatKey(args));
  delete args.person_said_at;
  return true;
}
