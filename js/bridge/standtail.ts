// The stand answer's closing lines: lag notice, standards, reality/cover migration, and mind rules (#9817).
// A satellite without settings tools (#12111) resolves the account handle from its own seat address.
// A narrow oracle session gets the same rules once with its first oracle answer (#13150).
import { COVER, COVER_MIGRATE, MIND_SLICE } from "../delivery/index.ts";
import { findBindingUpward } from "../shared/binding.ts";
import { consumeCoverMigrationNotice } from "../shared/folderreg.ts";
import { forgetHolonSliceCache, holonSlice, holonSliceWhole } from "../shared/holonslice.ts";
import { words } from "../shared/lang.ts";
import {
  type MindCall,
  mindSlice,
  type MindSliceOptions,
  resolveMindListedRealm,
} from "../shared/mindslice.ts";
import { forgetRealityMigrateCache, realityMigrationSlice } from "../shared/realitymigrate.ts";
import { repoRoot } from "../shared/reposigns.ts";
import { scoped, sessionCwd } from "../shared/scope.ts";
import { forgetStandardsCache, standardsSlice } from "../shared/standardslice.ts";
import { retryingReads } from "../shared/transient.ts";
import { callTool as rawCallTool } from "./call.ts";
import { hasSettings, isNarrowOracle } from "./capabilities.ts";
import { CFG } from "./config.ts";
import { awaitHello, ledKey } from "./hold.ts";
import { H, holderGeneration } from "./holdstate.ts";
import { isOrchestraLaunch } from "./orchestra-launch.ts";
import { withFullCapMindCall } from "./ownmind.ts";
import { apiRealmList } from "./realmapi.ts";
import { canonRealm, sameRealm } from "./realms.ts";
import { automaticSeat } from "./seatorigin.ts";
import { log } from "./streams.ts";
import { state } from "./transport.ts";
import { readLatest, staleNotice } from "./update.ts";

const HELLO_MS = 4000;
/**
 * Every read of the tail survives a network reset by retrying (#13631): slices are reads only.
 * Late-bound: call.ts sits in an import cycle and is not yet defined while this module loads.
 */
const callTool: MindCall = retryingReads((name, args) => rawCallTool(name, args));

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
  /** The rules went with a narrow session's first oracle answer, before any stand (#13150). */
  byOracle: false,
  oracleTried: false,
  standardsGen: null as string | null,
  standardsRealms: new Set<string>(),
  /** Standards already delivered before a seat existed (oracleFirstTail or OpenCode startup, #13152). */
  standardsByOracle: new Set<string>(),
  realityHolons: new Set<string>(),
  /** Holons whose own rules and acceptance were given on this generation (#13631). */
  holonSlices: new Set<string>(),
  /** Holon slices delivered before a seat existed (oracleFirstTail or OpenCode startup). */
  holonByService: new Set<string>(),
}));

/** A restored context (context_restored, #12081): the next stand reads the rules whole again. */
export const forgetGiven = (): void => {
  given.gen = null;
  given.byOracle = false;
  given.oracleTried = false;
  given.standardsGen = null;
  given.standardsRealms.clear();
  given.standardsByOracle.clear();
  given.realityHolons.clear();
  given.holonSlices.clear();
  given.holonByService.clear();
  forgetStandardsCache();
  forgetHolonSliceCache();
  forgetRealityMigrateCache();
};

/** Mark mind rules already delivered by the OpenCode plugin's service slice read (#13152). */
export const noteServiceMindGiven = (): void => {
  given.byOracle = true;
  const gen = holderGeneration();
  if (gen) given.gen = gen;
};

/** Mark the repository holon's slice delivered by the OpenCode plugin's service read (#13631). */
export const noteServiceHolonGiven = (realm: string, holon: string): void => {
  const rKey = resolveMindListedRealm(canonRealm(realm) || realm);
  if (rKey) given.holonByService.add(`${rKey}#${holon.replace(/^#/, "")}`);
};

const hasSeenStandard = (set: Set<string>, realm: string): boolean => {
  for (const k of set) if (sameRealm(k, realm)) return true;
  return false;
};

/** Mark graph standards already delivered by the OpenCode plugin's service slice read (#13152). */
export const noteServiceStandardsGiven = (realm: string): void => {
  const rKey = resolveMindListedRealm(canonRealm(realm) || realm);
  if (rKey) given.standardsByOracle.add(rKey);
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
  if ((gen && given.gen === gen) || given.byOracle) return [W.repeated()];
  const { ok, lines } = await readRules();
  if (ok && gen && lines.length && holderGeneration() === gen) given.gen = gen;
  return lines;
}

/** Confirm own @handle/mind via a short-lived full MCP session when settings tools are hidden (#13152). */
async function readRules(): Promise<{ ok: boolean; rules: number; lines: string[] }> {
  let ok = true;
  let rules = 0;
  const narrow = isNarrowOracle();
  const makeRead =
    (call: MindCall = callTool): Read =>
    (options) =>
      mindSlice(call, {
        cacheKey: given,
        ...options,
        narrow,
        onUnread: () => void (ok = false),
        onRules: (n) => void (rules = n),
      });
  const lines = hasSettings()
    ? [await makeRead()({})]
    : CFG.satellite && state.standing
      ? await satelliteRules(makeRead())
      : [await withFullCapMindCall((call) => makeRead(retryingReads(call))({}), "stand-slice")];
  return { ok, rules, lines };
}

