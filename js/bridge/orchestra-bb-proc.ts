// Lifecycle of a thread raised through the local `bb` CLI (graph @nks/nks-dev, #13430, #13431).
import { type NarrowBriefMode, ORCHESTRA, SPAWN_LINE } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { launchEnvelope } from "../shared/spawned-for.ts";
import {
  BB_ARCHIVED_OR_GONE_RE,
  BB_GONE_RE,
  BB_LOST_RE,
  BB_UNREACHABLE_RE,
  bbBin,
  bbEnv,
  type BbPermissionMode,
  bbRun,
  type BbSpec,
} from "./orchestra-bb.ts";
import { temporaryProject } from "./orchestra-bb-gate.ts";
import { paceWake, seatHeldLive, worksBeside } from "./orchestra-bb-idle.ts";
import { bbErrorKind } from "./orchestra-bb-interrupt.ts";
import { spawnThread } from "./orchestra-bb-spawn.ts";
import { bbTitle } from "./orchestra-bb-title.ts";
import { bearBy } from "./orchestra-birth.ts";
import type { Launcher } from "./orchestra-launcher-types.ts";
import { freshLife } from "./orchestra-own-slept.ts";
import type { LaunchPass, ReturnPass } from "./orchestra-pass.ts";
import { homeLine, homeOf } from "./orchestra-raise-gates.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";
import { refuseRun } from "./orchestra-relaunch-refuse.ts";
import { readRuns, type Run, runIdentity, writeRuns } from "./orchestra-runs.ts";
import { rememberRuns } from "./orchestra-runs-delta.ts";
import { unlaunched } from "./orchestra-unlaunched.ts";

function providerRefused(body: string): boolean {
  try {
    const reply = JSON.parse(body) as { ok?: boolean; error?: { code?: string }; thread?: unknown };
    return reply.ok === false && !reply.thread && reply.error?.code === "unauthenticated";
  } catch {
    return false;
  }
}

const STARTUP_GRACE_MS = 15_000;

interface ShownThread {
  id?: string;
  environmentId?: string;
  status?: string;
  archivedAt?: string | null;
  deletedAt?: string | null;
  queuedMessageCount?: number;
  activeBackgroundAgentCount?: number;
  updatedAt?: string;
}

const isBusyStatus = (status?: string): boolean =>
  status === "pending" || status === "starting" || status === "active" || status === "stopping";

function parseThread(raw: string): ShownThread | null {
  try {
    const x = JSON.parse(raw) as Record<string, unknown> | null;
    if (!x || typeof x !== "object" || x.ok === false) return null;
    const inner =
      x.thread && typeof x.thread === "object" ? (x.thread as Record<string, unknown>) : x;
    return typeof inner.id === "string" && inner.id ? (inner as ShownThread) : null;
  } catch {
    return null;
  }
}

