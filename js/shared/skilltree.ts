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

export function gitTreeHash(dir: string): string {
  const entries = readdirSync(dir, { encoding: "buffer" }).map((name) => {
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
  entries.sort((a, b) =>
    Buffer.compare(
      Buffer.concat([a.name, a.dir ? Buffer.from("/") : Buffer.alloc(0)]),
      Buffer.concat([b.name, b.dir ? Buffer.from("/") : Buffer.alloc(0)]),
    ),
  );
  const body = Buffer.concat(
    entries.flatMap((e) => [Buffer.from(`${e.mode} `), e.name, Buffer.from([0]), e.hash]),
  );
  return objectHash("tree", body).toString("hex");
}

export function matchesInstalledTree(dir: string, value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const hash = (value as { skillFolderHash?: unknown }).skillFolderHash;
  if (typeof hash !== "string" || !/^[a-f0-9]{40}$/.test(hash)) return false;
  try {
    return gitTreeHash(dir) === hash;
  } catch {
    return false;
  }
}
