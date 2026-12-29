// (graph @nks/nks-dev, node #15447) Cold disk resume over WS: persist client_key + previous
// before subscribe, verify hello.resume, and atomically commit updated .hold records.
import { linkSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { channelTokenOf } from "../shared/api/channel.ts";
import type { Frame, HoldOptions, ResumeRequest, ResumeSeat } from "../shared/channel.ts";
import { positiveSeq, publicRealm, seatKey } from "../shared/public-address.ts";
import { parseSpawn, wirePair } from "../shared/spawned-for.ts";
import { channelSessionOf, noteChannelSession } from "./channelnamed.ts";
import { type ChannelHoldEntry, verifyResumeReceipt } from "./disk-resume-verify.ts";
import {
  type HoldRecord,
  holdRecordsWhere,
  keyOf,
  readHoldRecord,
  restoreHoldRecord,
  writeHoldRecord,
} from "./holdrecord.ts";
import { operationKey } from "./operation-key.ts";

export { type ChannelHoldEntry, verifyResumeReceipt };

export class ResumeRefusedError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

export interface DiskResumeAttempt {
  kind: "disk-resume";
  payload: ResumeRequest;
  session: string | null;
  entries: ChannelHoldEntry[];
  completed: boolean;
  refused: string | null;
}

const realmNum = (r: string): number => Number(r.slice(1));

function toPreviousSeat(rec: HoldRecord): ResumeSeat | null {
  const b = rec.binding;
  if (
    !b ||
    !publicRealm(b.realm) ||
    !positiveSeq(b.standing_seq) ||
    !positiveSeq(b.channel_seq) ||
    !positiveSeq(b.holder_gen)
  )
    return null;
  try {
    let spawned_for: ResumeSeat["spawned_for"] = null;
    if (rec.spawned_for != null) {
      if (rec.spawned_for.realm !== b.realm) return null;
      spawned_for = wirePair(
        parseSpawn({ room: rec.spawned_for.room, invite: rec.spawned_for.invite }, b.realm),
      );
    }
    return {
      realm: b.realm,
      standing_seq: b.standing_seq,
      channel_seq: b.channel_seq,
      holder_gen: b.holder_gen,
      spawned_for,
    };
  } catch {
    return null;
  }
}

/** Collect all live seats of the channel, persist client_key + previous before subscribe (#15447). */
export function prepareDiskResume(
  primaryKey: string,
  primaryRec: HoldRecord,
  serverUrl: string,
  home: string,
  session: string | null,
): DiskResumeAttempt {
  if (!primaryRec.binding || primaryRec.server !== serverUrl)
    throw new Error("unconfirmed_channel_transfer");
  const channelSeq = primaryRec.binding.channel_seq;
  const byKey = new Map<string, HoldRecord>([[primaryKey, primaryRec]]);
  for (const r of holdRecordsWhere(
    (h) => h.url === primaryRec.url && !h.left && h.client === primaryRec.client,
  )) {
    const k = keyOf(r.realm, r.karta, r.name);
    if (byKey.has(k)) continue;
    const fresh = readHoldRecord(k);
    if (fresh && !fresh.left && fresh.url === primaryRec.url) byKey.set(k, fresh);
  }
  const entries: ChannelHoldEntry[] = [];
  const seen = new Set<string>();
  for (const [key, rec] of byKey) {
    if (rec.server !== serverUrl) throw new Error("unconfirmed_channel_transfer");
    const prev = toPreviousSeat(rec);
    const sid = prev ? seatKey(prev) : "";
    if (!prev || prev.channel_seq !== channelSeq || seen.has(sid))
      throw new ResumeRefusedError("resume_invalid");
    seen.add(sid);
    entries.push({ key, rec, prev });
  }
  entries.sort(
    (a, b) =>
      realmNum(a.prev.realm) - realmNum(b.prev.realm) || a.prev.standing_seq - b.prev.standing_seq,
  );
  const previous = entries.map((e) => e.prev);
  const client_key = operationKey(home, serverUrl, "disk-resume", session, channelSeq, previous);
  const recordPath = join(home, "operation-keys", `${client_key}.resume.json`);
  const persisted = JSON.stringify({ client_key, session_id: session, previous });
  const tmpPath = join(home, "operation-keys", `.tmp-${client_key}-${process.pid}.resume.json`);
  writeFileSync(tmpPath, persisted, { flag: "wx", mode: 0o600, flush: true });
  try {
    linkSync(tmpPath, recordPath);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  } finally {
    unlinkSync(tmpPath);
  }
  if (readFileSync(recordPath, "utf8") !== persisted)
    throw new ResumeRefusedError("idempotency_key_reused");
  return {
    kind: "disk-resume",
    payload: { client_key, previous },
    session,
    entries,
    completed: false,
    refused: null,
  };
}

/** Verify hello.resume and atomically commit all channel .hold records with the new holder_gen. */
export function commitDiskResume(
  attempt: DiskResumeAttempt,
  url: string,
  hello: Frame,
  session: string | null,
): boolean {
  const nextGens = verifyResumeReceipt(attempt, hello);
  if (!nextGens) return false;
  const token = channelTokenOf(url) ?? "";
  const prevChannel = token ? channelSessionOf(token) : null;
  if (token) noteChannelSession(token, session);
  const written: ChannelHoldEntry[] = [];
  for (const entry of attempt.entries) {
    const holder_gen = nextGens.get(seatKey(entry.prev));
    if (!positiveSeq(holder_gen) || !entry.rec.binding) {
      if (token) noteChannelSession(token, prevChannel);
      for (const e of written) restoreHoldRecord(e.key, e.rec);
      return false;
    }
    writeHoldRecord(entry.key, {
      ...entry.rec,
      binding: { ...entry.rec.binding, holder_gen },
      channel_session: session ?? undefined,
      left: false,
    });
    if (readHoldRecord(entry.key, true)?.binding?.holder_gen !== holder_gen) {
      if (token) noteChannelSession(token, prevChannel);
      for (const e of written) restoreHoldRecord(e.key, e.rec);
      return false;
    }
    written.push(entry);
  }
  attempt.completed = true;
  return true;
}

export function resumeHoldHooks(
  resume: DiskResumeAttempt | undefined,
  onRefused: (code: string) => void,
): Pick<HoldOptions, "resume" | "onResumeRefused"> {
  if (!resume) return {};
  return {
    resume: () => (resume.completed || resume.refused ? null : resume.payload),
    onResumeRefused: (code) => {
      resume.refused = code;
      onRefused(code);
    },
  };
}
