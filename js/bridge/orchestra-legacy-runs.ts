// The launches an earlier build laid in the registry (graph @nks/nks-dev, nodes #15497, #15408,
// #11556): their rows name the graph in full and the case by the database's own id, while the
// queue, the tape and the orders name rN and the case's number. Such a row moves to its public key
// by one proof alone: a seat of the raised tape in the same graph, raised for the same invite, whose
// name ends with the mark that build made of the old id and the invite. The tape is read from its
// beginning, not from the tact's cursor — the seat's coming may lie behind it; what was read stays
// in the daemon's memory while a row waits for it. A row without the proof is not led: no step of a
// tact or of the exit observer sees it, its tree stays, it is named, and a call that may be its own
// raises nobody. An ended row holds nothing back.
import { ORCHESTRA } from "../delivery/index.ts";
import { realmRaised } from "../shared/api/orchestra.ts";
import { words } from "../shared/lang.ts";
import {
  caseAddress,
  heldSeat,
  positiveSeq,
  publicRealm,
  seatKey,
} from "../shared/public-address.ts";
import { seatName } from "../shared/seat.ts";
import { legacyMark } from "../shared/spawned-for.ts";
import { platformCall } from "./orchestra-inherit.ts";
import {
  caseNo,
  legacyRow,
  type LegacySeat,
  publicRow,
  receiptMoved,
  type SeatSignal,
  told,
} from "./orchestra-legacy-row.ts";
import type { ShortName } from "./orchestra-names.ts";
import { terminalState } from "./orchestra-run-end.ts";
import { moveRuns, readRuns, type Run, runIdentity, runKey } from "./orchestra-runs.ts";
import { withoutRealms } from "./orchestra-runs-delta.ts";
import { getJson } from "./orchestra-tact.ts";
import { log } from "./streams.ts";

type Row = Record<string, unknown>;
type Runs = Record<string, Run>;

/** The clocks of the server (the call) and of this machine (the launch) may differ so much. */
const SKEW_MS = 60_000;
const LIMIT = 200;

const markOf = (address: string): string | null =>
  /\.run-([0-9a-f]{12})$/.exec(seatName(address))?.[1] ?? null;

/** An earlier build's row that build was still leading, or whose agent slept: never led here. */
export const unboundRow = (r: Run): boolean => legacyRow(r) && !terminalState(r.state);

/** The registry as every leading step sees it: without the unbound rows, which its writes leave as
 * they lie on disk. */
export const ledRuns = (authDir: string): Runs =>
  withoutRealms(authDir, readRuns(authDir), new Set(), unboundRow);

/** What one graph's tape told, from its beginning to `cursor`. */
interface Tape {
  cursor: string | null;
  seats: Map<string, LegacySeat>;
}
interface Memory {
  /** By the server and the graph's rN. */
  tapes: Map<string, Tape>;
  /** The rows named by a tact already, with the reason they were named with. */
  told: Set<string>;
}
const memories = new Map<string, Memory>();
const memoryOf = (authDir: string): Memory => {
  const m = memories.get(authDir) ?? { tapes: new Map(), told: new Set() };
  memories.set(authDir, m);
  return m;
};

/** One signal onto its seat: the last composition and the last signal of all, by the seat's own n. */
function note(realm: string, seats: Tape["seats"], s: SeatSignal): void {
  const key = seatKey(s.standing);
  const pair = (s.spawned_for ?? {}) as Row;
  if (!heldSeat(s.standing) || !key.startsWith(`${realm}/`)) return;
  if (!positiveSeq(pair.room) || !positiveSeq(pair.invite)) return;
  const standing = s.standing as { standing: string; standing_seq: number; holder_gen: number };
  const was = seats.get(key);
  const n = Number(s.n);
  const seat: LegacySeat = was ?? {
    key,
    seq: standing.standing_seq,
    name: seatName(standing.standing),
    mark: markOf(standing.standing),
    room: pair.room,
    invite: pair.invite,
    gen: standing.holder_gen,
    sat: false,
  };
  if (!was) seats.set(key, seat);
  seat.gen = Math.max(seat.gen, standing.holder_gen);
  // As the fold reads it (orchestra-seat-whole.ts signalOwner): a signal of another case is not the call's.
  if (!Number.isFinite(n) || caseAddress(s.room) !== `${realm}|${pair.room}`) return;
  if (!seat.last || n >= Number(seat.last.n)) seat.last = s;
  if (s.cause === "idle_due" || s.cause === "idle_warned") return;
  if (Array.isArray(s.rooms) && s.rooms.length) seat.sat = true;
  if (!seat.composition || n >= Number(seat.composition.n)) seat.composition = s;
}

