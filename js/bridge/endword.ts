// The agent's end on the harness's word (graph @nks/nks-dev, nodes #7493, #9232): its seats go
// at once, by the same stop as after the death window — its own socket's token (deadstop.ts),
// so a bridge of another machine that took the name while the end awaited its exits keeps its
// seat. Only a run whose main seat is not among its own (no socket of its own) revokes by name
// (caseexit.ts).
import { type SeatKey } from "../shared/seat.ts";
import { revokeOwnPlaces, type Revokes } from "./caseexit.ts";
import { dropConfirmed, seatKeyOf } from "./deadseat.ts";
import { settleMoved, settleStopped } from "./deadstop.ts";
import { type EndEvent, reportEnd } from "./endreport.ts";
import { normKarta } from "./names.ts";
import { endByPerson } from "./personstop.ts";
import { canonRealm } from "./realms.ts";
import { log } from "./streams.ts";
import { type Standing } from "./transport.ts";

const keyOf = (s: Standing): SeatKey => ({
  realm: canonRealm(s.realm),
  karta: normKarta(s.karta),
  name: s.name ?? "",
});

/**
 * Ends the run's own seats, main first; `socket` — the main seat's socket address, or null.
 * The answer — the seats as the plugin's `end` reports them, and those left for the death
 * window, which repeats the end.
 */
export async function endOnWord(
  places: Standing[],
  socket: string | null,
  ids: Map<string, string | null>,
  event: EndEvent = "session_closed",
  by: string | null = null,
): Promise<{ end: Revokes; left: Standing[] }> {
  const none: Revokes = { failed: [], revoked: [], probably: [] };
  if (!places.length) return { end: none, left: [] };
  const [main] = places;
  // Archived by a person: the seats end by the account's hand, no vest (#12759). A seat the
  // removal did not end waits for the death window, which repeats the end.
  if (socket && event === "session_closed" && by === "person") {
    const ended = await endByPerson(places, socket, ids);
    log(`the agent's session archived by a person — its seats end by the account's hand`);
    const done = settleStopped(places, socket, ids, ended, "removed by the account's hand");
    return {
      end: { ...none, revoked: done.map(keyOf) },
      left: places.filter((s) => !done.includes(s)),
    };
  }
  if (socket) {
    const { how, why, ended, waiting } = await reportEnd(socket, event, { by });
    if (how === "stopped") {
      log(`the agent's session ended on the harness's word — its seats end by its socket's token`);
      const done = settleStopped(places, socket, ids, ended, why, waiting);
      return { end: { ...none, revoked: done.map(keyOf) }, left: [] };
    }
    if (how === "moved") {
      settleMoved(places, main, socket);
      return { end: none, left: [] };
    }
    // The api refused the event (endreport.ts): not ended, no window to repeat it.
    if (how === "refused")
      return { end: { ...none, failed: places.map((s) => s.name ?? "") }, left: [] };
    log(`${seatKeyOf(main)}: the end by its token did not end it: ${why} — the window repeats it`);
    return { end: { ...none, failed: places.map((s) => s.name ?? "") }, left: places };
  }
  const end = await revokeOwnPlaces(places);
  return { end, left: dropConfirmed(places, end.revoked) };
}
