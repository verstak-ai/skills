// Whether the current bridge session is a one-shot orchestrator launch (never a --satellite
// subagent, graph @nks/nks-dev: #13209, #13210).
import { SPAWNED_FOR_ENV } from "../delivery/index.ts";
import { envOf } from "../shared/scope.ts";
import { launchSeatHeld } from "./claimseat.ts";
import { CFG } from "./config.ts";
import { readHoldRecord } from "./holdrecord.ts";
import { hasRememberedSpawn } from "./spawned-for.ts";

/**
 * `key` is the seat the question is about (hold.ts ledKey at the call site): this module
 * stays below the hold so a wake path can ask it without a cycle.
 */
export function isOrchestraLaunch(key: string | null): boolean {
  if (CFG.satellite) return false;
  return (
    Boolean(envOf(SPAWNED_FOR_ENV)?.trim()) ||
    hasRememberedSpawn() ||
    launchSeatHeld() ||
    Boolean(key && readHoldRecord(key, true)?.spawned_for)
  );
}
