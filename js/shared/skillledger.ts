// The delivery's own record of the skills it laid flat (graph @nks/nks-dev, #14570): beside the
// home bridge, never in another installer's lock. Per skill — the release it came from, its git
// tree hash, where it lies and which harness links or copies are ours. A directory whose hash is
// the recorded one is ours to update and remove; any other bytes are the person's.
import { randomBytes } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";

import { SKILL_LEDGER_FILE, SKILL_SET } from "../delivery/index.ts";
import { homeBridgePath } from "./home.ts";
import { safeSkillName } from "./skillroots.ts";

const FORMAT = 1;

export interface SkillOrigin {
  version: string;
  tree: string;
}
export interface SkillLink {
  path: string;
  kind: "link" | "copy";
  /** A copy's own tree hash: the copy is replaced only while it is still what was laid. */
  tree?: string;
}
export interface SkillRecord extends SkillOrigin {
  path: string;
  links: SkillLink[];
  /** Written before the directory is replaced: after a break either tree is ours. */
  next?: SkillOrigin;
}
export interface SkillLedger {
  /** The release last laid whole. */
  version: string;
  skills: Record<string, SkillRecord>;
}

export const skillLedgerPath = (): string => join(dirname(homeBridgePath()), SKILL_LEDGER_FILE);

const isHash = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{40}$/.test(v);
const isOrigin = (v: unknown): v is SkillOrigin => {
  const o = v as Partial<SkillOrigin> | null;
  return !!o && typeof o === "object" && typeof o.version === "string" && isHash(o.tree);
};
const isRecord = (v: unknown): v is SkillRecord => {
  const r = v as SkillRecord;
  return (
    isOrigin(v) &&
    typeof r.path === "string" &&
    Array.isArray(r.links) &&
    r.links.every((l) => typeof l?.path === "string") &&
    (r.next === undefined || isOrigin(r.next))
  );
};

/** The record for a writer: absent — null; there but not ours to understand — a refusal. */
export function readSkillLedger(): SkillLedger | null {
  let text: string;
  try {
    text = readFileSync(skillLedgerPath(), "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw new Error("skill_record_unreadable", { cause: e });
  }
  try {
    const raw = JSON.parse(text) as SkillLedger & { format?: unknown; source?: unknown };
    const skills = Object.entries(raw.skills);
    if (
      raw.format !== FORMAT ||
      raw.source !== SKILL_SET ||
      typeof raw.version !== "string" ||
      !skills.every(([name, r]) => safeSkillName(name) && isRecord(r))
    )
      throw new Error("invalid");
    return { version: raw.version, skills: Object.fromEntries(skills) };
  } catch (e) {
    throw new Error("skill_record_unreadable", { cause: e });
  }
}

/** The record for a reader: one that cannot be read proves nothing. */
export function skillLedger(): SkillLedger | null {
  try {
    return readSkillLedger();
  } catch {
    return null;
  }
}

/** The next bytes of path that a killed writer left beside it go. Only under the writer's lock. */
export function clearTemps(path: string): void {
  const [dir, head] = [dirname(path), `${basename(path)}.`];
  if (!existsSync(dir)) return;
  for (const n of readdirSync(dir))
    if (n.startsWith(head) && /^[a-f0-9]{12}\.tmp$/.test(n.slice(head.length)))
      rmSync(join(dir, n), { force: true });
}

/** A name beside path for its next bytes. Only under the writer's lock. */
export function tempBeside(path: string): string {
  clearTemps(path);
  return `${path}.${randomBytes(6).toString("hex")}.tmp`;
}

/** Write the record, or remove an empty one; the disk already saying the same is left alone. */
export function writeSkillLedger(ledger: SkillLedger): void {
  const path = skillLedgerPath();
  const names = Object.keys(ledger.skills).sort();
  if (!names.length) {
    clearTemps(path);
    return rmSync(path, { force: true });
  }
  const next = { ...ledger, skills: Object.fromEntries(names.map((n) => [n, ledger.skills[n]])) };
  if (JSON.stringify(next) === JSON.stringify(skillLedger())) return;
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const temp = tempBeside(path);
  try {
    const body = { format: FORMAT, source: SKILL_SET, ...next };
    writeFileSync(temp, JSON.stringify(body, null, 2) + "\n", { mode: 0o644 });
    renameSync(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}

/** A replacement was begun and not finished: a fresh bridge file in the set does not end it. */
export const skillsUnfinished = (ledger: SkillLedger | null): boolean =>
  !!ledger && (!ledger.version || Object.values(ledger.skills).some((r) => r.next));
