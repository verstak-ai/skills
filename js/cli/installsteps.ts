// The steps of the installation that `update` repeats later (#14570, @nks/nks-dev): the OpenCode
// plugin, the installer text, the roles, the flat skills; and the person's refusal of the
// orchestrator. A step tells its outcome and never breaks the ones after it.
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";

import { errorMessage } from "../bridge/errors.ts";
import { layPlugin, opencodePluginPath, pluginState } from "../bridge/homelay.ts";
import { asWriter, layFile } from "../bridge/homewriter.ts";
import { autoPlace as orchestraAutoPlace, readAuto, writeAuto } from "../bridge/orchestra-auto.ts";
import { autoCommand } from "../bridge/orchestra-auto-words.ts";
import { orchestraAsk } from "../bridge/orchestra-door.ts";
import { readOrchestraFlag, writeOrchestraFlag } from "../bridge/orchestra-flag.ts";
import { fetchPublished } from "../bridge/published.ts";
import { ForeignSkills, laySkills } from "../bridge/skilllay.ts";
import { fetchSetup, setupPathOf } from "../bridge/update.ts";
import { ORCHESTRA_AUTO, PLUGIN_FILE, PRODUCT } from "../delivery/index.ts";
import { readHomeLedger } from "../shared/homeledger.ts";
import { words } from "../shared/lang.ts";
import { sharedSkillRoot } from "../shared/skillroots.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { VERSION } from "../shared/version.ts";
import { OPEN_CODE_PROGRAM, programStands } from "./clientprograms.ts";
import { type Done } from "./installsay.ts";
import { projectHomeRoles } from "./prepareroles.ts";
import { projectRoot } from "./subagents.ts";

export const rolesDir = (): string => join(homedir(), ".claude", "agents");
export const orchestraFlagPlace = (): string => join(authDirFromEnv(), "run", "orchestra.json");

/** Before first launch only the program may be present (@nks/nks-dev, #15226). */
export const opencodeStands = (): boolean =>
  existsSync(join(homedir(), ".config", "opencode")) || programStands(OPEN_CODE_PROGRAM);

/** OpenCode loads the delivery as a package named in its configuration: a second plugin would double it. */
function packaged(): string | null {
  const named = new RegExp(`@${PRODUCT}/opencode|${PRODUCT}-opencode-\\d`);
  for (const file of ["opencode.json", "opencode.jsonc"]) {
    const path = join(homedir(), ".config", "opencode", file);
    try {
      if (existsSync(path) && named.test(readFileSync(path, "utf8"))) return path;
    } catch {
      /* unreadable: nothing is known of it */
    }
  }
  return null;
}

/** Why the plugin's place is not touched; null — it is laid. */
export function opencodeUntouched(): Done | null {
  const path = opencodePluginPath();
  const state = pluginState(VERSION);
  if (state === "link") return { code: "opencode.link", path };
  if (state === "kept") return { code: "opencode.edited", path };
  if (state !== "absent") return null;
  if (!opencodeStands()) return { code: "opencode.absent", path };
  const inConfig = packaged();
  return inConfig ? { code: "opencode.package", path: inConfig } : null;
}

export async function layOpencode(): Promise<Done> {
  const path = opencodePluginPath();
  try {
    const untouched = opencodeUntouched();
    if (untouched) return untouched;
    const body = await fetchPublished(VERSION, PLUGIN_FILE);
    const was = await asWriter(() => layPlugin(VERSION, body, true));
    return { code: was === "current" ? "opencode.same" : "opencode.laid", path };
  } catch (e) {
    return { code: "opencode.failed", path, why: errorMessage(e) };
  }
}

export async function laySetup(): Promise<Done> {
  const path = setupPathOf(authDirFromEnv());
  try {
    const text = await fetchSetup(`v${VERSION}`);
    const got = await asWriter(() => layFile(path, text));
    return { code: got === "kept" ? "setup.edited" : `setup.${got}`, path };
  } catch (e) {
    return { code: "setup.failed", path, why: errorMessage(e) };
  }
}

export async function layRoles(): Promise<Done | Done[]> {
  const path = rolesDir();
  try {
    const out = { done: [] as string[], kept: [], left: [] };
    await asWriter(() => projectHomeRoles(projectRoot(), out));
    const kept = (readHomeLedger().kept ?? []).filter((p) => basename(dirname(p)) === "agents");
    const done: Done = { code: out.done.length ? "roles.laid" : "roles.same", path };
    return [done, ...kept.map((p): Done => ({ code: "roles.edited", path: p }))];
  } catch (e) {
    return { code: "roles.failed", path, why: errorMessage(e) };
  }
}

export async function laySet(): Promise<Done | Done[]> {
  const path = sharedSkillRoot();
  try {
    const r = await laySkills({ version: VERSION });
    const done: Done = { code: r.updated ? "skills.laid" : "skills.same", path };
    const left = r.stranded.map((s): Done => ({
      code: "skills.edited",
      path: s.path,
      why: s.from,
    }));
    if (r.edited.length) left.unshift({ code: "skills.edited", path, why: r.edited.join(", ") });
    return [done, ...left];
  } catch (e) {
    if (e instanceof ForeignSkills)
      return { code: "skills.foreign", path, why: e.names.join(", ") };
    return { code: "skills.failed", path, why: errorMessage(e) };
  }
}

/** The person's `--auto`: the same record `orchestra auto on` leaves. The consent is the terminal's
 * they typed at; stdin is not asked for — `curl … | sh` puts the script there. Without a terminal
 * nothing is written, and the person is given the command. */
export async function permitAuto(say: (text: string) => void): Promise<Done> {
  const authDir = authDirFromEnv();
  const path = orchestraAutoPlace(authDir);
  if (!process.stdout.isTTY || !process.stderr.isTTY)
    return { code: "auto.refused", path, why: autoCommand("on", authDir) };
  say(words(ORCHESTRA_AUTO).price());
  try {
    await orchestraAsk(authDir, "auto", [], 5_000, { auto: true, consent: true }).catch(() => null);
    if (!readAuto(authDir)?.on)
      await asWriter(() => writeAuto(authDir, { on: true, by: "terminal" }));
    return { code: "auto.on", path };
  } catch (e) {
    return { code: "auto.failed", path, why: errorMessage(e) };
  }
}

/** The same record `orchestra off` leaves: a living daemon writes it itself and acts at once. */
export async function refuseOrchestra(): Promise<Done> {
  const authDir = authDirFromEnv();
  const path = orchestraFlagPlace();
  try {
    if (readOrchestraFlag(authDir)?.on === false) return { code: "orchestra.same", path };
    await orchestraAsk(authDir, "off", []).catch(() => null);
    if (readOrchestraFlag(authDir)?.on !== false)
      await asWriter(() => writeOrchestraFlag(authDir, { on: false, realms: [] }));
    return { code: "orchestra.off", path };
  } catch (e) {
    return { code: "orchestra.failed", path, why: errorMessage(e) };
  }
}
