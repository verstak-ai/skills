// The human's word attesting one turn (graph @nks/nks-dev #13312, #12638): person only when a
// person-said mark lies inside the window of the turn being written — after the end of the
// previous turn and before this turn's end — and is not in the future beyond a small clock skew.
// A window closes at the harness's own end of turn (pulse turn_at: OpenCode, pi; Claude Code's
// Stop hook), so a turn opened by a frame or a subagent result has no mark. Where a session never
// told an end, a mark attests only for PERSON_TTL_MS. Marks and ends are kept per harness session
// on disk, so a detached memory-sync process sees them; a stale turn takes only the mark bound to
// it, or one before its own first end — never a later turn's mark.
import * as fs from "node:fs";
import { join } from "node:path";

import { H } from "./holdstate.ts";
import {
  peekPendingTurnForOracle,
  type PendingTurnWatermark,
  withFileLock,
} from "./memory-turn-ledger.ts";

export const PERSON_SKEW_MS = 5_000;
export const PERSON_TTL_MS = 10 * 60_000;
const KEEP = 16;
const MAX_SESSIONS = 256;

type Events = { marks: number[]; ends: number[] };
type Book = Record<string, Events>;
type Sid = string | null | undefined;

const dirOf = (authDir: string): string => join(authDir, "oracle-sessions");
const bookPath = (authDir: string): string => join(dirOf(authDir), "person-marks.json");
const nums = (v: unknown): number[] =>
  Array.isArray(v) ? v.filter((n): n is number => Number.isFinite(n)) : [];

function loadBook(authDir: string): Book {
  try {
    const raw = (JSON.parse(fs.readFileSync(bookPath(authDir), "utf8")) as { sessions?: unknown })
      ?.sessions;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(
      Object.entries(raw as Record<string, Record<string, unknown>>).map(([k, v]) => [
        k,
        { marks: nums(v?.marks), ends: nums(v?.ends) },
      ]),
    );
  } catch {
    return {};
  }
}

const eventsOf = (authDir: string, sid: Sid): Events => {
  const key = sid?.trim();
  return (authDir && key && loadBook(authDir)[key]) || { marks: [], ends: [] };
};

function remember(authDir: string, sid: Sid, iso: string, kind: keyof Events): void {
  const at = Date.parse(iso);
  const key = sid?.trim();
  if (!authDir || !key || !Number.isFinite(at)) return;
  try {
    withFileLock(dirOf(authDir), `${bookPath(authDir)}.lock`, () => {
      const book = loadBook(authDir);
      const ev = book[key] ?? { marks: [], ends: [] };
      ev[kind] = [...new Set([...ev[kind], at])].sort((a, b) => a - b).slice(-KEEP);
      book[key] = ev;
      const last = (e: Events) => Math.max(0, ...e.marks, ...e.ends);
      const kept = Object.entries(book)
        .sort((a, b) => last(b[1]) - last(a[1]))
        .slice(0, MAX_SESSIONS);
      const dest = bookPath(authDir);
      const tmp = `${dest}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
      fs.writeFileSync(tmp, `${JSON.stringify({ sessions: Object.fromEntries(kept) })}\n`, {
        mode: 0o600,
      });
      fs.renameSync(tmp, dest);
    });
  } catch {}
}

/** The bridge's person-said mark for this harness session (person-said.ts). */
export const recordPersonMark = (authDir: string, sid: Sid, iso: string): void =>
  remember(authDir, sid, iso, "marks");
/** The harness's own end of a turn in this session (pulse turn_at, Claude Code's Stop hook). */
export const recordTurnEnd = (authDir: string, sid: Sid, iso: string): void =>
  remember(authDir, sid, iso, "ends");

/** The latest mark still inside an open window: after `after`, no end since, not in the future. */
function openMark(
  marks: readonly number[],
  ends: readonly number[],
  after: number | undefined,
  now: number,
): number | undefined {
  const hits = marks.filter(
    (m) =>
      m > (after ?? -Infinity) &&
      m <= now + PERSON_SKEW_MS &&
      !ends.some((e) => e > m && e <= now) &&
      (ends.length > 0 || now - m <= PERSON_TTL_MS),
  );
  return hits.length ? Math.max(...hits) : undefined;
}

/** The mark bound to a turn when it is recorded (memory-turn-ledger.ts swap). */
export function latestPersonMark(
  authDir: string,
  sid: Sid,
  openedAfter: number | undefined,
  now = Date.now(),
): number | undefined {
  const ev = eventsOf(authDir, sid);
  return openMark(ev.marks, ev.ends, openedAfter, now);
}

/** A recorded turn a memory flush writes: its bound mark, or a mark before its own first end. */
export function turnPersonAttested(
  authDir: string,
  sid: Sid,
  turn: Pick<PendingTurnWatermark, "personAt" | "openedAfter" | "createdAt">,
  now = Date.now(),
): boolean {
  const after = turn.openedAfter ?? -Infinity;
  if (turn.personAt !== undefined)
    return turn.personAt > after && turn.personAt <= now + PERSON_SKEW_MS;
  const ev = eventsOf(authDir, sid);
  const end = Math.min(...ev.ends.filter((e) => e > turn.createdAt));
  const before = ev.ends.filter((e) => e <= turn.createdAt);
  const lower = Math.max(after, ...before);
  if (!Number.isFinite(end) || !Number.isFinite(lower)) return false;
  return ev.marks.some((m) => m > lower && m <= end && m <= now + PERSON_SKEW_MS);
}

/** A live tool call: a mark of this session whose window is still open now. */
export function livePersonAttested(
  authDir: string,
  cwd: string,
  sid: Sid,
  now = Date.now(),
): boolean {
  const turn = peekPendingTurnForOracle(authDir, cwd, sid);
  const ev = eventsOf(authDir, sid);
  const own = H.personSaidAt ? Date.parse(H.personSaidAt) : NaN;
  const marks = [...ev.marks, ...(Number.isFinite(own) ? [own] : [])];
  if (turn?.personAt !== undefined) marks.push(turn.personAt);
  return openMark(marks, ev.ends, turn?.openedAfter, now) !== undefined;
}
