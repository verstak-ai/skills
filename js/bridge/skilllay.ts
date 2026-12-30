// Everything that puts skills into the home goes through here (#14570, @nks/nks-dev): the set
// of one published release, only the skills whose tree differs, whole directories at a time.
// Looking and downloading come first; the write (skillapply.ts) looks again under the lock.
import { skillLedger } from "../shared/skillledger.ts";
import { sharedSkillRoot } from "../shared/skillroots.ts";
import { type Applied, apply, lookAt, newerStands } from "./skillapply.ts";
import { pinnedSkillManifest } from "./skillcatchup-manifest.ts";
import { fetchSkills } from "./skillfetch.ts";
import { asWriter, realPlace } from "./skillwriter.ts";

export { ForeignSkills } from "./skillapply.ts";

export interface LayResult extends Applied {
  root: string;
  /** The release asked for; null — a removal. */
  version: string | null;
  /** Another writer laid the set while this one was getting ready. */
  byOther: boolean;
}
export interface LayOptions {
  version: string;
  timeoutMs?: number;
  /** False — the owner stopped the session that asked: nothing is written. */
  allowed?: () => boolean;
  platform?: string;
}

export async function laySkills(o: LayOptions): Promise<LayResult> {
  const root = sharedSkillRoot();
  realPlace(root);
  const signal = AbortSignal.timeout(o.timeoutMs ?? 300_000);
  const record = (): string => JSON.stringify(skillLedger());
  const asked = record(); // another writer's laying shows as a change of the record since here
  const manifest = await pinnedSkillManifest(o.version);
  const bytes = new Map<string, Buffer>();
  for (let turn = 0; turn < 3; turn++) {
    if (!newerStands(root, o.version))
      await fetchSkills(root, manifest, lookAt(root, manifest).plan.write, bytes, signal);
    let changed = false;
    const done = await asWriter(root, () => {
      if (o.allowed && !o.allowed()) throw new Error("stopped_by_owner");
      changed = record() !== asked;
      return apply(root, { manifest, bytes }, o.platform ?? process.platform);
    });
    if (!done) continue;
    // Repairing links here must not hide another writer's change of the shared set.
    const byOther = changed && !done.written.length && !done.removed.length;
    const told = { updated: done.updated || byOther, reread: done.reread || byOther };
    return { root, version: o.version, ...done, ...told, byOther };
  }
  throw new Error("set_changed_meanwhile");
}

/** Take away everything of ours that the person has not changed. */
export async function removeSkills(): Promise<LayResult> {
  const root = sharedSkillRoot();
  realPlace(root);
  const done = (await asWriter(root, () => apply(root, null, process.platform))) as Applied;
  return { root, version: null, ...done, byOther: false };
}
