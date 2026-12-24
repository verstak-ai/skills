// Git tree objects used to recognize exactly the installed bytes (#13132).
import { createHash } from "node:crypto";
import { lstatSync, readdirSync, readFileSync, readlinkSync } from "node:fs";
import { join } from "node:path";

import { SKILL_SET } from "../delivery/index.ts";

export function ownedSkillEntry(name: string, value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const entry = value as Record<string, unknown>;
  return (
    entry.source === SKILL_SET &&
    (entry.sourceUrl === `https://github.com/${SKILL_SET}` ||
      entry.sourceUrl === `https://github.com/${SKILL_SET}.git`) &&
    (entry.sourceType === undefined || entry.sourceType === "github") &&
    entry.skillPath === `skills/${name}/SKILL.md`
  );
}

function objectHash(type: string, body: Buffer): Buffer {
  return createHash("sha1").update(`${type} ${body.length}\0`).update(body).digest();
}

export const blobHash = (body: Buffer): string => objectHash("blob", body).toString("hex");

interface TreeEntry {
  name: Buffer;
  mode: string;
  hash: Buffer;
  dir: boolean;
}

function treeObject(entries: TreeEntry[]): string {
  const key = (e: TreeEntry): Buffer => Buffer.concat([e.name, Buffer.from(e.dir ? "/" : "")]);
  const sorted = [...entries].sort((a, b) => Buffer.compare(key(a), key(b)));
  const body = sorted.flatMap((e) => [Buffer.from(`${e.mode} `), e.name, Buffer.from([0]), e.hash]);
  return objectHash("tree", Buffer.concat(body)).toString("hex");
}

/** A file as git lists it; the path is relative to the directory whose tree is asked. */
export interface TreeBlob {
  path: string;
  mode: string;
  sha: string;
}

/** The tree git makes of the listed files, without a disk. */
export function treeOfBlobs(blobs: TreeBlob[]): string {
  const entries = new Map<string, TreeEntry>();
  const inner = new Map<string, TreeBlob[]>();
  const add = (name: string, mode: string, sha: string, dir: boolean): void => {
    if (entries.has(name)) throw new Error("invalid_tree_name");
    entries.set(name, { name: Buffer.from(name), mode, hash: Buffer.from(sha, "hex"), dir });
  };
  for (const { path, mode, sha } of blobs) {
    const [head = "", ...rest] = path.split("/");
    if (!rest.length) add(head, mode, sha, false);
    else inner.set(head, [...(inner.get(head) ?? []), { path: rest.join("/"), mode, sha }]);
  }
  for (const [name, below] of inner) add(name, "40000", treeOfBlobs(below), true);
  return treeObject([...entries.values()]);
}

export function gitTreeHash(dir: string): string {
  // The Finder drops its file into any directory it shows: that is no edit of the skill.
  const listed = readdirSync(dir, { encoding: "buffer" }).filter((n) => String(n) !== ".DS_Store");
  const entries = listed.map((name) => {
    if (!Buffer.from(name.toString()).equals(name)) throw new Error("invalid_tree_name");
    const path = join(dir, name.toString());
    const stat = lstatSync(path);
    if (!stat.isDirectory() && stat.nlink > 1) throw new Error("hardlinked_tree_entry");
    if (stat.isDirectory())
      return { name, mode: "40000", hash: Buffer.from(gitTreeHash(path), "hex"), dir: true };
    if (stat.isSymbolicLink())
      return {
        name,
        mode: "120000",
        hash: objectHash("blob", readlinkSync(path, { encoding: "buffer" })),
        dir: false,
      };
    if (!stat.isFile()) throw new Error("unsupported_tree_entry");
    return {
      name,
      mode: stat.mode & 0o111 ? "100755" : "100644",
      hash: objectHash("blob", readFileSync(path)),
      dir: false,
    };
  });
  return treeObject(entries);
}

/** The tree of a real directory; not one, or a tree git would not store as it lies — null. */
export function treeOf(dir: string): string | null {
  try {
    return lstatSync(dir).isDirectory() ? gitTreeHash(dir) : null;
  } catch {
    return null;
  }
}
