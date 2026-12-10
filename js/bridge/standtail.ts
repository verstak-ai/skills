// The stand answer's closing lines: lag notice, standards, reality/cover migration, and mind rules (#9817).
// A satellite without settings tools (#12111) resolves the account handle from its own seat address.
import { COVER, COVER_MIGRATE, MIND_SLICE } from "../delivery/index.ts";
import { findBindingUpward } from "../shared/binding.ts";
import { consumeCoverMigrationNotice } from "../shared/folderreg.ts";
import { words } from "../shared/lang.ts";
import { mindSlice, type MindSliceOptions, resolveMindListedRealm } from "../shared/mindslice.ts";
import { forgetRealityMigrateCache, realityMigrationSlice } from "../shared/realitymigrate.ts";
import { repoRoot } from "../shared/reposigns.ts";
import { scoped, sessionCwd } from "../shared/scope.ts";
import { forgetStandardsCache, standardsSlice } from "../shared/standardslice.ts";
import { callTool } from "./call.ts";
import { hasSettings } from "./capabilities.ts";
import { CFG } from "./config.ts";
import { awaitHello } from "./hold.ts";
import { H, holderGeneration } from "./holdstate.ts";
import { apiRealmList } from "./realmapi.ts";
import { canonRealm, sameRealm } from "./realms.ts";
import { automaticSeat } from "./seatorigin.ts";
import { log } from "./streams.ts";
import { state } from "./transport.ts";
import { readLatest, staleNotice } from "./update.ts";

const HELLO_MS = 4000;

/** The account's handle from this seat's own address; a seat without one — null. */
async function ownHandle(): Promise<string | null> {
  const of = (address: string): string | null => /^@([A-Za-z0-9_.-]+):/.exec(address)?.[1] ?? null;
  if (H.door?.address) return of(H.door.address);
  const name = state.standing?.name ?? "";
  const hello = (await awaitHello(HELLO_MS)) as { standings?: { standing?: unknown }[] } | null;
  const named = (hello?.standings ?? [])
    .map((s) => (typeof s.standing === "string" ? s.standing : ""))
    .find((a) => a === name || a.endsWith(`:${name}`));
  return of(H.door?.address ?? named ?? "");
}

type Read = (options: MindSliceOptions) => Promise<string>;

async function satelliteRules(read: Read): Promise<string[]> {
  const handle = await ownHandle();
  if (!handle) {
    log("the satellite's seat address has no handle — the human's rules are not read for it");
    return [];
  }
  const list = async () => {
    const api = await apiRealmList();
    if (!("text" in api)) return null;
    return {
      text: api.text,
      structured: { action: "list", realms: api.refs.map((ref) => ({ ref })) },
    };
  };
  return [await read({ handle, list })];
}

/** The holder generation the rules were last given on (#12076): a repeat stand there reads none. */
const given = scoped(() => ({
  gen: null as string | null,
  standardsGen: null as string | null,
  standardsRealms: new Set<string>(),
  realityHolons: new Set<string>(),
}));

/** A restored context (context_restored, #12081): the next stand reads the rules whole again. */
export const forgetGiven = (): void => {
  given.gen = null;
  given.standardsGen = null;
  given.standardsRealms.clear();
  given.realityHolons.clear();
  forgetStandardsCache();
  forgetRealityMigrateCache();
};

/**
 * The human's rules for a stand answer. On the holder generation they were already given in, a
 * second stand (another graph, the same hold) gets one line and no read; after a restored context
 * the next stand reads them whole — each compaction in a row clears the mark again.
 * The mark is set only once the rules were read on that same generation; a failed read is said
 * and leaves no mark — the next stand reads again.
 */
async function mindLines(): Promise<string[]> {
  const W = words(MIND_SLICE);
  const gen = holderGeneration();
  if (gen && given.gen === gen) return [W.repeated()];
  let ok = true;
  const read: Read = (options) =>
    mindSlice(callTool, { ...options, onUnread: () => void (ok = false) });
  const lines = hasSettings() ? [await read({})] : await satelliteRules(read);
  if (ok && gen && lines.length && holderGeneration() === gen) given.gen = gen;
  return lines;
}

export async function standTail(stood: boolean, realm = ""): Promise<string[]> {
  const stale = staleNotice(readLatest(CFG.authDir), CFG.authDir);
  const read = stood && !automaticSeat();
  const cwd = sessionCwd();
  const bound = cwd ? findBindingUpward(cwd, { ...COVER, noMigrate: true }, CFG.authDir) : null;
  const gen = holderGeneration();
  if (gen !== given.standardsGen) {
    given.standardsGen = gen;
    given.standardsRealms.clear();
    given.realityHolons.clear();
  }
  const rKey = canonRealm(realm) || realm;
  let standards: string | null = null;
  if (read && realm && bound?.data.graph && !given.standardsRealms.has(rKey)) {
    standards = await standardsSlice(callTool, realm);
    if (gen && holderGeneration() === gen) given.standardsRealms.add(rKey);
  }
  const minds = read ? await mindLines() : [];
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
      if (!given.realityHolons.has(realityKey)) {
        const top = cwd ? repoRoot(cwd) : null;
        realityMigrate = await realityMigrationSlice(callTool, {
          realm,
          holon: boundHolon,
          role: boundRole,
          dirs: [bound.dir, ...(top && top !== bound.dir ? [top] : [])],
        });
        if (gen && holderGeneration() === gen) given.realityHolons.add(realityKey);
      }
    }
  }
  return [
    ...(stale ? [stale] : []),
    ...(coverMigrate ? [coverMigrate] : []),
    ...(standards ? [standards] : []),
    ...(realityMigrate ? [realityMigrate] : []),
    ...minds,
  ];
}
