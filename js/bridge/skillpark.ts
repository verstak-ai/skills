// What a swap has moved out of the way (#14570, @nks/nks-dev). It is moved before it is judged, so
// until then it may be the only copy of a person's edit. A note with the address it was taken from
// and the trees that are ours is written before the move; after a break the parked goes back
// first, and only then the stage is cleared. What cannot go back stays and is named: nothing is
// deleted here but the bytes proven ours and a second copy of what stands in its place.
import { randomBytes } from "node:crypto";
import {
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";

import { treeOf } from "../shared/skilltree.ts";

const PREFIX = ".skill-stage-";
const PARKED = "parked";

/** A person's skill that could not return: where it lies whole and where it was taken from. */
export interface Stranded {
  path: string;
  from: string;
}
interface Parked extends Stranded {
  ours: string[];
}
const id = (): string => randomBytes(6).toString("hex");

export function stands(path: string): boolean {
  try {
    return !!lstatSync(path, { throwIfNoEntry: false });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOTDIR") return false;
    throw e;
  }
}

export function newStage(root: string): string {
  const stage = join(dirname(root), PREFIX + id());
  mkdirSync(stage, { recursive: true });
  return stage;
}

/** Move the directory at `from` into the stage; returns where it lies now. */
export function park(stage: string, from: string, ours: string[]): string {
  const slot = join(stage, PARKED, id());
  mkdirSync(slot, { recursive: true });
  writeFileSync(`${slot}.json`, JSON.stringify({ from, ours }), { flush: true });
  const path = join(slot, basename(from));
  renameSync(from, path);
  return path;
}

/** Return the parked to its place; false — the place is taken or cannot be reached. */
export function putBack(path: string, from: string): boolean {
  try {
    if (stands(from)) return false;
    mkdirSync(dirname(from), { recursive: true });
    renameSync(path, from);
    return true;
  } catch {
    return false;
  }
}

/** Out of the parked in one move: a removal broken halfway leaves no torn directory to return. */
export const discard = (stage: string, path: string): void =>
  renameSync(path, join(stage, `spent-${id()}`));

const stagesOf = (root: string): string[] => {
  const base = dirname(root);
  if (!stands(base)) return [];
  const names = readdirSync(base).filter((n) => n.startsWith(PREFIX));
  return names.map((n) => join(base, n));
};

function parkedIn(stage: string): Parked[] {
  const dir = join(stage, PARKED);
  if (!stands(dir)) return [];
  const slots = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory());
  return slots.flatMap(({ name }) => {
    const slot = join(dir, name);
    return readdirSync(slot).map((n) => ({ path: join(slot, n), ...noteOf(`${slot}.json`) }));
  });
}

function noteOf(file: string): Omit<Parked, "path"> {
  try {
    const { from, ours } = JSON.parse(readFileSync(file, "utf8")) as Partial<Parked>;
    if (typeof from === "string" && Array.isArray(ours)) return { from, ours };
  } catch {
    /* an address that cannot be read: the parked is kept */
  }
  return { from: "", ours: [] };
}

/** Nothing is lost with it: the bytes are ours, or the same stand in its place. */
function spare({ path, from, ours }: Parked): boolean {
  const tree = treeOf(path);
  return !!tree && (ours.includes(tree) || (!!from && tree === treeOf(from)));
}

/** Stages of writers that broke off: the parked returns, the rest goes. Returns what had to stay. */
export function clearStages(root: string): Stranded[] {
  return stagesOf(root).flatMap((stage) => {
    const left: Stranded[] = [];
    for (const p of parkedIn(stage)) {
      if (p.from && putBack(p.path, p.from)) continue;
      if (spare(p)) discard(stage, p.path);
      else left.push({ path: p.path, from: p.from });
    }
    const gone = left.length ? readdirSync(stage).filter((n) => n !== PARKED) : [""];
    for (const n of gone) rmSync(join(stage, n), { recursive: true, force: true });
    return left;
  });
}

/** The same without a write: the person's skills that lie parked now. */
export const strandedNow = (root: string): Stranded[] =>
  stagesOf(root)
    .flatMap(parkedIn)
    .filter((p) => !spare(p))
    .map(({ path, from }) => ({ path, from }));
