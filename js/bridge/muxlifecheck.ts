// Seats the server ended, and a life check on the dispatcher for a channel no live subscription
// holds (graph @nks/nks-dev, nodes #11362, #11359): never a turn. gone — only a seat the end's
// ended[] named (the authority, endreport.ts): a seat another live channel carries is spared by
// the server, not in ended[], and lives on — unknown, as a leave, an away, a supersede, a handover
// or a seat none held here. A held channel's check goes to its holding (lifeanswer.ts).
import { type Frame } from "../shared/channel.ts";
import { positiveSeq, standingKey } from "../shared/public-address.ts";
import { type Link } from "./muxlink.ts";
import { log } from "./streams.ts";

/** Seat ids remembered at most: the oldest goes first. */
const KEPT = 500;

/** The process's ended seats: ids are the platform's, one per seat. */
const ended = new Set<string>();

/** The server's ended[] of an end of this machine's session. */
export function seatsEnded(ids: readonly string[]): void {
  for (const id of ids) {
    ended.delete(id);
    ended.add(id);
  }
  for (const old of ended) if (ended.size > KEPT) ended.delete(old);
}

export const seatEnded = (id: string): boolean => !!id && ended.has(id);

export function lifeOfLetGo(link: Link, channel: string, f: Frame): void {
  const { realm, standing_seq, life_seq: ref, sub } = f;
  const standing_id = standingKey(realm, standing_seq);
  if (!standing_id || !positiveSeq(ref) || !positiveSeq(sub) || !positiveSeq(f.holder_gen))
    return log("dispatcher: invalid life_check");
  const state = seatEnded(standing_id) ? "gone" : "unknown";
  link.send({
    type: "life",
    channel_seq: Number(channel),
    sub,
    realm,
    standing_seq,
    life_seq: ref,
    holder_gen: f.holder_gen,
    state,
  });
  log(`dispatcher: life_check ${ref} of ${channel}: ${state}`);
}
