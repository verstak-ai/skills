// Whose seat is under a name and where to stand (graph @nks/nks-dev, nodes #5402, #5407, #6706).
// A seat held by a previous bridge of THIS harness session is own and returned; one held by
// another session is theirs — stand beside on `name.N`. "Held" is read positively: a live
// local socket not held by this bridge, or the board listening and no own record of this session.
import { type Kin, SEPARATE, type SeparateWords } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { sameSpawn, type SpawnedFor } from "../shared/spawned-for.ts";
import { type AskedHearing } from "./call.ts";
import { returnedKey } from "./conversation.ts";
import { ResumeRefusedError } from "./disk-resume.ts";
import { localHolder, unsignedHere } from "./hearing.ts";
import { holdsStanding, isParked, ledKey, localSocketPathOf, wasEvicted } from "./hold.ts";
import {
  conversationSeat,
  type HoldRecord,
  holdRecordsWhere,
  keyOf,
  ownRecord,
  readHoldRecord,
  seatBaseOf,
  sessionOfBridge,
} from "./holdrecord.ts";
import { heardOnReturn } from "./leave.ts";
import { NAME_MAX } from "./names.ts";
import { sameRealm } from "./realms.ts";
import { resumeFromDisk } from "./resume.ts";
import { localSocketAlive } from "./sweep.ts";

const sep = (): SeparateWords => words(SEPARATE);

/**
 * The base the bridge chose the seat from (graph @nks/nks-dev, node #6706); unknown — the
 * name itself: the base cannot be guessed from the name's shape.
 */
export const baseOf = (realm: string, karta: string | number, name: string): string =>
  seatBaseOf(keyOf(realm, karta, name)) ?? name;

/** Seat name number n; over the limit, the base is cut from the end. */
export const suffixed = (base: string, n: number): string =>
  base.slice(0, NAME_MAX - `.${n}`.length).replace(/[-._]+$/, "") + `.${n}`;

/**
 * Own by the hold record: the same harness session stood there, or the record is an
 * unsigned one of this harness and `cwd` (a harness naming no sessions — none on either side;
 * for a named session — a seat whose holder named none, #6702), and the seat's local socket
 * does not answer (graph @nks/nks-dev, node #6706). The bridge home is shared by all dirs and
 * harnesses, hence the cwd check. The board may still read the seat listening: it returns
 * with hearing.
 */
export async function ownByRecord(
  realm: string,
  karta: string | number,
  name: string,
  cwd: string,
): Promise<boolean> {
  const key = keyOf(realm, karta, name);
  const rec = readHoldRecord(key);
  const me = sessionOfBridge();
  if (!rec) return false;
  // unsignedHere for a harness naming no session too; a record signed by a conversation is only its.
  const mine = ownRecord(rec) || ((!me || !rec.session) && unsignedHere(rec, cwd));
  return mine && !(await localSocketAlive(localSocketPathOf(key)));
}

/**
 * Another holder under the same role (the key): `live` and `record` — of this grant home,
 * so of the same account; `board` — the board alone, the account unproven; `taken` — a name
 * known taken, no holder known (graph @nks/nks-dev, node #6976).
 */
type Holder = "mine" | "session" | NonNullable<Kin> | "taken" | "free" | "unknown";
const isTaken = (h: Holder): h is NonNullable<Kin> | "taken" =>
  h === "live" || h === "record" || h === "board" || h === "taken";

/** What the board knows of the seat under a name (hearing.ts). */
export type BoardHearing = (name: string) => AskedHearing;

async function holderOf(
  realm: string,
  karta: string,
  name: string,
  hearing: BoardHearing,
  cwd: string,
): Promise<Holder> {
  // A parked seat stays mine while its address lives; a return would prove it otherwise (stand.ts),
  // and right after leaving the board still reads it listening.
  await heardOnReturn(); // a return without hello is no own seat with hearing: released (leave.ts)
  if (holdsStanding(realm, karta, name) || isParked(realm, karta, name)) return "mine";
  if (wasEvicted(realm, karta, name)) return "board"; // another holder took it (close 4000)
  const key = keyOf(realm, karta, name);
  if (ledKey() === key) return "mine"; // own seat in the socket reopen window
  const local = await localHolder(key, cwd);
  if (local) return local === "self" ? "mine" : local === "session" ? "session" : "live";
  // Another named session's record: its bridge returns the seat itself.
  if (theirsByRecord(key)) return "record";
  // Board says listening and no live local holder: only this session's record proves it own.
  const h = hearing(name);
  if (h === "unknown") return "unknown";
  return h === "other" && !(await ownByRecord(realm, karta, name, cwd)) ? "board" : "free";
}

