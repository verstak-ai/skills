// Execution-tier detection and paginated fail-closed personal-mind graph resolution
// for delegated sessions (graph @nks/nks-dev, nodes #13171, #13173, #13174).
import { SPAWNED_FOR_ENV } from "../delivery/index.ts";
import { type Answer } from "../shared/api/door.ts";
import { listRealms, type RealmsPage } from "../shared/api/graph.ts";
import { resolveMindListedRealm } from "../shared/mindslice.ts";
import { envOf, sessionCwd } from "../shared/scope.ts";
import { ensureAuth } from "./auth.ts";
import { realmList } from "./call.ts";
import { CFG } from "./config.ts";
import { ledKey } from "./hold.ts";
import { readHoldRecord } from "./holdrecord.ts";
import { oracleApiBases } from "./oracle-router.ts";
import { realmIndexOf } from "./realmindex.ts";
import { canonRealm, learnRealm, resolvedRealm, resolveRealms } from "./realms.ts";
import { hasRememberedSpawn } from "./spawned-for.ts";
import { loadStore } from "./store.ts";
import { usableTokens } from "./tokens.ts";

export type ActorTier = "root" | "subagent" | "spawned_worker";

const ORCHESTRA_WORKTREE_RE = /(?:^|[/\\])\.worktrees[/\\]orchestra-[^/\\]+(?:[/\\]|$)/i;

export const isOrchestraWorktree = (dir?: string): boolean =>
  Boolean(dir && ORCHESTRA_WORKTREE_RE.test(dir));

const heldSeatHasSpawn = (): boolean => {
  const key = ledKey();
  return Boolean(key && readHoldRecord(key, true)?.spawned_for);
};

/** Unforgeable execution tier of the current bridge session (#13171, #13173, #13174). */
export function actorTier(cwd?: string): ActorTier {
  if (CFG.satellite) return "subagent";
  const dir = (typeof cwd === "string" && cwd.trim()) || sessionCwd();
  return envOf(SPAWNED_FOR_ENV)?.trim() ||
    hasRememberedSpawn() ||
    heldSeatHasSpawn() ||
    isOrchestraWorktree(dir)
    ? "spawned_worker"
    : "root";
}

const normShort = (raw: string): string => (/^r\d+$/i.test(raw) ? raw.toLowerCase() : raw);

const isMindAddress = (raw: string): boolean => {
  const clean = raw.trim();
  return /^mind$/i.test(clean) || /^@[A-Za-z0-9_.-]+\/mind$/i.test(clean);
};

export function isMindRealmSync(raw: unknown): boolean {
  const t = normShort(String(raw ?? "").trim());
  return Boolean(
    t && (isMindAddress(t) || isMindAddress(resolveMindListedRealm(canonRealm(t) || t))),
  );
}

async function resolveRealmListBearer(): Promise<string | null> {
  if (CFG.pat) return CFG.pat;
  const live = usableTokens();
  if (live) return live.access_token;
  if (!loadStore().tokens?.refresh_token) return null;
  const refreshed = await ensureAuth(null, { interactive: false }).catch(() => null);
  return refreshed?.access_token ?? null;
}

async function warmRealmsViaApi(): Promise<boolean> {
  const token = await resolveRealmListBearer();
  if (!token) return false;
  const deadline = AbortSignal.timeout(8_000);
  for (const base of oracleApiBases()) {
    if (!base || deadline.aborted) continue;
    let cursor: string | null = null;
    let ok = false;
    for (let p = 0; p < 50 && !deadline.aborted; p++) {
      const res: Answer<RealmsPage | null> | null = await listRealms(
        base,
        { limit: 200, cursor },
        {
          headers: { authorization: `Bearer ${token}` },
          signal: AbortSignal.any([deadline, AbortSignal.timeout(5_000)]),
        },
      ).catch(() => null);
      const page: RealmsPage | null = res?.ok ? await res.json().catch(() => null) : null;
      if (!page) {
        ok = false;
        break;
      }
      ok = true;
      for (const [short, canon] of realmIndexOf(page.items).byShort) {
        learnRealm(`r${short}`, canon);
      }
      cursor = page.items.length ? page.cursor : null;
      if (!cursor) break;
    }
    if (ok) return true;
  }
  return false;
}

/**
 * Resolve whether `raw` targets a personal `mind` graph. Short `r<N>` / `R<N>` addresses are
 * case-folded, resolved across paginated graph lists, and fail-closed (`true`) when unresolved.
 */
export async function isMindRealm(
  raw: unknown,
  opts: { failClosedShort?: boolean; allowUnreachableShort?: boolean } = {},
): Promise<boolean> {
  const rawTrim = String(raw ?? "").trim();
  if (!rawTrim) return false;
  const t = normShort(rawTrim);
  if (isMindRealmSync(t)) return true;
  if (!/^r\d+$/.test(t)) return false;
  await resolveRealms([t], realmList).catch(() => false);
  let apiAnswered = Boolean(resolvedRealm(t));
  if (!isMindRealmSync(t) && !apiAnswered) apiAnswered = await warmRealmsViaApi();
  if (isMindRealmSync(t)) return true;
  if (opts.allowUnreachableShort && !apiAnswered) return false;
  return (opts.failClosedShort ?? true) && !resolvedRealm(t);
}