/** The tape on from where this daemon read it, page by page to its end. */
async function readOn(
  base: string,
  token: string,
  realm: string,
  tape: Tape,
  gone?: { gone: boolean },
): Promise<void> {
  for (;;) {
    if (gone?.gone) throw new Error("caller_gone");
    const since = tape.cursor;
    const page = await getJson(token, (i) =>
      realmRaised(base, realm, { limit: LIMIT, since }, { ...i, redirect: "error" }),
    );
    if (!page) throw new Error("invalid_raised");
    for (const s of page.items) note(realm, tape.seats, s);
    if (page.cursor) tape.cursor = page.cursor;
    if (!page.items.length || !page.cursor || page.cursor === since) return;
  }
}

/** The seats proven the row's own, the one it holds now first; null — none, or the proof does not
 * name one seat: two names under one mark, or two cases. */
export function provenSeats(r: Run, seats: Iterable<LegacySeat>): LegacySeat[] | null {
  const all = [...seats];
  // A continuation sits on the platform's own invite (`pair`), under a name made of that one.
  const found = [...new Set([r.pair ?? r.invite, r.invite])].map((invite) => {
    const mark = legacyMark(r.room, invite);
    return all.filter((s) => s.invite === invite && s.mark === mark).sort((a, b) => b.seq - a.seq);
  });
  const one = found.every((of) => new Set(of.map((s) => s.name)).size <= 1);
  const proven = found.flat();
  return proven.length && one && new Set(proven.map((s) => s.room)).size === 1 ? proven : null;
}

export interface Legacy {
  /** The unbound rows not yet named by a tact, one line each; said once per reason. */
  told: () => string[];
  /** The call may be an unbound row's own: nobody is raised for it. */
  holds: (source: Row) => boolean;
  /** Graphs whose tape was read to its end, so a row left unbound there has no proof. */
  read: ReadonlySet<string>;
}

/** What the registry's unbound rows hold back, by what this daemon knows of the tape already;
 * nothing is read from it and nothing is written — the dry tact's way too. */
export async function legacyOf(
  authDir: string,
  base: string,
  short: ShortName,
  read: ReadonlySet<string> = new Set(),
): Promise<Legacy> {
  const memory = memoryOf(authDir);
  const left: { r: Run; realm: string | null }[] = [];
  for (const r of Object.values(readRuns(authDir)))
    if (unboundRow(r)) left.push({ r, realm: await short(r.realm) });
  const seatsIn = (realm: unknown): Tape["seats"] | undefined =>
    memory.tapes.get(`${base}|${String(realm)}`)?.seats;
  return {
    read,
    told: () =>
      left.flatMap(({ r, realm }) => {
        // Not read is no verdict yet: the next tact reads on.
        if (realm && !read.has(realm)) return [];
        const key = `${runIdentity(r)}|${realm ?? ""}`;
        if (memory.told.has(key)) return [];
        memory.told.add(key);
        return [legacyLine(r)];
      }),
    holds: (source) =>
      left.some(
        ({ r, realm }) =>
          (!realm || realm === source.realm) && mayBeOf(source, r, seatsIn(source.realm)),
      ),
  };
}

export const legacyLine = (r: Run): string =>
  words(ORCHESTRA).leadRow(
    r.realm,
    caseNo(r),
    r.invite,
    words(ORCHESTRA).legacyRun(r.karta, r.state, r.at, told(r.worktree)),
  );

