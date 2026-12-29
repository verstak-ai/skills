// Observing the exact exec client is independent of automatic raising (#9256).
import { stopStanding } from "../shared/api/places.ts";
import { positiveSeq } from "../shared/public-address.ts";
import { settleParks } from "./dshparkend.ts";
import { execExited } from "./exec-client-exit.ts";
import { execBound, importAttempt } from "./exec-launch.ts";
import { bindExecRaised, exitBoundary } from "./exec-raised.ts";
import { operationKey } from "./operation-key.ts";
import { archiveEndedBb, observeBb } from "./orchestra-bb-proc.ts";
import { readCaseHistory, readCaseStatus } from "./orchestra-case-read.ts";
import { goDormant } from "./orchestra-dsh-dormant.ts";
import { confirmStop, endDshUnseated, observeDsh } from "./orchestra-dsh-proc.ts";
import { cleanBbExit, cleanDshExit, ownStopExpired } from "./orchestra-exit-settle.ts";
import { foreignStops } from "./orchestra-foreign.ts";
import { endHung } from "./orchestra-headless-hang.ts";
import { stopUnserved } from "./orchestra-headless-order.ts";
import { bindOwnSeats } from "./orchestra-headless-seat.ts";
import { holdSnapshot, retryOldHold } from "./orchestra-hold-end.ts";
import { legacyRow } from "./orchestra-legacy-row.ts";
import { bindLegacyRuns, ledRuns } from "./orchestra-legacy-runs.ts";
import { endOwnSeat } from "./orchestra-own-end.ts";
import { handEnd, revokeDue } from "./orchestra-own-revoke.ts";
import { processEnd } from "./orchestra-process-end.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";
import { LIVE, readRuns, type Run, runIdentity, writeRuns } from "./orchestra-runs.ts";
import { opencodeSleepable } from "./orchestra-sleepable.ts";
import { realmShort } from "./orchestra-tact.ts";
import { cleanupEndedTrees } from "./orchestra-tree-clean.ts";

export { execPending } from "./exec-pending.ts";

/** Process exit is persisted before networking. For an exec client neither 410 nor timeout is
 * suppression proof; a tree run whose exact terminal exited ends on 410. `boundary` — the
 * daemon's present one: a dsh call of a graph outside it ends without a sleep (#10995). */
