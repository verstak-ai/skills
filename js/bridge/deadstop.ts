// A dead agent's seats after the death window (graph @nks/nks-dev, nodes #7493, #7621, #11362;
// case №677): the channel ends by its dead socket's own token — the end event (endreport.ts)
// ends every seat the channel carries, main and beside, except those another live channel holds,
// and only while {token} is still current: the check and the end in one transaction, so a holder
// who took the name in the window keeps it. Its 200 lists the seats really ended; the vest's
// reason bridge_input_closed leaves them waiting on the api for the holder (#12730). A run with no
// socket of its main seat closes by the board's check and a revoke by name.
import { revokeOwnPlaces } from "./caseexit.ts";
import { dropConfirmed, seatKeyOf, stillOwn } from "./deadseat.ts";
import { reportEnd } from "./endreport.ts";
import { dropOwnHoldRecord } from "./holdrecord.ts";
import { noteEnded } from "./prevrole.ts";
import { log } from "./streams.ts";
import { type Standing } from "./transport.ts";

export type Stop = "stopped" | "moved" | "unknown";

/** errors[0].rule of a ProblemDetail body; null — no rule (or no JSON). */
export function ruleOf(body: string): string | null {
  try {
    const rule = (JSON.parse(body) as { errors?: { rule?: unknown }[] })?.errors?.[0]?.rule;
    return typeof rule === "string" ? rule : null;
  } catch {
    return null;
  }
}

/**
 * standing_id of each ended[] entry of a 200 {channel_id, ended_by, ended:[{standing_id, ended_at}]};
 * the end event's 200 {ended:[ids]} names them bare.
 */
export function endedOf(body: string): string[] {
  try {
    const ended = (JSON.parse(body) as { ended?: unknown[] })?.ended;
    return Array.isArray(ended)
      ? ended
          .map((e) => (typeof e === "string" ? e : (e as { standing_id?: unknown })?.standing_id))
          .filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

/** The board's check and a revoke by name, the seats beside first (revokeOwnPlaces). */
async function closeByBoard(
  places: Standing[],
  status: string | null,
  say: () => void,
  mainKey: string | null,
) {
  const own: Standing[] = [];
  for (const s of places) if (await stillOwn(s, status)) own.push(s);
  if (!own.length) return;
  say();
  const left = dropConfirmed(own, (await revokeOwnPlaces(own)).revoked);
  markMain(
    own.filter((s) => !left.includes(s)),
    mainKey,
  );
}

/**
 * The session's main seat — by its own hold identity, never the first seat left — ended by this
 * window: its role waits for the same session (prevrole.ts). Reclaimed or held elsewhere, it is
 * not among the ended: no mark.
 */
function markMain(ended: Standing[], mainKey: string | null): void {
  const main = mainKey ? ended.find((s) => seatKeyOf(s) === mainKey) : undefined;
  if (main) noteEnded(main, "process_died");
}

/**
 * A 200 of the stop, seat by seat: the answer — the seats its ended[] names, their hold records
 * dropped while still this channel's. A seat whose id no reply named (a connect's prose carries
 * none) is the one an ended id no known seat claims — when it is the only such seat.
 */
export function settleStopped(
  places: Standing[],
  socket: string,
  ids: Map<string, string | null>,
  ended: string[],
  why: string,
  waiting: string[] = [],
): Standing[] {
  const idOf = (s: Standing): string | null => ids.get(seatKeyOf(s)) ?? null;
  const unclaimed = ended.filter((id) => !places.some((s) => idOf(s) === id));
  const unnamed = places.filter((s) => !idOf(s));
  const done: Standing[] = [];
  for (const s of places) {
    const key = seatKeyOf(s);
    const id = idOf(s);
    if (id ? ended.includes(id) : unnamed.length === 1 && unclaimed.length > 0) {
      log(`${key} ended by its dead socket's token (${why})`);
      dropOwnHoldRecord(key, socket);
      done.push(s);
    } else if (id && waiting.includes(id))
      log(`${key}: waits on the api for its holder's return (#12730) — its hold record kept`);
    else if (id || unclaimed.length === 0)
      log(
        `${key}: not among the stop's ended seats — another live channel holds it; its hold record untouched`,
      );
    else
      log(
        `${key}: its seat id is not known — whether the stop ended it is not known; its hold record kept`,
      );
  }
  return done;
}

/** A 404 ws_token_not_current: another holder took the name or it ended — nothing closed. */
export function settleMoved(places: Standing[], main: Standing, socket: string): void {
  log(
    `${seatKeyOf(main)}: its dead socket's token is not current — another holder took it or it ended, not closed; only the channel's own hold records dropped`,
  );
  for (const s of places) dropOwnHoldRecord(seatKeyOf(s), socket);
}

/**
 * Closes the dead seats no live bridge of this machine holds again. `main` — the channel's main
 * seat among them with its dead socket's address, or null; `ids` — the platform ids of the seats
 * by key, as far as register, hello or connect named them. With `main` one stop by its token
 * ends the whole channel; a hold record goes only for a seat its ended[] names, and only if the
 * record is still this channel's (the same socket address). Without `main` — by the board.
 */
export async function closeDeadSeats(
  places: Standing[],
  main: { seat: Standing; socket: string } | null,
  status: string | null,
  ids: Map<string, string | null>,
  mainKey: string | null = null,
): Promise<void> {
  const say = (): void =>
    log(`the agent's session ended without an announced absence — closing its seats (#7493)`);
  if (!main) return closeByBoard(places, status, say, mainKey);
  const { how, why, ended, waiting } = await reportEnd(main.socket, "process_died");
  if (how === "stopped") {
    say();
    markMain(settleStopped(places, main.socket, ids, ended, why, waiting), mainKey);
    return;
  }
  if (how === "moved") return settleMoved(places, main.seat, main.socket);
  if (how === "refused") return; // the api refused the event (endreport.ts): no repeat
  log(
    `${seatKeyOf(main.seat)}: the end by its token did not end it: ${why} — not closed, the seats go by the platform's term`,
  );
}
