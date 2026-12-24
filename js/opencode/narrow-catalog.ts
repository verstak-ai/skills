// A narrow mediator root and the plugin's one shared catalog (graph @nks/nks-dev, node
// #13267): the root's bridge lists only its own profile, so the catalog every session of
// the plugin shares would hide the graph read tools and the case tools from children too —
// while a child with its own satellite bridge is narrowed by the server alone (graph,case).
// A narrow landing merges one satellite listing under the root's own entries; a call by the
// root itself, or by a child with no satellite of its own, is judged by the root session's
// own profile and refused before any bridge — the shared catalog is never the authority.
import { GLOBAL_PREFIX, ORACLE_WORDS, tool } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import {
  isNarrowMediatorCaps,
  parseCapSet,
  resolveEffectiveCaps,
} from "../shared/mediator-lifecycle.ts";
import { resolveSessionCapabilities } from "../shared/session-caps.ts";
import { listReplaces, listTools } from "./bridge-io.ts";
import { STAND_TOOL } from "./satellite.ts";
import type { Slot } from "./slot.ts";

/* eslint-disable @typescript-eslint/no-explicit-any -- the process registry carries catalog lists */

/** The graph's read tools a satellite's set carries (#12111); a narrow profile hides them. */
const READ_TOOLS = ["look", "orient", "search", "semantic_search", "history"].map(tool);
const CASE_TOOLS = [tool("case"), tool("channel")];
const SETTINGS_TOOLS = [tool("realm"), tool("org"), tool("admin"), tool("me")];
/** What a narrow landing takes from the satellite listing: the graph reads and the case pair. */
const SATELLITE_SET = new Set([...READ_TOOLS, ...CASE_TOOLS]);

const nameOf = (t: unknown): string => String((t as { name?: unknown } | null)?.name ?? "");

/** A landing narrow enough to need the satellite's set: an oracle profile without the graph reads. */
export function narrowLanding(list: readonly unknown[]): boolean {
  const names = new Set(list.map(nameOf));
  return names.has(tool("oracle")) && READ_TOOLS.some((n) => !names.has(n));
}

/**
 * Derive a root bridge's live capability profile from its own raw `tools/list` (before satellite
 * merge): `"raw"` when classic or 402-unlocked direct tools are exposed, else the narrowed set.
 */
export function profileFromListed(list: readonly unknown[]): string {
  const names = new Set(list.map(nameOf));
  const hasOracle = names.has(tool("oracle"));
  const hasCollab = names.has(tool("collab"));
  const hasGraph = READ_TOOLS.some((n) => names.has(n));
  const hasCase = CASE_TOOLS.some((n) => names.has(n));
  const hasSettings = SETTINGS_TOOLS.some((n) => names.has(n));
  if (!hasOracle && !hasCollab) return "raw";
  if (hasOracle && hasGraph && hasCase) return "raw";
  const caps: string[] = [];
  if (hasOracle) caps.push("oracle");
  if (hasCollab) caps.push("collab");
  if (hasGraph) caps.push("graph");
  if (hasCase) caps.push("case");
  if (hasSettings) caps.push("settings");
  return caps.length ? caps.join(",") : "raw";
}

/** The satellite listing under the root's own: the root's entries win on a name clash. */
export function underRoot(root: readonly unknown[], satellite: readonly unknown[]): unknown[] {
  const names = new Set(root.map(nameOf));
  return [
    ...root,
    ...satellite.filter((t) => {
      const name = nameOf(t);
      return SATELLITE_SET.has(name) && !names.has(name);
    }),
  ];
}

/**
 * One landing's satellite phase (relist.ts): the listing the caller's bridge raised, with
 * the list it merges under the root's own. null — no listing (failed, stuck or none): the
 * narrow list stays as it landed, and the grant's last known set stays as it was.
 */
export async function satellitePhase(
  list: unknown[],
  satellite: () => Promise<readonly unknown[] | null>,
): Promise<{ listing: readonly unknown[]; full: unknown[] } | null> {
  if (!narrowLanding(list)) return null;
  const listing = await satellite().catch(() => null);
  return listing ? { listing, full: underRoot(list, listing) } : null;
}

/** The grants' last known satellite sets (#13267), as the catalog doors: a process registry. */
interface KnownSatellite {
  /** The asked_at of the listing that produced the set; 0 — a seed from the cached catalog. */
  at: number;
  tools: readonly unknown[];
}
const knownOf = (): Map<string, KnownSatellite> =>
  ((globalThis as any)[`${GLOBAL_PREFIX}SatelliteKnown`] ??= new Map());

/** The grant's last merged-in satellite tools: a narrow root's immediate publish carries them. */
export function knownSatellite(grant: string): readonly unknown[] {
  return knownOf().get(grant)?.tools ?? [];
}

