// The discovered half of the orchestrator's boundary (graph @nks/nks-dev, nodes #7507, #8202,
// #14646). By the person's word — every graph a place of this machine stands in: its sessions'
// seats and the hold records still fresh. By the default — only the graphs where a root agent of
// the person's lives: a session with its bridge alive, neither a subagent's nor raised by the
// orchestrator itself. There a graph the root has left is still read for the agents raised in it —
// they are led to their end, and nobody new is raised (orchestra-lead.ts).
import { runIn, type Scope } from "../shared/scope.ts";
import { ownPidAlive } from "../shared/seam-entrance.ts";
import { CFG } from "./config.ts";
import { ledKey } from "./hold.ts";
import { HOLD_RECORD_MAX_AGE_MS, holdRecordsWhere } from "./holdrecord.ts";
import { onByDefault } from "./orchestra-default.ts";
import { isOrchestraLaunch } from "./orchestra-launch.ts";
import { LIVE, readRuns } from "./orchestra-runs.ts";
import { extraPlaces } from "./places.ts";
import { state } from "./transport.ts";

type Sessions = Map<string, { scope: Scope | null }>;

/** The graphs this session stands in, spelled as written (rN resolves downstream). */
const stoodIn = (): string[] =>
  [state.standing, ...extraPlaces().map((x) => x.standing)].flatMap((s) =>
    s?.realm ? [s.realm] : [],
  );

/** The graphs of every place of the machine. A record is live by its heartbeat r.at, as
 * readHoldRecord reads it (not stoodAt); none — not live. */
function everyPlace(sessions: Sessions): string[] {
  const live = holdRecordsWhere(
    (r) =>
      !!r.realm &&
      r.at !== undefined &&
      r.left !== true &&
      Date.now() - r.at < HOLD_RECORD_MAX_AGE_MS,
  );
  const stood = [...sessions.values()].flatMap((e) =>
    e.scope ? runIn(e.scope, stoodIn) : stoodIn(),
  );
  return [...new Set([...stood, ...live.map((r) => r.realm)])];
}

/** The graphs where new agents may be raised beside the named ones; null — the whole boundary. */
export function rootRealms(
  authDir: string,
  sessions: Sessions,
  pids: Map<string, number>,
): string[] | null {
  if (!onByDefault(authDir)) return null;
  const ofRoot = (): string[] => (CFG.satellite || isOrchestraLaunch(ledKey()) ? [] : stoodIn());
  const out = new Set<string>();
  for (const [id, e] of sessions) {
    // By the bridge's process alone: one just killed is still attached until its socket closes.
    if (!ownPidAlive(pids.get(id))) continue;
    for (const r of e.scope ? runIn(e.scope, ofRoot) : ofRoot()) out.add(r);
  }
  return [...out];
}

export function discoveredRealms(
  authDir: string,
  sessions: Sessions,
  pids: Map<string, number>,
): string[] {
  const roots = rootRealms(authDir, sessions, pids);
  if (!roots) return everyPlace(sessions);
  const led = Object.values(readRuns(authDir)).filter(
    (r) => LIVE.includes(r.state) || r.state === "dormant",
  );
  return [...new Set([...roots, ...led.map((r) => r.realm)])];
}
