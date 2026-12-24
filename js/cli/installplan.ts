// Where the installation would write (#14570, #14651, @nks/nks-dev): what the person reads before they
// agree, so every place outside the delivery's own directory is named. A part that will not be
// touched has no line. Only looks, takes no lock.
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { opencodePluginPath, opencodeStands } from "../bridge/homelay.ts";
import { autoPlace } from "../bridge/orchestra-auto.ts";
import { setupPathOf } from "../bridge/update.ts";
import { homeBridgePath } from "../shared/home.ts";
import { readHomeLedger } from "../shared/homeledger.ts";
import { harnessRoots, sharedSkillRoot } from "../shared/skillroots.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { type Surroundings } from "./commandstep.ts";
import { opencodeUntouched, orchestraFlagPlace, rolesDir } from "./installsteps.ts";
import { inPath, shellFiles } from "./shellpath.ts";
import { commandDir, shimFiles } from "./shim.ts";

/** The files of the shell the step of PATH writes; Windows — the directory put into the registry. */
function pathPlaces(o: Surroundings & { modify: boolean }): string[] {
  const dir = commandDir(o.platform);
  if (!o.modify) return [];
  if (o.platform === "win32") return [dir];
  if (inPath(dir) && !readHomeLedger().path.length) return [];
  return shellFiles()?.files ?? [];
}

export function installPlan(
  o: Surroundings & { modify: boolean; orchestra: boolean; auto: boolean },
): [part: string, path: string][] {
  const parts: [string, string[]][] = [
    ["bridge", [homeBridgePath()]],
    ["command", shimFiles(o.platform).map((f) => f.path)],
    ["path", pathPlaces(o)],
    ["opencode", opencodeUntouched() ? [] : [opencodePluginPath()]],
    ["setup", [setupPathOf(authDirFromEnv())]],
    [
      "roles",
      [rolesDir(), ...(opencodeStands() ? [join(homedir(), ".config", "opencode", "agents")] : [])],
    ],
    [
      "skills",
      [
        sharedSkillRoot(),
        ...harnessRoots()
          .filter((h) => h.lay && existsSync(h.home))
          .map((h) => h.skills),
      ],
    ],
    ["orchestra", o.orchestra ? [] : [orchestraFlagPlace()]],
    ["auto", o.auto ? [autoPlace(authDirFromEnv())] : []],
  ];
  return parts.flatMap(([part, paths]) => paths.map((p): [string, string] => [part, p]));
}
