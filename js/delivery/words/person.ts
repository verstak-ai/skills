// Words of the command in PATH — to the human (graph @nks/nks-dev, node #14570): the help, the
// short status, the words of the shims themselves. Agents and MCP configs get the former help
// (words/cli.ts).
import type { Lang } from "../lang.ts";
import { COMMAND } from "../product.ts";

export interface PersonWords {
  usage: (build: string) => string;
  noCommand: (word: string) => string;
  /** The help of one command; none such — null. The form of the arguments is held by the command's own words. */
  about: (command: string) => string | null;
  title: (version: string, server: string) => string;
  /** sessions null — a daemon of the previous build, it named no numbers. */
  daemon: (sessions: number | null) => string;
  noDaemon: () => string;
  skills: (version: string, n: number) => string;
  noSkills: () => string;
  next: (command: string, why: string) => string;
  whyUnfinished: () => string;
  whyBehind: (version: string) => string;
  whyDoctor: () => string;
  whyStatus: () => string;
  /** The words of the sh shim: no single quotes. */
  shimNoBridge: () => string;
  shimNoNode: (min: number) => string;
  /** The words of the .cmd — ASCII in every language: the console's code page is unknown. */
  cmdNoBridge: () => string;
  cmdNoNode: (min: number) => string;
}

const cmd = {
  cmdNoBridge: () =>
    `The Verstak bridge is not in your home directory. Nothing was changed. Install Verstak again.`,
  cmdNoNode: (min: number) =>
    `Verstak needs Node ${min} or newer and did not find it. Nothing was changed. Install Node from nodejs.org and repeat.`,
};

const about = (o: Record<string, string>): ReadonlyMap<string, string> =>
  new Map(Object.entries(o));
const ABOUT = about({
  login:
    "Signs you in: opens a link in the browser, gives a code for another device and waits for the end. Already in — says who.",
  status: `${COMMAND} status [--json] — the machine daemon, the agents' sessions and their seats. Changes nothing.`,
  doctor: `${COMMAND} doctor — which build is installed, whether you are signed in, how the harnesses and the skills are. Changes nothing.`,
  update: `${COMMAND} update — puts the latest release in place: the bridge, the OpenCode plugin and the skills if they are installed, every file checked against the release.`,
  skills:
    "The skills in ~/.agents/skills: install puts the latest release, status tells what stands, remove takes ours away.",
  stop: "Stops an agent at its seat; status prints the names of the seats.",
  orchestra:
    "Raising agents on a call from a case: on turns it on, off turns it off, status shows it; auto on — agents work without confirmations, auto off — carefully again.",
  prepare: "Attaches a folder to a graph: writes down the graph, the holon and the agent's role.",
  use: `${COMMAND} use <en|url> — which server the bridge talks to: en — mcp.verstak.ai.`,
  install:
    "Puts the bridge, the command, the OpenCode plugin, the roles and the skills of this release in place. Safe to repeat: what stands is not written again.",
  uninstall:
    "Removes what was installed; the installed files you changed are left and named, with --purge as well. --purge also removes the whole directory of the bridge (~/.verstak-bridge): the sign-in, the state and any file of your own you put there — move it out first.",
  version: `${COMMAND} version — the version of the bridge and of the running daemon.`,
});

export const PERSON: Readonly<Record<Lang, PersonWords>> = {
  en: {
    ...cmd,
    usage: (build) => `Verstak ${build}

  ${COMMAND}                 in short: what works and what to do next
  ${COMMAND} login           sign in: a link in the browser or a code for another device
  ${COMMAND} status          the daemon, the agents' sessions and their seats
  ${COMMAND} doctor          a check: what is installed, what is broken and how to fix it
  ${COMMAND} update          the latest release: the bridge, the OpenCode plugin, the skills
  ${COMMAND} skills          the skills: install, look, remove
  ${COMMAND} stop <seat>     stop an agent at its seat
  ${COMMAND} orchestra       raising agents without you: turn on, turn off, look
  ${COMMAND} prepare         attach this folder to a graph
  ${COMMAND} use <en|url>    choose the server
  ${COMMAND} install         install, or repair the installation
  ${COMMAND} uninstall       remove everything Verstak installed
  ${COMMAND} version         the version of the bridge and the daemon

More about a command: ${COMMAND} <command> --help
`,
    noCommand: (word) => `No such command: ${word}`,
    about: (command) => ABOUT.get(command) ?? null,
    title: (version, server) => `Verstak ${version} · ${server}`,
    daemon: (n) => `the daemon is running${n === null ? "" : `, agent sessions: ${n}`}`,
    noDaemon: () => "the daemon is not running — the first agent session raises it",
    skills: (version, n) => `skills: ${n}, release ${version || "?"}`,
    noSkills: () => "the bridge has installed no skills here",
    next: (command, why) => `Next: ${command} — ${why}`,
    whyUnfinished: () => "the last installation is not finished",
    whyBehind: (version) => `the release ${version} is out`,
    whyDoctor: () => "check that everything is in place",
    whyStatus: () => "who is working and at which seats",
    shimNoBridge: () =>
      "The Verstak bridge is not in the home directory. Nothing was changed. Install Verstak again.",
    shimNoNode: (min) =>
      `Verstak needs Node ${min} or newer and did not find it. Nothing was changed. Install Node (nodejs.org) and repeat the same command.`,
  },
};