export async function observeExec(
  authDir: string,
  base: string,
  token: string | null,
  boundary?: string[],
  holders?: () => SeatHolder[],
  /** The registrations in flight laid first, and again before exits are judged (#12941). */
  settle: () => Promise<void> = async () => {},
): Promise<void> {
  await settle();
  // A row whose public address is not proven is led by no step here (#15497).
  let runs = ledRuns(authDir);
  // A headless run's seat is the one a bridge of its own tree holds, not the pair's (#12904).
  if (await bindOwnSeats(runs, holders)) writeRuns(authDir, runs);
  for (const [key, r] of Object.entries(runs)) {
    // A headless stop sent is done once its whole captured tree is gone, whatever the row's state.
    // What a pass learned — pairs escalation found, kills, unread readings — stays on the row
    // even unconfirmed: the next pass waits for the whole set, never only the old one.
    if (r.dsh?.signalled && !r.dsh.terminated) {
      const before = JSON.stringify(r.dsh);
      if ((await confirmStop(r)) || JSON.stringify(r.dsh) !== before) writeRuns(authDir, runs);
    }
    // An order on a headless run's own seat that nobody carried out: the daemon's force stop.
    if (await stopUnserved(r, holders)) writeRuns(authDir, runs);
    if (!(r.exec || r.tree) || !LIVE.includes(r.state)) continue;
    if (r.exec) {
      const beforeExec = JSON.stringify(r.exec);
      importAttempt(r, authDir);
      if (r.exec.session && !execBound(r, authDir)) {
        r.state = "ambiguity";
        r.why = "exec_receipt_binding_unverified";
        writeRuns(authDir, runs);
        continue;
      }
      if (JSON.stringify(r.exec) !== beforeExec) writeRuns(authDir, runs);
    }
    const identity = runIdentity(r);
    const seen = JSON.stringify(r.bb);
    const exited =
      !(r.exec?.exit || r.tree?.exit) &&
      (r.dsh
        ? await observeDsh(r, holders)
        : r.bb
          ? await observeBb(r, Date.now(), holders)
          : await execExited(r));
    // What a pass saw of a living thread is kept for the next one (#14753).
    if (!exited && r.bb && JSON.stringify(r.bb) !== seen) writeRuns(authDir, runs);
    if (exited) {
      const latest = readRuns(authDir)[key];
      if (!latest || runIdentity(latest) !== identity) continue;
      const at = new Date().toISOString();
      if (r.exec) r.exec.exit = at;
      if (r.tree) r.tree.exit = at;
      r.closed = "client_exited";
      r.process_end ??= processEnd(r, at);
      writeRuns(authDir, runs);
    }
    // A failed turn whose process stays (agy, #12907): ended past a grace.
    if (r.dsh && !r.tree?.exit && (await endHung(r, holders))) writeRuns(authDir, runs);
  }
  // A terminal row already has its verdict; local archival survives an offline restart.
  const terminal = readRuns(authDir);
  const over = Object.fromEntries(
    Object.entries(terminal).filter(
      ([, r]) => r.state === "ended" || r.state === "no_seat" || r.state === "refused",
    ),
  );
  if (await archiveEndedBb(over)) writeRuns(authDir, terminal);
  await cleanupEndedTrees(authDir, readRuns(authDir));
  if (!base || !token) return;
  const legacy = await bindLegacyRuns(authDir, base, token, realmShort(base, token));
  runs = ledRuns(authDir);
  const realms = [
    ...new Set(
      Object.values(runs)
        .filter((r) => (r.exec || r.tree) && LIVE.includes(r.state))
        .map((r) => r.realm),
    ),
  ];
  try {
    await bindExecRaised(authDir, base, token, realms);
    const latest = ledRuns(authDir);
    await foreignStops(authDir, base, token, latest);
    writeRuns(authDir, latest);
    await settle();
    const beforeExit = ledRuns(authDir);
    // The rows name their graphs rN, the boundary — as its places were stood (#15492).
    const inside = boundary && (await exitBoundary(base, token, boundary, beforeExit));
    await finishExits(authDir, base, token, inside);
    // Ended rows whose seat is still ours: the one own revoke (orchestra-own-revoke.ts, #12941).
    const ended = ledRuns(authDir);
    const records = holdSnapshot();
    for (const [key, r] of Object.entries(ended)) {
      // A retry laid by finishExits waits for the next pass, rather than retrying the same
      // uncertain event twice in one observer pass (#14726).
      if (r.own_revoke === "due" && beforeExit[key]?.own_revoke !== "due") continue;
      // An ended row left under its former address: no order can name its seat.
      if (legacyRow(r)) {
        if (r.own_revoke === "due" && legacy.read.size) r.own_revoke = "seat_address_unproven";
        continue;
      }
      retryOldHold(r, handEnd(r), records);
      if (await revokeDue(base, token, r, records)) writeRuns(authDir, ended);
    }
    // A parked seat whose run is over is let go (dshparkend.ts, #13573).
    await settleParks(ended);
    writeRuns(authDir, ended);
    if (await archiveEndedBb(ended)) writeRuns(authDir, ended);
    await cleanupEndedTrees(authDir, readRuns(authDir));
  } catch (e) {
    // A name nobody translated is told by its own code; any other read — by the pass alone.
    const why = (e as Error).message;
    const named = why.startsWith("exec_realm_") ? ` (${why})` : "";
    process.stderr.write(`exec_observer_graph_unreadable${named}\n`);
  }
}

interface StopAnswer {
  id?: unknown;
  errors?: { rule?: unknown }[];
}
const ruleOf = (b: StopAnswer): unknown => b.errors?.[0]?.rule;
/** An ordinary tree run of OpenCode: its terminal holds its own process with the embedded server,
 * so the exact terminal's exit leaves nothing to wake (#9256). */
const ownProcess = (r: Run): boolean =>
  !!r.tree && !r.exec && (r.harness === "opencode" || !!r.dsh || !!r.bb);

function endBbUnseated(r: Run, live: boolean): boolean {
  if (!live || !r.bb?.exit || r.standing_id) return false;
  if (!r.wakes && !r.dormant) r.bb_unseated = true;
  r.state = "ended";
  r.why = r.bb.final === "completed" ? "bb_ended_unseated" : `bb_failed_${r.bb.final ?? "exit"}`;
  return true;
}

