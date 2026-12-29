// (graph @nks/nks-dev, node #15447) Pure verification of hello.resume and hello.standings.
import { addressVersion } from "../shared/api/public-version.ts";
import type { Frame, ResumeRequest, ResumeSeat } from "../shared/channel.ts";
import { heldSeat, positiveSeq, seatKey } from "../shared/public-address.ts";
import { parseSpawn, sameSpawn } from "../shared/spawned-for.ts";
import type { HoldRecord } from "./holdrecord.ts";

export interface ChannelHoldEntry {
  key: string;
  rec: HoldRecord;
  prev: ResumeSeat;
}

const LEGACY_KEYS = [
  "id",
  "room_id",
  "channel_id",
  "frame_id",
  "message_id",
  "standing_id",
  "seat_id",
  "to_standing_id",
  "from_standing_id",
  "realm_id",
  "user_id",
  "karta_node_id",
];

function sameSpawnWire(
  expected: ResumeSeat["spawned_for"],
  actual: unknown,
  realm: string,
  requireExplicitNull: boolean,
): boolean {
  if (expected === null) return requireExplicitNull ? actual === null : actual == null;
  if (actual == null) return false;
  try {
    return sameSpawn(parseSpawn(expected, realm), parseSpawn(actual, realm));
  } catch {
    return false;
  }
}

/** Verify the entire hello.resume receipt and hello.standings against the persisted request. */
export function verifyResumeReceipt(
  attempt: { payload: ResumeRequest; entries: ChannelHoldEntry[] },
  hello: Frame,
): Map<string, number> | null {
  const expectedChannel = attempt.entries[0]?.prev.channel_seq;
  if (
    !expectedChannel ||
    hello.public_addresses !== addressVersion ||
    hello.channel_seq !== expectedChannel ||
    !Array.isArray(hello.standings) ||
    hello.standings.length !== attempt.entries.length
  )
    return null;
  const receipt = hello.resume as Record<string, unknown> | null | undefined;
  if (
    !receipt ||
    typeof receipt !== "object" ||
    Array.isArray(receipt) ||
    receipt.client_key !== attempt.payload.client_key ||
    typeof receipt.replayed !== "boolean" ||
    !Array.isArray(receipt.standings) ||
    receipt.standings.length !== attempt.entries.length
  )
    return null;

  const bySeat = new Map(attempt.entries.map((e) => [seatKey(e.prev), e]));
  const helloSeats = new Map<string, NonNullable<Frame["standings"]>[number]>();
  for (const hs of hello.standings) {
    if (!heldSeat(hs, expectedChannel)) return null;
    const sid = seatKey(hs);
    if (!bySeat.has(sid) || helloSeats.has(sid)) return null;
    helloSeats.set(sid, hs);
  }
  if (helloSeats.size !== bySeat.size) return null;

  const nextGens = new Map<string, number>();
  for (const raw of receipt.standings) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const row = raw as Record<string, unknown>;
    if (LEGACY_KEYS.some((k) => Object.hasOwn(row, k)) || !Object.hasOwn(row, "spawned_for"))
      return null;
    const sid = seatKey(row);
    const entry = bySeat.get(sid);
    if (!entry || nextGens.has(sid)) return null;
    if (
      row.channel_seq !== entry.prev.channel_seq ||
      row.previous_holder_gen !== entry.prev.holder_gen ||
      !positiveSeq(row.holder_gen) ||
      (row.holder_gen !== entry.prev.holder_gen && row.holder_gen !== entry.prev.holder_gen + 1) ||
      !sameSpawnWire(entry.prev.spawned_for, row.spawned_for, entry.prev.realm, true)
    )
      return null;
    const hs = helloSeats.get(sid);
    if (
      !hs ||
      hs.channel_seq !== row.channel_seq ||
      hs.holder_gen !== row.holder_gen ||
      hs.standing?.replace(/^.*:/, "") !== entry.rec.name ||
      (hs.karta_seq != null && String(hs.karta_seq) !== String(entry.rec.karta)) ||
      !sameSpawnWire(entry.prev.spawned_for, hs.spawned_for, entry.prev.realm, false)
    )
      return null;
    nextGens.set(sid, row.holder_gen);
  }
  return nextGens.size === bySeat.size ? nextGens : null;
}
