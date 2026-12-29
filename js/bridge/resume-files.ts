// What a cold return leaves on disk until it is finished (graph @nks/nks-dev, nodes #15447, #15486),
// beside its key in operation-keys: <client_key>.resume.json — the request as it is sent, laid before
// the subscribe; <client_key>.receipt.json — the generations the server confirmed, laid before the
// first .hold is rewritten. A process that dies in between leaves the next one enough to go on: the
// receipt is finished into the records, a request without a hello is repeated exactly. The receipt
// goes and the request is marked done when the records carry the outcome; a request the server
// refused goes.
import {
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";

import type { ResumeSeat } from "../shared/channel.ts";
import { isClientKey } from "../shared/client-key.ts";
import { positiveSeq, seatKey } from "../shared/public-address.ts";
import { ownPidAlive } from "../shared/seam-entrance.ts";
import { amendHoldRecord, type HoldRecord, readHoldRecord } from "./holdrecord.ts";
import { log } from "./streams.ts";

const REQUEST = ".resume.json";
const RECEIPT = ".receipt.json";
/** A return waits for its hello 4 s: a request of a living process younger than this is under way. */
const UNDER_WAY_MS = 10_000;

export interface SavedRequest {
  client_key: string;
  server: string;
  session_id: string | null;
  previous: ResumeSeat[];
}

export interface SavedReceipt {
  client_key: string;
  server: string;
  seats: { key: string; previous: ResumeSeat; holder_gen: number }[];
}

const dirOf = (home: string): string => join(home, "operation-keys");
const drop = (path: string): void => {
  try {
    unlinkSync(path);
  } catch {
    /* already gone */
  }
};

/** Whole or not at all, on the disk before the call returns. */
function lay(path: string, value: object): void {
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(value), { mode: 0o600, flush: true });
  renameSync(tmp, path);
}

function savedIn(home: string, suffix: string): { path: string; value: unknown }[] {
  let files: string[];
  try {
    files = readdirSync(dirOf(home)).filter((f) => f.endsWith(suffix));
  } catch {
    return [];
  }
  return files.flatMap((f) => {
    const path = join(dirOf(home), f);
    try {
      return [{ path, value: JSON.parse(readFileSync(path, "utf8")) as unknown }];
    } catch {
      return []; // foreign or broken
    }
  });
}

/** The request on disk: who sent it last, and whether the records carry its outcome. */
type OnDisk = SavedRequest & { pid?: unknown; done?: boolean };
const requestAt = (home: string, client_key: string): OnDisk | undefined =>
  savedIn(home, client_key + REQUEST)[0]?.value as OnDisk | undefined;

/** Lay the request before its first send; false — the key already names another request. */
export function saveRequest(home: string, request: SavedRequest): boolean {
  const was = requestAt(home, request.client_key);
  if (was) {
    const { pid: _p, done: _d, ...said } = was;
    if (!isDeepStrictEqual(said, { ...request })) return false;
  }
  lay(join(dirOf(home), request.client_key + REQUEST), { ...request, pid: process.pid });
  return true;
}

export const dropRequest = (home: string, client_key: string): void =>
  drop(join(dirOf(home), client_key + REQUEST));

/**
 * Requests of the same seats at the same generations that nobody finished, the oldest first; one a
 * living process sent a moment ago is its own (#15447: a living holder is not displaced).
 */
export function unfinished(home: string, server: string, previous: ResumeSeat[]): SavedRequest[] {
  return savedIn(home, REQUEST)
    .flatMap(({ path, value }) => {
      const r = value as OnDisk | null;
      if (!r || r.done || !isClientKey(r.client_key) || r.server !== server) return [];
      if (r.session_id !== null && typeof r.session_id !== "string") return [];
      if (!isDeepStrictEqual(r.previous, previous)) return [];
      const at = statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0;
      if (Date.now() - at < UNDER_WAY_MS && ownPidAlive(r.pid)) return [];
      return [{ at, r }];
    })
    .sort((a, b) => a.at - b.at)
    .map(({ r: { client_key, session_id } }) => ({ client_key, server, session_id, previous }));
}

export const saveReceipt = (home: string, receipt: SavedReceipt): void =>
  lay(join(dirOf(home), receipt.client_key + RECEIPT), receipt);

/** The records carry the outcome: the request and its receipt are over. */
export function closeReturn(home: string, client_key: string): void {
  drop(join(dirOf(home), client_key + RECEIPT));
  const request = requestAt(home, client_key);
  if (request) lay(join(dirOf(home), client_key + REQUEST), { ...request, done: true });
}

/** The record against the receipt: at the new generation, at the former one, at neither. */
function stateOf(
  rec: HoldRecord | null,
  server: string,
  s: SavedReceipt["seats"][number],
): "gone" | "done" | "due" | "other" {
  if (!rec) return "gone";
  const b = rec.binding;
  if (!b || rec.server !== server || seatKey(b) !== seatKey(s.previous)) return "other";
  if (b.channel_seq !== s.previous.channel_seq) return "other";
  if (b.holder_gen === s.holder_gen) return "done";
  return b.holder_gen === s.previous.holder_gen ? "due" : "other";
}

const receiptOf = (v: unknown): SavedReceipt | null => {
  const r = v as SavedReceipt | null;
  return r &&
    isClientKey(r.client_key) &&
    typeof r.server === "string" &&
    Array.isArray(r.seats) &&
    r.seats.every((s) => typeof s?.key === "string" && s.previous && positiveSeq(s.holder_gen))
    ? r
    : null;
};

/**
 * Finish a receipt whose writer died between two records of the channel that holds `key`. One seat
 * whose record moved on by itself makes the receipt a past one: none of it is applied.
 */
export function finishReceipts(home: string, key: string): void {
  for (const { value } of savedIn(home, RECEIPT)) {
    const receipt = receiptOf(value);
    if (!receipt?.seats.some((s) => s.key === key)) continue;
    const seats = receipt.seats.map((s) => ({
      s,
      state: stateOf(readHoldRecord(s.key, true), receipt.server, s),
    }));
    if (seats.some((x) => x.state === "other"))
      log(`return of ${key}: a saved receipt is of a former holding — not applied`);
    else
      for (const { s, state } of seats) if (state === "due") amendHoldRecord(s.key, s.holder_gen);
    closeReturn(home, receipt.client_key);
  }
}
