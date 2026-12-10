// The daemon's live sessions holding seats (graph @nks/nks-dev, nodes #12817, #7522), named once
// by the daemon for what runs inside it apart from the orchestrator's tact — a stop order's force
// stop of a headless run must spare a process holding another live session's seat. A bridge with
// no daemon names none: such a stop cannot read them and kills nothing.
import type { SeatHolder } from "./orchestra-reap-held.ts";

let source: (() => SeatHolder[]) | null = null;

export const setSeatHolders = (read: () => SeatHolder[]): void => {
  source = read;
};

/** The holders' reader; unnamed — a reader that refuses, so nothing is put out unread. */
export const seatHoldersNow = (): (() => SeatHolder[]) =>
  source ??
  (() => {
    throw new Error("seat_holders_unread");
  });
