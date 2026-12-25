// Words of install and uninstall (graph @nks/nks-dev, node #14570). Every refusal answers three
// questions: what did not come off, what is whole all the same, what to do. The codes are the
// contract with the doors (the BB plugin among them): a word may change, a code may not.
import type { Lang } from "../lang.ts";
import { COMMAND } from "../product.ts";

/** A step of the installation and its outcome; `path` — where, `why` — the cause or the list. */
export type StepCode =
  | `bridge.${"laid" | "same"}`
  | `command.${"laid" | "same" | "foreign" | "failed"}`
  | `path.${"written" | "same" | "present" | "skipped" | "unknown" | "torn" | "edited" | "failed"}`
  | `opencode.${"laid" | "same" | "absent" | "package" | "link" | "edited" | "failed"}`
  | `setup.${"laid" | "same" | "link" | "edited" | "failed"}`
  | `roles.${"laid" | "same" | "edited" | "failed"}`
  | `skills.${"laid" | "same" | "edited" | "foreign" | "failed"}`
  | `orchestra.${"off" | "same" | "failed"}`
  | `auto.${"on" | "refused" | "failed"}`;

/** A refusal before the first write, or a failure of laying the bridge. */
export type RefusalCode =
  | "usage"
  | "node"
  | "dev_build"
  | "not_published"
  | "other_bytes"
  | "manifest"
  | "network"
  | "home_link"
  | "home_foreign"
  | "record"
  | "busy"
  | "write";

export interface Said {
  path: string;
  why: string;
}
export interface InstallWords {
  usage: () => string;
  uninstallUsage: () => string;
  title: (version: string) => string;
  /** --plan: places — the paths, one a line. */
  planned: (version: string, places: string) => string;
  step: (code: StepCode, said: Said) => string;
  refused: (code: RefusalCode, said: Said) => string;
  installed: (version: string) => string;
  /** A new window is needed: this terminal does not see the command yet; command — the path to it. */
  newTerminal: (command: string) => string;
  partial: () => string;
  /** Uninstall: what is removed, what is not ours or changed by the human and left, what did not come off. */
  removed: (path: string) => string;
  edited: (path: string) => string;
  notRemoved: (path: string, why: string) => string;
  daemonStopped: (pid: number) => string;
  /** left — something is left to the human and named above. */
  uninstalled: (purged: boolean, home: string, left: boolean) => string;
  /** again — the command to repeat; null — the bridge is gone already. */
  uninstallPartial: (again: string | null) => string;
  /** The entries this delivery did not lay and does not remove. */
  notOurs: () => string;
}

const again = "Repeat the same command.";
const whole = "Nothing on the machine has changed.";
const rest = "The rest is installed.";

