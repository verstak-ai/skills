// The client of the local standing socket the bridge holds (graph @nks/nks-dev, node #4234).
// A watchdog holds and reopens nothing: it reads the bridge's events and turns them into
// what the harness understands — a line under Monitor or a process exit.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { connect } from "node:net";
import { join } from "node:path";

import { type ChannelEvent } from "../bridge/hold.ts";
import { envName, LANGS } from "../delivery/index.ts";
import { type Frame } from "../shared/channel.ts";
import { setCompactCounts } from "../shared/frame-format.ts";
import { countsWithShown, type Shown } from "../shared/frame-text.ts";
import { setLang } from "../shared/lang.ts";
import { carryGraphMarks, deliveryKeys, eventIn, type Marks, seenIds } from "../shared/seen.ts";
import { staleBatch } from "../shared/stalebatch.ts";
import { authDirFromEnv, socketPathOf, standingsDirOf } from "../shared/standings.ts";
import { wd } from "./words.ts";

// The bridge may come up a little after the watchdog, a seat may return after a daemon
// change. The variable is a probe seam, not a human knob.
const ATTACH_WINDOW_MS = Number(process.env[envName("WATCHDOG_ATTACH_MS")]) || 60_000;
const RETRY_MS = 1000;
const SILENT_MS = 2 ** 30; // a forgotten seat's watchdog only keeps its process alive

export interface Resolved {
  key: string;
  path: string;
  authDir: string;
}

export interface WatchdogArgs {
  key?: string;
  authDir: string;
}

/** Strict watchdog grammar, shared with CLI admission before home alignment. */
export function parseWatchdogArgs(argv: string[]): WatchdogArgs {
  setCompactCounts(argv.includes("--compact-counts"));
  const out: WatchdogArgs = { authDir: authDirFromEnv() };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--auth-dir" || a === "--lang") {
      const value = argv[++i];
      if (!value || value.startsWith("-")) throw new Error(`${a} needs a value`);
      if (a === "--auth-dir") out.authDir = value;
      else {
        if (!LANGS.some((lang) => lang === value))
          throw new Error("--lang needs a supported language");
        setLang(value);
      }
    } else if (a === "--compact-counts") continue;
    else if (!a.startsWith("-") && !out.key) out.key = a;
    else throw new Error(`unknown argument: ${a}`);
  }
  return out;
}

/** Which standing to listen to: the named one, or the only one the bridge holds. */
export function resolveStanding(argv: string[]): Resolved | { error: string } {
  const { key, authDir } = parseWatchdogArgs(argv);
  const dir = standingsDirOf(authDir);
  const pathFor = (k: string) => socketPathOf(authDir, k);
  if (key) return { key, path: pathFor(key), authDir };
  // Readable keys lie next to the sockets as <hash>.key files.
  const held = existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => f.endsWith(".key"))
        .map((f) => {
          try {
            return readFileSync(join(dir, f), "utf8").trim();
          } catch {
            return "";
          }
        })
        .filter(Boolean)
    : [];
  if (held.length === 1) return { key: held[0], path: pathFor(held[0]), authDir };
  if (held.length === 0) {
    return {
      error: wd().noHeld(),
    };
  }
  return {
    error: wd().severalHeld(held.join(", ")),
  };
}

/**
 * The delivered-memory file the bridge named in `attached` (the seat's memory is per
 * server, unknown to the watchdog); without one the derived path stays. Re-read from it.
 */
export function adoptSeenPath(
  named: string | undefined,
  current: string,
  seen: Set<string>,
): string {
  if (!named || named === current) return current;
  seen.clear();
  for (const x of seenIds(named)) seen.add(x);
  return named;
}

/**
 * A stale batch at delivery time, by the watchdog's memory `has` (shared/stalebatch.ts).
 * An older bridge's event carries only the shown frames and the marks beyond them
 * (unshown): then its text and marks are used, shown ones as delivery keys (#5831);
 * events beyond the shown went in only as a count: `ev:`/`evs:` become `cev:`/`cevs:` (seen.ts).
 * `riding` — waiting counts printed in the batch, counted in their cases (#9654).
 */
export function staleOf(
  ev: ChannelEvent,
  has: Marks,
  riding: Frame[] = [],
): { text: string; keys: string[] } {
  if (!ev.unshown) return staleBatch(ev.frames ?? [], has, riding);
  const shown = (ev.frames ?? []).flatMap((f) => deliveryKeys(f));
  const named = ev.unshown.map((k) => (/^evs?:/.test(k) ? `c${k}` : k));
  return { text: ev.text ?? "", keys: [...shown, ...named] };
}

/**
 * Batch heads and the shown records as lines at print time (#6574): a copy whose event is
 * already in the turn by the watchdog's memory, or goes as text in this same output
 * (`shown`), is not counted (seen.ts eventIn). The shown case records are counted in their
 * case's head and stand under it, without naming the case again (#9654); with nothing
 * counted they go alone, as they are (countsWithShown). `apart` — frames going as text in
 * an output of their own right after: not counted, as the shown ones.
 */
