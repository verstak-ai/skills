// One executable for the bridge, the watchdogs, the daemon and diagnostics;
// subcommands are listed by --help. No subcommand, or anything that is not one,
// runs the bridge, so a harness config entry stays valid whatever the copy is named.
import { BUILD } from "../bridge/build.ts";
import { parseArgs } from "../bridge/config.ts";
import { daemonMain } from "../bridge/daemon.ts";
import { runExecPrepare } from "../bridge/exec-prepare.ts";
import { alignBeside, newerHome } from "../bridge/homealign.ts";
import { bridgeMain } from "../bridge/main.ts";
import { runMemorySyncCli } from "../bridge/memory-sync.ts";
import { sweepJournal } from "../bridge/place-journal-store.ts";
import { versionLines } from "../bridge/probe.ts";
import { daemonWanted } from "../bridge/thin-gate.ts";
import { reexec, updatesDisabled } from "../bridge/update.ts";
import { CLI, type CliWords, envName } from "../delivery/index.ts";
import { called } from "../shared/caller.ts";
import { devOracleCapabilities, setDevOracleMode } from "../shared/dev-oracle.ts";
import { words } from "../shared/lang.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { parseWatchdogArgs } from "../watchdog/client.ts";
import { runWatchdogCodex } from "../watchdog/codex.ts";
import { runWatchdogOpenClaw } from "../watchdog/openclaw.ts";
import { parseOpenClawArgs } from "../watchdog/openclaw-args.ts";
import { runWakeText } from "../watchdog/waketext.ts";
import { runWatchdog } from "../watchdog/watchdog.ts";
import { runWatchdogExit } from "../watchdog/watchdog-exit.ts";
import { runCodexHook } from "./codex-hook.ts";
import { runDoctor } from "./doctor.ts";
import { runInstall } from "./install.ts";
import { runJournal } from "./journal.ts";
import { runLogin } from "./login.ts";
import { runOraclePlan } from "./oracle-plan.ts";
import { runOrchestra } from "./orchestra.ts";
import { answerPerson } from "./person.ts";
import { runPrepare } from "./prepare.ts";
import { RITUALS_USAGE, runCheckRituals } from "./rituals.ts";
import { runSkills } from "./skills.ts";
import { runStatus } from "./status.ts";
import { runStop } from "./stop.ts";
import { runUninstall } from "./uninstall.ts";
import { runUpdate } from "./update.ts";
import { runUse } from "./use.ts";

const cw = (): CliWords => words(CLI);

const usage = (): string => cw().usage(BUILD, RITUALS_USAGE());

const LONG_LIVED = new Set<string | undefined>([
  undefined,
  "bridge",
  "watchdog",
  "watchdog-exit",
  "watchdog-codex",
  "watchdog-openclaw",
]);
const SHORT = new Set<string | undefined>([
  "doctor",
  "journal",
  "status",
  "skills",
  "login",
  "stop",
  "orchestra",
  "prepare",
  "exec-prepare",
  "codex-hook",
  "memory-sync",
  "dev-oracle",
  "oracle-plan",
  "install",
  "uninstall",
  "update",
  "use",
  "check-rituals",
  "daemon",
  "wake-text",
  "version",
  "-h",
]);

const argv = process.argv.slice(2);
const [first, ...rest] = argv;

// A person who called by the command's name is answered in words (person.ts); the empty call and
// an unknown word of anybody else are the stdio bridge, on which every harness entry stands.
if (called.byPerson && (await answerPerson(argv, (w) => LONG_LIVED.has(w) || SHORT.has(w))))
  process.exit();

// Admission precedes home alignment, re-execution and all command side effects.
const optionArgs = argv.slice(0, argv.includes("--") ? argv.indexOf("--") : argv.length);
if (optionArgs.includes("--help") || optionArgs.includes("-h")) {
  process.stdout.write(usage());
  process.exit(0);
}

