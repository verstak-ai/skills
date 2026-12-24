// Words of the skills subcommand and of the skills step in update (graph @nks/nks-dev, node
// #14570); the core hands the lists of names and paths as ready strings.
import type { Lang } from "../lang.ts";

/** Lists of names and paths come as a ready string through ", ". */
export interface SkillsWords {
  usage: () => string;
  /** written is empty — this run had no replacements left: a removal, the end of an interrupted laying. */
  laid: (root: string, version: string, written: string) => string;
  current: (root: string, version: string) => string;
  /** A set newer than the release that was asked for stands. */
  newer: (root: string, installed: string, version: string) => string;
  removed: (names: string) => string;
  nothingOurs: (root: string) => string;
  adopted: (n: number) => string;
  edited: (names: string) => string;
  /** A skill the human changed did not return to its place after a break. */
  stranded: (path: string, from: string) => string;
  foreign: (names: string) => string;
  failed: (error: string) => string;
  /** update: the delivery's flat set is absent — nobody asked to lay it. */
  notInstalled: (command: string) => string;
  newSession: () => string;
  status: (root: string, version: string, n: number) => string;
  unfinished: () => string;
  missing: (names: string) => string;
  links: (paths: string) => string;
  /** The earlier installer's set, not yet taken into the record. */
  legacy: (n: number, command: string) => string;
}

export const SKILLS: Readonly<Record<Lang, SkillsWords>> = {
  en: {
    usage: () => "skills <install|status|remove> [--json]",
    laid: (root, version, written) =>
      `skills: release v${version} laid into ${root}${written && ` — ${written}`}`,
    current: (root, version) =>
      `skills: ${root} — release v${version} already stands, nothing to change`,
    newer: (root, installed, version) =>
      `skills: ${root} — v${installed} stands, newer than the release v${version}; left alone`,
    removed: (names) => `skills: removed — ${names}`,
    nothingOurs: (root) => `skills: ${root} holds no skills laid by this delivery`,
    adopted: (n) => `skills: taken over from the earlier installer — ${n}`,
    edited: (names) =>
      `skills: changed on this machine, left as they are — ${names}. To return to the release's text, remove the skill's directory and repeat the command`,
    stranded: (path, from) =>
      `skills: your changed copy did not return to its place after a break — ${from} is taken or cannot be reached. It is whole: ${path}. Put it back yourself, or delete it if you do not need it`,
    foreign: (names) =>
      `skills: not installed, nothing was written — directories this delivery did not lay hold the names: ${names}. Rename or remove them and repeat`,
    failed: (error) =>
      `skills: failed — ${error}. Every skill on the disk is whole; repeat the same command`,
    notInstalled: (command) =>
      `skills: no flat set of this delivery on the machine; if one is needed (OpenCode, Antigravity, dsh, Cursor) — ${command}`,
    newSession: () => "A new harness session sees the new skills.",
    status: (root, version, n) => `skills: ${root} — v${version || "?"}, ${n} laid`,
    unfinished: () => "skills: the last laying broke off — repeat skills install",
    missing: (names) => `skills: directories not in place — ${names}`,
    links: (paths) => `skills: harness directories with links or copies — ${paths}`,
    legacy: (n, command) =>
      `skills: ${n} stand from the earlier installer; ${command} takes them over`,
  },
};