export function heldText(
  groups: Frame[][],
  marks: Marks,
  shown: Shown[] = [],
  apart: Frame[] = [],
): string[] {
  const carriers = [...shown.map((s) => s.frame), ...apart];
  const own = new Set(carriers.flatMap((f) => deliveryKeys(f)));
  const has: Marks = (k) => marks(k) || own.has(k);
  const counted = groups.flatMap((g) => g.filter((f) => carriers.includes(f) || !eventIn(f, has)));
  return countsWithShown(counted, shown);
}

export interface AttachOptions {
  onEvent: (ev: ChannelEvent) => void;
  /** The bridge left (or never came up within the window): the socket is gone. */
  onGone: (why: string) => void;
}

/**
 * Attach to the local socket and read NDJSON events while the bridge lives. On a
 * `handover` event (the machine daemon passes the seat to a successor) the door closes
 * and reopens at the same path, and the watchdog re-attaches within the start window.
 * Returns the detach: closes the socket, stops the retries and keeps the process quiet —
 * for a holder that leaves by its own event (a harness plugin), not by process exit.
 */
export function attach(path: string, o: AttachOptions): () => void {
  let startedAt = Date.now();
  let attached = false;
  let handover = false;
  let waitingBack = false; // the seat was handed over and waits to return
  let ownRelease = false; // the bridge released the seat by the session's own close/revoke
  let forgotten = false; // another took this seat beside off, the main seat holds (#7504)
  let dead = false; // detached on purpose: no retry, no word, no hold on the process
  let retry: ReturnType<typeof setTimeout> | null = null;
  let hold: ReturnType<typeof setInterval> | null = null; // a forgotten seat's silence
  let live: ReturnType<typeof connect> | null = null;

  function tryOnce(): void {
    if (dead) return;
    const sock = connect(path);
    live = sock;
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("connect", () => {
      attached = true;
      waitingBack = false;
    });
    sock.on("data", (chunk: string) => {
      buf += chunk;
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        let ev: ChannelEvent;
        try {
          ev = JSON.parse(line) as ChannelEvent;
        } catch {
          continue; // not our line
        }
        // A frame given only as raw is parsed here: the client judges by its type.
        if (ev.kind === "frame" && ev.frame === undefined && typeof ev.raw === "string") {
          try {
            ev.frame = JSON.parse(ev.raw) as ChannelEvent["frame"];
          } catch {
            ev.frame = null;
          }
        }
        if (ev.kind === "handover") {
          handover = true; // the close that follows is not the bridge leaving
          continue;
        }
        // The door asks whether this client shows the missed-hints block: it does not, so it does
        // not answer — the session's hints stay in its tool replies (bridge/hints.ts).
        if (ev.kind === "asks") continue;
        // The end gate (#11359): after the agent's session ended nothing opens a turn — no frame,
        // batch, stale, alive/dead/evicted word, no last flush: the watchdog leaves at once, 0.
        if (ev.kind === "released" && ev.ended) {
          dead = true;
          sock.destroy();
          process.stderr.write(wd().sessionEnded(ev.text ?? "") + "\n");
          return void process.exit(0);
        }
        if (ev.kind === "released" && ev.own) ownRelease = true; // own close/revoke: the watchdog leaves itself
        if (ev.kind === "released" && ev.beside) forgotten = true;
        if (ev.kind === "frame") carryGraphMarks(ev.frame, ev.marks);
        o.onEvent(ev);
      }
    });
    sock.on("error", () => {
      /* the close event speaks for it */
    });
    sock.on("close", () => {
      live = null;
      if (dead) return; // detached: the detach speaks, not the close it caused
      if (attached && handover) {
        // The seat goes to the daemon's successor: the same door reopens, wait with the start window.
        attached = false;
        handover = false;
        waitingBack = true;
        startedAt = Date.now();
        return void (retry = setTimeout(tryOnce, RETRY_MS));
      }
      if (ownRelease) return; // an own release was said by the released event (#6638)
      // Its exit or alarm would wake the doer, whose main seat holds: the watchdog falls silent.
      if (forgotten) return void (hold = setInterval(() => {}, SILENT_MS));
      if (attached) return o.onGone(wd().bridgeLetGo());
      if (Date.now() - startedAt > ATTACH_WINDOW_MS) {
        const s = ATTACH_WINDOW_MS / 1000;
        return o.onGone(waitingBack ? wd().seatNotBack(s, path) : wd().noSocket(path, s));
      }
      retry = setTimeout(tryOnce, RETRY_MS);
    });
  }
  tryOnce();
  return () => {
    dead = true;
    if (retry) clearTimeout(retry);
    if (hold) clearInterval(hold);
    live?.destroy();
    live = null;
  };
}
