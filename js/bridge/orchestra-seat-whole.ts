// A signal of our own call whose seat address came incomplete (graph @nks/nks-dev, nodes #15405,
// #6010): it names our run, but no order could name its seat. The tape's cursor passes it all the
// same — one signal must not hold a graph's tape — so it is not dropped in silence: the seat is
// read whole from the account's own list of seats (#10435), and where that does not give it the
// signal stays on the row (`seat_unread`), told once by a tact, shown by status, asked again by the
// next tact. Only the latest is kept: the present composition is the one of the greatest n. While it
// waits, nothing is stopped or ended for an empty composition or a missing seat; a seat the account
// says is over waits for nothing.
import { myStanding } from "../shared/api/places.ts";
import { caseAddress, heldSeat, positiveSeq, seatKey } from "../shared/public-address.ts";
import { signalRun } from "./orchestra-dsh-reinvite.ts";
import { isHeadless } from "./orchestra-headless.ts";
import type { Run } from "./orchestra-runs.ts";
import { seatOver } from "./orchestra-seat-end.ts";

const TIMEOUT_MS = 10_000;
type Row = Record<string, unknown>;
export type Signal = Row;

/** The run a signal speaks of: its spawned_for names our invite in our case. */
export function signalOwner(realm: string, s: Signal, runs: Record<string, Run>): Run | null {
  const sf = (s.spawned_for ?? {}) as { invite?: unknown; room?: unknown };
  if (
    !positiveSeq(sf.invite) ||
    !positiveSeq(sf.room) ||
    caseAddress(s.room) !== `${realm}|${sf.room}`
  )
    return null;
  return signalRun(realm, String(sf.room), sf.invite, runs);
}

/** Whether another seat on this invite is the run's now: the first one on the pair its continuation
 * registers with (orchestra-dsh-reinvite.ts). */
export const takesOver = (r: Run, pair: number): boolean => pair === r.pair && r.seat_pair !== pair;

/** The account's live row of the seat: its whole address, only when it stands for the same call; no
 * such row — whether the seat is over. An unread or doubtful answer says neither. */
async function seatRead(
  base: string,
  token: string,
  key: string,
  pair: unknown,
): Promise<{ standing: Row | null; over: boolean }> {
  const nothing = { standing: null, over: false };
  try {
    const res = await myStanding(base, key, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return nothing;
    const { items } = ((await res.json()) ?? {}) as Row;
    if (!Array.isArray(items)) return nothing;
    if (!items.length) return { ...nothing, over: !!(await seatOver(base, token, key)) };
    const row = items.length === 1 ? (items[0] as Row | null) : null;
    if (!row || seatKey(row) !== key) return nothing;
    const [of, asked] = [row.spawned_for, pair] as (Row | null)[];
    if (!heldSeat(row) || !of || of.room !== asked?.room || of.invite !== asked?.invite)
      return nothing;
    const { realm, standing_seq, channel_seq, holder_gen, standing } = row;
    return { standing: { realm, standing_seq, channel_seq, holder_gen, standing }, over: false };
  } catch {
    return nothing;
  }
}

const newer = (a: Signal, b: Signal): boolean => !(Number(a.n) < Number(b.n));

/** Whether an incomplete signal of the seat `key` ("" — unknown) tells the run nothing: the row has
 * heard that count of it already, or the fold would not take the seat for the run's. */
function idleTalk(r: Run, s: Signal, key: string): boolean {
  if (!key) return false;
  const n = key === r.standing_id ? r.n : r.seat_claims?.[key]?.n;
  if (n !== undefined && Number(s.n) <= n) return true;
  if (!r.standing_id || key === r.standing_id) return false;
  if (!r.bb && isHeadless(r.harness) && r.state === "launched") return false;
  return !takesOver(r, Number((s.spawned_for as Row).invite));
}

/** One graph's tape with the seats of our calls made whole, what waited on the rows before it; a
 * signal left incomplete waits on its row. */
export async function wholeSeats(
  base: string,
  token: string,
  realm: string,
  tape: readonly Signal[],
  runs: Record<string, Run>,
): Promise<Signal[]> {
  const waited = Object.values(runs).flatMap((r) =>
    r.realm === realm && r.seat_unread ? [r.seat_unread.signal] : [],
  );
  const read = new Map<string, ReturnType<typeof seatRead>>();
  const out: Signal[] = [];
  for (const s of [...waited, ...tape]) {
    const run = signalOwner(realm, s, runs);
    if (!run || run.state === "ended") {
      out.push(s);
      continue;
    }
    const named = seatKey(s.standing);
    const key = named.startsWith(`${realm}/`) ? named : "";
    let whole: Signal | null = heldSeat(s.standing) ? s : null;
    const kept = run.seat_unread;
    if (!whole) {
      if (s !== kept?.signal && idleTalk(run, s, key)) continue;
      const at = key || run.standing_id;
      if (at) {
        if (!read.has(at)) read.set(at, seatRead(base, token, at, s.spawned_for));
        const got = await read.get(at);
        if (key && got?.standing) whole = { ...s, standing: got.standing };
        else if (got?.over) {
          // A raised row's own seat is told as ended by markEndedSeats.
          if (run.state !== "raised" || at !== run.standing_id) {
            delete run.seat_unread;
            continue;
          }
        }
      }
    }
    if (whole) {
      const of = kept ? seatKey(kept.signal.standing) : "";
      const past = !of || of === key ? kept && newer(whole, kept.signal) : !idleTalk(run, s, key);
      if (past) delete run.seat_unread;
      out.push(whole);
    } else if (!kept || newer(s, kept.signal)) {
      const { spawned_for, room, n, cause, rooms } = s;
      const { realm: at, standing_seq } = (s.standing ?? {}) as Row;
      const signal = {
        standing: { realm: at, standing_seq },
        ...{ spawned_for, room, n, cause, rooms },
      };
      run.seat_unread = { ...kept, signal };
    }
  }
  return out;
}

/** The rows whose seat is not read whole and not yet told by a tact: told by this one. */
export const seatsUntold = (runs: Record<string, Run>): Run[] =>
  Object.values(runs).filter((r) => {
    if (!r.seat_unread || r.seat_unread.told) return false;
    r.seat_unread.told = true;
    return true;
  });

/** The row's code while its seat is not read whole. */
export const SEAT_UNREAD = "raised_seat_incomplete";
