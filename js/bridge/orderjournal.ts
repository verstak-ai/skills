// The stop orders' journal on the daemon's disk (graph @nks/nks-dev, node #7510): one file per
// order beside the grant, written before any act — accepted before the stop, the outcome before
// its answer — so a repeated order gives the same outcome and an unanswered outcome is
// answered again, by this process or the next daemon. An order's number is its server's own, so an
// entry is known by the api's address and the order's id together: two servers of one home may
// both have an r5-o40.
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import { positiveSeq, seatFields } from "../shared/public-address.ts";
import { CFG } from "./config.ts";

export type OrderState = "accepted" | "stopped" | "failed" | "unknown" | "refused";

export interface OrderEntry {
  holder_gen?: number;
  id: string;
  standing: string;
  state: OrderState;
  reason?: string;
  /** the api the answer goes to: the channel's origin under /api */
  base: string;
  /** the api took the answer of `state` */
  acked: boolean;
  /** the rule the answer was refused with for good: not taken, and not repeated either */
  refusal?: string;
  at: number;
  /** the process executing it while accepted */
  pid?: number;
  /** the end of the order's answer window (issued_at + ack_window); absent — `at` + ANSWER_WINDOW_MS */
  until?: number;
}

export const ANSWER_WINDOW_MS = 60_000;

/** The bridge that took the order ended before its outcome: the stop was not seen through. */
export const RESTARTED = "bridge_restarted";

/** `refusal` of an entry of a build before public addresses: no address it could be answered at. */
export const EARLIER_BUILD = "earlier_build";
const ORDER = /^r[1-9]\d*-o[1-9]\d*$/;

function ofEarlierBuild(e: OrderEntry): boolean {
  try {
    seatFields(e.standing);
    return !ORDER.test(e.id) || !positiveSeq(e.holder_gen);
  } catch {
    return true;
  }
}

/** Nothing of the entry is left to send: the api took the answer, or never will. */
const closed = (e: OrderEntry): boolean => e.acked || !!e.refusal;

const alive = (pid: number | undefined): boolean => {
  if (pid === process.pid) return true;
  if (typeof pid !== "number") return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
};

/** A journal entry outlives any window the api keeps an order open in. */
const KEEP_MS = 24 * 3600_000;

const dir = (): string => join(CFG.authDir, "orders");
const SAFE = /^[A-Za-z0-9_-]{1,80}$/;
/** An order in memory and on disk: its server and its number there. */
export const orderAt = (base: string, id: string): string => `${base}|${id}`;

const serverMark = (base: string): string =>
  createHash("sha256").update(base).digest("hex").slice(0, 16);
/** `<id>.<server>.json`; the former build's `<id>.json` named no server and is read still. */
const fileOf = (base: string, id: string): string | null =>
  SAFE.test(id) && typeof base === "string" ? join(dir(), `${id}.${serverMark(base)}.json`) : null;
const formerFileOf = (id: string): string => join(dir(), `${id}.json`);

function load(path: string): OrderEntry | null {
  try {
    const e = JSON.parse(readFileSync(path, "utf8")) as OrderEntry | null;
    return e && typeof e.id === "string" ? e : null;
  } catch {
    return null;
  }
}

const drop = (path: string): void => {
  try {
    unlinkSync(path);
  } catch {}
};

/** Written whole and renamed: a reader never meets half an entry. false — the disk refused. */
function lay(path: string, e: OrderEntry): boolean {
  try {
    mkdirSync(dir(), { recursive: true, mode: 0o700 });
    const tmp = `${path}.tmp-${process.pid}`;
    writeFileSync(tmp, JSON.stringify(e), { mode: 0o600 });
    renameSync(tmp, path);
    return true;
  } catch {
    return false;
  }
}

const formerOf = (base: string, id: string): OrderEntry | null => {
  const e = load(formerFileOf(id));
  return e?.base === base ? e : null; // another server's order of the same number
};

export function readOrder(base: string, id: string): OrderEntry | null {
  const f = fileOf(base, id);
  return f ? (load(f) ?? formerOf(base, id)) : null;
}

