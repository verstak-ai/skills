// What the seats behind a bb thread hold (graph @nks/nks-dev, #14774): a thread raised past a
// role's call is told as not let go only when its seats hold nothing. The seats' ids are known
// while their session lives in this daemon, so they are kept beside the run registry for after it.
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { type SeatHolds, seatHolds } from "../shared/api/places.ts";
import { seamRunDir } from "../shared/seam-entrance.ts";
import { caseGet } from "./orchestra-case-read.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";
import { log } from "./streams.ts";

/** By thread: the seats its sessions held, id to graph, and when last seen. */
export type Seats = Record<string, { ids: Record<string, string>; at: number }>;

const KEEP_MS = 7 * 24 * 60 * 60_000;
const file = (authDir: string): string => join(seamRunDir(authDir), "orchestra-bb-seats.json");

function read(authDir: string): Seats {
  try {
    const v = JSON.parse(readFileSync(file(authDir), "utf8")) as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Seats) : {};
  } catch {
    return {}; // none yet
  }
}

/** The seats of these threads, those their live sessions stand now laid in; a week keeps them. */
export function seatsOf(
  authDir: string,
  holders: readonly SeatHolder[],
  of: ReadonlySet<string>,
  now = Date.now(),
): Seats {
  const all = read(authDir);
  const before = JSON.stringify(all);
  for (const [t, s] of Object.entries(all)) if (now - s.at >= KEEP_MS) delete all[t];
  for (const h of holders) {
    if (!h.thread || !of.has(h.thread) || !h.seats.length) continue;
    const seat = (all[h.thread] ??= { ids: {}, at: now });
    for (const [n, id] of (h.ids ?? []).entries()) if (id) seat.ids[id] = h.realms?.[n] ?? "";
    // Hourly: the file is not rewritten each tact for a session that only goes on.
    if (now - seat.at > 60 * 60_000) seat.at = now;
  }
  if (JSON.stringify(all) === before) return all;
  try {
    mkdirSync(seamRunDir(authDir), { recursive: true, mode: 0o700 });
    const tmp = `${file(authDir)}.${randomUUID()}.tmp`;
    writeFileSync(tmp, JSON.stringify(all) + "\n", { mode: 0o600 });
    renameSync(tmp, file(authDir));
  } catch (e) {
    log(`the seats of bb threads are not kept: ${(e as Error).message}`);
  }
  return all;
}

/** Whether a seat of the thread is seen holding a case, a line or a question to it. */
export async function threadHolds(
  base: string,
  token: string,
  seats: Seats,
  thread: string,
): Promise<boolean> {
  for (const [id, realm] of Object.entries(seats[thread]?.ids ?? {})) {
    const got: SeatHolds | "gone" | null = await caseGet(token, (i) =>
      seatHolds(base, id, { ...i, headers: { ...i.headers, "x-nks-realm": realm } }),
    ).catch(() => null);
    if (got && got !== "gone" && got.cases + got.lines + got.asked > 0) return true;
  }
  return false;
}
