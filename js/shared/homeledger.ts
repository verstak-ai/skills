// The delivery's record of what it put into the person's home besides the skills (graph
// @nks/nks-dev, #14570): the bridge, the command, the OpenCode plugin, the installer text, the
// roles, and the edits of PATH. A file is written down before it is written: after a break its
// bytes are either of the two, and bytes that are neither are the person's.
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { INSTALL_LEDGER_FILE, SKILL_SET } from "../delivery/index.ts";
import { homeBridgePath } from "./home.ts";
import { clearTemps, tempBeside } from "./skillledger.ts";

const FORMAT = 1;

export interface LaidFile {
  /** Git blob hash of the bytes laid. */
  sha: string;
  /** The bytes that stood there when they were replaced. */
  was?: string;
}
/** A block between marks in the person's own shell file. */
export interface ShellEdit {
  kind: "shell";
  file: string;
  block: string;
  /** The line end added before the block. */
  newline?: boolean;
  /** The file was not there before. */
  made?: boolean;
}
/** Our directory in the user's PATH of the Windows registry. */
export interface RegistryEdit {
  kind: "registry";
  dir: string;
  made?: boolean;
}
export type PathEdit = ShellEdit | RegistryEdit;

export interface HomeLedger {
  /** The release last installed whole; none — files were only laid by updates. */
  version?: string;
  /** An installation of this release was begun and not finished. */
  begun?: string;
  /** The host that asked for it: `<host>@<version>`. */
  door?: string;
  files: Record<string, LaidFile>;
  path: PathEdit[];
  /**
   * Files left as the person's: not written and not removed any more, whatever mark is in them.
   * Only an emptied place is free again.
   */
  kept?: string[];
}

export const homeLedgerPath = (): string => join(dirname(homeBridgePath()), INSTALL_LEDGER_FILE);

const isText = (v: unknown): v is string => typeof v === "string";
const optional = (v: unknown): boolean => v === undefined || isText(v);
const isFile = (v: LaidFile | null): boolean => !!v && isText(v.sha) && optional(v.was);
const isEdit = (v: PathEdit | null): boolean =>
  v?.kind === "shell" ? isText(v.file) && isText(v.block) : v?.kind === "registry" && isText(v.dir);

/** The record; absent — an empty one; there but not ours to understand — a refusal. */
export function readHomeLedger(): HomeLedger {
  const path = homeLedgerPath();
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return { files: {}, path: [] };
    throw new Error(`install_record_unreadable: ${path}`, { cause: e });
  }
  try {
    const { format, source, ...raw } = JSON.parse(text) as HomeLedger & Record<string, unknown>;
    if (
      format !== FORMAT ||
      source !== SKILL_SET ||
      ![raw.version, raw.begun, raw.door].every(optional) ||
      !Object.values(raw.files).every(isFile) ||
      !raw.path.every(isEdit) ||
      !(raw.kept ?? []).every(isText)
    )
      throw new Error("invalid");
    return raw;
  } catch (e) {
    throw new Error(`install_record_unreadable: ${path}`, { cause: e });
  }
}

/** Write the record, or take an empty one away; the same is not written again. Under the lock. */
export function writeHomeLedger(ledger: HomeLedger): void {
  const path = homeLedgerPath();
  const { files, path: edits, version, begun, door } = ledger;
  const kept = ledger.kept?.length ? [...new Set(ledger.kept)].sort() : undefined;
  if (!version && !begun && !Object.keys(files).length && !edits.length && !kept) {
    clearTemps(path);
    return rmSync(path, { force: true });
  }
  const sorted = Object.fromEntries(Object.keys(files).map((p) => [p, files[p]]));
  const head = { format: FORMAT, source: SKILL_SET, version, begun, door };
  const text = JSON.stringify({ ...head, files: sorted, path: edits, kept }, null, 2) + "\n";
  try {
    if (readFileSync(path, "utf8") === text) return;
  } catch {
    /* none yet */
  }
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const temp = tempBeside(path);
  try {
    writeFileSync(temp, text, { mode: 0o600 });
    renameSync(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}
