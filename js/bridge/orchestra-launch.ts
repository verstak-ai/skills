// Whether the current bridge session is a one-shot orchestrator launch (never a --satellite
// subagent, graph @nks/nks-dev: #13209, #13210).
import { SPAWNED_FOR_ENV } from "../delivery/index.ts";
import { envOf } from "../shared/scope.ts";
import { launchSeatHeld } from "./claimseat.ts";
import { CFG } from "./config.ts";
import { ledKey } from "./hold.ts";
import { readHoldRecord } from "./holdrecord.ts";
import { hasRememberedSpawn } from "./spawned-for.ts";

export function isOrchestraLaunch(key?: string | null): boolean {
  if (CFG.satellite) return false;
  const seatKey = key ?? ledKey();
  return (
    Boolean(envOf(SPAWNED_FOR_ENV)?.trim()) ||
    hasRememberedSpawn() ||
    launchSeatHeld() ||
    Boolean(seatKey && readHoldRecord(seatKey, true)?.spawned_for)
  );
}
