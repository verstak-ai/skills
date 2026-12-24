// What the plugin says about the core and its installation, in both languages of the delivery
// (graph @nks/nks-dev, #6633). The core's own words come from the core; these stand around them.
import { NODE_MIN, PRODUCT, TITLE, type Lang } from "./door/index.ts";

const SETUP = `bb ${PRODUCT} setup`;
const LOGIN = `bb ${PRODUCT} login`;

export interface SetupWords {
  installed: string;
  stands: (version: string, path: string) => string;
  partial: string;
  person: string;
  refused: (why: string) => string;
  network: (why: string, itself: boolean) => string;
  noNode: (old: string | null, itself: boolean) => string;
  newer: string;
  ownPath: (path: string) => string;
  undo: (home: string) => string;
  next: string;
  plan: (tag: string) => string;
  noPlan: string;
  /** What a step of the plan puts, by its code. */
  part: Readonly<Record<string, string>>;
  status: {
    core: string;
    absent: string;
    removed: string;
    broken: (why: string) => string;
    unchecked: string;
    noNode: string;
    old: string;
    last: (when: string) => string;
    seats: (bound: number, listening: number) => string;
    login: string;
  };
  login: {
    noCore: string;
    open: (url: string) => string;
    device: (link: string, code: string) => string;
    noDevice: string;
    waits: string;
    done: (who: string) => string;
    already: (who: string) => string;
    failed: (why: string) => string;
  };
}

export const WORDS: Readonly<Record<Lang, SetupWords>> = {
  en: {
    installed: `${TITLE.en} is installed`,
    stands: (version, path) => `${TITLE.en} is already installed: ${version}, ${path}. It updates itself.`,
    partial: `${TITLE.en} is not installed whole. Fix what is named and finish it: ${SETUP}`,
    person: `${TITLE.en} is not installed: it needs you. After that repeat: ${SETUP}`,
    refused: (why) => `${TITLE.en} is not installed (${why}). The plugin will not repeat this itself. Repeat: ${SETUP}`,
    network: (why, itself) =>
      `The installation of ${TITLE.en} is not finished: ${why}. ${itself ? "The plugin will try again itself; at once" : "Repeat"}: ${SETUP}`,
    noNode: (old, itself) =>
      `${TITLE.en} is not installed: it needs Node ${NODE_MIN} or newer, ${old ? `this one is ${old}` : "and none was found here"}. Nothing was downloaded or changed. Install Node from https://nodejs.org/${itself ? " — the plugin then goes on itself; at once" : " and repeat"}: ${SETUP}`,
    newer: "The core is newer than this plugin, which does not understand a part of its answer. Here it is as it came:",
    ownPath: (path) =>
      `The setting bridgePath names a bridge file of your own: ${path}. The plugin installs the core only in its usual place. To go back to it: bb plugin config ${PRODUCT} unset bridgePath`,
    undo: (home) => `To remove everything it put here: node "${home}" uninstall. To remove the plugin itself: bb plugin remove ${PRODUCT}`,
    next: `To sign in: ${LOGIN}`,
    plan: (tag) => `The installation of ${TITLE.en} ${tag} will put here:`,
    noPlan: "This release cannot show its plan beforehand. The installation writes to:",
    part: {
      bridge: "the bridge",
      command: `the ${PRODUCT} command`,
      path: "the command's directory in PATH",
      opencode: "the OpenCode plugin, if OpenCode is here",
      setup: "instructions for the agent",
      roles: "subagent roles",
      skills: "skills",
      orchestra: "the refusal of the orchestrator",
    },
    status: {
      core: "Core",
      absent: `not installed — ${SETUP}`,
      removed: `taken off this machine; the plugin will not bring it back itself. To install it again: ${SETUP}`,
      broken: (why) => `does not run (${why}). To install it anew: ${SETUP}`,
      unchecked: "the file is there, and there is no fitting Node to try it with",
      noNode: `not found, ${NODE_MIN} or newer is needed — https://nodejs.org/`,
      old: `too old, ${NODE_MIN} or newer is needed — https://nodejs.org/`,
      last: (when) => `Installation by the plugin, ${when}`,
      seats: (bound, listening) => `Seats: ${bound} attached, ${listening} listening`,
      login: "Sign-in",
    },
    login: {
      noCore: `There is nothing to sign in with yet: the core of ${TITLE.en} is not on this machine or does not run. To install it: ${SETUP}`,
      open: (url) => `Open the link on the machine where BB runs:\n  ${url}`,
      device: (link, code) => `From a phone or another device: ${link}\n  code ${code}`,
      noDevice: "The core gave no code for another device: the link works on that machine only.",
      waits: `The sign-in waits for you. A notification comes when you are in; to check: ${LOGIN}`,
      done: (who) => `Signed in: ${who}`,
      already: (who) => `Already signed in: ${who}`,
      failed: (why) => `The sign-in failed: ${why}\nRepeat: ${LOGIN}`,
    },
  },
};
