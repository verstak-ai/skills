// A live row of an Orca launch whose terminal the local Orca no longer knows (graph @nks/nks-dev,
// #11685, #7513): the client went with the terminal and no seat stands in it on this daemon. The
// tact marks the row, said, and a marked row no longer holds its launcher's limit — nothing else
// changes: its state, stops, reap, key and tree stay as they were, so a seat the server may still
// hold is stopped as before (#9256). Doubt counts: a later ask that finds the terminal shown or
// answers nothing conclusive, a seat of this daemon standing in it before or after the ask (or a
// holder not read), or a CLI that may target a paired Orca clears the mark. Only a launch
// recorded local at its call (`orca_local`) is asked about and only its mark frees a slot.
// Only Orca's own `terminal_handle_stale` answer proves the absence; an Orca that does not answer
// proves nothing. A native exec run is never marked: its session lives on the shared server, not
// in the terminal (#9256).
import { ORCHESTRA } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { run } from "./orchestra-orca.ts";
import { answerCode } from "./orchestra-orca-answer.ts";
import { type Held, noHeld } from "./orchestra-reap-held.ts";
import type { Run, RunState } from "./orchestra-runs.ts";

/** The live states a launch that once had a terminal may be stuck in; a launched row within its
 * window is expireLaunches', a preparing one has no terminal yet. */
const STUCK: readonly RunState[] = ["ambiguity", "raised", "stopping"];

/** What the local Orca said of a terminal: gone, shown, or nothing that proves either. */
export type Shown = "stale" | "shown" | "unknown";
export type Ask = (handle: string) => Promise<Shown>;

const okAnswer = (out: string): boolean => {
  try {
    return (JSON.parse(out) as { ok?: unknown }).ok === true;
  } catch {
    return false;
  }
};

/** Observed on 16-m3 (#11685): `terminal show --environment local` of a dead run's handle, an
 * invented one and a malformed one all exit 1 with error.code `terminal_handle_stale`, a live
 * one answers ok. The code also means "issued by another, paired server": the ask names the
 * local Orca itself, and none is made while the environment would point the CLI at a paired one
 * (#9966). Runtime ids differ across Orca restarts while terminals survive them, so stale from
 * the local Orca means gone, whatever runtime the row recorded (#11685). */
export const orcaTerminalShown: Ask = async (handle) => {
  const r = await run(
    ["terminal", "show", "--terminal", handle, "--environment", "local", "--json"],
    5_000,
  );
  if (r.code === 0) return okAnswer(r.out) ? "shown" : "unknown";
  return typeof r.code === "number" && answerCode(r.out) === "terminal_handle_stale"
    ? "stale"
    : "unknown";
};

/** Variables by which the Orca CLI targets a paired server instead of the local one (#9966). */
const PAIRED = ["ORCA_ENVIRONMENT", "ORCA_PAIRING_CODE"];
/** Whether an Orca call made with this environment reaches only the local Orca. */
export const orcaLocal = (env: NodeJS.ProcessEnv = process.env): boolean =>
  !PAIRED.some((k) => env[k]);
/** Whether the row's mark frees its slot now — the one reading of the mark (#11685): only for a
 * launch recorded local, and only while the daemon's Orca calls are local; otherwise it counts. */
export const markHolds = (r: Run, env: NodeJS.ProcessEnv = process.env): boolean =>
  !!r.terminal_absent && r.orca_local === true && orcaLocal(env);
/** Orca asks one tact makes here; the rest wait for the next tact. */
export const ASKS_PER_TACT = 4;
/** Rows one tact looks at here: each costs the daemon up to two reads of its seat holders'
 * environments (`ps` on macOS, up to 5 s a holder); the rest wait for the next tact. */
export const ROWS_PER_TACT = 8;
/** Time since the step began after which no new row is started here. */
export const TACT_MS = 10_000;
/** The turn each row was last asked about in this daemon — the least recently asked go first,
 * so live rows asked every tact never starve the rows behind them. */
const asked = new Map<string, number>();
let turn = 0;

export async function markAbsent(
  runs: Record<string, Run>,
  gone?: { gone: boolean },
  ask: Ask = orcaTerminalShown,
  held: Held = noHeld,
  env: NodeJS.ProcessEnv = process.env,
  now = Date.now(),
  begun = now,
  clock: () => number = Date.now,
): Promise<string[]> {
  /** Past the tact's time no new held read or Orca ask starts; the rest wait in rotation. */
  const late = (): boolean => clock() - begun >= TACT_MS;
  const said: string[] = [];
  const row = (r: Run, why: string) =>
    said.push(words(ORCHESTRA).leadRow(r.realm, r.room, r.invite, why));
  /** Doubt counts (#11685): a mark stands only on a fresh conclusive "gone". */
  const unmark = (r: Run, why: string): void => {
    if (!r.terminal_absent) return;
    delete r.terminal_absent;
    row(r, `${why}, counted`);
  };
  // The CLI may answer for a paired server: nothing is asked and no earlier mark stands.
  if (!orcaLocal(env)) {
    for (const r of Object.values(runs)) unmark(r, "orca_not_local");
    return said;
  }
  // Only a launch recorded local is asked about: a stale answer of the local Orca says nothing
  // of a terminal a paired one issued, and rows launched before the record never carry it.
  const due = Object.entries(runs)
    .filter(([, r]) => STUCK.includes(r.state) && !r.dsh && !r.exec && r.orca_local === true)
    .sort(([a], [b]) => (asked.get(a) ?? 0) - (asked.get(b) ?? 0));
  let asks = 0,
    rows = 0;
  for (const [key, r] of due) {
    const terminal = r.terminal;
    if (!terminal) continue;
    if (gone?.gone || rows >= ROWS_PER_TACT || late()) break;
    rows++;
    // The row's turn moves as its first read starts: a holder slow enough to use up the tact
    // sends the next tact to the next row, not to itself again.
    const before = asked.get(key);
    asked.set(key, ++turn);
    // The daemon's own word first: a seat standing in the terminal, or not known, asks no Orca —
    // whatever the server said of the call's seat — and a marked row is counted again.
    if ((await held(terminal)) !== null) {
      unmark(r, "seat_held");
      continue;
    }
    // A row this tact does not reach (asks, rows, time, a caller gone) keeps its mark: it was
    // confirmed gone by an earlier tact and is asked again in rotation.
    if (late()) break;
    // No ask left this tact: the row takes back its place at the front for the next.
    if (asks >= ASKS_PER_TACT) {
      if (before === undefined) asked.delete(key);
      else asked.set(key, before);
      continue;
    }
    asks++;
    const shown = await ask(terminal);
    if (shown !== "stale") {
      unmark(r, shown === "shown" ? "terminal_shown" : "terminal_unconfirmed");
      continue;
    }
    // A seat may have stood in the terminal while Orca answered: then no mark, and none stays.
    if ((await held(terminal)) !== null) {
      unmark(r, "seat_held");
      continue;
    }
    if (r.terminal_absent) continue;
    r.terminal_absent = new Date(now).toISOString();
    row(r, `terminal_absent (${r.seat_ended ? "seat_ended" : "seat_not_held"}), not counted`);
  }
  return said;
}
