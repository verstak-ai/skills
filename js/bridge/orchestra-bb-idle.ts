// What a bb thread's idle hides (graph @nks/nks-dev, nodes #14753, #14521): bb shows the turn's
// end alone, while the harness session may still run its subagents and background commands — or
// a turn their result opened, which bb is not told of. The daemon hears it from the session's own
// bridge (places.ts seatHolders, harnessworks.ts): such a runtime is not unloaded. bb unloads
// an idle one itself after its own term (30 min by default), not seeing that work either: then the
// work was cut, and the thread is woken to look at it — nothing else would open its turn.
import { envName } from "../delivery/index.ts";
import { bbHasSatellite } from "./orchestra-bb-satellites.ts";
import { seatHoldersNow } from "./orchestra-holders.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";
import type { Run } from "./orchestra-run-types.ts";

/** A result opens the next turn within this. */
const OVER_MS = 10_000;
/** The session's bridge may be away for a daemon's change, not gone. */
const LOST_MS = Number(process.env[envName("BB_LOST_MS")]) || 30_000;

/** An unloaded session may still be listed so long: taken for a live one, it would lose the word. */
const LEAVING_MS = 5_000;

/** The session runs in the run's thread or holds its seat: under a shared OpenCode server it names
 * no thread of its own (graph @nks/nks-dev, node #14886). */
function holdsRun(h: SeatHolder, r: Run): boolean {
  const seats = [r.standing_id, ...(r.dormant?.seats ?? [])];
  return h.thread === r.bb?.thread || !!h.ids?.some((id) => id !== null && seats.includes(id));
}

/** Whether the idle thread's session still works; what was seen stays on the row. */
export function worksBeside(r: Run, holders?: () => SeatHolder[], now = Date.now()): boolean {
  const b = r.bb;
  if (!b?.thread) return false;
  const here = (holders?.() ?? []).filter((h) => holdsRun(h, r));
  if (here.some((h) => h.works) || bbHasSatellite(r, holders)) {
    b.background = true;
    delete b.quiet_at;
    return true;
  }
  if (!b.background) return false;
  b.quiet_at ??= new Date(now).toISOString();
  if (now - Date.parse(b.quiet_at) < (here.length ? OVER_MS : LOST_MS)) return true;
  if (!here.length) b.cut = true;
  delete b.background;
  delete b.quiet_at;
  return false;
}

/** Wakes go this far apart: raised at once, several OpenCode threads wait for one another past
 * bb's 60 s for a thread's return and fail (seven at once on a live machine, #14753). */
const PACE_MS = 6_000;
let lastWake = 0;

export async function paceWake(): Promise<void> {
  const wait = lastWake + PACE_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastWake = Date.now();
}

/** A live session of this daemon holds the sleeping run's seat — a person's word opened the
 * thread: its harness takes the seat's frames itself, a wake would tell them twice. */
export function seatLives(r: Run, now = Date.now()): boolean {
  if (!r.bb || !r.standing_id || !r.dormant) return false;
  if (now - Date.parse(r.dormant.since) < LEAVING_MS) return false;
  try {
    return seatHoldersNow()().some((h) => h.ids?.includes(r.standing_id ?? null));
  } catch {
    return false; // no daemon named its sessions: the wake goes
  }
}

/** A live session of this daemon holds the run's seat or runs under its thread (graph
 * @nks/nks-dev, node #14888): a bb restart cut the run's turn and its runtime may still work in
 * the run's worktree — a tree under such a hand is not removed, only after the session is gone.
 * An ended row carries no `dormant` (seatLives needs one), so this looks at the row as it is. */
export function seatHeldLive(r: Run, holders?: () => SeatHolder[]): boolean {
  if (!r.bb?.thread) return false;
  try {
    return (holders ?? seatHoldersNow())().some((h) => holdsRun(h, r));
  } catch {
    return false; // no daemon named its sessions: no holder is known
  }
}
