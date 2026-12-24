// What the command in PATH answers a person before any subcommand runs (#14570, @nks/nks-dev): the
// empty call — a short status and one next move, an unknown word — a refusal with the usage,
// `<command> --help` — that command's own help. Reached only by the shim's mark (shared/caller.ts).
import { BUILD } from "../bridge/build.ts";
import { CFG, readArgs, setConfig } from "../bridge/config.ts";
import { readLatest } from "../bridge/update.ts";
import {
  COMMAND,
  INSTALL,
  LOGIN,
  ORCHESTRA,
  PERSON,
  type PersonWords,
  PREPARE,
  SKILLS,
  STOP_CLI,
} from "../delivery/index.ts";
import { readHomeLedger } from "../shared/homeledger.ts";
import { words } from "../shared/lang.ts";
import { compareVersions } from "../shared/semver.ts";
import { skillLedger, skillsUnfinished } from "../shared/skillledger.ts";
import { VERSION } from "../shared/version.ts";
import { EXIT } from "./installsay.ts";
import { machine } from "./status.ts";

const pw = (): PersonWords => words(PERSON);

/** Usage lines of the commands that keep their own; the rest is in the word `about` whole. */
const FORMS: Readonly<Record<string, () => string>> = {
  login: () => words(LOGIN).usage(),
  install: () => words(INSTALL).usage(),
  uninstall: () => words(INSTALL).uninstallUsage(),
  orchestra: () => words(ORCHESTRA).usage(),
  prepare: () => words(PREPARE).usage(),
  skills: () => words(SKILLS).usage(),
  stop: () => words(STOP_CLI).usage(),
};

/** "stop <seat>" of a command's own usage as the person types it: with the command's name. */
const asTyped = (command: string, usage: string): string =>
  usage.replace(new RegExp(`(^|\\s)${command} (?=[<[]|on --)`, "g"), `$1${COMMAND} ${command} `);

function helpOf(command: string): string {
  const about = pw().about(command);
  if (!about) return pw().usage(BUILD);
  const form = Object.hasOwn(FORMS, command) ? asTyped(command, FORMS[command]()).trimEnd() : "";
  return [about, form].filter(Boolean).join("\n") + "\n";
}

/** The one move worth making now. */
function nextMove(running: boolean): [string, string] {
  let unfinished = skillsUnfinished(skillLedger());
  try {
    unfinished ||= !!readHomeLedger().begun;
  } catch {
    unfinished = true;
  }
  if (unfinished) return ["install", pw().whyUnfinished()];
  const fresh = readLatest(CFG.authDir)?.version;
  if (fresh && compareVersions(fresh, VERSION) > 0) return ["update", pw().whyBehind(fresh)];
  return running ? ["status", pw().whyStatus()] : ["doctor", pw().whyDoctor()];
}

async function shortStatus(): Promise<string> {
  const m = await machine(CFG.authDir);
  const skills = skillLedger();
  const count = m.snapshot_available ? m.sessions.length : (m.session_count ?? null);
  const [command, why] = nextMove(!!m.daemon);
  return [
    pw().title(VERSION, CFG.serverUrl),
    `  ${m.daemon ? pw().daemon(count) : pw().noDaemon()}`,
    `  ${skills ? pw().skills(skills.version, Object.keys(skills.skills).length) : pw().noSkills()}`,
    pw().next(`${COMMAND} ${command}`, why),
    "",
  ].join("\n");
}

/** True — the call is answered whole; false — a subcommand is to run. */
export async function answerPerson(
  argv: string[],
  known: (word: string) => boolean,
): Promise<boolean> {
  try {
    setConfig(readArgs([]));
  } catch {
    /* the server choice is unreadable: the default speaks, doctor names the fault */
  }
  const [first, ...rest] = argv;
  const print = (text: string, to: NodeJS.WriteStream = process.stdout): Promise<true> =>
    new Promise((done) => to.write(text, () => done(true)));
  if (first === undefined) return print(await shortStatus());
  if (["--help", "-h", "help"].includes(first))
    return print(rest[0] ? helpOf(rest[0]) : helpOf(""));
  if (first === "--version") return false;
  if (!known(first)) {
    process.exitCode = EXIT.usage;
    return print(`${pw().noCommand(first)}\n\n${pw().usage(BUILD)}`, process.stderr);
  }
  const own = rest.includes("--") ? rest.slice(0, rest.indexOf("--")) : rest;
  return own.includes("--help") || own.includes("-h") ? print(helpOf(first)) : false;
}
