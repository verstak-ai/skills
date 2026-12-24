// The installed set behind the bridge, seen at a seat (#10122, #14570, @nks/nks-dev): the flat
// set of ours is caught up in the same move, whatever the harness and however small the lag;
// a plugin's or a package's set is the harness channel's, and only its command is named.
import { existsSync, realpathSync } from "node:fs";
import { join } from "node:path";

import { BRIDGE_SKILL, envName, SKILL_CATCHUP, SKILL_SET } from "../delivery/index.ts";
import { PI_CLIENT } from "../shared/clients.ts";
import { homeBridgePath } from "../shared/home.ts";
import { words } from "../shared/lang.ts";
import { currentScope, envOf } from "../shared/scope.ts";
import { compareVersions, parseVersion } from "../shared/semver.ts";
import { skillLedger, skillsUnfinished } from "../shared/skillledger.ts";
import { skillLock } from "../shared/skilllock.ts";
import { sharedSkillRoot } from "../shared/skillroots.ts";
import { releaseBuild, VERSION } from "../shared/version.ts";
import { harnessName } from "./client.ts";
import { CFG, isProductionServer } from "./config.ts";
import { stoppedDuring, stopsNow } from "./holdstate.ts";
import { ownPiGitSource } from "./pi-source.ts";
import { ForeignSkills, laySkills } from "./skilllay.ts";
import { readLegacyLock } from "./skilllegacy.ts";
import { ourSetStands } from "./skillplan.ts";
import { refreshSkills } from "./skillrefresh.ts";
import { skillsAttr, skillsRoot } from "./skillset.ts";
import { installedSkills } from "./skillwatch.ts";
import { skillMoves, updatesDisabled } from "./update.ts";

/** The download at a seat gets no longer than this: the seat's answer waits for it. */
const CATCHUP_MS = 20_000;

const real = (path: string): string => {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
};

export async function skillCatchupNotice(): Promise<string | null> {
  const ledger = skillLedger();
  // A laying that broke between two renames may have left no bridge file to know the root by.
  const root = skillsRoot() ?? (skillsUnfinished(ledger) ? sharedSkillRoot() : null);
  if (!root) return null;
  const client = harnessName();
  const pi = client === PI_CLIENT;
  const plugin =
    !pi &&
    (!!envOf("CLAUDE_PLUGIN_ROOT") ||
      existsSync(join(root, "..", ".claude-plugin", "plugin.json")) ||
      existsSync(join(root, "..", ".codex-plugin", "plugin.json")));
  const set = skillsAttr();
  const flat = !plugin && real(root) === real(sharedSkillRoot());
  const installed = (flat && ledger?.version) || set.version;
  const behind =
    !!parseVersion(installed) && !!parseVersion(VERSION) && compareVersions(installed, VERSION) < 0;
  if (!behind && !(flat && skillsUnfinished(ledger))) return null;
  const own = flat && set.name === SKILL_SET && ourSetStands(ledger, readLegacyLock(root));
  const probe = !!process.env[envName("BRIDGE_RELEASES_URL")]?.trim();
  if (
    own &&
    !updatesDisabled() &&
    (releaseBuild() || probe) &&
    (isProductionServer(CFG.serverUrl) || probe)
  )
    return catchUp(root, installed);

  const moves = skillMoves();
  const source = skillLock(root, envOf("XDG_STATE_HOME"))?.[BRIDGE_SKILL]?.source;
  const foreign = set.name !== SKILL_SET || (source !== undefined && source !== SKILL_SET);
  const [reason, command] = foreign
    ? (["ownership", doctor()] as const)
    : plugin
      ? (["plugin", client.includes("codex") ? moves.codex : moves.claude] as const)
      : pi && ownPiGitSource(root)
        ? (["plugin", moves.pi] as const)
        : own
          ? (["manual", moves.flat] as const)
          : (["ownership", doctor()] as const);
  return words(SKILL_CATCHUP).notice(root, set.name, installed, VERSION, reason, command);
}

const doctor = (): string =>
  `node ${JSON.stringify(currentScope().origin?.path || process.argv[1])} doctor`;

const listed = (names: string[]): string => (names.length ? JSON.stringify(names) : "");

async function catchUp(root: string, before: string): Promise<string | null> {
  const w = words(SKILL_CATCHUP);
  const stops = stopsNow();
  try {
    const done = await laySkills({
      version: VERSION,
      timeoutMs: Number(process.env[envName("SKILLS_UPDATE_TIMEOUT_MS")]) || CATCHUP_MS,
      allowed: () => !stoppedDuring(stops),
    });
    if (!done.updated) return null;
    installedSkills({}, true); // queue the existing metadata refresh, not a second register path
    // stand/resume own the serialization queue: enqueue, do not await it from inside itself.
    void refreshSkills();
    return w.updated(
      root,
      before,
      VERSION,
      skillsAttr().stamp ?? "?",
      done.reread,
      listed(done.removed),
      listed([...done.edited, ...done.stranded.map((s) => s.path)]),
    );
  } catch (e) {
    if (e instanceof ForeignSkills) return w.foreign(root, before, VERSION, listed(e.names));
    const command = `node ${JSON.stringify(homeBridgePath())} skills install`;
    return w.failed(root, before, VERSION, (e as Error).message, command);
  }
}
