// The role a root session held when its process died (case №6388): the death window ends the
// seat and drops its hold record, so a returning session found nothing on disk and its plugin's
// auto-seat stood the cover's role. The end leaves this mark instead — the session's main seat by
// harness session, beside the hold records and never one of them, so no return resumes it as a
// live hold — and the same session's first auto-seat stands on that role, once, under a fresh
// name (an ended seat's name returns only by an explicit word, #11362 rule 4). It
// lives as long as a hold record may (HOLD_RECORD_MAX_AGE_MS, 6 h).
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, renameSync, unlinkSync } from "node:fs";
import { join } from "node:path";

import { normKarta } from "../shared/seat.ts";
import { HOLD_RECORD_MAX_AGE_MS, standingsDirOf } from "../shared/standings.ts";
import { realmList } from "./call.ts";
import { CFG } from "./config.ts";
import { writeOwned } from "./doorfiles.ts";
import { seatRealm } from "./hearing.ts";
import { sessionOfBridge } from "./holdrecord.ts";
import { canonRealm, resolvedRealm, resolveShortRealm } from "./realms.ts";
import { bbLaunchRole, bbRunGraphUnknown } from "./spawned-for.ts";
import { log } from "./streams.ts";
import { type Standing } from "./transport.ts";
import type { JsonRpcMessage } from "./types.ts";

interface Ended {
  realm: string;
  karta: string;
  name: string;
  reason: string;
  at: number;
}

const fileOf = (session: string): string =>
  join(
    standingsDirOf(CFG.authDir),
    `${createHash("sha256").update(session).digest("hex").slice(0, 16)}.ended`,
  );

/** The death window ended this session's main seat: its role waits for the session (the name is kept for the journal). */
export function noteEnded(seat: Standing, reason: string): void {
  const session = sessionOfBridge();
  if (!session || !seat.name) return;
  const rec: Ended = {
    realm: seat.realm,
    karta: normKarta(seat.karta),
    name: seat.name,
    reason,
    at: Date.now(),
  };
  try {
    writeOwned(fileOf(session), JSON.stringify(rec));
  } catch (e) {
    log(`the ended seat of session ${session} not written: ${(e as Error).message}`);
  }
}

const parse = (file: string): Ended | null => {
  try {
    const rec = JSON.parse(readFileSync(file, "utf8")) as Ended;
    const fresh = typeof rec?.at === "number" && Date.now() - rec.at < HOLD_RECORD_MAX_AGE_MS;
    return fresh && rec.realm && rec.karta && rec.name ? rec : null;
  } catch {
    return null;
  }
};

/**
 * Takes the mark for an auto-seat in the resolved graph `here`, only when the mark is of that
 * graph: read, then renamed away — one atomic step with no await between, so of two parallel
 * auto-seats of the session in that graph one gets it, the other stands the cover's role. A mark
 * of another graph is never touched: an auto-seat elsewhere does not hide it from its own graph.
 */
function takeEndedIn(session: string, here: string): Ended | null {
  const file = fileOf(session);
  const seen = parse(file);
  if (!seen) {
    if (existsSync(file)) rmQuiet(file); // expired or malformed
    return null;
  }
  if (canonRealm(seen.realm) !== here) return null;
  const claimed = `${file}.${process.pid}.${randomBytes(4).toString("hex")}`;
  try {
    renameSync(file, claimed);
  } catch {
    return null; // another auto-seat took it
  }
  const rec = parse(claimed);
  rmQuiet(claimed);
  return rec;
}

const rmQuiet = (file: string): void => {
  try {
    unlinkSync(file);
  } catch {}
};

/**
 * The plugin's auto-seat (`auto`) of a session whose seat its process death ended in this graph
 * stands on that role, still an auto-seat with a fresh name; any other stand — as asked.
 */
export async function previousRole(msg: JsonRpcMessage, auto: boolean): Promise<JsonRpcMessage> {
  const a = msg.params?.arguments;
  if (auto && a) {
    if (bbRunGraphUnknown(a)) await resolveShortRealm(a.realm, realmList);
    const bbKarta = bbLaunchRole(a);
    if (bbKarta && normKarta(a.karta) !== bbKarta) {
      return { ...msg, params: { ...msg.params, arguments: { ...a, karta: bbKarta } } };
    }
  }
  const session = sessionOfBridge();
  if (!auto || !a || !session || typeof a.realm !== "string") return msg;
  if (!existsSync(fileOf(session))) return msg; // no mark: no graph to resolve
  // The graph first: an unknown address is no proof of the same graph — the cover's role, and
  // the mark, untouched, waits for its own graph.
  const here = await seatRealm(a.realm);
  if (!resolvedRealm(here)) return msg;
  const rec = takeEndedIn(session, here); // once: a refused stand is not repeated on the old role
  if (!rec) return msg;
  // An ended seat's name is taken again only by an explicit word, as a new seat (#11362 rule 4):
  // the role returns, the name is derived fresh as for any auto-seat.
  log(`session ${session} returns to its role ${rec.karta} (${rec.reason}; was ${rec.name})`);
  return { ...msg, params: { ...msg.params, arguments: { ...a, karta: rec.karta } } };
}
