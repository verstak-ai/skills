// Per-session launch basis; never read the daemon process's launch environment (#9959).
import { SPAWNED_FOR_ENV } from "../delivery/index.ts";
import { envOf, scoped } from "../shared/scope.ts";
import { sessionCwd } from "../shared/scope.ts";
import {
  isEmptySpawnPlaceholder,
  mergeSpawn,
  parseSpawn,
  sameSpawn,
  type SpawnedFor,
  spawnJson,
} from "../shared/spawned-for.ts";
import { ownThread } from "./bbrun.ts";
import { CFG } from "./config.ts";
import { LIVE, readRuns } from "./orchestra-runs.ts";
import { sameTreePath } from "./orchestra-tree-path.ts";
import { canonRealm, sameRealm } from "./realms.ts";
import { log } from "./streams.ts";

const S = scoped(() => ({
  target: null as string | null,
  pair: undefined as SpawnedFor | undefined,
  refused: null as string | null,
}));
export const refuseClaim = (text: string): void => {
  S.refused = text;
};
export const claimRefusal = (): string | null => S.refused;
const targetOf = (a: { realm?: unknown; karta?: unknown }): string =>
  `${canonRealm(a.realm)}#${String(a.karta).replace(/^#/, "")}`;

function matchLiveBbRun(a: Record<string, unknown>) {
  if (CFG.satellite) return undefined;
  const thr = ownThread();
  const cwd = typeof a.cwd === "string" && a.cwd ? a.cwd : sessionCwd();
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
  if (candidates.length !== 1) return undefined;
  const r = candidates[0];
  if (a.realm !== undefined && a.realm !== null && String(a.realm).trim() !== "") {
    const cr = canonRealm(a.realm);
    if (cr === "mind" && r.realm !== "mind") return undefined;
    if (cr.startsWith("@") && cr !== r.realm) return undefined;
    if (
      !cr.startsWith("@") &&
      !/^r\d+$/i.test(cr) &&
      !sameRealm(a.realm, r.realm) &&
      cr !== r.realm.split("/")[1]
    )
      return undefined;
  }
  return r;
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
  return { invite: r.pair ?? r.invite, room: r.room };
}

/** Call before any taking path, including status/automatic resume. */
export function launchBasis(a: Record<string, unknown>): SpawnedFor | undefined {
  const target = targetOf(a);
  const raw = a.spawned_for;
  const explicit =
    raw === undefined || raw === null || isEmptySpawnPlaceholder(raw) ? undefined : parseSpawn(raw);
  // A satellite inherits its launcher's environment, so the pair there is the launcher's.
  const env = CFG.satellite ? undefined : envOf(SPAWNED_FOR_ENV);
  const inherited = S.target === null || S.target === target;
  const bbPair = inherited && env === undefined ? bbLaunchBasis(a) : undefined;
  const pair = mergeSpawn(
    explicit,
    inherited && env !== undefined ? spawnJson(env) : bbPair,
    S.target === target ? S.pair : undefined,
  );
  return pair;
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
  return S.target === targetOf(a) && S.pair ? { spawned_for: S.pair } : {};
}
