// Execution-tier detection and paginated fail-closed personal-mind graph resolution
// for delegated sessions (graph @nks/nks-dev, nodes #13171, #13173, #13174).
import { SPAWNED_FOR_ENV } from "../delivery/index.ts";
import { type Answer } from "../shared/api/door.ts";
import { listRealms, type RealmsPage } from "../shared/api/graph.ts";
import { resolveMindListedRealm } from "../shared/mindslice.ts";
import { ORCHESTRA_WORKTREE_RE } from "../shared/orchestra-folder.ts";
import { envOf, sessionCwd } from "../shared/scope.ts";
import { ensureAuth } from "./auth.ts";
import { realmList } from "./call.ts";
import { CFG } from "./config.ts";
import { ledKey } from "./hold.ts";
import { readHoldRecord } from "./holdrecord.ts";
import { oracleApiBases } from "./oracle-router.ts";
import { apiRealmList } from "./realmapi.ts";
import { realmIndexOf } from "./realmindex.ts";
import {
  canonRealm,
  learnRealm,
  learnRealmList,
  OWN_REALM,
  resolvedRealm,
  resolveRealms,
  resolveShortRealm,
  shortRealm,
} from "./realms.ts";
import { hasRememberedSpawn } from "./spawned-for.ts";
import { loadStore } from "./store.ts";
import { log } from "./streams.ts";
import { usableTokens } from "./tokens.ts";

export type ActorTier = "root" | "subagent" | "spawned_worker";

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

type RealmKind = "mind" | "project" | "unknown";

async function warmRealmsViaApi(target: string): Promise<RealmKind> {
  const token = await resolveRealmListBearer();
  if (!token) return "unknown";
  const deadline = AbortSignal.timeout(8_000);
  for (const base of oracleApiBases()) {
    if (!base || deadline.aborted) continue;
    let cursor: string | null = null;
    let kind: RealmKind = "unknown";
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
      if (!page) break;
      // A handleless graph has a type but no canonical alias (#15231).
      for (const item of page.items) {
        if (`r${item.short_id}` !== target || !item.slug || !/^[\w.-]+$/.test(item.slug)) continue;
        if (item.slug.toLowerCase() === "mind") return "mind";
        if (!item.owner_handle) kind = "project";
      }
      for (const [short, canon] of realmIndexOf(page.items).byShort) {
        learnRealm(`r${short}`, canon);
      }
      cursor = page.items.length ? page.cursor : null;
      if (!cursor) return kind;
    }
  }
  return "unknown";
}

/**
 * The seat's graph with its rN learnt before it is taken: receipts, hello and the launch's pair
 * name the graph rN alone (#15404, #15405), and a name without one confirms none of them. A cold
 * narrow session has neither the settings tools nor a channel address yet (#13212): `realmList`
 * leaves the list unread there, and the api is asked where the mediators ask it. A satellite
 * learns its graph from the caller's inbox (satellite.ts); "mind" goes as given.
 */
export async function withShortKnown(realm: string): Promise<string> {
  if (CFG.satellite || !realm || realm === OWN_REALM || shortRealm(realm)) return realm;
  if (await resolveShortRealm(realm, realmList)) return canonRealm(realm);
  const api = await apiRealmList(oracleApiBases());
  if ("text" in api) learnRealmList(api.text);
  else log(`graph list unread where the mediators ask it: ${api.why}`);
  return canonRealm(realm);
}

export async function realmKind(raw: unknown): Promise<RealmKind> {
  const t = normShort(String(raw ?? "").trim());
  if (isMindRealmSync(t)) return "mind";
  if (!/^r\d+$/.test(t)) return "project";
  await resolveRealms([t], realmList).catch(() => false);
  const kind = resolvedRealm(t) ? "project" : await warmRealmsViaApi(t);
  if (isMindRealmSync(t) || kind === "mind") return "mind";
  return resolvedRealm(t) ? "project" : kind;
}

export async function isMindRealm(
  raw: unknown,
  opts: { failClosedShort?: boolean } = {},
): Promise<boolean> {
  const kind = await realmKind(raw);
  return kind === "mind" || (kind === "unknown" && (opts.failClosedShort ?? true));
}