/**
 * Before ending an unseated BB run on a clean turn exit (`final=completed`), verify the case has
 * no active joined seat or accepted assignment after `r.invite` (#14982): an unlinked global MCP
 * stand (e.g. Codex) may have joined and taken work in the case, and archiving its thread or
 * deleting `.worktrees/orchestra-*` would destroy a live agent. Fail-closed on unread case.
 */
export async function guardUnseatedBbCleanExit(
  base: string,
  token: string,
  r: Run,
): Promise<"proceed" | "unread" | "active"> {
  if (
    !r.bb?.exit ||
    r.standing_id ||
    r.bb.archived ||
    (r.bb.final !== "completed" && r.bb.final !== "error" && r.bb.final !== "provider_429")
  )
    return "proceed";
  try {
    if ((await readCaseStatus(base, token, r)) !== "open") return "proceed";
    const { entries } = await readCaseHistory(base, token, r, Math.max(0, r.invite - 1));
    const invitedRole = entries.find((e) => e.n === r.invite)?.to_karta_node_id ?? null;
    const after = entries.filter((e) => e.n > r.invite);
    const joinedAt = new Map<string, number>();
    const leftAt = new Map<string, number>();
    const lastProgress = new Map<string, string | null>();
    for (const e of after) {
      const seat = e.author_standing_id;
      if (e.kind === "joined" && seat && (!invitedRole || e.author_karta_node_id === invitedRole))
        joinedAt.set(seat, Math.max(joinedAt.get(seat) ?? 0, e.n));
      if (e.kind === "left" && e.reason === "leave" && seat)
        leftAt.set(seat, Math.max(leftAt.get(seat) ?? 0, e.n));
      if (
        e.kind === "progress" &&
        e.key &&
        seat &&
        (!invitedRole || e.author_karta_node_id === invitedRole)
      )
        lastProgress.set(e.key, e.verdict ?? null);
    }
    const stillIn = [...joinedAt.entries()].some(([seat, n]) => (leftAt.get(seat) ?? 0) < n);
    const openPartial = [...lastProgress.values()].some((v) => v === "partial");
    if (stillIn || openPartial) {
      r.state = "ambiguity";
      r.why = "bb_unseated_case_active";
      return "active";
    }
    return "proceed";
  } catch {
    r.why = "bb_unseated_case_unread";
    return "unread";
  }
}

