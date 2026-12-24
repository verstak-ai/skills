// The installed skill set behind the bridge (SKILL_CATCHUP), said on a seat-taking and a return:
// the flat set of ours is caught up by the bridge itself, whatever the harness and however small
// the lag (graph @nks/nks-dev, nodes #10122, #14570); a plugin's or a package's set is the
// harness channel's, and only its command is named.
import type { Lang } from "../lang.ts";

type Reason = "plugin" | "ownership" | "manual";
/** The lists of names come as a ready JSON string, an empty list as an empty string. */
export interface SkillCatchupWords {
  notice: (
    root: string,
    source: string,
    installed: string,
    target: string,
    reason: Reason,
    command: string,
  ) => string;
  failed: (
    root: string,
    installed: string,
    target: string,
    error: string,
    command: string,
  ) => string;
  /** The names needed are held by skills of another set; nothing was written. */
  foreign: (root: string, installed: string, target: string, names: string) => string;
  /**
   * reread — a text the agent reads changed; edited — changed by the human and left. installed
   * equals target — the former number was lost together with the interrupted laying.
   */
  updated: (
    root: string,
    installed: string,
    target: string,
    stamp: string,
    reread: boolean,
    removed: string,
    edited: string,
  ) => string;
}

const WHY: Readonly<Record<Reason, string>> = {
  plugin: "the harness delivers its plugin itself",
  ownership: "that this delivery owns the set is not proven",
  // The core passes this one code for every own set it leaves alone: updates disabled, a dev
  // build, another server — so the word names the conditions, not one.
  manual:
    "the bridge lays its own flat set itself only from a release build, with updates not disabled, against the production server — one of these does not hold here",
};

export const SKILL_CATCHUP: Readonly<Record<Lang, SkillCatchupWords>> = {
  en: {
    notice: (root, source, installed, target, reason, command) =>
      `SKILLS BEHIND: ${JSON.stringify(root)} (${JSON.stringify(source)}) v${installed} < bridge v${target}; ${WHY[reason]}; not updated. ` +
      `Next command: ${command}. After the update reread the verstak skill and the role's methods: a set on disk is not a loaded context.`,
    failed: (root, installed, target, error, command) =>
      `SKILLS BEHIND: ${JSON.stringify(root)} v${installed} < bridge v${target}; ${JSON.stringify(error)}; not updated. ` +
      `Every skill on the disk is whole; the bridge tries again at the next seat-taking. Next command: ${command}.`,
    foreign: (root, installed, target, names) =>
      `SKILLS BEHIND: ${JSON.stringify(root)} v${installed} < bridge v${target}; not updated, nothing was written: directories this delivery did not lay hold the names ${names}. ` +
      `Tell the user: whether to rename or remove them is theirs to decide; the bridge tries again at the next seat-taking.`,
    updated: (root, installed, target, stamp, reread, removed, edited) =>
      `SKILLS UPDATED: ${JSON.stringify(root)} ${installed === target ? `the interrupted laying of v${target} is finished` : `v${installed} → v${target}`}, stamp ${stamp}; ` +
      `${reread ? "reread the verstak skill and the role's methods now: a set on disk is not a loaded context." : "their texts did not change, no rereading is needed."}` +
      `${removed ? ` Retired names removed: ${removed}.` : ""}` +
      `${edited ? ` Changed on this machine and left as they are: ${edited}.` : ""}`,
  },
};