export async function launchBb(
  authDir: string,
  pass: LaunchPass,
  runs: Record<string, Run>,
  key: string,
  own: Launcher,
  spec: BbSpec,
  project: string,
  narrow?: NarrowBriefMode,
): Promise<string> {
  const run = runs[key];
  const bin = bbBin(spec.bin);
  const by = { project, provider: spec.provider, ...(spec.bin ? { bin: spec.bin } : {}) };
  if (!bin) return unlaunched(authDir, runs, key, "bb_missing", by);
  if (run.tree?.temporary) {
    const selected = await temporaryProject(bin);
    if ("code" in selected) return unlaunched(authDir, runs, key, selected.code, by);
    by.project = project = selected.project;
  }
  // Persist run.bb before spawning so a fast agent stand inside run.worktree sees its pair at once.
  run.bb = { ...by, dispatched_at: new Date().toISOString() };
  run.permission = pass.permission;
  writeRuns(authDir, runs);
  const home = !!homeOf(own, run.realm, run.karta);
  const pair = {
    ...launchEnvelope(run.realm, run.room, run.pair ?? run.invite),
    ...(home ? { karta: run.karta } : {}),
  };
  const w = words(ORCHESTRA);
  const standHint =
    run.harness !== "opencode"
      ? ` ${w.bbStandBrief(run.worktree, JSON.stringify(pair.spawned_for))}`
      : "";
  const brief = `${w.dshBrief(run.realm, run.karta, `№${run.room}`, narrow)}${standHint} ${w.bbParentBrief()}`;
  const prompt =
    run.harness === "opencode"
      ? `${SPAWN_LINE} ${JSON.stringify(pair)}\n${brief}`
      : `${homeLine(own, run)}${brief}`;
  // A row laid by an earlier build carries no title.
  const title = run.bb_title ?? bbTitle({ karta: run.karta });
  const { worktree, model, bb_parent: parent } = run;
  const res = await spawnThread(
    bin,
    { ...spec, permission_mode: pass.mode as BbPermissionMode },
    { project, worktree, model, title, parent },
    prompt,
    pass,
  );
  if (res.withheld) return unlaunched(authDir, runs, key, res.withheld, by, false);
  const thread = res.code === 0 ? parseThread(res.out) : null;
  // Re-read the registry synchronously after `bb thread spawn`: a fast worker inside the thread
  // may have registered its seat while `run.state` was still `preparing` (#13431).
  const latestRuns = readRuns(authDir);
  const latest = latestRuns[key];
  const sameLaunch =
    !!latest &&
    runIdentity({ ...latest, standing_id: undefined }) ===
      runIdentity({ ...run, standing_id: undefined });
  const targetRuns = sameLaunch ? latestRuns : runs;
  const target = targetRuns[key] ?? run;
  const syncCaller = (): void => {
    if (targetRuns !== runs) {
      runs[key] = structuredClone(target);
      rememberRuns(authDir, runs, true);
    }
  };
  if (thread?.id) {
    target.bb = {
      ...target.bb,
      ...run.bb,
      thread: thread.id,
      dispatched_at: new Date().toISOString(),
      ...(typeof thread.updatedAt === "string" ? { baseline_updated_at: thread.updatedAt } : {}),
      active_seen: isBusyStatus(thread.status),
      ...(typeof thread.environmentId === "string" && thread.environmentId
        ? { environment: thread.environmentId }
        : {}),
    };
    target.state =
      target.state === "stopping" ? "stopping" : target.standing_id ? "raised" : "launched";
    // An earlier failure of this launch is over.
    delete target.why;
    delete target.relaunch;
    writeRuns(authDir, targetRuns);
    syncCaller();
    return "launched";
  }
  if (res.code === "timeout" || res.code === 0 || target.standing_id) {
    target.state = "ambiguity";
    target.launch_unclear = true;
    target.why =
      res.code === "timeout"
        ? "bb_spawn_timeout"
        : res.code === 0
          ? "bb_spawn_unparsed"
          : `bb_spawn_failed_${res.code}`;
    writeRuns(authDir, targetRuns);
    syncCaller();
    return target.why;
  }
  if (
    sameLaunch &&
    typeof res.code === "number" &&
    !target.bb?.thread &&
    !Object.keys(target.seat_claims ?? {}).length &&
    [res.out, res.err].some(providerRefused)
  ) {
    const why = await refuseRun(authDir, targetRuns, key, "bb_provider_unauthenticated");
    syncCaller();
    return why;
  }
  // No thread for certain: the CLI did not start, bb was not reached, or bb refused the request.
  const sure =
    typeof res.code === "string" || /ECONNREFUSED|HTTP 4\d\d/.test(`${res.out}\n${res.err}`);
  return unlaunched(authDir, runs, key, `bb_spawn_failed_${res.code}`, {
    ...by,
    ...(sure ? {} : { unsure: true }),
  });
}

