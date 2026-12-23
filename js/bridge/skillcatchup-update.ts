// Flat/OpenCode catch-up: pinned inventory, all-name guard, existing CLI, post-read.
// Graph @nks/nks-dev, #10122. Other channels remain notification-only.
import { mkdirSync, rmdirSync } from "node:fs";
import { join } from "node:path";

import { envName, SKILL_CATCHUP, SKILL_SET, tool } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { VERSION } from "../shared/version.ts";
import { stoppedDuring, stopsNow } from "./holdstate.ts";
import { confirmFlat, flatOwnership, flatScope } from "./skillcatchup-guard.ts";
import { pinnedSkillManifest } from "./skillcatchup-manifest.ts";
import { removeRetired } from "./skillcatchup-retired.ts";
import { AUDIT_BLOCKED, runSkillUpdater, SKILLS_CLI } from "./skillcatchup-run.ts";
import { refreshSkills } from "./skillrefresh.ts";
import { skillsAttr } from "./skillset.ts";
import { installedSkills } from "./skillwatch.ts";
import { state } from "./transport.ts";

export async function updateFlatSkills(root: string, before: string): Promise<string> {
  const stops = stopsNow();
  const allowed = (): boolean => !stoppedDuring(stops);
  const assertAllowed = (): void => {
    if (!allowed()) throw new Error("updater_stopped");
  };
  const place = state.standing;
  const command = place
    ? `${tool("stand")}(${JSON.stringify({ realm: place.realm, karta: place.karta, name: place.name })})`
    : `npx skills add https://github.com/${SKILL_SET}/tree/v${VERSION} --list`;
  let uncertainGate: string | null = null;
  try {
    assertAllowed();
    flatScope(root);
    const lock = join(root, "..", ".skill-catchup.lock");
    let mayHaveWritten = false;
    let confirmed = false;
    try {
      mkdirSync(lock, { mode: 0o700 });
      uncertainGate = lock;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "EEXIST")
        return words(SKILL_CATCHUP).gate(root, before, VERSION, lock);
      throw e;
    }
    try {
      const manifest = await pinnedSkillManifest();
      assertAllowed();
      flatOwnership(root, manifest); // recheck after taking the writer gate
      const args = [
        "add",
        `https://github.com/${SKILL_SET}/tree/${manifest.sha}`,
        "--skill",
        ...manifest.names,
        "--agent",
        "opencode",
        "--global",
        "--json",
      ];
      assertAllowed();
      // The first call on a machine downloads the pinned release, hence the longer term.
      const surface = await runSkillUpdater(["--version"], 20000, allowed);
      if (surface !== SKILLS_CLI) throw new Error("unobserved_updater_surface");
      assertAllowed();
      flatOwnership(root, manifest);
      const timeout = Math.min(
        20000,
        Math.max(100, Number(process.env[envName("SKILLS_UPDATE_TIMEOUT_MS")]) || 20000),
      );
      mayHaveWritten = true;
      try {
        await runSkillUpdater(args, timeout, allowed);
      } catch (e) {
        // The audit refuses before the first write: the set is as it was, the gate may go.
        if ((e as Error).message === AUDIT_BLOCKED) mayHaveWritten = false;
        throw e;
      }
      assertAllowed();
      confirmFlat(root, manifest);
      const removed = removeRetired(root, manifest, assertAllowed);
      confirmFlat(root, manifest);
      const after = skillsAttr();
      if (after.name !== SKILL_SET || after.version !== VERSION || !after.stamp)
        throw new Error("post_read_version_or_stamp");
      confirmed = true;
      installedSkills({}, true); // queue the existing metadata refresh, not a second register path
      // stand/resume own the serialization queue: enqueue, do not await it from inside itself.
      void refreshSkills();
      return words(SKILL_CATCHUP).updated(
        root,
        before,
        VERSION,
        manifest.sha,
        after.stamp,
        removed,
      );
    } finally {
      if (!mayHaveWritten || confirmed) {
        rmdirSync(lock);
        uncertainGate = null;
      }
    }
  } catch (e) {
    if (uncertainGate)
      return words(SKILL_CATCHUP).gate(root, before, VERSION, uncertainGate, (e as Error).message);
    if ((e as Error).message === AUDIT_BLOCKED)
      return words(SKILL_CATCHUP).audit(root, before, VERSION, `https://skills.sh/${SKILL_SET}`);
    return words(SKILL_CATCHUP).failed(root, before, VERSION, (e as Error).message, command);
  }
}
