// Per-session launch basis; never read the daemon process's launch environment (#9959).
import { SPAWNED_FOR_ENV } from "../delivery/index.ts";
import { envOf, scoped, sessionCwd } from "../shared/scope.ts";
import {
  isEmptySpawnPlaceholder,
  legacyMark,
  legacySpawn,
  mergeSpawn,
  parseSpawn,
  sameSpawn,
  type SpawnedFor,
  spawnJson,
  wirePair,
} from "../shared/spawned-for.ts";
import { foreignThread, ownThread } from "./bbrun.ts";
import { CFG } from "./config.ts";
import { holdRecordsWhere } from "./holdrecord.ts";
import { H } from "./holdstate.ts";
import { LIVE, readRuns, writeRuns } from "./orchestra-runs.ts";
import { sameTreePath } from "./orchestra-tree-path.ts";
import { canonRealm, sameRealm, shortRealm, unknownRealm } from "./realms.ts";
import { log } from "./streams.ts";

/** Parse a launch pair, translating a known @owner/slug to its wire rN. */
export const parseBridgeSpawn = (value: unknown, realm: unknown): SpawnedFor =>
  parseSpawn(value, shortRealm(realm) ?? realm);

/**
 * A launch an earlier build raised, living on over the update: its environment names the case by
 * the database's own id. While the launch's seat is on this machine — its record of that build, or
 * the name that build made of the pair — the pair is not known here: hello of the returned seat
 * names it (hold-binding.ts). With no such seat the environment is refused, as any broken one.
 */
function earlierLaunch(env: string): boolean {
  const pair = legacySpawn(env);
  if (!pair) return false;
  const mark = `.run-${legacyMark(pair.room, pair.invite)}`;
  const seats = holdRecordsWhere((r) => {
    const own = r.spawned_for as { room?: unknown; invite?: unknown } | undefined;
    const same = String(own?.room).toLowerCase() === pair.room && own?.invite === pair.invite;
    return same || String(r.name).endsWith(mark);
  });
  return seats.length > 0;
}

/** The pair of a launch environment; undefined — an earlier build's launch (earlierLaunch). */
const envPair = (env: string): SpawnedFor | undefined =>
  earlierLaunch(env) ? undefined : spawnJson(env);

/** Validate the launch environment pair synchronously when present. */
export function validateLaunchEnv(): void {
  const env = CFG.satellite ? undefined : envOf(SPAWNED_FOR_ENV);
  if (env !== undefined) envPair(env);
}

/** Whether a non-argument launch source (env, remembered pair, or live BB run) applies. */
export function hasLaunchSource(a: Record<string, unknown>): boolean {
  if (!CFG.satellite && envOf(SPAWNED_FOR_ENV) !== undefined) return true;
  if (S.pair !== undefined) return true;
  return matchLiveBbRun(a) !== undefined;
}

/** Whether this call carries or inherits a launch pair and needs a wire rN. */
export function needsLaunchShort(a: Record<string, unknown>): boolean {
  const raw = a.spawned_for;
  const hasExplicit = raw !== undefined && raw !== null && !isEmptySpawnPlaceholder(raw);
  return hasExplicit || hasLaunchSource(a) || bbRunGraphUnknown(a);
}

/** A live BB run is this session's, and whether the asked graph is the run's rN cannot be told
 * yet: a cold session knows no aliases (#15405). The graph list answers it. */
export function bbRunGraphUnknown(a: Record<string, unknown>): boolean {
  const r = liveBbRun(a);
  return r !== undefined && unknownRealm(a.realm, r.realm);
}

const S = scoped(() => ({
  target: null as string | null,
  pair: undefined as SpawnedFor | undefined,
  refused: null as string | null,
}));
export const refuseClaim = (text: string): void => {
  S.refused = text;
};
export const claimRefusal = (): string | null => S.refused;

/** Only this thread's first claim can disambiguate a losing launch (#15196). */
export function noteBbRefusal(a: Record<string, unknown>): void {
  const thread = ownThread();
  if (foreignThread() || CFG.satellite) return;
  try {
    const pair = parseBridgeSpawn(a.spawned_for, a.realm);
    // Global Codex can start the bridge in its plugin cache (#15196).
    const cwd = H.standCwd ?? sessionCwd();
    const runs = readRuns(CFG.authDir);
    const matches = Object.values(runs).filter(
      (r) =>
        r.bb?.thread &&
        r.room === String(pair.room) &&
        r.invite === pair.invite &&
        realmMatchesRun(a.realm, r.realm) &&
        (thread
          ? r.bb.thread === thread
          : r.harness === "codex" && cwd && sameTreePath(cwd, r.worktree)),
    );
    const r = matches[0];
    if (
      matches.length !== 1 ||
      !r?.bb?.thread ||
      !LIVE.includes(r.state) ||
      r.standing_id ||
      r.wakes ||
      r.dormant ||
      Object.keys(r.seat_claims ?? {}).length
    )
      return;
    r.bb_refused_thread = r.bb.thread;
    writeRuns(CFG.authDir, runs);
  } catch {
    log("bb: could not record the refused launch");
  }
}
const targetOf = (a: { realm?: unknown; karta?: unknown }): string =>
  `${canonRealm(a.realm)}#${String(a.karta).replace(/^#/, "")}`;

function realmMatchesRun(askRealm: unknown, runRealm: string): boolean {
  if (askRealm === undefined || askRealm === null || String(askRealm).trim() === "") return true;
  return sameRealm(askRealm, runRealm);
}

function matchLiveBbRun(a: Record<string, unknown>) {
  const r = liveBbRun(a);
  return r && realmMatchesRun(a.realm, r.realm) ? r : undefined;
}