export async function wakeBb(
  authDir: string,
  pass: ReturnPass,
  runs: Record<string, Run>,
  key: string,
  spec: BbSpec,
  task: string,
): Promise<string> {
  const run = runs[key];
  const curBb = run.bb;
  const thread = curBb?.thread;
  const bin = bbBin(spec.bin ?? curBb?.bin);
  if (!curBb || !thread || !bin) return !thread ? "bb_thread_missing" : "bb_missing";
  await paceWake();
  const before = structuredClone(run);
  const expected = runIdentity(run);
  const latest = readRuns(authDir)[key];
  if (!latest || runIdentity(latest) !== expected) return "dormant_wake_superseded";
  freshLife(run);
  run.wakes = (run.wakes ?? 0) + 1;
  run.bb = {
    ...curBb,
    ...(spec.bin ? { bin: spec.bin } : {}),
    dispatched_at: new Date().toISOString(),
    active_seen: false,
  };
  delete run.bb.baseline_updated_at;
  delete run.bb.final;
  delete run.bb.exit;
  delete run.bb.stopped;
  delete run.bb.cut;
  run.state = "launched";
  writeRuns(authDir, runs);
  const res = await bearBy(
    pass,
    [bin],
    // queue, not auto: auto steers a turn a person started meanwhile (bb thread tell --help, 0.52.0)
    ["thread", "tell", thread, "--mode", "queue", "--message-file", "-", "--json"],
    30_000,
    { env: bbEnv(), input: task },
  );
  if (res.code === 0) {
    run.bb.dispatched_at = new Date().toISOString();
    writeRuns(authDir, runs);
    return "launched";
  }
  // bb was never reached (graph @nks/nks-dev, node #14888): the word did not leave, the thread
  // was not refused — no attempt, no wake counted. A timeout stays an attempt: it proves nothing
  // about the word.
  const text = `${res.err}\n${res.out}`;
  const answered = typeof res.code !== "number" || BB_GONE_RE.test(text);
  const unreachable = !answered && BB_UNREACHABLE_RE.test(text);
  const code = !answered && BB_LOST_RE.test(text) ? "lost" : res.code;
  const wakes = run.wakes;
  const foreignStop = run.foreign_stop;
  Object.assign(run, before);
  for (const k of Object.keys(run) as (keyof Run)[]) if (!(k in before)) delete run[k];
  if (wakes !== undefined && !unreachable) run.wakes = wakes;
  if (foreignStop !== undefined) run.foreign_stop = foreignStop;
  run.why = unreachable ? "dormant_wake_bb_unreachable" : `dormant_wake_bb_tell_${code}`;
  writeRuns(authDir, runs);
  return unreachable ? "bb_unreachable" : `bb_tell_${code}`;
}

async function stopRuntime(bin: string, id: string): Promise<boolean> {
  const r = await bbRun(bin, ["thread", "stop", id, "--json"], undefined, 15_000);
  return r.code === 0 || BB_GONE_RE.test(`${r.err}\n${r.out}`);
}

async function archiveThread(bin: string, id: string): Promise<boolean> {
  const r = await bbRun(bin, ["thread", "archive", id, "--json"], undefined, 15_000);
  return r.code === 0 || BB_ARCHIVED_OR_GONE_RE.test(`${r.err}\n${r.out}`);
}

