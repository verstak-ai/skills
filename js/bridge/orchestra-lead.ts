// The leading half of one tact (graph @nks/nks-dev, nodes #7513, #5042, #9957; decisions of
// case №4050): fold the raised tape into the registry, read the complete demands snapshot, settle
// closed stops (our own and someone else's stop on demand of our seat — orchestra-foreign.ts),
// extinguish empty compositions of our own launches, raise what the human's
// launcher descriptions answer. An incomplete snapshot acts on nothing; without the machine's
// consent nothing is raised or extinguished.
import { ORCHESTRA, type OrchestraWords } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import type { OpenOrder } from "./demand-rows.ts";
import { readDemands, type TactInvites } from "./orchestra-demands.ts";
import { dormantFromEnds, stepDormant } from "./orchestra-dsh-dormant.ts";
import { foreignStops } from "./orchestra-foreign.ts";
import { readLaunchers } from "./orchestra-launchers.ts";
import { closeEnded, expireLaunches, foldTape, quench, settleStops } from "./orchestra-quench.ts";
import { raiseRows } from "./orchestra-raise.ts";
import { reapOwn } from "./orchestra-reap.ts";
import { markAbsent } from "./orchestra-reap-absent.ts";
import { type Held, noHeld } from "./orchestra-reap-held.ts";
import { roleRefusal } from "./orchestra-role.ts";
import { readRuns, syncClosed, writeRuns } from "./orchestra-runs.ts";
import { readTape, realmCanon, type TactAct, type TactRead } from "./orchestra-tact.ts";
import { cleanupEndedTrees } from "./orchestra-tree-clean.ts";

const w = (): OrchestraWords => words(ORCHESTRA);

export function leadAct(
  authDir: string,
  base: string,
  token: string,
  mcpUrl: string,
  admitted: boolean,
  held: Held = noHeld,
): TactAct {
  // Without consent the tape is not folded, so its cursors hold: the signals of our own
  // launches wait for the consent's return instead of being lost (#7514, #8202).
  return async (reads, boundary, gone, invited) =>
    admitted
      ? { said: await lead(reads, boundary, gone, invited) }
      : { said: [w().leadNotAdmitted()], hold: true };
  async function lead(
    reads: TactRead[],
    boundary: string[],
    gone?: { gone: boolean },
    invited?: TactInvites,
  ): Promise<string[]> {
    // The leading half's start: the terminal-absent check starts nothing 10 s past it.
    const begun = Date.now();
    const runs = readRuns(authDir);
    for (const r of reads) foldTape(r.realm, r.signals as Record<string, unknown>[], runs);
    const said: string[] = [];
    try {
      const owned: OpenOrder[] = [];
      const demands = await readDemands(base, token, boundary, boundary, undefined, owned, invited);
      if (!demands.complete) {
        said.push(
          w().leadIncomplete(demands.errors.map((e) => `${e.source}:${e.code}`).join(", ")),
        );
        return said;
      }
      // An order put between the open-orders read above and this one is absent from `owned`:
      // the run it marks stopping now waits for the next tact's read (review of №4050 [105]).
      const foreign = await foreignStops(authDir, base, token, runs);
      said.push(...foreign.said);
      said.push(...(await expireLaunches(runs, gone, undefined, undefined, held)));
      said.push(...settleStops(runs, owned, foreign.fresh));
      // A dsh run the tact just ended sleeps when its case stays open (#10995) — before any
      // write, so the tree cleanup below sees a dormant row, not an ended one.
      await dormantFromEnds(base, token, runs, boundary);
      const cursorOf = (realm: string): string | null =>
        reads.find((r) => r.realm === realm)?.cursor ?? null;
      said.push(
        ...(await quench(
          base,
          token,
          runs,
          (realm) => readTape(base, token, realm, cursorOf(realm)),
          gone,
        )),
      );
      syncClosed(runs, readRuns(authDir));
      said.push(...(await reapOwn(authDir, runs, gone, undefined, undefined, undefined, held)));
      said.push(...(await markAbsent(runs, gone, undefined, held, undefined, undefined, begun)));
      said.push(...(await closeEnded(runs, gone, undefined, held)));
      if (gone?.gone) return said;
      writeRuns(authDir, runs);
      await cleanupEndedTrees(authDir, runs);
      let launchers;
      try {
        launchers = await readLaunchers(mcpUrl, token);
      } catch (e) {
        said.push(w().leadNoLaunchers((e as Error).message));
        return said;
      }
      for (const r of launchers.refused)
        said.push(w().leadDescription(r.what, r.code, r.nodes?.join(", ")));
      const canon = realmCanon(base, token);
      said.push(
        ...(await raiseRows(
          authDir,
          demands.start,
          launchers,
          runs,
          canon,
          (row) => roleRefusal(base, token, row),
          gone,
        )),
      );
      // The dormant rows take their turn after the new calls: a word in the case wakes the
      // continuation, a closed case or a passed window ends the sleep (#10995).
      said.push(
        ...(await stepDormant(
          authDir,
          base,
          token,
          runs,
          launchers,
          gone,
          undefined,
          undefined,
          boundary,
        )),
      );
      writeRuns(authDir, runs);
      await cleanupEndedTrees(authDir, runs);
      return said;
    } finally {
      writeRuns(authDir, runs);
    }
  }
}
