// Lifecycle of a thread raised through the local `bb` CLI (graph @nks/nks-dev, #13430, #13431).
import { type NarrowBriefMode, ORCHESTRA, SPAWN_LINE } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { BB_ARCHIVED_OR_GONE_RE, BB_GONE_RE, bbBin, bbRun, type BbSpec } from "./orchestra-bb.ts";
import { spawnThread } from "./orchestra-bb-spawn.ts";
import { bbTitle } from "./orchestra-bb-title.ts";
import type { Launcher } from "./orchestra-launcher-types.ts";
import { freshLife } from "./orchestra-own-slept.ts";
import { homeLine, homeOf } from "./orchestra-raise-gates.ts";
import { readRuns, type Run, runIdentity, writeRuns } from "./orchestra-runs.ts";
import { rememberRuns } from "./orchestra-runs-delta.ts";

const STARTUP_GRACE_MS = 15_000;
/** Failed launches of one taken call that end it. */
export const LAUNCH_TRIES = 3;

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

/** The launch did not happen: the taken call's row and tree stay, and the next tact launches the
 * row again (orchestra-bb-relaunch.ts) — the queue no longer hands a taken call out (#13826). */
export function unlaunchedBb(
  authDir: string,
  runs: Record<string, Run>,
  key: string,
  why: string,
  by?: { project: string; provider: string; bin?: string; unsure?: boolean },
): string {
  const run = runs[key];
  const past = run.relaunch;
  delete run.bb;
  run.state = "preparing";
  run.why = why;
  const fails = (past?.fails ?? 0) + 1;
  run.relaunch = {
    ...(by ?? past ?? { project: "", provider: "" }),
    fails,
    taken: past?.taken ?? run.at,
  };
  writeRuns(authDir, runs);
  return fails < LAUNCH_TRIES ? `${why}, retry` : why;
}

export async function launchBb(
  authDir: string,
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
  if (!bin) return unlaunchedBb(authDir, runs, key, "bb_missing", by);
  // Persist run.bb before spawning so a fast agent stand inside run.worktree sees its pair at once.
  run.bb = { ...by, dispatched_at: new Date().toISOString() };
  writeRuns(authDir, runs);
  const home = !!homeOf(own, run.realm, run.karta);
  const pair = { invite: run.invite, room: run.room, ...(home ? { karta: run.karta } : {}) };
  const w = words(ORCHESTRA);
  const brief = `${w.dshBrief(run.realm, run.karta, run.room, narrow)} ${w.bbParentBrief()}`;
  const prompt =
    run.harness === "opencode"
      ? `${SPAWN_LINE} ${JSON.stringify(pair)}\n${brief}`
      : `${homeLine(own, run)}${brief}`;
  // A row laid by an earlier build carries no title.
  const title = run.bb_title ?? bbTitle({ karta: run.karta });
  const { worktree, model, bb_parent: parent } = run;
  const res = await spawnThread(bin, spec, { project, worktree, model, title, parent }, prompt);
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
  // No thread for certain: the CLI did not start, bb was not reached, or bb refused the request.
  const sure =
    typeof res.code === "string" || /ECONNREFUSED|HTTP 4\d\d/.test(`${res.out}\n${res.err}`);
  return unlaunchedBb(authDir, runs, key, `bb_spawn_failed_${res.code}`, {
    ...by,
    ...(sure ? {} : { unsure: true }),
  });
}

export async function wakeBb(
  authDir: string,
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
  run.state = "launched";
  writeRuns(authDir, runs);
  const res = await bbRun(
    bin,
    // queue, not auto: auto steers a turn a person started meanwhile (bb thread tell --help, 0.52.0)
    ["thread", "tell", thread, "--mode", "queue", "--message-file", "-", "--json"],
    task,
    30_000,
  );
  if (res.code === 0) {
    run.bb.dispatched_at = new Date().toISOString();
    writeRuns(authDir, runs);
    return "launched";
  }
  const wakes = run.wakes;
  const foreignStop = run.foreign_stop;
  Object.assign(run, before);
  for (const k of Object.keys(run) as (keyof Run)[]) if (!(k in before)) delete run[k];
  if (wakes !== undefined) run.wakes = wakes;
  if (foreignStop !== undefined) run.foreign_stop = foreignStop;
  run.why = `dormant_wake_bb_tell_${res.code}`;
  writeRuns(authDir, runs);
  return `bb_tell_${res.code}`;
}

async function stopRuntime(bin: string, id: string): Promise<boolean> {
  const r = await bbRun(bin, ["thread", "stop", id, "--json"], undefined, 15_000);
  return r.code === 0 || BB_GONE_RE.test(`${r.err}\n${r.out}`);
}

async function archiveThread(bin: string, id: string): Promise<boolean> {
  const r = await bbRun(bin, ["thread", "archive", id, "--json"], undefined, 15_000);
  return r.code === 0 || BB_ARCHIVED_OR_GONE_RE.test(`${r.err}\n${r.out}`);
}

export async function observeBb(r: Run, now = Date.now()): Promise<boolean> {
  const b = r.bb;
  if (!b?.thread || b.exit) return false;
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
    if (!(await stopRuntime(bin, b.thread))) return false;
    if (await archiveThread(bin, b.thread)) b.archived = new Date(now).toISOString();
    return finish("stopped", "stopped");
  }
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
    return false;
  }
  if (t.status === "error") {
    if (!(await stopRuntime(bin, b.thread))) return false;
    return finish("error", "1");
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
  if (!settled) return false;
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
    if ((r.state !== "ended" && r.state !== "no_seat") || !b?.thread || b.archived) continue;
    const bin = bbBin(b.bin);
    if (!bin) continue;
    if (!b.stopped && !(await stopRuntime(bin, b.thread))) continue;
    const at = new Date(now).toISOString();
    b.stopped ??= at;
    b.exit ??= "0";
    r.closed ??= "client_exited";
    if (r.tree) r.tree.exit ??= at;
    if (await archiveThread(bin, b.thread)) {
      b.archived = at;
      moved = true;
    }
  }
  return moved;
}
