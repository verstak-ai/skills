// The extinguishing half of the tact (graph @nks/nks-dev, nodes #5042, #8203, #7518, #6010,
// #8216): the raised tape tells which of OUR launches sat down (its spawned_for) and its
// composition at the greatest n; a live parked sleep can end at empty composition, otherwise
// the moment is the platform's idle_due (idle_warned only warns; the bridge counts no wakes). The
// tape is read again from the fresh cursor first (any later signal cancels the end), then the
// seat gets a stop order with composition_empty and an idempotent client_id; a 409 answer
// leaves the agent alive, unrepeated. The orchestrator never revokes a seat silently and never
// touches a seat it did not launch.
import { ORCHESTRA, type OrchestraWords } from "../delivery/index.ts";
import { type StopAnswer, stopStanding } from "../shared/api/places.ts";
import { words } from "../shared/lang.ts";
import { caseAddress, heldSeat, positiveSeq, seatKey } from "../shared/public-address.ts";
import { expectOwnStop, parkOf, unpark } from "./dshpark.ts";
import { operationKey } from "./operation-key.ts";
import { signalRun } from "./orchestra-dsh-reinvite.ts";
import { isHeadless } from "./orchestra-headless.ts";
import { asleepDue } from "./orchestra-park-empty.ts";
import type { Run } from "./orchestra-runs.ts";
import { markEndedSeats } from "./orchestra-seat-end.ts";
import { RAISE_WINDOW_MS } from "./orchestra-window.ts";
export { closeEnded, expireLaunches, settleStops } from "./orchestra-run-ends.ts";
export { stopLapsed } from "./orchestra-window.ts";

const w = (): OrchestraWords => words(ORCHESTRA);
const TIMEOUT_MS = 10_000;

type Signal = Record<string, unknown>;

/** The run a signal speaks of: its spawned_for names our invite in our case. */
function runOf(realm: string, s: Signal, runs: Record<string, Run>): Run | null {
  const sf = (s.spawned_for ?? {}) as { invite?: unknown; room?: unknown };
  if (
    !positiveSeq(sf.invite) ||
    !positiveSeq(sf.room) ||
    caseAddress(s.room) !== `${realm}|${sf.room}`
  )
    return null;
  return signalRun(realm, String(sf.room), sf.invite, runs);
}

/** Fold one realm's tape into the registry: seats found, compositions at their greatest n. A
 * headless run's seat is not taken from the pair alone (#12904): another seat may register with
 * the same spawned_for, so a seat not yet bound is a claim — its composition kept apart — until
 * a bridge of the run's own process tree is seen holding it (orchestra-headless-seat.ts). */
export function foldTape(realm: string, tape: Signal[], runs: Record<string, Run>): void {
  for (const s of tape) {
    const run = runOf(realm, s, runs);
    if (!run || run.state === "ended") continue;
    const seat = seatKey(s.standing);
    if (!heldSeat(s.standing) || !seat.startsWith(`${realm}/`)) continue;
    const gen = Number((s.standing as Record<string, unknown>).holder_gen);
    let at: Composition = run;
    // A row without its process recorded (a daemon gone between the tree and the launch) has
    // no tree to prove a seat by: its seats stay claims, none bound, none stopped.
    if (seat && !run.bb && isHeadless(run.harness) && seat !== run.standing_id) {
      run.seat_claims ??= {};
      at = run.seat_claims[seat] ??= {};
      if (at.holder_gen !== undefined && at.holder_gen !== gen) continue;
      at.holder_gen = gen;
    } else {
      if (run.standing_id && run.standing_id !== seat) continue;
      run.standing_id = seat;
      if (run.holder_gen !== undefined && gen !== run.holder_gen) continue;
      run.holder_gen = gen;
      // A seat with our spawned_for is ours, whatever the launch's own outcome said.
      if (run.state === "launched" || run.state === "no_seat" || run.state === "refused")
        run.state = "raised";
    }
    foldComposition(at, s);
  }
}

type Composition = Pick<Run, "holder_gen" | "n" | "rooms" | "sat" | "idle_due">;

function foldComposition(at: Composition, s: Signal): void {
  const n = Number(s.n);
  const idle = s.cause === "idle_due" || s.cause === "idle_warned";
  if (Number.isFinite(n) && at.n !== undefined && n < at.n) return;
  // Any signal after idle_due — a membership or a fresh warning — means the count restarted.
  if (s.cause === "idle_due") at.idle_due = true;
  else delete at.idle_due;
  if (!Number.isFinite(n)) return;
  at.n = n;
  if (idle) {
    // Idleness is an empty composition: a seat seen first by it has no rooms.
    at.rooms ??= 0;
    return;
  }
  at.rooms = Array.isArray(s.rooms) ? s.rooms.length : 0;
  if (at.rooms > 0) at.sat = true;
}

