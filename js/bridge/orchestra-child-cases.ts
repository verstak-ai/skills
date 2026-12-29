// The cases a sleeping run dispatched its work into (graph @nks/nks-dev, #14776): opened by its
// seats under the call's case. The platform takes the bb run's seat off the board an hour after its
// runtime is unloaded, and the call's own journal says nothing of them, so the tact reads them
// itself, with no seat. While one stands open the run holds something: it sleeps, it does not end.
import { openChildren } from "../shared/api/cases.ts";
import { type CaseEntry, caseGet, readCaseHistory } from "./orchestra-case-read.ts";
import { callSeats } from "./orchestra-dsh-reinvite.ts";
import type { Run } from "./orchestra-run-types.ts";

/** A child case's entry that opens the run's turn. */
export interface ChildWake {
  room: string;
  entry: number;
}

/** The open cases the run's seats opened under the call's; null — the server names no parent. */
async function ownChildren(base: string, token: string, r: Run) {
  const page = await caseGet(token, (i) =>
    openChildren(base, r.room, { ...i, headers: { ...i.headers, "x-nks-realm": r.realm } }),
  ).catch((e: Error) => {
    // A server without this reading refuses the request itself; any other refusal is unread.
    if (/^(?:400|404|405|422)$/.test(e.message)) return null;
    throw e;
  });
  if (!page) return null;
  const seats = new Set(callSeats(r));
  return page.filter((c) => c.opened_by_standing_id && seats.has(c.opened_by_standing_id));
}

/** How many open child cases the run holds, kept on the row for the share's judgment. */
export async function noteChildren(base: string, token: string, r: Run): Promise<void> {
  const own = await ownChildren(base, token, r);
  if (own?.length) r.children_open = own.length;
  else delete r.children_open;
}

/**
 * What another's entry in the run's child case means for the sleep: a question, an answer, an
 * outcome, a word to the run or to nobody in particular, a call that could not be raised. Comings
 * and goings, a line of work still going on and words between others open no turn.
 */
function speaks(e: CaseEntry, seats: ReadonlySet<string>): boolean {
  if (e.aborted || (e.author_standing_id && seats.has(e.author_standing_id))) return false;
  switch (e.kind) {
    case "progress":
      return !!e.verdict && e.verdict !== "partial" && e.verdict !== "moved";
    case "said":
    case "ask":
      return !e.to_standing_id || seats.has(e.to_standing_id);
    case "answer":
    case "closing":
    case "refused":
      return true;
    default:
      return false;
  }
}

/** The page of one child case from a cursor: the waking entry, or how far the cursor goes. */
export function judgeChild(
  entries: CaseEntry[],
  seats: readonly string[],
  from: number | null,
): { wake: number } | { cursor: number } {
  const own = new Set(seats);
  // #15282: inspect the whole tail before choosing the first wake. Even on the first read,
  // an unrelated later action says nothing about whether this particular word reached us.
  const handled = new Set<number>();
  for (const e of entries) {
    if (e.aborted || e.body_pending || !own.has(e.author_standing_id ?? "")) continue;
    if (e.in_reply_to === null || e.in_reply_to >= e.n) continue;
    if (e.kind === "ack" || e.kind === "answer" || e.kind === "ask" || e.kind === "said")
      handled.add(e.in_reply_to);
  }
  let cursor = from ?? 0;
  for (const e of entries) {
    if (e.n <= cursor) continue;
    if (speaks(e, own)) {
      if (e.body_pending) return { cursor };
      if (!handled.has(e.n)) return { wake: e.n };
    }
    cursor = e.n;
  }
  return { cursor };
}

/** One tact over a sleeping run's child cases: their cursors laid on the row, the first word that
 * wakes it told. A read refused is said: the cursors stand where they lay, the call's page goes on. */
export async function childWake(
  base: string,
  token: string,
  r: Run,
  unread: (why: string) => void,
): Promise<ChildWake | null> {
  try {
    return await readWake(base, token, r);
  } catch (e) {
    unread(`child_cases_unread (${(e as Error).message})`);
    return null;
  }
}

/** What a new sleep keeps of the child cases read before it. */
export const childCursors = ({ dormant: d }: Run) => ({
  ...(d?.children ? { children: d.children } : {}),
  ...(d?.children_since ? { children_since: d.children_since } : {}),
});

/** The clocks of this machine (the sleep) and of the server (the entry) may differ so much. */
const SKEW_MS = 60_000;

/** Where the reading of a case with no cursor begins: past what was written by `since`, short of a
 * word whose body has not come. An entry of no known moment, or too near the sleep to tell, is not
 * passed: a word heard twice is better than one lost. */
export function passedBy(entries: CaseEntry[], since: string | undefined): number | null {
  const until = Date.parse(since ?? "") - SKEW_MS;
  let passed: number | null = null;
  for (const e of entries) {
    if (e.at === null || !(e.at <= until) || e.body_pending) break;
    passed = e.n;
  }
  return passed;
}

async function readWake(base: string, token: string, r: Run): Promise<ChildWake | null> {
  const own = await ownChildren(base, token, r);
  if (!own || !r.dormant) return null;
  const before = r.dormant.children ?? {};
  const now: NonNullable<typeof r.dormant.children> = {};
  let wake: ChildWake | null = null;
  for (const c of own) {
    const key = `${c.realm}/№${c.id}`;
    const known = before[key];
    if (known && known.last && known.last === c.last_entry_id) {
      now[key] = known;
      continue;
    }
    const { entries } = await readCaseHistory(
      base,
      token,
      { realm: c.realm, room: c.id },
      known?.cursor ?? 0,
    );
    const from = known ? known.cursor : passedBy(entries, r.dormant.children_since);
    const got = judgeChild(entries, callSeats(r), from);
    if ("wake" in got) {
      wake ??= { room: key, entry: got.wake };
      // Not passed until a continuation is launched on it: `last` 0 has it read again.
      now[key] = { last: 0, cursor: got.wake - 1 };
    } else {
      const pending = entries.some((e) => e.n > got.cursor);
      now[key] = { last: pending ? 0 : c.last_entry_id, cursor: got.cursor };
    }
  }
  r.dormant = { ...r.dormant, children: now };
  if (own.length) r.children_open = own.length;
  else delete r.children_open;
  return wake;
}

/** The continuation has the child case's word: the next sleep does not wake on it again. */
export function childTold(r: Run, w: ChildWake): void {
  const at = r.dormant?.children?.[w.room];
  if (at) at.cursor = Math.max(at.cursor, w.entry);
}