/**
 * Remember a satellite listing — or a merged list, the satellite-set tools of either — as
 * the grant's last known set, by the catalog's own ordering rule (bridge-io.ts
 * `listReplaces`, #13267): a listing whose asked_at replaces the one the set carries wins —
 * equal asked_at, the later-arriving answer; strictly older is dropped, so a late answer
 * does not roll the set back. `at` 0 — the cached catalog's seed — never outranks a live
 * listing.
 */
export function rememberSatellite(grant: string, listing: readonly unknown[], at: number): void {
  const known = knownOf().get(grant);
  if (known && !listReplaces(at, known.at)) return;
  knownOf().set(grant, { at, tools: listing.filter((t) => SATELLITE_SET.has(nameOf(t))) });
}

/** How long a landing waits for the satellite listing's bridge: a slow or stuck answer leaves the catalog narrow for that landing, never empty or hanging. */
const SAT_LIST_MS = 15_000;

/**
 * The satellite listing of a narrow landing (#13267): one bridge raised with the satellite
 * args lists the graph,case set and goes down with the answer. The slot is marked a child,
 * so a stray list_changed of its own never relists the catalog by it (relist.ts catalogSlot).
 */
export function satelliteLister(doors: {
  spawn: (args: string[]) => Slot;
  ready: (slot: Slot) => Promise<void>;
  stopped: () => boolean;
}): () => Promise<unknown[] | null> {
  return function satelliteList(): Promise<unknown[] | null> {
    if (doors.stopped()) return Promise.resolve(null);
    const slot = doors.spawn(["--satellite"]);
    slot.child = true;
    const listing = (async () => {
      await doors.ready(slot);
      return await listTools(slot.bridge);
    })();
    let fire = (): void => {};
    const cap = new Promise<null>((r) => (fire = () => r(null)));
    const timer = setTimeout(fire, SAT_LIST_MS);
    timer.unref?.();
    return Promise.race([listing, cap])
      .catch(() => null)
      .finally(() => {
        clearTimeout(timer);
        slot.ownStop = true;
        slot.bridge.stop();
      });
  };
}

/** Whether a session profile allows a tool — the plugin's mirror of the bridge's own rule. */
export function profileAllows(name: string, caps: Set<string>): boolean {
  if (name === STAND_TOOL) return true;
  if (name === tool("oracle")) return caps.has("oracle");
  if (name === tool("collab")) return caps.has("collab") || caps.has("secretary");
  if (CASE_TOOLS.includes(name)) return caps.has("case");
  if (SETTINGS_TOOLS.includes(name))
    return (
      caps.has("settings") || (caps.has("graph") && (name === tool("realm") || name === tool("me")))
    );
  return caps.has("graph");
}

/** The profile's own tools, the summary form of the bridge's refusal (bridge/narrow.ts). */
function shownTools(caps: Set<string>): string {
  const shown = [STAND_TOOL];
  if (caps.has("oracle")) shown.push(tool("oracle"));
  if (caps.has("collab") || caps.has("secretary")) shown.push(tool("collab"));
  if (caps.has("case")) shown.push(...CASE_TOOLS);
  if (caps.has("settings")) shown.push(...SETTINGS_TOOLS);
  return shown.sort().join(", ");
}

/**
 * The refusal for a call outside the calling root's own profile (#13267) — the wording the
 * bridge gives such a call (outsideSetRefusal). null — the profile allows the tool, or no
 * narrow profile stands.
 */
export function outsideProfile(name: string, profile: string | undefined): string | null {
  if (!profile || !isNarrowMediatorCaps(profile)) return null;
  const caps = parseCapSet(profile);
  return profileAllows(name, caps)
    ? null
    : words(ORACLE_WORDS).outsideCapability(name, profile, shownTools(caps));
}

/**
 * The refusal that judges a call by the root session's own profile: prefers the root bridge's
 * live listed profile (synced on flow_mode hot-reload) over a stale disk latch, and never locks
 * out raw tools when the published catalog carries no mediators at all.
 * Before refusing by that profile it is refreshed once from the bridge (relist.ts `reprofiled`,
 * #14618). `dir` — the root's directory, as the oracle guard finds it (oracle-guard.ts).
 */
export async function rootProfileRefusal(
  name: string,
  root: string,
  dir: () => Promise<string | null>,
  auth: string,
  live: {
    profile: () => string | undefined;
    listed: readonly unknown[];
    refresh: () => Promise<void>;
  },
): Promise<string | null> {
  const names = new Set(live.listed.map(nameOf));
  if (!names.has(tool("oracle")) && !names.has(tool("collab"))) return null;
  const byProfile = (profile: string): string | null =>
    outsideProfile(name, profile === "raw" ? undefined : profile);
  const listed = live.profile();
  if (listed !== undefined) {
    if (!byProfile(listed)) return null;
    await live.refresh(); // or the ordinary relist lands meanwhile: judged anew either way
    return byProfile(live.profile() ?? listed);
  }
  const d = await dir();
  const profile = resolveSessionCapabilities(
    root,
    () => (d ? resolveEffectiveCaps(undefined, d, auth) : undefined),
    auth,
  );
  return outsideProfile(name, profile);
}