async function finishExits(
  authDir: string,
  base: string,
  token: string,
  boundary?: string[],
): Promise<void> {
  const runs = ledRuns(authDir);
  for (const [key, r] of Object.entries(runs)) {
    if (
      LIVE.includes(r.state) &&
      r.bb?.exit &&
      r.bb.thread &&
      r.bb.thread === r.bb_refused_thread &&
      !r.standing_id &&
      !r.wakes &&
      !r.dormant &&
      !Object.keys(r.seat_claims ?? {}).length
    ) {
      // The joined seat belongs to another launch; this one cannot sleep (#15196).
      r.bb.final = "no_seat";
    }
    if (
      LIVE.includes(r.state) &&
      r.bb?.exit &&
      !r.standing_id &&
      (r.bb.final === "completed" || r.bb.final === "error" || r.bb.final === "provider_429")
    ) {
      const guarded = await guardUnseatedBbCleanExit(base, token, r);
      if (guarded !== "proceed") {
        writeRuns(authDir, runs);
        continue;
      }
    }
    if (endDshUnseated(r, LIVE.includes(r.state)) || endBbUnseated(r, LIVE.includes(r.state))) {
      // A clean exit with the case still open sleeps instead of ending (#10995); the row's
      // recorded end proof stays on it for the sleep's own end.
      await goDormant(base, token, r, boundary);
      if (r.state === "ended" || r.state === "refused") await archiveEndedBb(runs);
      writeRuns(authDir, runs);
      await cleanupEndedTrees(authDir, runs);
      continue;
    }
    if (
      !(r.exec?.exit || r.tree?.exit) ||
      !r.standing_id ||
      !LIVE.includes(r.state) ||
      (r.exec && !execBound(r, authDir))
    )
      continue;
    if (r.stop_outcome === "stopped") {
      r.state = "ended";
      await goDormant(base, token, r, boundary);
      writeRuns(authDir, runs);
      await cleanupEndedTrees(authDir, runs);
      continue;
    }
    // A clean dsh exit judges the sleep before any stop, as OpenCode's does: an open share
    // sleeps and no order goes out — the seat goes by its own end (#12863).
    if (
      (opencodeSleepable(r) || cleanDshExit(r) || cleanBbExit(r)) &&
      (await goDormant(base, token, r, boundary))
    ) {
      writeRuns(authDir, runs);
      continue;
    }
    // Our own exit stop that nobody alive confirmed is our end, not a hang in stopping.
    if (await ownStopExpired(base, token, r)) {
      r.state = "ended";
      r.why = "own_stop_expired";
      await goDormant(base, token, r, boundary);
      writeRuns(authDir, runs);
      await cleanupEndedTrees(authDir, runs);
      continue;
    }
    // A bridge-own process gone not cleanly: the row ends and its seat goes by its own hand — a
    // revoke with the seat's own session — never by our stop order nobody alive could confirm
    // (#12941); not read — nothing goes, the next pass reads again.
    const own = await endOwnSeat(base, token, r);
    if (own !== "none") {
      if (own === "ended") await archiveEndedBb(runs);
      writeRuns(authDir, runs);
      if (own === "ended") await cleanupEndedTrees(authDir, runs);
      continue;
    }
    // A failed, expired or refused order after the exact terminal exited (Orca may refuse closing
    // a tab that then exits, #9966; the daemon closed it itself, #11099) proves no ended seat:
    // stop once more by the exit reason (#9256). Refused is the executing bridge's seat_not_held
    // (stoporder.ts carry) — the order not carried out, not a seat the platform kept alive.
    if (
      (r.stop_outcome === "failed" ||
        r.stop_outcome === "expired" ||
        r.stop_outcome === "refused") &&
      ownProcess(r) &&
      r.closed === "client_exited" &&
      !r.restop
    ) {
      r.restop = true;
      delete r.order_id;
      delete r.stop_outcome;
    }
    const before = runIdentity(r);
    if (r.order_id) continue; // the ordinary order path owns halt/drop/interrupt and its ack
    try {
      const latest = readRuns(authDir)[key];
      if (!latest || runIdentity(latest) !== before) continue;
      const seat = r.standing_id;
      const gen = r.holder_gen;
      if (!positiveSeq(gen)) throw new Error("holder_generation_required");
      // An order is known by its key in whatever state (#7518): the stop past our finished ones is
      // another order. An answer that was lost left none here, so its repeat keeps the key.
      const finished = r.orders?.length ? [r.orders.length] : [];
      const stop = (reason_code: string) =>
        stopStanding(
          base,
          seat,
          {
            reason_code,
            holder_gen: gen,
            client_key: operationKey(
              authDir,
              base,
              runIdentity(r),
              seat,
              gen,
              "exit",
              reason_code,
              ...finished,
            ),
          },
          {
            redirect: "error",
            headers: {
              authorization: `Bearer ${token}`,
              "x-nks-realm": r.realm,
              "content-type": "application/json",
            },
            signal: AbortSignal.timeout(10_000),
          },
        );
      let res = await stop("client_exited");
      let body = (await res.json().catch(() => ({}))) as StopAnswer;
      // An API without the client_exited reason refuses it before it looks at the seat (#9969).
      if (res.status === 422 && ruleOf(body) === "stop_reason_unknown") {
        res = await stop("other");
        body = (await res.json().catch(() => ({}))) as StopAnswer;
      }
      if (res.ok && typeof body.id === "string" && body.id) {
        r.order_id = body.id;
        // Every own stop order's id is kept: the call's exit stop and each continuation's
        // (#10995 review 4) — a re-read of one's own order is never a foreign stop.
        r.orders = [...(r.orders ?? []), body.id];
        r.sent = [...(r.sent ?? []), { order: body.id, seat, reason: "client_exited" }];
        r.state = "stopping";
        r.stopping_at = new Date().toISOString();
      } else if (res.status === 410 && ownProcess(r)) {
        // The exact terminal exited and the seat is over: nobody is left to wake (#9256).
        r.state = "ended";
        r.why = "seat_gone_after_exit";
        // Its case still open and the exit clean — the run sleeps instead of ending (#10995).
        await goDormant(base, token, r, boundary);
      } else
        r.why =
          res.status === 410
            ? "exec_suppression_unverified"
            : `exec_stop_unconfirmed_${res.status}`;
    } catch {
      r.why = "exec_stop_unknown";
    }
    writeRuns(authDir, runs);
    if (r.state === "ended") await cleanupEndedTrees(authDir, runs);
  }
}
