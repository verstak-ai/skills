// Non-blocking background sync of <authDir>/server-flow-mode.json from GET /models/v1/me/companion
// at engine startup, OAuth grant acquisition/refresh, and daemon root session opens (#13171, #13173).
import { envName } from "../delivery/index.ts";
import { myCompanion } from "../shared/api/models.ts";
import {
  normalizeServerOrigin,
  readServerFlowMode,
  type ServerFlowMode,
  writeServerFlowMode,
} from "../shared/flow-mode.ts";
import { bindScope, envOf } from "../shared/scope.ts";
import { ensureAuth } from "./auth.ts";
import { BUILD } from "./build.ts";
import { CFG } from "./config.ts";
import { actorTier } from "./mind-realm.ts";
import { oracleApiBases } from "./oracle-router.ts";
import { loadStore, onTokensSaved } from "./store.ts";
import { usableTokens } from "./tokens.ts";

export interface RefreshFlowModeOpts {
  authDir?: string;
  serverUrl?: string;
  clientName?: string;
  token?: string | null;
  apiBases?: string[];
}

export interface ScheduleFlowModeOpts {
  token?: string;
  throttleMs?: number;
}

const lastSyncAt = new Map<string, number>();
const flowModeListeners = new Set<() => void>();
let tokenHookInstalled = false;

export function onFlowModeChanged(fn: () => void): void {
  flowModeListeners.add(fn);
}

async function resolveFlowBearer(): Promise<string | null> {
  if (CFG.pat) return CFG.pat;
  const live = usableTokens();
  if (live) return live.access_token;
  if (!loadStore().tokens?.refresh_token) return null;
  const refreshed = await ensureAuth(null, { interactive: false }).catch(() => null);
  return refreshed?.access_token ?? null;
}

export async function refreshServerFlowMode(
  opts: RefreshFlowModeOpts = {},
): Promise<ServerFlowMode | undefined> {
  const authDir = opts.authDir ?? CFG.authDir;
  if (!authDir) return undefined;
  const token = opts.token !== undefined ? opts.token : await resolveFlowBearer();
  if (!token) return undefined;
  const bases = opts.apiBases ?? oracleApiBases();
  const clientName = opts.clientName ?? CFG.clientName ?? "bridge";
  const serverUrl = opts.serverUrl ?? CFG.serverUrl;
  for (const base of bases) {
    if (!base) continue;
    const res = await myCompanion(base, {
      headers: {
        authorization: `Bearer ${token}`,
        "user-agent": `${clientName}/${BUILD}`,
      },
      signal: AbortSignal.timeout(5_000),
    }).catch(() => null);
    if (!res?.ok) continue;
    const parsed = await res.json().catch(() => null);
    if (parsed?.flow_mode === "mediated" || parsed?.flow_mode === "classic") {
      const prev = readServerFlowMode(authDir, serverUrl);
      writeServerFlowMode(authDir, parsed.flow_mode, serverUrl);
      if (prev !== parsed.flow_mode) {
        for (const fn of flowModeListeners) fn();
      }
      return parsed.flow_mode;
    }
  }
  return undefined;
}

/** Fire-and-forget flow_mode refresh on root engine startup, OAuth grant writes, or daemon sessions. */
export function scheduleServerFlowModeSync(opts: ScheduleFlowModeOpts = {}): void {
  if (
    CFG.satellite ||
    CFG.noBrowser ||
    envOf(envName("BRIDGE_NO_UPDATE")) ||
    !CFG.authDir ||
    actorTier() !== "root"
  )
    return;
  const hasGrant = Boolean(
    opts.token || CFG.pat || usableTokens() || loadStore().tokens?.refresh_token,
  );
  if (!hasGrant) return;
  const key = `${CFG.authDir}::${normalizeServerOrigin(CFG.serverUrl) ?? CFG.serverUrl}`;
  const throttleMs = opts.throttleMs ?? 0;
  if (throttleMs > 0 && readServerFlowMode(CFG.authDir, CFG.serverUrl) !== undefined) {
    const prev = lastSyncAt.get(key) ?? 0;
    if (Date.now() - prev < throttleMs) return;
  }
  lastSyncAt.set(key, Date.now());
  const snapshot: RefreshFlowModeOpts = {
    authDir: CFG.authDir,
    serverUrl: CFG.serverUrl,
    clientName: CFG.clientName,
    ...(opts.token ? { token: opts.token } : {}),
    apiBases: oracleApiBases(),
  };
  const timer = setTimeout(
    bindScope(() => {
      void refreshServerFlowMode(snapshot).catch(() => {});
    }),
    0,
  );
  timer.unref?.();
}

export function installFlowModeTokenHook(): void {
  if (tokenHookInstalled) return;
  tokenHookInstalled = true;
  onTokensSaved((t) => {
    scheduleServerFlowModeSync({ token: t.access_token, throttleMs: 60_000 });
  });
}
