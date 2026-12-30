// (graph @nks/nks-dev, node #15408) Verify the stored identity before admitting a socket.
import { channelTokenOf } from "../shared/api/channel.ts";
import type { Frame } from "../shared/channel.ts";
import { heldSeat, positiveSeq, publicRealm, seatKey } from "../shared/public-address.ts";
import { parseSpawn, sameSpawn } from "../shared/spawned-for.ts";
import { noteChannelSession } from "./channelnamed.ts";
import { type HoldRecord, readHoldRecord, writeHoldRecord } from "./holdrecord.ts";
import { sameRealm } from "./realms.ts";

/** The binding a connect or register receipt names whole; anything less proves none. */
export function receiptBinding(
  seat:
    | { realm?: unknown; standing_seq?: unknown; channel_seq?: unknown; holder_gen?: unknown }
    | null
    | undefined,
): HoldRecord["binding"] {
  const { realm, standing_seq, channel_seq, holder_gen } = seat ?? {};
  return publicRealm(realm) &&
    positiveSeq(standing_seq) &&
    positiveSeq(channel_seq) &&
    positiveSeq(holder_gen)
    ? { realm, standing_seq, channel_seq, holder_gen }
    : undefined;
}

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
      if (old) return;
      // A seat just taken by connect keeps the launch it was stood for: hello names its pair, and a
      // record that proves nothing yet learns it (confirmBinding).
      parseSpawn(s.spawned_for, s.realm);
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

/** The launch hello names for the bound seat; bindingOf has parsed it. */
function pairIn(hello: Frame, at: NonNullable<HoldRecord["binding"]>): HoldRecord["spawned_for"] {
  const s = hello.standings?.find((x) => seatKey(x) === seatKey(at));
  return s?.spawned_for == null ? undefined : parseSpawn(s.spawned_for, at.realm);
}

export function confirmBinding(
  key: string,
  url: string,
  hello: Frame,
  session?: string | null,
): boolean {
  const rec = readHoldRecord(key, true);
  if (!rec) return true;
  if (rec.url !== url) return false;
  const binding = bindingOf(rec, hello);
  if (!binding) return false;
  const token = channelTokenOf(url);
  if (token && session !== undefined) noteChannelSession(token, session);
  if (!rec.binding || (session !== undefined && rec.channel_session !== (session ?? undefined)))
    writeHoldRecord(key, {
      ...rec,
      binding,
      spawned_for: rec.spawned_for ?? pairIn(hello, binding),
      channel_session: session ?? undefined,
    });
  return true;
}