async function order(base: string, token: string, r: Run, key: string, authDir: string) {
  if (!r.standing_id || !positiveSeq(r.holder_gen)) throw new Error("holder_generation_required");
  const res = await stopStanding(
    base,
    r.standing_id,
    {
      reason_code: "composition_empty",
      client_key: operationKey(
        authDir,
        base,
        key,
        r.standing_id,
        r.holder_gen,
        "composition_empty",
        r.n,
        r.idle_due || asleepDue(r),
      ),
      holder_gen: r.holder_gen,
      // The idle_due's n: the server lays the order only if no newer signal came (#7518).
      ...((r.idle_due || asleepDue(r)) && r.n !== undefined ? { if_signal_n: r.n } : {}),
    },
    {
      headers: {
        authorization: `Bearer ${token}`,
        "x-nks-realm": r.realm,
        "content-type": "application/json",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  const body: StopAnswer = await res.json().catch(() => ({}));
  return { status: res.status, id: typeof body.id === "string" ? body.id : "" };
}

/**
 * A sleeping run ordered to stop: the park is the seat's holder and carries the order as a live
 * bridge does (dshparkstop.ts: accepted, the vest by the seat's token, stopped — the api ends the
 * seat); without a park (a restarted daemon) the order stands for the api. The row ends, its end
 * and order kept as our own.
 */
async function retireAsleep(r: Run, id: string | null): Promise<string> {
  const seat = r.standing_id ?? "";
  r.state = "ended";
  r.why = "dormant_composition_empty";
  if (id === null) {
    // The seat is gone already: nothing of ours to end.
    r.seat_ended = true;
    r.own_revoke = "gone";
    unpark(seat, "its seat is gone");
    return w().leadRow(r.realm, r.room, r.invite, `${r.why}, seat_gone`);
  }
  r.sent = [...(r.sent ?? []), { ...(id ? { order: id } : {}), seat, reason: "composition_empty" }];
  if (id) {
    r.order_id = id;
    r.orders = [...(r.orders ?? []), id];
  }
  // The parked seat carries our order as any holder does (dshparkstop.ts): confirmed, the seat
  // ends by the api's taking of the outcome — no own revoke follows it.
  if (parkOf(seat)) r.own_revoke = "order_carried";
  return w().leadRow(r.realm, r.room, r.invite, `${r.why}, stop_ordered`);
}

/**
 * Extinguish our raised seats with an empty composition — at the platform's idle_due, or never
 * having joined a case within the window from the launch (a failed launch, #9970). `reread(realm)`
 * reads the tape again from the fresh cursor — the re-check before the end (#8203); a failed
 * re-read orders nothing. A caller gone (#8202) stops it before the next order.
 */
export async function quench(
  authDir: string,
  base: string,
  token: string,
  runs: Record<string, Run>,
  reread: (realm: string) => Promise<Signal[]>,
  gone?: { gone: boolean },
  now = Date.now(),
): Promise<string[]> {
  const said = await markEndedSeats(base, token, runs, gone);
  // Only a live parked sleep can retire early; after daemon restart idle_due remains (#14725).
  const asleep = asleepDue;
  const isDue = (r: Run): boolean =>
    !r.seat_ended &&
    !!r.standing_id &&
    (asleep(r) ||
      (r.state === "raised" &&
        !r.exec?.exit &&
        !r.tree?.exit &&
        r.rooms === 0 &&
        (!!r.idle_due || (!r.sat && now - Date.parse(r.at) > RAISE_WINDOW_MS))));
  for (const [key, r] of Object.entries(runs).filter(([, r]) => isDue(r))) {
    if (gone?.gone) break;
    try {
      foldTape(r.realm, await reread(r.realm), runs);
      // The re-read may outlast the caller: no order after it left.
      if (gone?.gone) break;
      if (!isDue(r)) {
        said.push(w().leadRow(r.realm, r.room, r.invite, "composition_changed"));
        continue;
      }
      const sleeping = asleep(r);
      // The parked seat takes our own order as ours, not as a hand's end (dshpark.ts).
      if (sleeping) expectOwnStop(r.standing_id ?? "");
      const got = await order(base, token, r, key, authDir);
      if (sleeping && got.status === 409) {
        const park = parkOf(r.standing_id);
        if (park) delete park.stopUntil;
        if (r.n !== undefined) r.park_empty_refused_n = r.n;
      } else if (
        sleeping &&
        !r.idle_due &&
        got.status !== 410 &&
        (got.status < 200 || got.status >= 300) &&
        r.n !== undefined
      ) {
        r.park_empty_refused_n = r.n;
      }
      // Never sat within the window: the launch failed (#9970) — said so before the stop's outcome.
      const why = r.sat || sleeping ? "" : "no_join, ";
      // A sleeping run ends on the order laid, or on a seat already gone (410).
      if (sleeping && ((got.status >= 200 && got.status < 300) || got.status === 410)) {
        said.push(await retireAsleep(r, got.status === 410 ? null : got.id));
        continue;
      }
      if (got.status >= 200 && got.status < 300) {
        r.state = "stopping";
        r.stopping_at = new Date(now).toISOString();
        r.sent = [
          ...(r.sent ?? []),
          {
            ...(got.id ? { order: got.id } : {}),
            seat: r.standing_id ?? "",
            reason: r.sat ? "composition_empty" : "no_join",
          },
        ];
        if (got.id) {
          r.order_id = got.id;
          r.orders = [...(r.orders ?? []), got.id];
        }
        said.push(w().leadRow(r.realm, r.room, r.invite, `${why}stop_ordered`));
      } else if (got.status === 410) {
        // A missing seat proves neither exit nor suppression; keep the run live (#9256).
        if (r.exec || r.tree) r.seat_ended = true;
        else r.state = "ended";
        said.push(w().leadRow(r.realm, r.room, r.invite, `${why}seat_gone`));
      } else if (got.status === 409 && r.idle_due) {
        // The platform saw a live composition (#7518): the agent lives, the order is not repeated —
        // it sits somewhere, so the no-join window no longer applies to it either.
        delete r.idle_due;
        r.sat = true;
        said.push(w().leadRow(r.realm, r.room, r.invite, "composition_changed"));
      } else said.push(w().leadRow(r.realm, r.room, r.invite, `${why}stop_refused_${got.status}`));
    } catch (e) {
      said.push(w().leadRow(r.realm, r.room, r.invite, `stop_unsent (${(e as Error).message})`));
    }
  }
  return said;
}
