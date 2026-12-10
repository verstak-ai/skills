// The harness's part of a stop order on a headless run's seat (graph @nks/nks-dev, nodes #7522,
// #12906, #12904): the seat is the run's own (bound by its tree, orchestra-headless-seat.ts), the
// registry row is the proof the daemon raised it — never an environment variable a person may set.
// The run's tree gets SIGTERM, past the grace SIGKILL for what survives; stopped once every
// captured process is gone, failed with the reason otherwise. A process holding another live
// session's seat is never put out; a harness a person started has no row and is never touched.
import { CFG } from "./config.ts";
import { confirmStop, dshTerminate } from "./orchestra-dsh-proc.ts";
import { isHeadless } from "./orchestra-headless.ts";
import { FORCE_MS } from "./orchestra-headless-stop.ts";
import { seatHoldersNow } from "./orchestra-holders.ts";
import { runProcess } from "./orchestra-own-proof.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";
import { LIVE, readRuns, type Run, runIdentity, writeRuns } from "./orchestra-runs.ts";
import { sameRealm } from "./realms.ts";
import { state } from "./transport.ts";

type Outcome = { state: "stopped" | "failed"; reason: string };
const WAIT_MS = 3_000;

/** The force stop of one run's process, its row's fields moved in place. */
export async function forceStop(r: Run, holders: () => SeatHolder[]): Promise<Outcome> {
  const d = r.dsh;
  if (!d) return { state: "failed", reason: "process_unknown" };
  if (!d.signalled) {
    // Gone — exited, or its pid now another birth: nothing of ours runs. A ps that did not
    // answer, or a living pair without the run's mark (not provably ours), tells neither: the
    // order fails with the reason, nothing is put out — missing proof is no proof of exit.
    const now = await runProcess(r);
    if ("unknown" in now) return { state: "failed", reason: `process_unknown ${now.unknown}` };
    if ("gone" in now) return { state: "stopped", reason: "harness_gone" };
  }
  await dshTerminate(r, "order", holders);
  if (d.spared && !d.signalled) return { state: "failed", reason: d.spared };
  for (const until = Date.now() + FORCE_MS + WAIT_MS; Date.now() < until;) {
    if (await confirmStop(r)) return { state: "stopped", reason: "harness_gone" };
    await new Promise((done) => setTimeout(done, 250));
  }
  const reason = d.confirm_unread
    ? `confirm_unread ${d.confirm_unread}`
    : d.signal_failed
      ? `signal_failed ${d.signal_failed}`
      : "process_alive";
  return { state: "failed", reason };
}

/** Closed outcomes of an order on the run's own seat that say nobody carried it out. */
const UNSERVED = new Set(["expired", "failed", "refused"]);

/** A stop order on a headless run's own seat that closed without being carried out — the seat's
 * bridge never took it (LAB: a woken session that held no seat; the order expired and the tree
 * lived on): the daemon owns the process, so its own force stop goes — the tree by pairs, the
 * seats it serves spared, SIGKILL past the grace on the passes that confirm it (#7522); the
 * process's exit then ends the row by the exit's own path. True — the row moved. */
export async function stopUnserved(r: Run, holders?: () => SeatHolder[]): Promise<boolean> {
  const d = r.dsh;
  if (!d || !isHeadless(r.harness) || r.state !== "stopping") return false;
  if (!UNSERVED.has(r.stop_outcome ?? "") || d.exit || d.signalled || d.terminated) return false;
  const before = JSON.stringify(d);
  await dshTerminate(r, `order_${r.stop_outcome}`, holders ?? seatHoldersNow());
  return JSON.stringify(d) !== before;
}

/** Captured before the seat stops: the one live headless run whose seat the order names, as its
 * force stop to run after; null — no such run of this daemon, the order goes as before. */
export function boundHeadless(standing: string): (() => Promise<Outcome>) | null {
  const realm = state.standing?.realm;
  const found = Object.entries(readRuns(CFG.authDir)).filter(
    ([, r]) =>
      r.standing_id === standing &&
      !!r.dsh &&
      isHeadless(r.harness) &&
      LIVE.includes(r.state) &&
      sameRealm(r.realm, realm),
  );
  if (found.length !== 1) return null;
  const [key, run] = found[0];
  const identity = runIdentity(run);
  return async () => {
    const runs = readRuns(CFG.authDir);
    const r = runs[key];
    if (!r || runIdentity(r) !== identity) return { state: "failed", reason: "stop_superseded" };
    const got = await forceStop(r, seatHoldersNow());
    writeRuns(CFG.authDir, runs);
    return got;
  };
}
