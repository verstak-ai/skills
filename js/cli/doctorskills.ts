// The skill set lagging behind the bridge (graph @nks/nks-dev, node #4509, keys #6226):
// the set's version is the version of the bridge file inside it, and it differs from
// build.version exactly when the bridge updated and the set did not. The flat set is the
// bridge's own to update (#14570); a plugin's set is the harness channel's, and its move is named.
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join, resolve } from "node:path";

import { CFG } from "../bridge/config.ts";
import { pinnedSkillManifest } from "../bridge/skillcatchup-manifest.ts";
import { readLegacyLock } from "../bridge/skilllegacy.ts";
import { strandedNow } from "../bridge/skillpark.ts";
import { planSkills } from "../bridge/skillplan.ts";
import { skillsRoot } from "../bridge/skillset.ts";
import { readLatest, skillMoves } from "../bridge/update.ts";
import {
  BRIDGE_FILE,
  BRIDGE_SKILL,
  HARNESS,
  type HarnessWords,
  SKILLS,
} from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { compareVersions } from "../shared/semver.ts";
import {
  readSkillLedger,
  type SkillLedger,
  skillLedgerPath,
  skillsUnfinished,
} from "../shared/skillledger.ts";
import { danglingLinks, safeSkillName, sharedSkillRoot } from "../shared/skillroots.ts";
import { ownedSkillEntry } from "../shared/skilltree.ts";
import { VERSION, versionIn } from "../shared/version.ts";
import { codexCopies } from "./codexcache.ts";
import { agyHome } from "./doctoragy.ts";
import { PLUGIN_KEY_RE } from "./installnames.ts";
import { todo } from "./subwords.ts";

type Out = (s: string) => void;
type Kind = "claude" | "codex" | "flat" | "other";

const hw = (): HarnessWords => words(HARNESS);

const IN_SET = join(BRIDGE_SKILL, "scripts", BRIDGE_FILE);

function sets(codexHomes: string[]): [string, Kind][] {
  const found: [string, Kind][] = [];
  try {
    const reg = JSON.parse(
      readFileSync(join(homedir(), ".claude", "plugins", "installed_plugins.json"), "utf8"),
    ) as { plugins?: Record<string, { installPath?: string }[]> };
    for (const [key, installs] of Object.entries(reg.plugins ?? {}))
      if (PLUGIN_KEY_RE.test(key))
        for (const i of installs)
          if (i.installPath) found.push([join(i.installPath, "skills"), "claude"]);
  } catch {}
  for (const home of codexHomes)
    for (const c of codexCopies(home)) found.push([join(c.dir, "skills"), "codex"]);
  found.push([join(homedir(), ".agents", "skills"), "flat"]);
  found.push([join(agyHome(), "skills"), "other"]); // Antigravity (#11593)
  const own = skillsRoot();
  if (own) found.push([own, "other"]);
  const seen = new Set<string>();
  return found.filter(([root]) => {
    const key = resolve(root);
    if (seen.has(key) || !existsSync(join(root, IN_SET))) return false;
    seen.add(key);
    return true;
  });
}

// The same moves as the bridge's lag line (update.ts); a set outside the three
// channels (pi, a manual copy) is updated by the channel it was installed with.
const how = (kind: Kind): string => {
  const m = skillMoves();
  if (kind === "claude") return `Claude Code — ${m.claude}`;
  if (kind === "codex") return `Codex — ${m.codex}`;
  if (kind === "flat") return m.flat;
  return hw().skillsOtherChannel(m.pi);
};

/** Each delivery skill set on the machine against the bridge build and the known release. */
export async function skillsReport(out: Out, codexHomes: string[]): Promise<void> {
  const latest = readLatest(CFG.authDir)?.version ?? null;
  const target = latest && compareVersions(latest, VERSION) > 0 ? latest : VERSION;
  const found = sets(codexHomes);
  if (!found.length) out(hw().skillsNone());
  for (const [root, kind] of found) {
    let v: string | null = null;
    try {
      v = versionIn(readFileSync(join(root, IN_SET), "utf8"));
    } catch {}
    if (!v) out(hw().skillsUnreadable(root));
    else if (compareVersions(v, target) >= 0) out(hw().skillsCurrent(root, v));
    else {
      // Below the bridge: the method is older than the bridge; level with it but below the release: both lag.
      const below = compareVersions(v, VERSION) < 0;
      const why = below ? hw().skillsBelowBridge(VERSION) : hw().skillsBelowRelease(target);
      out(`${todo()} ${hw().skillsBehind(root, v, why, how(kind))}`);
    }
  }
  await flatReport(out);
}

/** The flat set: a broken laying, what the person changed, what the release no longer carries. */
async function flatReport(out: Out): Promise<void> {
  const root = sharedSkillRoot();
  let ledger: SkillLedger | null;
  try {
    ledger = readSkillLedger();
  } catch {
    return out(`${todo()} ${hw().skillsRecordBad(skillLedgerPath())}`);
  }
  const legacy = readLegacyLock(root);
  if (skillsUnfinished(ledger)) out(`${todo()} ${hw().skillsUnfinished(skillMoves().flat)}`);
  const { edited } = planSkills(root, ledger, legacy, null);
  if (edited.length) out(hw().skillsEdited(edited.join(", ")));
  for (const s of strandedNow(root))
    out(`${todo()} ${words(SKILLS).stranded(s.path, s.from || "?")}`);
  const ours = new Set([
    ...Object.keys(ledger?.skills ?? {}),
    ...Object.keys(legacy?.skills ?? {}).filter((n) => ownedSkillEntry(n, legacy?.skills[n])),
  ]);
  if (!ours.size) return;
  try {
    const { names } = await pinnedSkillManifest(VERSION);
    const retired = [...ours].filter((n) => safeSkillName(n) && !names.includes(n)).sort();
    const dangling = danglingLinks(root).filter((path) => retired.includes(basename(path)));
    if (retired.length) out(hw().skillsRetired(retired.join(", "), dangling.join(", ")));
  } catch {
    // Unknown inventory cannot prove a name retired.
  }
}