/** The one live BB run of this thread or folder, whatever graph is asked. */
function liveBbRun(a: Record<string, unknown>) {
  if (CFG.satellite) return undefined;
  const thr = ownThread();
  const askedCwd = typeof a.cwd === "string" && a.cwd.trim() ? a.cwd.trim() : "";
  const cwd = askedCwd || sessionCwd();
  if (!thr && !cwd) return undefined;
  let runs: ReturnType<typeof readRuns>;
  try {
    runs = readRuns(CFG.authDir);
  } catch {
    return undefined;
  }
  const candidates = Object.values(runs).filter(
    (r) =>
      r.bb !== undefined &&
      LIVE.includes(r.state) &&
      ((thr && r.bb.thread === thr) || (cwd && sameTreePath(cwd, r.worktree))),
  );
  return candidates.length === 1 ? candidates[0] : undefined;
}

/** Worktree path of the live BB run matching `basis`, when the caller omitted `cwd` (#14982). */
export function runWorktreeForBasis(
  basis: SpawnedFor | undefined,
  dirCheck?: (p: string) => boolean,
): string | undefined {
  if (!basis || CFG.satellite) return undefined;
  let runs: ReturnType<typeof readRuns>;
  try {
    runs = readRuns(CFG.authDir);
  } catch {
    return undefined;
  }
  const found = Object.values(runs).filter(
    (r) =>
      r.bb !== undefined &&
      LIVE.includes(r.state) &&
      sameRealm(r.realm, basis.realm) &&
      (r.pair ?? r.invite) === basis.invite &&
      Number(r.room) === basis.room &&
      typeof r.worktree === "string" &&
      r.worktree.trim() !== "",
  );
  if (found.length !== 1) return undefined;
  return !dirCheck || dirCheck(found[0].worktree) ? found[0].worktree : undefined;
}

/** For an auto-seat in a live bb thread (e.g. a `homes` checkout on Turn 2), return the run's assigned role. */
export function bbLaunchRole(a: Record<string, unknown>): string | undefined {
  const r = matchLiveBbRun(a);
  return r ? String(r.karta) : undefined;
}

function bbLaunchBasis(a: Record<string, unknown>): SpawnedFor | undefined {
  const r = matchLiveBbRun(a);
  if (!r) return undefined;
  const askKarta = a.karta != null ? Number(String(a.karta).replace(/^#/, "")) : NaN;
  if (Number.isFinite(askKarta) && askKarta !== r.karta) return undefined;
  return parseBridgeSpawn({ invite: r.pair ?? r.invite, room: Number(r.room) }, r.realm);
}

/** Whether the pair's graph is the call's own; false while the call's name is not resolved yet. */
export const inCallRealm = (pair: SpawnedFor, a: Record<string, unknown>): boolean =>
  !a.realm || sameRealm(pair.realm, a.realm);

/** Call before any taking path, including status/automatic resume. */
export function launchBasis(a: Record<string, unknown>): SpawnedFor | undefined {
  const pair = launchPair(a);
  if (pair && !inCallRealm(pair, a)) throw new Error("spawned_for_realm_mismatch");
  return pair;
}

/** The launch's pair as its sources name it, its graph not yet compared with the call's. */
export function launchPair(a: Record<string, unknown>): SpawnedFor | undefined {
  const target = targetOf(a);
  const raw = a.spawned_for;
  const explicit =
    raw === undefined || raw === null || isEmptySpawnPlaceholder(raw)
      ? undefined
      : parseBridgeSpawn(raw, a.realm);
  // A satellite inherits its launcher's environment, so the pair there is the launcher's.
  const env = CFG.satellite ? undefined : envOf(SPAWNED_FOR_ENV);
  const inherited = S.target === null || S.target === target;
  const bbPair = inherited && env === undefined ? bbLaunchBasis(a) : undefined;
  return mergeSpawn(
    explicit,
    inherited && env !== undefined ? envPair(env) : bbPair,
    S.target === target ? S.pair : undefined,
  );
}

/** This session's launch pair for the seat (graph, role); undefined — not a launch, or a pair
 * that does not parse (the stand refuses it on its own path). */
export function launchPairOf(a: { realm?: unknown; karta?: unknown }): SpawnedFor | undefined {
  try {
    return launchBasis(a as Record<string, unknown>);
  } catch {
    return undefined;
  }
}

/** A session raised by a launch never returns from disk a seat stood for another launch
 * (#12863): the old run's own stop order lands on that seat id, and the new run would stand on
 * it. A record without a pair (an earlier build) returns only to the session that stood on it. */
export function anotherLaunch(
  key: string,
  rec: { spawned_for?: SpawnedFor; session?: string },
  seat: { realm: string; karta: string | number },
  session: string | null,
): boolean {
  const pair = launchPairOf(seat);
  if (!pair) return false;
  const other = rec.spawned_for
    ? !sameSpawn(rec.spawned_for, pair)
    : !session || rec.session !== session;
  if (other)
    log(
      `hold record for ${key} was stood for another launch — not returned: that seat lapses or ends by its own run's order, this launch takes its own (#12863)`,
    );
  return other;
}

export function rememberBasis(a: Record<string, unknown>, pair: SpawnedFor | undefined): void {
  if (pair && S.target === null) {
    S.target = targetOf(a);
    S.pair = pair;
  }
}

/** Whether this session has registered a spawned_for launch pair (#13173, #13174). */
export const hasRememberedSpawn = (): boolean => Boolean(S.pair);

/** Replay only to the exact graph/role, never to another seat's scope. */
export function registeredBasis(a: { realm?: unknown; karta?: unknown }): Record<string, unknown> {
  return S.target === targetOf(a) && S.pair ? { spawned_for: wirePair(S.pair) } : {};
}