/** A fresh, unreleased record of another named session or conversation (graph @nks/nks-dev, nodes
 * #6706, #6702, #14878). */
export function theirsByRecord(key: string): boolean {
  const rec = readHoldRecord(key);
  return !!rec && !rec.left && !!(rec.session || rec.conversation) && !ownRecord(rec);
}

/** The name this conversation's seat of the role already bears: it stays whatever model or process
 * now runs the conversation (graph @nks/nks-dev, node #14878); null — it has none, or this very
 * process took a seat already: another name from it is its own move, by take. */
export function nameKept(realm: string, karta: string): string | null {
  const led = ledKey();
  if (led && led !== returnedKey()) return null;
  const fits = (r: HoldRecord): boolean =>
    !r.provisional && String(r.karta) === karta && sameRealm(r.realm, realm);
  return conversationSeat(fits)?.name ?? null;
}

/** The seat a launch without a repository stood on under an earlier build's name, which carried a
 * piece of its directory's UUID (#8930): its continuation returns there, not to a second seat. Told
 * by the record's launch pair: a released build ended the name by another hash. */
export function launchKept(realm: string, karta: string, pair: SpawnedFor): string | null {
  const fits = (r: HoldRecord): boolean =>
    !r.left &&
    String(r.karta) === karta &&
    sameRealm(r.realm, realm) &&
    !!r.spawned_for &&
    sameSpawn(r.spawned_for, pair);
  const live = holdRecordsWhere(fits).find((r) => readHoldRecord(keyOf(r.realm, r.karta, r.name)));
  return live?.name ?? null;
}

/** kin — who holds base when the choice is a seat beside (#6976). */
export type PlaceChoice =
  { name: string; own: boolean; kin?: Kin; note: string | null } | { refusal: string };

/**
 * Where to stand under base: base itself if free or own, otherwise the first free
 * or own `root.N`; all taken or unknown — a refusal. `taken` — names known taken.
 * `root` — the base `base` was chosen from (a beside seat named by its own name gives its
 * base, not `x.2.2`); for a main seat it is base itself.
 */
export async function placeFor(
  realm: string,
  karta: string,
  base: string,
  hearing: BoardHearing,
  cwd: string,
  taken: ReadonlySet<string> = new Set(),
  root = base,
): Promise<PlaceChoice> {
  const holder = async (name: string): Promise<Holder> =>
    taken.has(name) ? "taken" : await holderOf(realm, karta, name, hearing, cwd);
  const first = await holder(base);
  if (first === "unknown") return { refusal: sep().unknown(base) };
  if (!isTaken(first)) {
    const own = first === "session";
    return { name: base, own, note: own ? sep().ownSession(base) : null };
  }
  const kin = first === "taken" ? null : first;
  for (let n = 2; n <= 99; n++) {
    const cand = suffixed(root, n);
    if (cand === base) continue;
    const h = await holder(cand);
    if (isTaken(h)) continue;
    if (h === "unknown") return { refusal: sep().unknown(cand) };
    const own = h === "session";
    return { name: cand, own, kin, note: sep().beside(base, cand, own, kin) };
  }
  return { refusal: sep().noFree(base) };
}

export type Resumed = { word: string; pending: number };

/**
 * Seat choice with return by record (graph @nks/nks-dev, node #6706): a seat the
 * record proves own is resumed from disk with hearing; no hearing — it counts as
 * taken. A seat of another graph beside (`besideRealm`) is not resumed from disk: its
 * hearing comes from register on this bridge's channel.
 */
export async function seatFor(
  realm: string,
  karta: string,
  base: string,
  hearing: BoardHearing,
  besideRealm: boolean,
  cwd: string,
  root = base,
): Promise<{ choice: PlaceChoice; resumed: Resumed | null }> {
  const taken = new Set<string>();
  for (;;) {
    const choice = await placeFor(realm, karta, base, hearing, cwd, taken, root);
    if ("refusal" in choice || choice.own || besideRealm) return { choice, resumed: null };
    const at = choice.name;
    if (hearing(at) !== "other" || !(await ownByRecord(realm, karta, at, cwd)))
      return { choice, resumed: null };
    let resumed: Resumed | null;
    try {
      resumed = await resumeFromDisk(realm, karta, at);
    } catch (e) {
      if (e instanceof ResumeRefusedError) return { choice: { refusal: e.code }, resumed: null };
      throw e;
    }
    if (resumed)
      return {
        choice:
          at === base
            ? choice
            : { ...choice, note: sep().beside(base, at, true, choice.kin ?? null) },
        resumed,
      };
    taken.add(at);
  }
}
