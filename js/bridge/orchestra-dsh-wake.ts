// What wakes a sleeping dsh call, and where its sleep's cursor starts (graph @nks/nks-dev,
// node #10995). A word whose body has not landed (body_pending) is not yet a word: the cursor
// stays before it, and the same number with its body is its first reading (#4949).
import type { CaseEntry } from "./orchestra-case-read.ts";
import type { Run } from "./orchestra-runs.ts";

/** What a journal entry means for the sleep: the platform's addressing wakes — a said or an
 * ask to a standing id the call's seat had, an ask or an invite to the invited role's karta
 * uuid, an answer to the seat's own ask; a left of the seat with reason revoked ends it. */
type Verdict = { wake: CaseEntry } | { end: string; cursor: number } | { cursor: number };

/** `closedEnds` — a closed entry ends the sleep; a dsh run's other open cases keep it
 * (orchestra-dsh-cases.ts), and the entry only moves the cursor. */
export function judge(entries: CaseEntry[], from: number, r: Run, closedEnds = true): Verdict {
  const seats = new Set(r.dormant?.seats ?? []);
  const karta = r.dormant?.karta;
  const wakes = wakesBy(seats, karta, r.dormant?.asks ?? {}, entries);
  // Words the live agent had before the sleep, behind a word still waiting for its body.
  const seen = new Set(r.dormant?.seen ?? []);
  let cursor = from;
  let wake: CaseEntry | undefined;
  let pending: number | undefined;
  let end: { code: string; n: number } | undefined;
  for (const e of entries) {
    // A number at or behind the cursor replaces its predecessor — it never wakes twice.
    if (e.n <= from) continue;
    if (e.aborted) {
      cursor = Math.max(cursor, e.n);
      continue;
    }
    if (e.kind === "closed") {
      if (closedEnds) end ??= { code: "dormant_case_closed", n: e.n };
      else cursor = Math.max(cursor, e.n);
      continue;
    }
    if (e.kind === "left" && e.author_standing_id && seats.has(e.author_standing_id)) {
      // By reason, not by order (#10995 review 2): our own exit stop's left is revoked — a
      // late trace with no live seat to end; the agent's own farewell is leave.
      if (e.reason === "leave") end ??= { code: "dormant_seat_left", n: e.n };
      cursor = Math.max(cursor, e.n);
      continue;
    }
    // The call's own words never wake it: the seat speaking is the live agent's business.
    if (e.author_standing_id && seats.has(e.author_standing_id)) {
      cursor = Math.max(cursor, e.n);
      continue;
    }
    if (wakes(e) && !seen.has(e.n)) {
      if (e.body_pending) pending ??= e.n;
      else if (!wake && pending === undefined) wake = e;
      continue;
    }
    cursor = Math.max(cursor, e.n);
  }
  // The read is decided whole: an end anywhere on it beats an earlier waking word — nothing
  // continues a sleep whose own page says it is over (#10995 review).
  if (end) return { end: end.code, cursor: end.n };
  if (wake) return { wake };
  return { cursor: pending === undefined ? cursor : Math.min(cursor, pending - 1) };
}

/** The platform's call for a role whose holder keeps a line without listening (#14777): it names
 * that holder's seat, and the sleeping run is woken by it — no second agent rises. */
export const waitingOf = (e: CaseEntry, seats: ReadonlySet<string>): boolean =>
  e.kind === "invite" &&
  !e.author_standing_id &&
  e.cause === "waiting" &&
  !!e.gone_standing &&
  seats.has(e.gone_standing);

/** The platform's addressing wakes: a said or an ask to a standing id the call's seat had, an
 * ask to the invited role's karta uuid, an answer to the seat's own ask. A new invite of the
 * role raises a fresh call by the ordinary path — it never wakes the sleeping one. */
export function wakesBy(
  seats: ReadonlySet<string>,
  karta: string | undefined,
  asks: Record<string, string>,
  entries: CaseEntry[],
): (e: CaseEntry) => boolean {
  // An answer may answer an ask of this same page: the page's own asks resolve first.
  const pageAsks = new Map(
    entries
      .filter((e) => e.kind === "ask" && e.author_standing_id)
      .map((e) => [e.n, e.author_standing_id as string]),
  );
  return (e) => {
    if (e.author_standing_id && seats.has(e.author_standing_id)) return false;
    if (
      (e.kind === "said" || e.kind === "ask") &&
      !!e.to_standing_id &&
      seats.has(e.to_standing_id)
    )
      return true;
    // The platform's clock on the line this seat holds without listening (#14777).
    if (waitingOf(e, seats)) return true;
    if (e.kind === "ask" && !!karta && e.to_karta_node_id === karta) return true;
    if (e.kind === "answer" && e.in_reply_to !== null) {
      const author = pageAsks.get(e.in_reply_to) ?? asks[String(e.in_reply_to)];
      return !!author && seats.has(author);
    }
    return false;
  };
}

/**
 * The cursor a sleep starts from (PR review of 8.14.0): the seat's own last word, unless a
 * waking word before it still waits for its body — then the cursor stays before that word,
 * and the waking words with a body between it and the seat's last word, which the live agent
 * already had, are kept as seen so they do not wake again. `floor` — the cursor never walks
 * back behind the call's invite or an earlier sleep's cursor.
 */
export function entryCursor(
  entries: CaseEntry[],
  wakes: (e: CaseEntry) => boolean,
  last: number,
  floor: number,
): { cursor: number; seen: number[] } {
  const cursor = Math.max(last, floor);
  const pending = entries.find(
    (e) => e.n > floor && e.n <= cursor && e.body_pending && !e.aborted && wakes(e),
  )?.n;
  if (pending === undefined) return { cursor, seen: [] };
  const seen = entries
    .filter((e) => e.n > pending && e.n <= cursor && !e.body_pending && wakes(e))
    .map((e) => e.n);
  return { cursor: pending - 1, seen };
}
