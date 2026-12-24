import type { ExecSpec } from "./exec-spec.ts";
import type { BbSpec } from "./orchestra-bb.ts";
import type { ClonePolicy } from "./orchestra-clone.ts";
import type { DshSpec } from "./orchestra-dsh.ts";
import type { HeadlessSpec } from "./orchestra-headless-types.ts";

export type Adapter = "orca" | "bridge" | "bb";
/** The adapter each known harness is raised by; a harness of the other one is refused. */
export const HARNESS_ADAPTER: Record<string, Adapter> = {
  opencode: "orca",
  dsh: "bridge",
  pi: "bridge",
  claude: "bridge",
  codex: "bridge",
  agy: "bridge",
};

export interface HarnessOffer {
  models: string[];
  exec?: ExecSpec;
  /** The harness `dsh` of an adapter-bridge description: raised by the bridge itself (#10777). */
  dsh?: DshSpec;
  /** A headless harness of an adapter-bridge description — pi, claude (#12904). */
  headless?: HeadlessSpec;
  /** A thread harness raised through the local `bb` CLI under adapter "bb" (#13430, #13431). */
  bb?: BbSpec;
}
export interface Launcher {
  launcher: string;
  seq?: number;
  recordedAt?: string;
  /** Absent — legacy offers answer any machine; exec requires an explicit matching host. */
  host: string | null;
  /** "orca" — Orca raises opencode; "bridge" — bridge process; "bb" — local bb CLI (#13431). */
  adapter: Adapter;
  /** Optional shared `bb` CLI binary path for an adapter "bb" description (#13430). */
  bin?: string;
  limit: number;
  harnesses: Record<string, HarnessOffer>;
  checkouts: Record<string, string>;
  /** `<graph>#<role>` → the checkout that role is raised in, whatever its cover's role. */
  homes?: Record<string, string>;
  /** Other accounts whose calls are own too: handles without "@" and account ids, lower case. */
  callers: string[];
  clone: ClonePolicy | null;
  /** Written by the bridge itself (#14646): a call that names no launcher prefers the person's. */
  auto?: boolean;
}
/** A card of mind that speaks for this machine, valid or not (orchestra-cards.ts). */
export interface CardHere {
  /** null — the card does not say it readably. */
  adapter: Adapter | null;
  launcher: string;
}
export interface Launchers {
  /** Every card for this machine or for any, broken ones too. */
  here: CardHere[];
  /** mind held no more cards than were read. */
  whole: boolean;
  /** The key's account handle without "@", lower case; "" — the account has none (#11011). */
  account: string;
  /** The key's account id from the api's whoami; absent or "" — an older api. */
  accountId?: string;
  own: Map<string, Launcher>;
  elsewhere: Map<string, string>;
  /** nodes — the mind nodes a refusal is about (`#N`), when it names several: launcher_duplicate. */
  refused: { what: string; code: string; nodes?: string[] }[];
}