/**
 * Whether a call of the row's graph cannot be proven another one. The case's number is not known
 * for the row, so only these prove it: another role; for a call somebody made — another number of
 * the invite, or a moment past the row's launch, which answered a call already made; for the
 * platform's own call after a seat's end or silence — that the seat it names was raised for another
 * invite, or under another launch's mark.
 */
function mayBeOf(source: Row, r: Run, seats: Tape["seats"] | undefined): boolean {
  if (Number(source.karta) !== r.karta) return false;
  if (platformCall(source)) {
    const gone = seats?.get(String(source.gone_standing));
    if (!gone) return true;
    if (gone.invite !== r.invite && gone.invite !== r.pair) return false;
    return !gone.mark || gone.mark === legacyMark(r.room, gone.invite);
  }
  if (Number(source.invite) === r.pair) return true;
  if (Number(source.invite) !== r.invite) return false;
  return !(Date.parse(String(source.at)) > Date.parse(r.at) + SKEW_MS);
}

/**
 * Before the tape is folded, at the entrance of a tact and of the exit observer: every row the tape
 * proves moves to its public key, in one replacement of the registry file. `realms` — the graphs
 * this pass read; absent — any. A graph not read leaves its rows as they lie for the next pass.
 */
export async function bindLegacyRuns(
  authDir: string,
  base: string,
  token: string,
  short: ShortName,
  realms?: readonly string[],
  gone?: { gone: boolean },
): Promise<Legacy> {
  const memory = memoryOf(authDir);
  const read = new Set<string>();
  const rows = Object.values(readRuns(authDir)).filter(legacyRow);
  // Ended rows alone ask for no reading, unless their seat still waits for our own revoke.
  const asking = rows.filter((r) => unboundRow(r) || r.own_revoke === "due");
  if (!asking.length) {
    memories.delete(authDir);
    return { told: () => [], holds: () => false, read };
  }
  const graphs = new Map<string, string>();
  for (const name of new Set(rows.map((r) => r.realm))) {
    const realm = await short(name);
    if (realm && publicRealm(realm) && (!realms || realms.includes(realm))) graphs.set(name, realm);
  }
  for (const realm of new Set(asking.flatMap((r) => graphs.get(r.realm) ?? []))) {
    const at = `${base}|${realm}`;
    const tape = memory.tapes.get(at) ?? { cursor: null, seats: new Map() };
    memory.tapes.set(at, tape);
    try {
      await readOn(base, token, realm, tape, gone);
      read.add(realm);
    } catch (e) {
      log(
        `earlier build's launches of ${realm} wait: the tape is unread (${(e as Error).message})`,
      );
    }
  }
  const proofOf = (r: Run): { realm: string; seats: LegacySeat[] } | null => {
    const realm = legacyRow(r) ? graphs.get(r.realm) : undefined;
    // Two seats may yet turn out to share a mark: a tape not read to its end proves nothing.
    if (!realm || !read.has(realm)) return null;
    const seats = provenSeats(r, memory.tapes.get(`${base}|${realm}`)?.seats.values() ?? []);
    return seats && { realm, seats };
  };
  if (!gone?.gone && rows.some(proofOf))
    try {
      moveRuns(authDir, (runs) => {
        let moved = false;
        for (const [key, r] of Object.entries(runs)) {
          const proof = proofOf(r);
          if (!proof) continue;
          const to = runKey(proof.realm, String(proof.seats[0].room), r.invite);
          // A launch of this build already lies there: two rows are never made one.
          if (runs[to]) continue;
          const next = publicRow(r, proof.realm, proof.seats);
          if (!receiptMoved(r, next)) continue;
          delete runs[key];
          runs[to] = next;
          moved = true;
        }
        return moved;
      });
    } catch (e) {
      log(`earlier build's launches are not moved: ${(e as Error).message}`);
    }
  return legacyOf(authDir, base, short, read);
}
