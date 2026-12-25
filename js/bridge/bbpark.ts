// The seat of a BB thread a person opened, while bb keeps its runtime unloaded (graph
// @nks/nks-dev, nodes #14829, #14373, #14531): OpenCode and pi take their seat's frames themselves,
// so nobody else watches it, and once bb puts the idle runtime down (30 min by default) nobody
// hears it at all. The daemon parks such a seat (dshpark.ts) and wakes the thread with one line; the
// frames wait in the spool and enter the turn by the harness's own door when its session returns to
// the seat. The row on disk carries the park over a daemon's change; an archived thread ends it.
import { envName, LISTEN } from "../delivery/index.ts";
import { apiBase } from "../shared/api/door.ts";
import { seatHolds } from "../shared/api/places.ts";
import { words } from "../shared/lang.ts";
import { bindScope, envOf, newScope, runIn, sessionCwd } from "../shared/scope.ts";
import { isSessionEnvKey } from "../shared/seam.ts";
import { spoolFilePathOf } from "../shared/standings.ts";
import { bbChildEnv, bbCli, threadGone } from "./bbcli.ts";
import { forgetThread, readRows, type ThreadRow, writeRows } from "./bbparkrows.ts";
import { BB_CLI_ENV, BB_HOST_DAEMON_PORT_ENV, BB_SERVER_URL_ENV, BB_THREAD_ENV } from "./bbrun.ts";
import { queueFor, queues } from "./bbtell.ts";
import { CFG, setConfig } from "./config.ts";
import {
  endPark,
  type Park,
  parkOf,
  parkSeat,
  type Person,
  touchPark,
  wakesSeat,
} from "./dshpark.ts";
import { noteHarnessSession, readHoldRecord } from "./holdrecord.ts";
import { BB_RUN_TIMEOUT_MS, bbRun } from "./orchestra-bb.ts";
import { spooledFrames } from "./spool.ts";
import { log } from "./streams.ts";
import { usableTokens } from "./tokens.ts";
import type { Config } from "./types.ts";

/** A told thread brings its session back within this; then a word still waiting is told again. */
const RETURN_MS = 120_000;
const RETRY_MS = 30_000;
/** How often bb is asked whether the thread is still there; the first time — sooner. */
const LOOK_MS = Number(process.env[envName("BB_LOOK_MS")]) || 10 * 60_000;
const FIRST_LOOK_MS = Math.min(LOOK_MS, 30_000);
/** TTL for a parked person-thread seat with 0 cases, 0 open lines, 0 open asks (#15067, #14881). */
const PARK_EMPTY_TTL_MS = (() => {
  const raw = process.env[envName("PARK_EMPTY_TTL_MS")];
  if (raw !== undefined && raw.trim() !== "") {
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 0) return n;
  }
  return 30 * 60_000;
})();