// Only long-lived runs (bridge, watchdogs) hand over to a newer home copy (bridge/homealign.ts):
// doctor and update speak of the file that was launched, and the daemon rises as a successor
// rather than a wrapper.
const longLived =
  LONG_LIVED.has(first) || (first !== undefined && !first.startsWith("--") && !SHORT.has(first));
const watchdog = ["watchdog", "watchdog-exit", "watchdog-codex"].includes(first ?? "");
if (watchdog) {
  try {
    parseWatchdogArgs(rest);
  } catch (e) {
    process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
    process.exit(2);
  }
} else if (first === "watchdog-openclaw") {
  try {
    parseOpenClawArgs(rest);
  } catch (e) {
    process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
    process.exit(2);
  }
} else if (longLived || (first?.startsWith("--") && first !== "--version")) {
  parseArgs(first === "bridge" ? rest : argv);
}
// Retention after downtime (#15112) respects read-only diagnostics and previews.
if (first !== "doctor" && !optionArgs.includes("--plan") && !optionArgs.includes("--dry-run")) {
  const authIndex = optionArgs.lastIndexOf("--auth-dir");
  sweepJournal(authIndex < 0 ? authDirFromEnv() : optionArgs[authIndex + 1] || authDirFromEnv());
}
if (longLived && !updatesDisabled() && !process.env[envName("BRIDGE_REEXEC")]) {
  const newer = newerHome();
  if (newer) reexec(newer, argv);
  else {
    dispatch();
    // The daemon puts its own build home; a bridge without one does it itself.
    if (!watchdog && first !== "watchdog-openclaw" && !daemonWanted())
      alignBeside((p) => process.stderr.write(cw().homeUpdated(p)));
  }
} else dispatch();

function dispatch(): void {
  switch (first) {
    case "journal":
      void runJournal(rest);
      break;
    case "exec-prepare":
      void runExecPrepare(rest);
      break;
    case "status":
      void runStatus(rest);
      break;
    case "skills":
      void runSkills(rest);
      break;
    case "login":
      void runLogin(rest);
      break;
    case "stop":
      void runStop(rest);
      break;
    case "orchestra":
      void runOrchestra(rest);
      break;
    case "prepare":
      void runPrepare(rest);
      break;
    case "codex-hook":
      void runCodexHook(rest);
      break;
    case "memory-sync":
      void runMemorySyncCli(rest);
      break;
    case "dev-oracle": {
      const global = rest.includes("--global");
      const modeArg = rest.find((a) => !a.startsWith("--"))?.toLowerCase() ?? "status";
      if (modeArg === "on" || modeArg === "off" || modeArg === "collab" || modeArg === "command") {
        const res = setDevOracleMode(modeArg, { dir: process.cwd(), global });
        process.stdout.write(`${res}\n`);
      } else {
        process.stdout.write(`${devOracleCapabilities(process.cwd()) ?? "off"}\n`);
      }
      break;
    }
    case "oracle-plan":
      void runOraclePlan(rest);
      break;
    case "watchdog":
      runWatchdog(rest);
      break;
    case "watchdog-exit":
      runWatchdogExit(rest);
      break;
    case "wake-text":
      runWakeText(rest);
      break;
    case "watchdog-codex":
      runWatchdogCodex(rest);
      break;
    case "watchdog-openclaw":
      runWatchdogOpenClaw(rest);
      break;
    case "doctor":
      void runDoctor(rest);
      break;
    case "update":
      void runUpdate(rest);
      break;
    case "install":
      void runInstall(rest);
      break;
    case "uninstall":
      void runUninstall(rest);
      break;
    case "use":
      runUse(rest);
      break;
    case "check-rituals":
      void runCheckRituals(rest);
      break;
    case "bridge":
      bridgeMain(rest);
      break;
    case "daemon":
      void daemonMain(rest);
      break;
    case "--version":
    case "version":
      // With the thin bridge (the default) the daemon's build follows on a second line.
      void versionLines(rest).then((lines) => process.stdout.write(lines.join("\n") + "\n"));
      break;
    case "--help":
    case "-h":
      process.stdout.write(usage());
      break;
    default:
      bridgeMain(argv);
  }
}
