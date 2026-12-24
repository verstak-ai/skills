// What laying a set would do, name by name, without a write (#14570, @nks/nks-dev). Ours is
// proven by bytes only: the directory's tree is the recorded one, or the one the earlier
// installer's entry of our set names. Other bytes under our name are the person's; a directory
// or a lock entry nobody ties to our set is another's, and a set that needs its name is refused —
// unless a removal already left it as the person's: the home record keeps its name (homewriter.ts).
import { lstatSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { BRIDGE_FILE, BRIDGE_SKILL } from "../delivery/index.ts";
import { readHomeLedger } from "../shared/homeledger.ts";
import { type SkillLedger, type SkillRecord } from "../shared/skillledger.ts";
import { safeSkillName } from "../shared/skillroots.ts";
import { ownedSkillEntry, treeOf } from "../shared/skilltree.ts";
import { versionIn } from "../shared/version.ts";
import { type SkillManifest } from "./skillcatchup-manifest.ts";
import { type LegacyLock } from "./skilllegacy.ts";

export interface SkillPlan {
  /** The record with the taken-over skills in it. */
  skills: Record<string, SkillRecord>;
  /** Names whose entry leaves the earlier installer's lock. */
  adopted: string[];
  write: string[];
  remove: string[];
  /** Changed by the person: left as they are and named. */
  edited: string[];
  /** Needed names that belong to another set: the whole laying is refused. */
  foreign: string[];
}

/** The version of the bridge file inside the set; none — null. */
export function setVersion(root: string): string | null {
  try {
    return versionIn(readFileSync(join(root, BRIDGE_SKILL, "scripts", BRIDGE_FILE), "utf8"));
  } catch {
    return null;
  }
}

function fromEntry(root: string, name: string, entry: unknown): SkillRecord {
  const e = (entry ?? {}) as { ref?: unknown; skillFolderHash?: unknown };
  const tag = /^v(\d+\.\d+\.\d+)$/.exec(String(e.ref ?? ""))?.[1];
  return {
    version: tag ?? setVersion(root) ?? "",
    tree: String(e.skillFolderHash ?? ""),
    path: join(root, name),
    links: [],
  };
}

/** The skills an earlier removal left as the person's — the home record's `kept` — by name under root. */
export function keptSkills(root: string): ReadonlySet<string> {
  let kept: string[] = [];
  try {
    kept = readHomeLedger().kept ?? [];
  } catch {
    // A record not ours to understand names nothing: the laying then refuses what it cannot own, and says so.
  }
  return new Set(kept.filter((p) => dirname(p) === root).map((p) => basename(p)));
}

export function planSkills(
  root: string,
  ledger: SkillLedger | null,
  legacy: LegacyLock | null,
  manifest: SkillManifest | null,
  kept: ReadonlySet<string> = keptSkills(root),
): SkillPlan {
  const plan: SkillPlan = {
    skills: { ...ledger?.skills },
    adopted: [],
    write: [],
    remove: [],
    edited: [],
    foreign: [],
  };
  const entries = legacy?.skills ?? {};
  const owned = Object.keys(entries).filter(
    (n) => safeSkillName(n) && ownedSkillEntry(n, entries[n]),
  );
  const wanted = new Set(manifest?.names);
  const keptNames = [...kept].filter((n) => safeSkillName(n));
  for (const name of [
    ...new Set([...wanted, ...Object.keys(plan.skills), ...owned, ...keptNames]),
  ].sort()) {
    const dest = join(root, name);
    const present = !!lstatSync(dest, { throwIfNoEntry: false });
    const tree = present ? treeOf(dest) : null;
    const record = plan.skills[name];
    const entry = Object.hasOwn(entries, name) ? entries[name] : undefined;
    const ownEntry = owned.includes(name);
    const recorded = !!tree && !!record && (tree === record.tree || tree === record.next?.tree);
    const taken = fromEntry(root, name, entry);
    const legacyBytes = !!tree && ownEntry && tree === taken.tree;
    if (!recorded && !legacyBytes) {
      // Left as the person's by a removal, and still there: theirs — not written, not removed, and named.
      if (present && kept.has(name)) {
        plan.edited.push(name);
        continue;
      }
      if (entry !== undefined ? !ownEntry : present && !record) {
        if (wanted.has(name)) plan.foreign.push(name);
        continue;
      }
      if (present) {
        if (record?.next) {
          const { next: _begun, ...was } = record; // the person's edit ends a broken replacement
          plan.skills[name] = was;
        }
        plan.edited.push(name);
        continue;
      }
    }
    // Here the directory is ours or absent.
    if (ownEntry) plan.adopted.push(name);
    if (recorded && record.next) {
      // A broken replacement ended on one of its two trees: that one is the state now.
      const { next, ...was } = record;
      plan.skills[name] = tree === next.tree ? { ...was, ...next } : was;
    }
    if (!recorded && legacyBytes) plan.skills[name] = { ...taken, links: record?.links ?? [] };
    if (!wanted.has(name)) plan.remove.push(name);
    else if (tree !== manifest?.hashes[name]) plan.write.push(name);
  }
  return plan;
}

/** Whether our set stands here flat — recorded, or laid by the earlier installer. */
export const ourSetStands = (ledger: SkillLedger | null, legacy: LegacyLock | null): boolean =>
  !!ledger || ownedSkillEntry(BRIDGE_SKILL, legacy?.skills[BRIDGE_SKILL]);
