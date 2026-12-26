// One private snapshot per live tact (graph @nks/nks-dev, #15101, #15095).
import { modelPauses } from "../shared/provider-limit.ts";
import { readyHarnesses } from "./orchestra-capabilities.ts";
import { orchestraAdmitted, readOrchestraFlag } from "./orchestra-flag.ts";
import { holdsSlot } from "./orchestra-resolve.ts";
import { terminalState } from "./orchestra-run-end.ts";
import { LIVE, readRuns } from "./orchestra-runs.ts";

export const machineAdmitted = (dir: string): boolean =>
  !!readOrchestraFlag(dir)?.on && orchestraAdmitted(dir);

/** Machine-wide occupancy is conservative. Admission still checks the individual launcher.
 * A missing snapshot leaves the queues usable and proves no readiness. */
export async function healthHeader(authDir: string): Promise<string | undefined> {
  try {
    if (!machineAdmitted(authDir)) return undefined;
    const observedAt = Date.now();
    const validUntil = observedAt + 180_000;
    const harnesses = (await readyHarnesses()).map((h) => ({
      ...h,
      healthy: true,
      observedAt,
      validUntil,
    }));
    const runs = Object.values(readRuns(authDir));
    for (const { state } of runs) {
      if (!LIVE.includes(state) && state !== "dormant" && !terminalState(state)) return undefined;
    }
    const active_runs = runs.filter(holdsSlot).length;
    const paused = modelPauses(authDir, Date.now());
    const encoded = Buffer.from(JSON.stringify({ active_runs, harnesses, paused })).toString(
      "base64url",
    );
    // Never truncate the list of exclusions to fit the transport.
    return encoded.length <= 4096 ? encoded : undefined;
  } catch {
    return undefined;
  }
}
