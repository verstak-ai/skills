// A headless run's seat bound at the moment its own session registers it (graph @nks/nks-dev,
// node #12904; LAB, a fast Claude turn): the daemon sees one of its sessions register with a
// launch pair (register-hook.ts); when that session's thin bridge, by its pair (pid, birth read at
// its hello — bridge-births.ts), lies in the run's tree, taken from the run's very process by its
// pair, the seat is the run's — proven then, while the process lives, not on a later pass that
// finds the turn already over. Under the two rules (orchestra-proc-state.ts): a reading that is
// unknown binds nothing and stands as the reason; the observer pass binds as before. The proof is
// written in the tact's own order, and only onto the same row, still unbound.
import { positiveSeq, seatFields } from "../shared/public-address.ts";
import { bornOfSession } from "./bridge-births.ts";
import { isHeadless } from "./orchestra-headless.ts";
import { awaitingSeat, bindSeat, canBindSeat } from "./orchestra-headless-seat.ts";
import { runProcess } from "./orchestra-own-proof.ts";
import { markDue } from "./orchestra-own-revoke.ts";
import { PROC_IO, type ProcIo, same, subtreeOf } from "./orchestra-proc-state.ts";
import { readRuns, type Run, runIdentity, writeRuns } from "./orchestra-runs.ts";
import type { Registered } from "./register-hook.ts";
import { log } from "./streams.ts";

/** What the registration proved of one row: the seat is the run's, or why it is not known. */
export type RegisterProof =
  | { key: string; identity: string; seat: string; holder_gen: number; bbPreparing?: boolean }
  | { key: string; identity: string; unknown: string; bbPreparing?: boolean };

const sameProofIdentity = (r: Run, proof: RegisterProof): boolean => {
  if (runIdentity(r) === proof.identity) return true;
  const bb = r.bb;
  if (!proof.bbPreparing || !bb?.thread) return false;
  return runIdentity({ ...r, bb: { ...bb, thread: undefined } }) === proof.identity;
};

/** The one live bridge-own row the registration's pair names: a headless launch/continuation, or a
 * woken dsh continuation re-registering on its pair (#13139). */
function rowOf(runs: Record<string, Run>, reg: Registered): [string, Run] | null {
  const room = String(reg.pair.room);
  const found = Object.entries(runs).filter(
    ([, r]) =>
      (!!r.bb || isHeadless(r.harness) || (!!r.dsh && !!r.standing_id)) &&
      canBindSeat(r) &&
      r.realm === reg.pair.realm &&
      r.room === room &&
      (r.pair ?? r.invite) === reg.pair.invite,
  );
  return found.length === 1 ? found[0] : null;
}

/** Read at the registration: null — no row of ours to bind (none, raised already, its process
 * gone, or the bridge not in its tree). */
export async function proveRegistered(
  authDir: string,
  reg: Registered,
  born: string | undefined = bornOfSession(reg.session, reg.pid),
  io: ProcIo = PROC_IO,
): Promise<RegisterProof | null> {
  if (
    !positiveSeq(reg.holder_gen) ||
    reg.realm !== reg.pair.realm ||
    seatFields(reg.seat).realm !== reg.realm
  )
    return null;
  const found = rowOf(readRuns(authDir), reg);
  if (!found) return null;
  const [key, r] = found;
  if (r.standing_id && !awaitingSeat(r)) return null;
  const identity = runIdentity(r);
  const proof = { key, identity, seat: reg.seat, holder_gen: reg.holder_gen };
  if (r.bb) return { ...proof, ...(!r.bb.thread ? { bbPreparing: true } : {}) };
  const unknown = (why: string): RegisterProof => ({ key, identity, unknown: why });
  // agy's thin bridge is spawned by Antigravity's shared machine server, never inside the tree of
  // `agy -p` (#13236, #12903): the registration's unique pair, while the run's own process lives,
  // is the proof.
  if (r.harness === "agy") {
    const now = await runProcess(r, io);
    if ("unknown" in now) return unknown(`process_unknown ${now.unknown}`);
    return "alive" in now ? proof : null;
  }
  if (!born) return unknown(`holder_birth_unread ${reg.pid}`);
  const now = await runProcess(r, io);
  if ("unknown" in now) return unknown(`process_unknown ${now.unknown}`);
  if (!("alive" in now)) return null;
  if (!now.alive.born) return unknown("birth_unrecorded");
  const sub = await subtreeOf(now.alive, io);
  if ("unknown" in sub) return unknown(sub.unknown);
  if (!("tree" in sub)) return null;
  const bridge = { pid: reg.pid, born };
  return sub.tree.some((p) => same(p, bridge)) ? proof : null;
}

/** The proof onto the row as it stands now — still the same run, still awaiting its seat for this
 * launch or woken continuation (#13139), still open: a tact that ended the row meanwhile keeps it
 * ended (the late registration is said in the journal, the seat goes by its own end). True — moved. */
export function applyRegistered(authDir: string, proof: RegisterProof | null): boolean {
  if (!proof) return false;
  const runs = readRuns(authDir);
  const r = runs[proof.key];
  if (!r || (r.standing_id && !awaitingSeat(r)) || !sameProofIdentity(r, proof)) return false;
  if ("seat" in proof) {
    const known =
      r.seat_claims?.[proof.seat]?.holder_gen ??
      (r.standing_id === proof.seat ? r.holder_gen : undefined);
    // A greater generation is the seat's next holder — this session's own return (#15447).
    if (!positiveSeq(proof.holder_gen) || proof.holder_gen < (known ?? 0)) return false;
  }
  if (!canBindSeat(r)) {
    const what = "seat" in proof ? `seat ${proof.seat}` : proof.unknown;
    // Proven while its process lived, laid after its exit ended the row unseated (#12941): the
    // seat is the run's still — bound, its own revoke due; the end itself stands.
    if (
      !r.standing_id &&
      "seat" in proof &&
      r.state === "ended" &&
      (r.dsh?.exit || r.bb?.exit) &&
      !r.foreign_stop
    ) {
      r.standing_id = proof.seat;
      r.holder_gen = proof.holder_gen;
      markDue(r);
      log(`late registration for ${proof.key} (${what}): the ended row binds it, its revoke due`);
      writeRuns(authDir, runs);
      return true;
    }
    log(`late registration for ${proof.key} (${what}): the row is ${r.state} — not bound`);
    return false;
  }
  if ("seat" in proof) {
    bindSeat(r, proof.seat);
    r.holder_gen = proof.holder_gen; // over the claim's: not lesser, as judged above
  } else if (r.dsh) r.dsh.bind_unknown = proof.unknown;
  writeRuns(authDir, runs);
  return true;
}
