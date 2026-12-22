// Live hot-reload of file-based PAT (<authDir>/token) and dynamic capability profiles
// (dev-oracle.json, workspace binding experimental, server-flow-mode.json) without restarting
// a running bridge process or daemon session (graph @nks/nks-dev, node #13250).
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { devOracleCapabilities } from "../shared/dev-oracle.ts";
import { sessionCwd } from "../shared/scope.ts";
import { patShaOf } from "../shared/seam.ts";
import { parseCapabilities, upstreamCapabilities } from "./capabilities.ts";
import { CFG, hasConfig } from "./config.ts";
import { onFlowModeChanged, scheduleServerFlowModeSync } from "./flow-mode-sync.ts";
import { resetOracleRouterCaches } from "./oracle-router.ts";
import { emit as defaultEmit } from "./streams.ts";
import { notifyLocalToolsChanged } from "./toolsync.ts";
import { bearer, letGo, state } from "./transport.ts";
import { type CapabilityGroup, type JsonRpcMessage } from "./types.ts";

const watchers = new Set<() => void>();

export function registerHotConfigWatcher(fn: () => void): () => void {
  watchers.add(fn);
  return () => {
    watchers.delete(fn);
  };
}

function capKey(caps: Set<CapabilityGroup> | null | undefined): string {
  return caps ? [...caps].sort().join(",") : "";
}

function releaseReplacedSession(why: string): void {
  if (!state.sessionId) return;
  state.standingSession = null;
  void letGo(why);
}

export function refreshFilePat(): boolean {
  if (!hasConfig() || CFG.envPat || !CFG.authDir) return false;
  const file = join(CFG.authDir, "token");
  const prevPat = CFG.pat;
  let nextPat: string | null = null;
  try {
    const text = readFileSync(file, "utf8").trim();
    if (text) nextPat = text;
  } catch {
    nextPat = null;
  }
  if (nextPat === prevPat) return false;
  CFG.pat = nextPat;
  CFG.patSource = nextPat ? file : null;
  resetOracleRouterCaches();
  return true;
}

export function currentPatSha(): string | null {
  refreshFilePat();
  return patShaOf(CFG.pat);
}

export function freshBearer(): string | null {
  refreshFilePat();
  return bearer();
}

function refreshCapabilities(emit: (m: JsonRpcMessage) => void, patChanged: boolean): boolean {
  if (CFG.satellite || CFG.tools || CFG.pinnedCapabilities) return false;
  const prevDownstream = capKey(CFG.capabilities);
  const prevUpstream = upstreamCapabilities(true);
  const devCaps = devOracleCapabilities(sessionCwd(), CFG.authDir, CFG.serverUrl);
  const nextCaps = devCaps ? parseCapabilities(devCaps) : null;
  const nextDownstream = capKey(nextCaps);
  if (prevDownstream === nextDownstream) return false;
  CFG.capabilities = nextCaps;
  const nextUpstream = upstreamCapabilities(true);
  if (prevUpstream !== nextUpstream || patChanged) {
    releaseReplacedSession(
      patChanged
        ? "capability profile and personal access token changed"
        : `capability profile changed (${prevUpstream ?? "all"} -> ${nextUpstream ?? "all"})`,
    );
  }
  if (state.initParams) {
    notifyLocalToolsChanged(
      emit,
      `capability profile changed (${prevDownstream || "default"} -> ${nextDownstream || "default"})`,
    );
  }
  return true;
}

export function syncHotConfig(
  emit: (m: JsonRpcMessage) => void = defaultEmit,
  pollFlowMode = false,
): boolean {
  if (!hasConfig()) return false;
  const patChanged = refreshFilePat();
  if (pollFlowMode) scheduleServerFlowModeSync({ throttleMs: 30_000 });
  const capsChanged = refreshCapabilities(emit, patChanged);
  if (patChanged && !capsChanged) {
    releaseReplacedSession("personal access token rotated");
  }
  return capsChanged || patChanged;
}

// Never mutate CFG or session state directly in the background callback: notify registered
// sessions so ONLY idle, open sessions apply the new flow_mode immediately; busy sessions
// defer safely to the top of the next deliverOne boundary (#13250).
onFlowModeChanged(() => {
  for (const fn of watchers) fn();
});
