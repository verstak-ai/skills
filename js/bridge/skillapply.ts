// The write itself, alone on the machine and synchronous (#14570, @nks/nks-dev): look again,
// stage, swap whole directories, keep the record. The record names what is about to be ours
// before the first byte moves, so a broken run is finished by the next one and never mistaken
// for a person's edit.
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { compareVersions } from "../shared/semver.ts";
import {
  readSkillLedger,
  type SkillRecord,
  skillsUnfinished,
  writeSkillLedger,
} from "../shared/skillledger.ts";
import { linksOf } from "../shared/skillroots.ts";
import { blobHash } from "../shared/skilltree.ts";
import { keepDir, takeDirsBack } from "./homewriter.ts";
import { type SkillManifest } from "./skillcatchup-manifest.ts";
import { onDisk } from "./skillfetch.ts";
import { dropFromLegacy, readLegacyLock } from "./skilllegacy.ts";
import { dropLinks, layLinks, linkRoots } from "./skilllinks.ts";
import { clearStages, newStage, type Stranded } from "./skillpark.ts";
import { planSkills, setVersion } from "./skillplan.ts";
import { filesOf, stageSkill, swap } from "./skillstage.ts";

export interface Applied {
  written: string[];
  removed: string[];
  /** Taken over from the earlier installer's lock. */
  adopted: string[];
  /** Changed by the person: left as they are. */
  edited: string[];
  /** Changed by the person and not returned to its place after a break: whole, and named. */
  stranded: Stranded[];
  /** The set changed and the agent was not told yet, whichever run moved the directories. */
  updated: boolean;
  /** A text an agent reads differs from what stood here, or may: a broken laying was finished. */
  reread: boolean;
}
export interface Release {
  manifest: SkillManifest;
  bytes: ReadonlyMap<string, Buffer>;
}

/** Names the set needs are another set's: nothing of it is laid. */
export class ForeignSkills extends Error {
  readonly names: string[];
  constructor(names: string[]) {
    super(`foreign_skill_name: ${names.join(", ")}`);
    this.names = names;
  }
}

export function lookAt(root: string, manifest: SkillManifest | null) {
  const ledger = readSkillLedger();
  const legacy = readLegacyLock(root);
  const plan = planSkills(root, ledger, legacy, manifest);
  if (plan.foreign.length) throw new ForeignSkills(plan.foreign);
  return { ledger, legacy, plan };
}

/** A set newer than the asked release stands: a late older bridge never lowers it. */
export const newerStands = (root: string, version: string): boolean =>
  compareVersions(setVersion(root), version) > 0 ||
  compareVersions(readSkillLedger()?.version, version) > 0;

/** `release` null — take everything of ours away. null — the disk changed since the download. */
export function apply(root: string, release: Release | null, platform: string): Applied | null {
  const stranded = clearStages(root);
  const lists = { written: [], removed: [], adopted: [], edited: [], stranded };
  const done: Applied = { ...lists, updated: false, reread: false };
  if (release && newerStands(root, release.manifest.version)) return done;
  const { ledger, legacy, plan } = lookAt(root, release?.manifest ?? null);
  const { skills } = plan;
  done.edited = plan.edited;
  let made: string | null = null;
  const stage = (): string => (made ??= newStage(root));
  try {
    if (release) {
      const { manifest, bytes } = release;
      if (!plan.write.every((n) => filesOf(manifest, n).every((p) => bytes.has(p)))) return null;
      // Begun before anything moves, a removal as well: a break anywhere is then seen by the next run.
      if (plan.write.length + plan.remove.length)
        layRelease(root, release, plan.write, skills, done, stage);
    }
    for (const name of plan.remove) {
      const links = linksOf(root, name);
      const texts = textsOn(root, name) > 0;
      if (!swap(stage(), join(root, name), null, [skills[name]?.tree])) {
        done.edited.push(name);
        continue;
      }
      dropLinks(links, skills[name], stage);
      delete skills[name];
      done.removed.push(name);
      done.reread ||= texts;
    }
    const roots = release ? linkRoots() : [];
    for (const name of release?.manifest.names ?? []) {
      const r = skills[name];
      if (r && !done.edited.includes(name)) {
        const { links, changed } = layLinks(root, name, r, stage, platform, roots);
        skills[name] = { ...r, links };
        done.updated ||= changed;
      }
    }
  } finally {
    done.stranded = clearStages(root);
  }
  done.adopted = plan.adopted.filter((n) => !done.edited.includes(n));
  const moved = done.written.length + done.removed.length > 0;
  // Nobody was told of a broken laying, and what it had changed is unknown to the one that ends it.
  const ended = skillsUnfinished(ledger);
  done.updated ||= moved || ended;
  done.reread ||= ended;
  const same = !moved && !done.adopted.length;
  // Level by content: the record keeps the release it names, and nothing is written.
  const keep = same && !done.edited.length && !!ledger?.version;
  if (!release) {
    // What the person changed stays, theirs from now on as a kept file is: the next laying names
    // these and goes around them instead of refusing the whole set for a name it needs. Written
    // before the record of the set is taken: a death between the two leaves the edit with a name.
    for (const name of done.edited) keepDir(join(root, name));
    writeSkillLedger({ version: "", skills: {} });
  } else {
    if (keep) writeSkillLedger({ ...ledger, skills });
    else writeSkillLedger({ version: release.manifest.version, skills });
    // A directory a removal kept and this run laid whole is ours again: its name leaves the kept,
    // or a later removal would name and keep what it should take.
    takeDirsBack(
      Object.keys(skills)
        .filter((n) => !done.edited.includes(n))
        .map((n) => join(root, n)),
    );
  }
  if (legacy && done.adopted.length) dropFromLegacy(legacy, done.adopted);
  return done;
}

function layRelease(
  root: string,
  { manifest, bytes }: Release,
  names: string[],
  skills: Record<string, SkillRecord>,
  done: Applied,
  stage: () => string,
): void {
  const { version } = manifest;
  mkdirSync(root, { recursive: true });
  const fresh = names.map((name) => ({
    name,
    was: skills[name],
    next: { version, tree: manifest.hashes[name] },
    dir: stageSkill(stage(), name, manifest, bytes),
    texts: textsDiffer(root, manifest, name),
  }));
  for (const { name, was, next } of fresh)
    skills[name] = { ...(was ?? { ...next, path: join(root, name), links: [] }), next };
  writeSkillLedger({ version: "", skills }); // no version: begun, not finished
  for (const { name, was, next, dir, texts } of fresh) {
    const path = join(root, name);
    if (swap(stage(), path, dir, [was?.tree, next.tree])) {
      skills[name] = { ...next, path, links: was?.links ?? [] };
      done.written.push(name);
      done.reread ||= texts;
    } else {
      done.edited.push(name);
      if (was) skills[name] = was;
      else delete skills[name];
    }
  }
}

/** How many texts of the skill lie on the disk. */
function textsOn(root: string, name: string): number {
  const dir = join(root, name);
  if (!existsSync(dir)) return 0;
  const inside = readdirSync(dir, { recursive: true, withFileTypes: true });
  return inside.filter((e) => e.isFile() && e.name.endsWith(".md")).length;
}

/** The texts on the disk are not the release's: one was added, changed or is gone. */
function textsDiffer(root: string, manifest: SkillManifest, name: string): boolean {
  const next = filesOf(manifest, name).filter((p) => p.endsWith(".md"));
  const kept = next.filter((p) => {
    const body = onDisk(root, p);
    return !!body && blobHash(body) === manifest.files[p];
  });
  return kept.length !== next.length || textsOn(root, name) !== next.length;
}