/** `holders` — the daemon's live sessions: one of this thread at work keeps the runtime. */
export async function observeBb(
  r: Run,
  now = Date.now(),
  holders?: () => SeatHolder[],
): Promise<boolean> {
  const b = r.bb;
  if (!b?.thread) return false;
  const bin = bbBin(b.bin);
  if (!bin) return false;
  const finish = (final: string, exit: string): boolean => {
    const at = new Date(now).toISOString();
    b.final = final;
    b.exit = exit;
    b.stopped = at;
    return true;
  };
  if (r.state === "stopping" || r.foreign_stop) {
    if (b.exit && b.archived) return false;
    if (!(await stopRuntime(bin, b.thread))) return false;
    if (!b.archived && (await archiveThread(bin, b.thread)))
      b.archived = new Date(now).toISOString();
    return b.exit ? false : finish("stopped", "stopped");
  }
  if (b.exit) return false;
  const shown = await bbRun(bin, ["thread", "show", b.thread, "--json"], undefined, 10_000);
  if (shown.code !== 0) {
    if (BB_GONE_RE.test(`${shown.err}\n${shown.out}`)) return finish("deleted", "deleted");
    return false;
  }
  const t = parseThread(shown.out);
  if (!t) return false;
  if (t.deletedAt) return finish("deleted", "deleted");
  if (t.archivedAt) {
    b.archived ??= t.archivedAt;
    if (!(await stopRuntime(bin, b.thread))) return false;
    return finish("archived", "archived");
  }
  const busy =
    isBusyStatus(t.status) ||
    (t.queuedMessageCount ?? 0) > 0 ||
    (t.activeBackgroundAgentCount ?? 0) > 0;
  if (busy) {
    b.active_seen = true;
    delete b.quiet_at;
    return false;
  }
  if (t.status === "error") {
    // An error alone does not end the run (graph @nks/nks-dev, node #14888): a restart of bb's
    // own host daemon cuts the turn like this, and the agent's session may live on. The journal
    // decides; not read — nothing is decided this pass.
    const told = Date.parse(b.dispatched_at);
    const { interrupted: cut, providerError } = await bbErrorKind(bin, b.thread, told);
    if (cut === null) return false;
    // The thread still wears the former life's error: the told word has its time to open a turn.
    if (cut === "former" && now - told < STARTUP_GRACE_MS) return false;
    if (cut === true) {
      // No stop, no archive: the runtime stays for the sleep to return to, on the same thread.
      b.final = "interrupted";
      b.exit = "interrupted";
      return true;
    }
    if (!(await stopRuntime(bin, b.thread))) return false;
    return finish(providerError ?? "error", "1");
  }
  if (t.status !== "idle") return false;
  const dispatchedMs = Date.parse(b.dispatched_at);
  const updatedMs = t.updatedAt ? Date.parse(t.updatedAt) : NaN;
  const updatedChanged = Boolean(t.updatedAt && t.updatedAt !== b.baseline_updated_at);
  const settled =
    Boolean(b.active_seen) ||
    (updatedChanged &&
      Number.isFinite(updatedMs) &&
      Number.isFinite(dispatchedMs) &&
      updatedMs > dispatchedMs) ||
    !Number.isFinite(dispatchedMs) ||
    now - dispatchedMs >= STARTUP_GRACE_MS;
  if (!settled || worksBeside(r, holders, now)) return false;
  if (!(await stopRuntime(bin, b.thread))) return false;
  return finish("completed", "0");
}

export async function terminateBbNoSeat(r: Run, now = Date.now()): Promise<boolean> {
  const b = r.bb;
  if (!b?.thread || b.exit) return false;
  const bin = bbBin(b.bin);
  if (!bin || !(await stopRuntime(bin, b.thread))) return false;
  const at = new Date(now).toISOString();
  if (await archiveThread(bin, b.thread)) b.archived = at;
  b.final = "no_seat";
  b.exit = "no_seat";
  b.stopped = at;
  r.closed = "client_exited";
  if (r.tree) r.tree.exit = at;
  r.state = "no_seat";
  return true;
}

export async function archiveEndedBb(
  runs: Record<string, Run>,
  now = Date.now(),
): Promise<boolean> {
  let moved = false;
  for (const r of Object.values(runs)) {
    const b = r.bb;
    const archivable =
      r.state === "ended" ||
      r.state === "no_seat" ||
      r.state === "refused" ||
      ((r.state === "stopping" || !!r.foreign_stop) && !!b?.exit);
    if (!archivable || !b?.thread || b.archived) continue;
    if (seatHeldLive(r)) continue;
    const bin = bbBin(b.bin);
    if (!bin) continue;
    if (!b.stopped && !(await stopRuntime(bin, b.thread))) continue;
    const at = new Date(now).toISOString();
    b.stopped ??= at;
    b.exit ??= "0";
    if (r.state === "ended" || r.state === "no_seat" || r.state === "refused") {
      r.closed ??= "client_exited";
      if (r.tree) r.tree.exit ??= at;
    }
    if (await archiveThread(bin, b.thread)) {
      b.archived = at;
      moved = true;
    }
  }
  return moved;
}
