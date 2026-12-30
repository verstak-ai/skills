// (graph @nks/nks-dev, node #15408) Distinguish URL transfer arrival on Origin-B
// (valid transfer.json with plan.to === serverUrl, sameDatabase === true and receipt)
// from same-URL cold disk resume (#15447): send subscribe without resume and verify
// hello.standings against receipt.holder_gen before updating .hold.
import { isDeepStrictEqual } from "node:util";

import { channelTokenOf } from "../shared/api/channel.ts";
import { addressVersion } from "../shared/api/public-version.ts";
import type { Frame } from "../shared/channel.ts";
import { heldSeat, positiveSeq, publicRealm } from "../shared/public-address.ts";
import { parseSpawn, sameSpawn, wirePair } from "../shared/spawned-for.ts";
import { channelSessionOf, noteChannelSession } from "./channelnamed.ts";
import {
  type HoldRecord,
  holdRecordsWhere,
  keyOf,
  readHoldRecord,
  restoreHoldRecord,
  writeHoldRecord,
} from "./holdrecord.ts";
import { isRecord, tryReadOperatorPlan } from "./transfer-plan.ts";

export interface TransferReceipt {
  realm: string;
  standing_seq: number;
  channel_seq: number;
  standing: string;
  previous_holder_gen: number;
  holder_gen: number;
  spawned_for: { room: number; invite: number } | null;
}

export interface TransferArrivalAttempt {
  kind: "transfer-arrival";
  key: string;
  rec: HoldRecord;
  receipt: TransferReceipt;
  session: string | null;
  completed: boolean;
  refused: string | null;
}

function sameSeatSpawn(
  expected: TransferReceipt["spawned_for"],
  actual: unknown,
  realm: string,
): boolean {
  if (expected === null) return actual == null;
  if (actual == null) return false;
  try {
    return sameSpawn(parseSpawn(expected, realm), parseSpawn(actual, realm));
  } catch {
    return false;
  }
}

function receiptFor(rec: HoldRecord, serverUrl: string, authDir: string): TransferReceipt | null {
  const b = rec.binding;
  if (!b || rec.server !== serverUrl) return null;
  const plan = tryReadOperatorPlan(authDir);
  if (!plan || plan.to !== serverUrl) return null;
  const prev = plan.previous as Record<string, unknown>;
  if (
    !publicRealm(prev.realm) ||
    !positiveSeq(prev.standing_seq) ||
    !positiveSeq(prev.channel_seq) ||
    !positiveSeq(prev.holder_gen) ||
    !Object.hasOwn(prev, "spawned_for") ||
    !isRecord(plan.receipt) ||
    typeof plan.receipt.standing !== "string"
  )
    return null;
  const localName = plan.receipt.standing.replace(/^.*:/, "");
  if (!localName || localName !== rec.name) return null;
  let prevSpawn: TransferReceipt["spawned_for"];
  let recSpawn: TransferReceipt["spawned_for"] | undefined;
  try {
    prevSpawn =
      prev.spawned_for === null ? null : wirePair(parseSpawn(prev.spawned_for, prev.realm));
    recSpawn = rec.spawned_for
      ? rec.spawned_for.realm === prev.realm
        ? wirePair(parseSpawn(wirePair(rec.spawned_for), prev.realm))
        : undefined
      : null;
  } catch {
    return null;
  }
  const expected: TransferReceipt = {
    realm: prev.realm,
    standing_seq: prev.standing_seq,
    channel_seq: prev.channel_seq,
    standing: plan.receipt.standing,
    previous_holder_gen: prev.holder_gen,
    holder_gen: prev.holder_gen + 1,
    spawned_for: prevSpawn,
  };
  const valid =
    positiveSeq(expected.holder_gen) &&
    heldSeat(expected, expected.channel_seq) &&
    isDeepStrictEqual(plan.receipt, expected) &&
    b.realm === expected.realm &&
    b.standing_seq === expected.standing_seq &&
    b.channel_seq === expected.channel_seq &&
    (b.holder_gen === expected.holder_gen || b.holder_gen === expected.previous_holder_gen) &&
    isDeepStrictEqual(recSpawn, expected.spawned_for);
  return valid ? expected : null;
}

/** Detect a valid #15408 URL transfer arrival on Origin-B for a single-seat channel. */
export function prepareTransferArrival(
  key: string,
  rec: HoldRecord,
  serverUrl: string,
  authDir: string,
  session: string | null,
): TransferArrivalAttempt | null {
  const receipt = receiptFor(rec, serverUrl, authDir);
  if (!receipt) return null;
  for (const r of holdRecordsWhere(
    (h) => h.url === rec.url && !h.left && h.client === rec.client,
  )) {
    const otherKey = keyOf(r.realm, r.karta, r.name);
    if (otherKey === key) continue;
    const fresh = readHoldRecord(otherKey);
    if (fresh && !fresh.left && fresh.url === rec.url) return null;
  }
  return { kind: "transfer-arrival", key, rec, receipt, session, completed: false, refused: null };
}

/** Strictly verify Origin-B hello.standings against the prepared #15408 transfer receipt. */
export function verifyTransferHello(
  attempt: Pick<TransferArrivalAttempt, "rec" | "receipt">,
  hello: Frame,
): boolean {
  const r = attempt.receipt;
  if (
    hello.public_addresses !== addressVersion ||
    hello.channel_seq !== r.channel_seq ||
    !Array.isArray(hello.standings) ||
    hello.standings.length !== 1
  )
    return false;
  const hs = hello.standings[0];
  return (
    heldSeat(hs, r.channel_seq) &&
    hs.realm === r.realm &&
    hs.standing_seq === r.standing_seq &&
    hs.channel_seq === r.channel_seq &&
    hs.holder_gen === r.holder_gen &&
    hs.standing === r.standing &&
    hs.standing.replace(/^.*:/, "") === attempt.rec.name &&
    (hs.karta_seq == null || String(hs.karta_seq) === String(attempt.rec.karta)) &&
    sameSeatSpawn(r.spawned_for, hs.spawned_for, r.realm)
  );
}

/** Verify Origin-B hello against receipt and atomically commit the single-seat .hold record. */
export function commitTransferArrival(
  attempt: TransferArrivalAttempt,
  url: string,
  hello: Frame,
  session: string | null,
): boolean {
  if (attempt.rec.url !== url || !verifyTransferHello(attempt, hello)) return false;
  const token = channelTokenOf(url) ?? "";
  const prevChannel = token ? channelSessionOf(token) : null;
  if (token) noteChannelSession(token, session);
  const { realm, standing_seq, channel_seq, holder_gen } = attempt.receipt;
  writeHoldRecord(attempt.key, {
    ...attempt.rec,
    binding: { realm, standing_seq, channel_seq, holder_gen },
    channel_session: session ?? undefined,
    left: false,
  });
  if (readHoldRecord(attempt.key, true)?.binding?.holder_gen !== holder_gen) {
    if (token) noteChannelSession(token, prevChannel);
    restoreHoldRecord(attempt.key, attempt.rec);
    return false;
  }
  attempt.completed = true;
  return true;
}
