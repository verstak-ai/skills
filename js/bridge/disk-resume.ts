// (graph @nks/nks-dev, node #15447) Cold disk resume over WS: persist client_key + previous
// before subscribe, verify hello.resume, and atomically commit updated .hold records.
import { channelTokenOf } from "../shared/api/channel.ts";
import type { Frame, HoldOptions, ResumeRequest, ResumeSeat } from "../shared/channel.ts";
import { positiveSeq, publicRealm, seatKey } from "../shared/public-address.ts";
import { parseSpawn, wirePair } from "../shared/spawned-for.ts";
import { channelSessionOf, noteChannelSession } from "./channelnamed.ts";
import { CFG } from "./config.ts";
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
import { closeReturn, dropRequest, saveReceipt, saveRequest } from "./resume-files.ts";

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
  home: string;
  server: string;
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

/** All live seats of the channel with their former bindings, in the request's order (#15447). */
export function channelEntries(
  primaryKey: string,
  primaryRec: HoldRecord,
  serverUrl: string,
): ChannelHoldEntry[] {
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
  return entries.sort(
    (a, b) =>
      realmNum(a.prev.realm) - realmNum(b.prev.realm) || a.prev.standing_seq - b.prev.standing_seq,
  );
}

/** Persist client_key + previous of the whole channel before subscribe (#15447). */
export function prepareDiskResume(
  primaryKey: string,
  primaryRec: HoldRecord,
  serverUrl: string,
  home: string,
  session: string | null,
): DiskResumeAttempt {
  const entries = channelEntries(primaryKey, primaryRec, serverUrl);
  const previous = entries.map((e) => e.prev);
  const channelSeq = previous[0].channel_seq;
  const client_key = operationKey(home, serverUrl, "disk-resume", session, channelSeq, previous);
  if (!saveRequest(home, { client_key, server: serverUrl, session_id: session, previous }))
    throw new ResumeRefusedError("idempotency_key_reused");
  return {
    kind: "disk-resume",
    home,
    server: serverUrl,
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
  const { client_key } = attempt.payload;
  const written: ChannelHoldEntry[] = [];
  const undo = (): false => {
    if (token) noteChannelSession(token, prevChannel);
    for (const e of written) restoreHoldRecord(e.key, e.rec);
    return false;
  };
  // Durable before the first record: a death between two of them is finished by the next start
  // (resume-files.ts), else mixed generations would be refused for good.
  const seats = attempt.entries.map((e) => ({
    key: e.key,
    previous: e.prev,
    holder_gen: nextGens.get(seatKey(e.prev)) as number,
  }));
  saveReceipt(attempt.home, { client_key, server: attempt.server, seats });
  for (const entry of attempt.entries) {
    const holder_gen = nextGens.get(seatKey(entry.prev));
    if (!positiveSeq(holder_gen) || !entry.rec.binding) return undo();
    const rec = {
      ...entry.rec,
      binding: { ...entry.rec.binding, holder_gen },
      channel_session: session ?? undefined,
      left: false,
    };
    writeHoldRecord(entry.key, rec, CFG.satellite); // a satellite returns by its pause's record
    // The receipt stays on a disk that refused a record: the next start finishes it.
    if (readHoldRecord(entry.key, true)?.binding?.holder_gen !== holder_gen) return undo();
    written.push(entry);
  }
  closeReturn(attempt.home, client_key);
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
      // The server's own refusal ends the request; a hello that did not match it proves nothing.
      if (code !== "resume_receipt_mismatch") dropRequest(resume.home, resume.payload.client_key);
      onRefused(code);
    },
  };
}
