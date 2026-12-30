// The "tools" half from outside (tools.ts) — what plugin.ts calls it by, and its empty
// form: no bridge found or the half did not come up, and the plugin loads on.
/* eslint-disable @typescript-eslint/no-explicit-any -- SDK events without a schema */
import { ROOT_SEAT } from "../delivery/index.ts";
import type { Bridge } from "../shared/bridge-client.ts";
import { words } from "../shared/lang.ts";
import type { Hold } from "./archive.ts";
import type { EndEvent } from "./putdown.ts";
import type { Home, LostEntry } from "./records.ts";
import type { Seating } from "./rootseat-by.ts";
import type { RulesDoor } from "./rulesbridge.ts";
import type { Slot } from "./slot.ts";

/** The order's stop of a session: the word it was refused with, or null (cuts.ts). */
export type Halted = (session: string | null, signal?: AbortSignal) => Promise<string | null>;
/** The pair onto a taking call; a word instead of the call when the session's held seat
 * already claimed that pair (spawned-for.ts, №4050 [55]). */
export type SpawnBasis = (
  session: string,
  name: string,
  args: Record<string, unknown>,
  /** Read when the pair is judged: a seat may be lost while the graph's rN is asked. */
  holding: () => boolean,
  /** The graph's rN by the call's own bridge; unknown — the name as given. */
  short: (realm: string) => Promise<string>,
  useCollab?: boolean,
) => Promise<string | undefined>;

/** The first list answered with graph tools, answered without any, or never (no bridge, stopped). */
export type Listed = "graph" | "toolless" | "none";

export interface ToolsHalf {
  /** The session died (deleted; archived — `session_closed`, #11476) — its bridge released with its standing. */
  forget(session: string, event?: EndEvent): void;
  /** What an archived session's calls may do, set before anything was seated (archive.ts, #11476, #11657). */
  archived(session: string, how: Hold): void;
  /** A service event: a lead subagent's turn, text, deletion (leads.ts, #6625). */
  onEvent(ev: any): void;
  /** A session's first prompt — the launch line with a case runs before the model's turn (launch.ts). */
  launch(session: string, text: string): Promise<string | null>;
  /** A root's seat by its project's cover — its own from disk, else a stand on the role (rootseat.ts). */
  seatRoot(
    session: string,
    realm: string,
    karta: string,
    cancelled: () => boolean,
  ): Promise<Seating>;
  cancelSeat(session: string): void;
  /** The session's bridge came up as a satellite: its MCP session has graph,case (#12111). */
  satellite(session: string): boolean;
  releaseSeat(session: string): Promise<void>;
  finishSeat(session: string): void;
  /** The stop; held seats that went into a marker — upward (twins.ts). */
  stop(): void | Promise<void | LostEntry[]>;
  bridgeOf(session: string): Bridge | null; // the holding slot's bridge — for session usage (usage.ts)
  /** The bridge that gives the session its rules, with a seat or without one (rulesbridge.ts). */
  rulesBridge: RulesDoor;
  /** The seat name of a live lead subagent; not a lead — null (notice.ts). */
  leadOf(session: string): string | null;
  /** A lead subagent ended or ending: nothing goes into its session (#7505, channel.ts). */
  ended(session: string): boolean;
  /** The launcher's seat name of a live lead subagent; otherwise null (channel.ts). */
  launcherOf(session: string): string | null;
  /** Sessions with a held seat — root, lead satellite; roots first (keepalive.ts). */
  holders(): string[];
  /** The session has a bridge of this instance — it is in its directory (keepalive.ts). */
  owns(session: string): boolean;
  /** A root's slot holding a seat in this instance; none — null (twins.ts). */
  held(root: string): Slot | null;
  /** Take this location's marker now — a child moved here (adopt.ts, #6695). */
  adopt(): void;
  /** The session moved to location to (event session.moved). */
  moved(session: string, to: Home | null): void;
  /** Child sessions whose own bridge holds a seat in this instance. */
  children(): string[];
  /** An ancestor of the child was stopped: its seat goes down as by its own 4001 (#7440, #6625). */
  halt(child: string): void;
  /** Whether the listed tool surface carries collab without raw case (#13185). */
  collabOnly(): boolean;
  /** The root session's live bridge-listed capability profile, if known ("raw" or caps). */
  profileOf(session: string): string | undefined;
  /** The plugin's own bridge's first tool list: with graph tools, without them, none (#11646). */
  listed: Promise<Listed>;
}

export const idleHalf = (): ToolsHalf => ({
  forget() {},
  archived() {},
  onEvent() {},
  launch: async () => null,
  seatRoot: async () => ({ error: words(ROOT_SEAT).noBridge() }),
  cancelSeat() {},
  satellite: () => false,
  releaseSeat: async () => {},
  finishSeat() {},
  stop() {},
  bridgeOf: () => null,
  rulesBridge: async () => null,
  leadOf: () => null,
  ended: () => false,
  launcherOf: () => null,
  holders: () => [],
  owns: () => false,
  held: () => null,
  adopt() {},
  moved() {},
  children: () => [],
  halt() {},
  collabOnly: () => false,
  profileOf: () => undefined,
  listed: Promise.resolve("none"),
});

/* eslint-enable @typescript-eslint/no-explicit-any */
