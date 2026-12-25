// The stand answer's closing lines: lag notice, the cover's migration, the REALITY.md errand and the
// rules of the start (stagestart.ts, graph @nks/nks-dev, #9817, #14597).
import { COVER, COVER_MIGRATE } from "../delivery/index.ts";
import { findBindingUpward } from "../shared/binding.ts";
import { consumeCoverMigrationNotice } from "../shared/folderreg.ts";
import { words } from "../shared/lang.ts";
import { type MindCall, resolveMindListedRealm } from "../shared/mindslice.ts";
import { forgetRealityMigrateCache, realityMigrationSlice } from "../shared/realitymigrate.ts";
import { repoRoot } from "../shared/reposigns.ts";
import { scoped, sessionCwd } from "../shared/scope.ts";
import { retryingReads } from "../shared/transient.ts";
import { callTool as rawCallTool } from "./call.ts";
import { isNarrowOracle } from "./capabilities.ts";
import { CFG } from "./config.ts";
import { ledKey } from "./hold.ts";
import { holderGeneration } from "./holdstate.ts";
import { isOrchestraLaunch } from "./orchestra-launch.ts";
import { canonRealm, sameRealm } from "./realms.ts";
import { automaticSeat } from "./seatorigin.ts";
import { forgetStages } from "./stagecount.ts";
import { startLines } from "./stagestart.ts";
import { state } from "./transport.ts";
import { readLatest, staleNotice } from "./update.ts";

/** Late-bound: call.ts sits in an import cycle and is not yet defined while this module loads. */
const callTool: MindCall = retryingReads((name, args) => rawCallTool(name, args));

/** The holons whose REALITY.md errand was said on this holder generation. */
const given = scoped(() => ({ gen: null as string | null, realityHolons: new Set<string>() }));

/** A restored context (context_restored, #12081): the rules come whole again. */
export const forgetGiven = (): void => {
  given.gen = null;
  given.realityHolons.clear();
  forgetRealityMigrateCache();
  forgetStages();
};

export async function standTail(stood: boolean, realm = ""): Promise<string[]> {
  const stale = staleNotice(readLatest(CFG.authDir), CFG.authDir);
  const read = stood && !automaticSeat();
  const cwd = sessionCwd();
  const bound = cwd ? findBindingUpward(cwd, { ...COVER, noMigrate: true }, CFG.authDir) : null;
  const gen = holderGeneration();
  if (read && gen !== given.gen) {
    given.gen = gen;
    given.realityHolons.clear();
  }
  const rKey = resolveMindListedRealm(canonRealm(realm) || realm);
  let realityMigrate: string | null = null;
  let coverMigrate: string | null = null;
  const heldRole = String(state.standing?.karta ?? "").replace(/^#/, "");
  const boundHolon = bound?.data.holon?.replace(/^#/, "");
  const boundRole = bound?.data.agent_role?.replace(/^#/, "");
  const realityKey = `${rKey}#${boundHolon ?? ""}`;
  if (
    read &&
    realm &&
    bound &&
    bound.data.graph &&
    boundHolon &&
    boundRole &&
    heldRole === boundRole
  ) {
    const boundRealm = resolveMindListedRealm(canonRealm(bound.data.graph));
    if (sameRealm(rKey, boundRealm)) {
      const mig = consumeCoverMigrationNotice(bound.dir, CFG.authDir);
      if (mig && COVER.bindingFile) {
        coverMigrate = words(COVER_MIGRATE).notice(
          COVER.bindingFile,
          COVER.file,
          mig.dropped.join(", "),
        );
      }
      if (!CFG.satellite && !isOrchestraLaunch(ledKey()) && !given.realityHolons.has(realityKey)) {
        const top = cwd ? repoRoot(cwd) : null;
        realityMigrate = await realityMigrationSlice(callTool, {
          realm,
          holon: boundHolon,
          role: boundRole,
          dirs: [bound.dir, ...(top && top !== bound.dir ? [top] : [])],
          narrow: isNarrowOracle(),
        });
        if (gen && holderGeneration() === gen) given.realityHolons.add(realityKey);
      }
    }
  }
  return [
    ...(stale ? [stale] : []),
    ...(coverMigrate ? [coverMigrate] : []),
    ...(realityMigrate ? [realityMigrate] : []),
    ...(read ? await startLines() : []),
  ];
}