/**
 * A narrow oracle session's first oracle answer before any stand (#13150): the human's rules and
 * ways (and the bound graph's standards) once, under the same once-mark as the stand's tail —
 * the first design turn sees the human's blueprints. Tried once a session; a failed read or an
 * empty slice says nothing here and leaves the stand's mark unset — the next stand reads again.
 */
export async function oracleFirstTail(argCwd?: string): Promise<string[]> {
  if (!isNarrowOracle() || given.oracleTried) return [];
  given.oracleTried = true;
  const gen = holderGeneration();
  if ((gen && given.gen === gen) || given.byOracle) return [];
  const cwd = (typeof argCwd === "string" && argCwd.trim()) || sessionCwd();
  const bound = cwd ? findBindingUpward(cwd, { ...COVER, noMigrate: true }, CFG.authDir) : null;
  const { ok, rules, lines } = await readRules();
  const rawRealm = bound?.data.graph ?? "";
  const realm = resolveMindListedRealm(canonRealm(rawRealm) || rawRealm);
  let standards: string | null = null;
  if (
    realm &&
    !hasSeenStandard(given.standardsRealms, realm) &&
    !hasSeenStandard(given.standardsByOracle, realm)
  ) {
    standards = await standardsSlice(callTool, realm, { narrow: true });
    if (standards) given.standardsByOracle.add(realm);
  }
  // Only rules actually read ride the answer: a refusal or an absent mind stays silent here —
  // the oracle's answer is not the place for the slice's diagnostics; the stand says them.
  const holonKey = `${realm}#${bound?.data.holon?.replace(/^#/, "") ?? ""}`;
  const holon =
    realm &&
    bound?.data.holon &&
    !given.holonSlices.has(holonKey) &&
    !given.holonByService.has(holonKey)
      ? await holonSlice(callTool, { realm, holon: bound.data.holon, narrow: true })
      : null;
  if (holon) given.holonByService.add(holonKey);
  const shared = [...(holon ? [holon] : []), ...(standards ? [standards] : [])];
  if (!ok || !rules) return shared;
  given.byOracle = true;
  if (gen) given.gen = gen;
  return [...shared, ...lines];
}

export async function standTail(stood: boolean, realm = ""): Promise<string[]> {
  const stale = staleNotice(readLatest(CFG.authDir), CFG.authDir);
  const read = stood && !automaticSeat();
  const cwd = sessionCwd();
  const bound = cwd ? findBindingUpward(cwd, { ...COVER, noMigrate: true }, CFG.authDir) : null;
  const gen = holderGeneration();
  if (read && gen !== given.standardsGen) {
    given.standardsGen = gen;
    given.standardsRealms.clear();
    for (const k of given.standardsByOracle) given.standardsRealms.add(k);
    given.standardsByOracle.clear();
    given.realityHolons.clear();
    given.holonSlices.clear();
    for (const k of given.holonByService) given.holonSlices.add(k);
    given.holonByService.clear();
  }
  const rKey = resolveMindListedRealm(canonRealm(realm) || realm);
  let standards: string | null = null;
  if (
    read &&
    rKey &&
    bound?.data.graph &&
    !hasSeenStandard(given.standardsRealms, rKey) &&
    !hasSeenStandard(given.standardsByOracle, rKey)
  ) {
    standards = await standardsSlice(callTool, rKey, { narrow: isNarrowOracle() });
    if (gen && holderGeneration() === gen) given.standardsRealms.add(rKey);
  }
  const minds = read ? await mindLines() : [];
  let realityMigrate: string | null = null;
  let coverMigrate: string | null = null;
  const heldRole = String(state.standing?.karta ?? "").replace(/^#/, "");
  const boundHolon = bound?.data.holon?.replace(/^#/, "");
  const boundRole = bound?.data.agent_role?.replace(/^#/, "");
  const realityKey = `${rKey}#${boundHolon ?? ""}`;
  let holonRules: string | null = null;
  if (
    read &&
    bound?.data.graph &&
    boundHolon &&
    !given.holonSlices.has(realityKey) &&
    !given.holonByService.has(realityKey)
  ) {
    const boundRealm = resolveMindListedRealm(canonRealm(bound.data.graph));
    if (sameRealm(rKey, boundRealm)) {
      const of = { realm, holon: boundHolon, narrow: isNarrowOracle() };
      holonRules = await holonSlice(callTool, of);
      if (holonRules && holonSliceWhole(of) && gen && holderGeneration() === gen)
        given.holonSlices.add(realityKey);
    }
  }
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
    ...(holonRules ? [holonRules] : []),
    ...(standards ? [standards] : []),
    ...(realityMigrate ? [realityMigrate] : []),
    ...minds,
  ];
}
