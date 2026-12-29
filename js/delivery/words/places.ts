// Channel seats in other graphs (PLACES): a graph's seat change, a frame with no matched
// seat.
import type { Lang } from "../lang.ts";

export interface PlacesWords {
  anotherSeat: () => string;
  graph: () => string;
  unmatched: (
    frame: string,
    standingId: string,
    to: string,
    realm: string,
    several: boolean,
    key: string,
  ) => string;
  /** A word to a channel seat the bridge does not hold (#15406): from whom, which case, the frame itself. */
  unheld: (from: string, room: string, to: string, raw: string) => string;
}

export const PLACES: Readonly<Record<Lang, PlacesWords>> = {
  en: {
    anotherSeat: () => "another seat of the graph",
    graph: () => "graph",
    unmatched: (_frame, _standingId, to, realm, several, key) =>
      `DOER: frame for ${to} in graph ${realm} ` +
      `matches no seat of the bridge (${several ? "several fit" : "none fits"}) — given to the main seat ${key}; check the frame's address.`,
    unheld: (from, room, to, raw) =>
      `DOER: a word from ${from || "an unnamed author"}${room ? ` in case ${room}` : ""} is addressed to the seat ${to} — ` +
      `it matches no seat of the bridge, no seat here took the word. Frame: ${raw}`,
  },
};