async function seatEmpty(row: ThreadRow): Promise<boolean> {
  const token = usableTokens()?.access_token;
  const base = apiBase(row.url);
  if (!token || !base) return false;
  try {
    const res = await seatHolds(base, row.standing, {
      headers: { authorization: `Bearer ${token}`, "x-nks-realm": row.seat.realm },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return false;
    const body = await res.json();
    if (body === null) return false;
    return body === "gone" || (body.cases === 0 && body.lines === 0 && body.asked === 0);
  } catch {
    return false;
  }
}

const live = new Set<string>();
let left: () => void = () => {};
let leaving = false;
/** Threads whose seats this daemon holds: it does not leave as idle meanwhile. */
export const threadsParked = (): number => live.size;
/** `fn` — a parked thread's seat is held no more: the daemon's idle window may run again. */
export const onThreadLeft = (fn: () => void): void => void (left = fn);
/** The daemon goes and its successor takes the parked seats: their rows stay. */
export const threadsLeaving = (): void => void (leaving = true);

/** The wake and the watch of one parked thread, in the scope of the session that parked it. */
function personOf(row: ThreadRow): Person {
  const owner = { door: { key: row.key } };
  let waiting = false;
  let told = 0;
  let quietUntil = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let watch: ReturnType<typeof setTimeout> | undefined;
  const park = (): Park | null => {
    const p = parkOf(row.standing);
    return p?.person === person && !p.gone ? p : null;
  };
  const again = (ms: number): void => {
    clearTimeout(retry);
    retry = setTimeout(ask, ms);
  };
  const end = (): void => {
    log(`parked seat ${row.key}: bb thread ${row.thread} is gone or archived`);
    void endPark(row.standing);
  };
  function ask(): void {
    const p = park();
    if (!p || waiting || p.words <= told) return;
    if (Date.now() < quietUntil) return again(quietUntil - Date.now());
    const bin = bbCli();
    if (!bin) return again(RETRY_MS);
    waiting = true;
    queueFor(row.thread, bin).push({
      owner,
      text: words(LISTEN).bbAsleep(row.seat.name),
      terminal: false,
      done: (delivered, gone) => {
        waiting = false;
        if (park() !== p) return;
        if (gone) return end();
        if (!delivered) return again(RETRY_MS);
        told = p.words;
        quietUntil = Date.now() + RETURN_MS;
      },
    });
  }
  async function look(): Promise<void> {
    const bin = bbCli();
    const p = park();
    if (!p) return;
    if (bin) {
      const args = ["thread", "show", row.thread, "--json"];
      const r = await bbRun(bin, args, undefined, BB_RUN_TIMEOUT_MS, bbChildEnv());
      if (!park()) return;
      if (r.code === 0 ? archived(r.out) : threadGone(`${r.err}\n${r.out}`)) return end();
    }
    if (PARK_EMPTY_TTL_MS > 0 && p.words === 0 && Date.now() - p.since >= PARK_EMPTY_TTL_MS) {
      if (await seatEmpty(row)) {
        // Re-verify the exact park instance; if a word arrived in flight, keep the look timer alive (#15067).
        if (park() !== p) return;
        if (p.words === 0) {
          log(`parked seat ${row.key}: empty past TTL (${PARK_EMPTY_TTL_MS}ms) — ending park`);
          return void endPark(row.standing);
        }
      }
      if (park() !== p) return;
    }
    touchPark(row.standing);
    watch = setTimeout(() => void look(), LOOK_MS);
  }
  const person: Person = {
    thread: row.thread,
    word: bindScope(ask),
    gone: bindScope(() => {
      clearTimeout(retry);
      clearTimeout(watch);
      queues.get(row.thread)?.drop(owner);
      if (!leaving) forgetThread(row.key);
      live.delete(row.key);
      left();
    }),
  };
  watch = setTimeout(() => void look(), FIRST_LOOK_MS);
  live.add(row.key);
  return person;
}

function archived(out: string): boolean {
  try {
    const t = (JSON.parse(out) as { thread?: { archivedAt?: unknown; deletedAt?: unknown } })
      .thread;
    return !!t && (!!t.archivedAt || !!t.deletedAt);
  } catch {
    return false;
  }
}

/** The thread parks: its row goes to disk. */
export function threadPark(at: Omit<ThreadRow, "cwd" | "env" | "server">): Person {
  const env: Record<string, string> = {};
  for (const k of [BB_THREAD_ENV, BB_CLI_ENV, BB_SERVER_URL_ENV, BB_HOST_DAEMON_PORT_ENV]) {
    const v = envOf(k);
    if (v) env[k] = v;
  }
  const row: ThreadRow = { ...at, cwd: sessionCwd(), env, server: CFG.serverUrl };
  writeRows([...readRows().filter((r) => r.key !== row.key), row]);
  return personOf(row);
}

/**
 * A new daemon takes the seats the former one held for unloaded threads: only while the seat's
 * hold record still names the same address — its session came back or another took it otherwise.
 */
export function takeParkedThreads(cfg: Config): void {
  for (const row of readRows()) {
    if (parkOf(row.standing)) continue;
    const rec = readHoldRecord(row.key);
    if (rec?.url !== row.url) {
      forgetThread(row.key);
      continue;
    }
    const origin = { env: row.env, cwd: row.cwd, pid: 0, path: "" };
    runIn(newScope(`parked-${row.key}`, origin, isSessionEnvKey), () => {
      // The parking session's server, not the daemon's: the stop order and the hold record go by it.
      setConfig({ ...cfg, serverUrl: row.server });
      noteHarnessSession(rec.session); // the channel stays its session's: the end names it (endreport.ts)
      const person = personOf(row);
      const waited = spooledFrames(spoolFilePathOf(CFG.authDir, row.key)).filter((f) =>
        wakesSeat(f, row.standing, row.beside),
      ).length;
      parkSeat(null, row.key, row.url, row.standing, null, row.seat, {
        beside: row.beside,
        person,
        words: waited,
      });
      if (waited) person.word();
    });
  }
}