export function writeOrder(e: OrderEntry): boolean {
  const f = fileOf(e.base, e.id);
  if (!f || !lay(f, e)) return false;
  if (formerOf(e.base, e.id)) drop(formerFileOf(e.id));
  return true;
}

export const isTerminal = (s: OrderState): boolean => s !== "accepted";

/** The order has an outcome on this home's disk: no bridge of the home needs to read it again. */
export const settled = (base: string, id: string): boolean => {
  const e = readOrder(base, id);
  return !!e && isTerminal(e.state);
};

const sincePath = (): string => join(dir(), "since"); // not *.json: unanswered() skips it

/**
 * The open orders read starts past this seq (api: since). It moves only over orders settled on
 * this disk, so every bridge of the home that writes it writes a floor true for all of them.
 */
export function readSince(base: string): number {
  try {
    const n = (JSON.parse(readFileSync(sincePath(), "utf8")) as Record<string, unknown>)[base];
    return typeof n === "number" && Number.isInteger(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function writeSince(base: string, seq: number): void {
  let all: Record<string, unknown> = {};
  try {
    all = JSON.parse(readFileSync(sincePath(), "utf8")) as Record<string, unknown>;
  } catch {}
  try {
    mkdirSync(dir(), { recursive: true, mode: 0o700 });
    const tmp = `${sincePath()}.tmp-${process.pid}`;
    writeFileSync(tmp, JSON.stringify({ ...all, [base]: seq }), { mode: 0o600 });
    renameSync(tmp, sincePath());
  } catch {}
}

/**
 * Outcomes the api has not taken yet; taken entries past their term go. An accepted whose process is
 * gone (the daemon fell between the stop and its outcome) gets the outcome unknown once, on disk
 * — the harness is not asked again; from there it is repeated as any outcome. watching — an
 * accepted of another process still alive within the order's answer window (a predecessor daemon
 * not yet ended): it may end without its outcome, so the journal is to be read again.
 *
 * An entry of a build before public addresses names its order by the database's own id: the api
 * takes no answer under it, and an order still open there comes again under its new address
 * (orderread.ts). Such an entry ends here once, `lost` counts them, and goes at the usual term.
 */
export function unanswered(now = Date.now()): {
  left: OrderEntry[];
  watching: boolean;
  lost: number;
} {
  let names: string[];
  try {
    names = readdirSync(dir()).filter((n) => n.endsWith(".json"));
  } catch {
    return { left: [], watching: false, lost: 0 };
  }
  const out: OrderEntry[] = [];
  let watching = false;
  let lost = 0;
  for (const n of names) {
    const path = join(dir(), n);
    const e = load(path);
    if (!e) continue;
    const own = fileOf(e.base, e.id);
    // A former file beside the order's own one: its writer died before dropping it.
    if (own && own !== path && existsSync(own)) {
      drop(path);
      continue;
    }
    // Only an answer the api took or refused for good goes: an untaken one waits for the api (#7510).
    if (closed(e)) {
      if (now - e.at > KEEP_MS) drop(path);
      continue;
    }
    if (ofEarlierBuild(e)) {
      const until = e.until ?? e.at + ANSWER_WINDOW_MS;
      if (e.pid !== process.pid && alive(e.pid) && now < until) watching = true;
      else if (
        lay(path, {
          ...e,
          ...(isTerminal(e.state) ? {} : { state: "unknown", reason: RESTARTED }),
          refusal: EARLIER_BUILD,
        })
      )
        lost++;
      continue;
    }
    if (!isTerminal(e.state) && !alive(e.pid)) {
      const end: OrderEntry = { ...e, state: "unknown", reason: RESTARTED, acked: false };
      if (writeOrder(end)) out.push(end);
      continue;
    }
    if (!isTerminal(e.state) && e.pid !== process.pid)
      watching ||= now < (e.until ?? e.at + ANSWER_WINDOW_MS);
    if (isTerminal(e.state)) out.push(e);
  }
  return { left: out, watching, lost };
}