const STEP: Readonly<Record<StepCode, (s: Said) => string>> = {
  "bridge.laid": (s) => `✓ bridge: ${s.path}`,
  "bridge.same": (s) => `= the bridge already stands: ${s.path}`,
  "command.laid": (s) => `✓ the ${COMMAND} command: ${s.path}`,
  "command.same": (s) => `= the ${COMMAND} command already stands: ${s.path}`,
  "command.foreign": (s) =>
    `! the ${COMMAND} command is not installed: ${s.path} is a file Verstak did not put there or you changed, it is left alone. ${rest} Remove or rename it and repeat the same command.`,
  "command.failed": (s) =>
    `! the ${COMMAND} command is not installed: ${s.path} — ${s.why}. ${rest} Check the rights to the directory and repeat the same command.`,
  "path.written": (s) => `✓ PATH: the command's directory is added — ${s.path}`,
  "path.same": (s) => `= PATH: the command's directory was added before — ${s.path}`,
  "path.present": (s) => `= PATH: ${s.path} is already seen`,
  "path.skipped": (s) => `– PATH is not changed, as asked. The line for your shell: ${s.why}`,
  "path.unknown": (s) =>
    `! PATH is not changed: the shell is not known (${s.path || "SHELL is empty"}). ${rest} Add this to its file yourself: ${s.why}`,
  "path.torn": (s) =>
    `! PATH is not changed: ${s.path} holds the beginning of Verstak's block without its end, the file is left alone. ${rest} Remove what is left of the block and repeat the same command.`,
  "path.edited": (s) =>
    `! PATH is not changed: you changed Verstak's block in ${s.path}, it is left alone. ${rest} Check that a new window sees the command; the line for PATH: ${s.why}`,
  "opencode.edited": (s) => `– you changed the OpenCode plugin, it is left as it is: ${s.path}`,
  "setup.edited": (s) =>
    `– you changed the instructions for the agent, they are left as they are: ${s.path}`,
  "roles.edited": (s) => `– you changed the role, it is left as it is: ${s.path}`,
  "path.failed": (s) =>
    `! PATH is not changed: ${s.path} — ${s.why}. ${rest} Add the command's directory to PATH yourself, or fix the cause and repeat the same command.`,
  "opencode.laid": (s) => `✓ OpenCode plugin: ${s.path}`,
  "opencode.same": (s) => `= the OpenCode plugin already stands: ${s.path}`,
  "opencode.absent": () => "– no OpenCode on this machine: its plugin is not needed",
  "opencode.package": (s) =>
    `– the OpenCode plugin is connected as a package (${s.path}): no second one is put beside it`,
  "opencode.link": (s) =>
    `– the OpenCode plugin ${s.path} is a link you made to another copy: left alone`,
  "opencode.failed": (s) =>
    `! the OpenCode plugin is not installed: ${s.why}. ${rest} ${again} (${s.path})`,
  "setup.laid": (s) => `✓ instructions for the agent: ${s.path}`,
  "setup.same": (s) => `= the instructions for the agent already stand: ${s.path}`,
  "setup.link": (s) => `– ${s.path} is a link you made: left alone`,
  "setup.failed": (s) =>
    `! the instructions for the agent are not installed: ${s.why}. ${rest} ${again} (${s.path})`,
  "roles.laid": (s) => `✓ subagent roles: ${s.path}`,
  "roles.same": (s) => `= the subagent roles already stand: ${s.path}`,
  "roles.failed": (s) =>
    `! the subagent roles are not installed: ${s.why}. ${rest} ${again} (${s.path})`,
  "skills.laid": (s) => `✓ skills: ${s.path}`,
  "skills.same": (s) => `= the skills already stand: ${s.path}`,
  "skills.edited": (s) =>
    `– skills changed on this machine are left as they are: ${s.why} (${s.path})`,
  "skills.foreign": (s) =>
    `! the skills are not installed: directories Verstak did not put there hold the names ${s.why}; they are left alone. ${rest} Remove or rename them in ${s.path} and repeat the same command.`,
  "skills.failed": (s) =>
    `! the skills are not installed: ${s.why}. Every skill on the disk is whole. ${rest} ${again} (${s.path})`,
  "orchestra.off": () => "✓ the orchestrator is off, as asked",
  "orchestra.same": () => "= the orchestrator is already off",
  "orchestra.failed": (s) =>
    `! the refusal of the orchestrator is not written: ${s.path} — ${s.why}. ${rest} Turn it off yourself: ${COMMAND} orchestra off`,
  "auto.on": () => "✓ raised agents work without confirmations, as asked",
  "auto.refused": (s) =>
    `– raised agents are not permitted to work without confirmations: that is the person's word, and this was not run at a terminal. ${rest} The person types it themselves: ${s.why}`,
  "auto.failed": (s) =>
    `! the permission of raised agents is not written: ${s.path} — ${s.why}. ${rest} Type it yourself: ${COMMAND} orchestra auto on`,
};

