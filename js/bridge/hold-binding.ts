// (graph @nks/nks-dev, node #15408) Verify the stored identity before admitting a socket.
import type { Frame } from "../shared/channel.ts";
import { heldSeat, positiveSeq, seatKey } from "../shared/public-address.ts";
import { parseSpawn, sameSpawn } from "../shared/spawned-for.ts";
import { type HoldRecord, readHoldRecord, writeHoldRecord } from "./holdrecord.ts";
import { sameRealm } from "./realms.ts";

export function bindingOf(rec: HoldRecord, hello: Frame): HoldRecord["binding"] {
  const candidates = hello.standings?.filter(
    (s) =>
      (sameRealm(s.realm, rec.realm) || (rec.binding != null && s.realm === rec.binding.realm)) &&
      s.standing?.replace(/^.*:/, "") === rec.name &&
      (s.karta_seq == null || String(s.karta_seq) === String(rec.karta)),
  );
  if (candidates?.length !== 1) return;
  const s = candidates[0];
  if (
    !heldSeat(s, hello.channel_seq) ||
    !s.realm ||
    !positiveSeq(s.standing_seq) ||
    !positiveSeq(s.holder_gen) ||
    !positiveSeq(s.channel_seq)
  )
    return;
  const old = rec.binding;
  if (
    old &&
    (seatKey(old) !== seatKey(s) ||
      old.channel_seq !== s.channel_seq ||
      old.holder_gen !== s.holder_gen)
  )
    return;
  try {
    if (rec.spawned_for) {
      if (s.spawned_for != null) {
        if (!sameSpawn(rec.spawned_for, parseSpawn(s.spawned_for, s.realm))) return;
      } else if (old != null) {
        return;
      }
    } else if (s.spawned_for != null) {
      return;
    }
  } catch {
    return;
  }
  return {
    realm: s.realm,
    standing_seq: s.standing_seq,
    channel_seq: s.channel_seq,
    holder_gen: s.holder_gen,
  };
}

export function confirmBinding(key: string, url: string, hello: Frame): boolean {
  const rec = readHoldRecord(key, true);
  if (!rec) return true;
  if (rec.url !== url) return false;
  const binding = bindingOf(rec, hello);
  if (!binding) return false;
  if (!rec.binding) writeHoldRecord(key, { ...rec, binding });
  return true;
}
