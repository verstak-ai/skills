// A seat is free only by two readings of the board (graph @nks/nks-dev, node #15607). The api runs
// in copies: each sees its own sockets at once and the others' only after they are flushed to the
// base, so for the first seconds the board reads a live holder's seat not listening. connect turns
// the socket without asking and closes that holder by 4000 — before it the board is read again.
import { envName } from "../delivery/index.ts";
import { alive, type Board, type BoardEntry, listens } from "./board.ts";
import { sleep } from "./store.ts";
import { log } from "./streams.ts";

/** Between the two readings: longer than the flush between copies, about 5 s. */
const RECHECK_MS = Number(process.env[envName("BRIDGE_FREE_RECHECK_MS")]) || 6_000;

/** A live seat nobody is read listening on: one such reading does not prove it free. */
export const doubted = (e: BoardEntry): boolean => alive(e) && !listens(e);

/**
 * The board read again after the pause, `first` weighed in: a live seat stays "not listening" only
 * when both readings say so; one that came between them is just connected, so held.
 */
export async function secondReading(
  first: Board,
  name: string,
  read: () => Promise<Board | null>,
): Promise<Board | null> {
  log(`${name}: the board reads it not listening — read again in ${RECHECK_MS} ms before connect`);
  await sleep(RECHECK_MS);
  const second = await read();
  if (!second) return null;
  const wasDoubted = (e: BoardEntry): boolean =>
    first.entries.some((f) => f.karta === e.karta && f.address === e.address && doubted(f));
  const entries = second.entries.map((e) =>
    doubted(e) && !wasDoubted(e) ? { ...e, listening: true } : e,
  );
  return { ...second, entries };
}