const REFUSED: Readonly<Record<RefusalCode, (s: Said) => string>> = {
  usage: (s) => `"${s.why}" is not understood. ${whole}`,
  node: (s) =>
    `Verstak needs Node 22 or newer, this is ${s.why}. ${whole} Install a fresh Node (nodejs.org) and repeat the same command.`,
  dev_build: (s) =>
    `This file is a build of a working copy, and only a published release goes home. ${whole} Take the bridge file from a release on GitHub: ${s.path}`,
  not_published: (s) =>
    `${s.why} is not among the published releases: this file is a candidate and does not go home. ${whole} Take the bridge file from a release on GitHub: ${s.path}`,
  other_bytes: (s) =>
    `The file did not pass the check: its content is not what the release ${s.why} published. ${whole} Download it again: ${s.path}. If it repeats, write to us.`,
  manifest: (s) =>
    `The release's list of files is unreadable (${s.why}), there is nothing to check the bridge against. ${whole} Try later; if it repeats, write to us.`,
  network: (s) =>
    `The file could not be checked against its release: GitHub did not answer (${s.why}). ${whole} Check the network or the proxy and repeat the same command.`,
  home_link: (s) =>
    `${s.path} is a link or a directory you made: Verstak does not touch it and does not install beside it. ${whole} Remove it and repeat the same command.`,
  home_foreign: (s) =>
    `${s.path} is a file in which Verstak does not recognise its bridge. ${whole} Remove it and repeat the same command.`,
  record: (s) =>
    `The record of what is installed is unreadable: ${s.path}. ${whole} Without it ours cannot be told from yours; remove this file and repeat the same command.`,
  busy: (s) =>
    `Another process is changing Verstak's home now (${s.why}). This command wrote nothing. Wait a minute and repeat it.`,
  write: (s) =>
    `The bridge is not written: ${s.path} — ${s.why}. The previous bridge, if there was one, is whole. Check the disk space and the rights to the directory and repeat the same command.`,
};

export const INSTALL: Readonly<Record<Lang, InstallWords>> = {
  en: {
    usage: () =>
      "usage: install [--plan] [--json] [--door <host>@<version>] [--no-modify-path] [--no-orchestra | --auto]",
    uninstallUsage: () => "usage: uninstall [--purge] [--json]",
    title: (version) => `Verstak ${version} — installation`,
    planned: (version, places) =>
      `Verstak ${version} would go here:\n${places}\nNothing is written. Files of others at these paths are not replaced. To install, repeat the command without --plan; to remove later — ${COMMAND} uninstall.`,
    step: (code, said) => STEP[code]?.(said) ?? code,
    refused: (code, said) => REFUSED[code]?.(said) ?? code,
    installed: (version) =>
      `Done: Verstak ${version} is installed. Restart the open agent sessions.`,
    newTerminal: (command) =>
      `This window does not see the command yet: open a new terminal window. Right now — ${command}`,
    partial: () =>
      'Not everything is installed: the lines with "!" above say what and what to do. The rest works.',
    removed: (path) => `✓ removed: ${path}`,
    edited: (path) => `– left, its content is not what Verstak put there: ${path}`,
    notRemoved: (path, why) => `! not removed: ${path} — ${why}`,
    daemonStopped: (pid) => `✓ the daemon is stopped (pid ${pid})`,
    uninstalled: (purged, home, left) =>
      (purged
        ? `Done: everything Verstak installed is removed, with the whole ${home} — the sign-in, the state and any other file that was there.`
        : `Done: everything Verstak installed is removed. The sign-in and the state stay in ${home}; to remove that whole directory too — uninstall --purge.`) +
      (left
        ? " The installed files you changed stay, named above: remove them yourself if you do not need them."
        : ""),
    uninstallPartial: (repeat) =>
      'Not everything is removed: the lines with "!" above say what is left. ' +
      (repeat
        ? `Fix the cause and repeat: ${repeat}`
        : "The bridge is gone already: remove what is named yourself."),
    notOurs: () =>
      "Harness plugins (Claude Code, Codex, pi, BB) and the MCP entries you made are removed in the harnesses themselves: a plugin that carries the bridge puts it home again at its next start.",
  },
};
