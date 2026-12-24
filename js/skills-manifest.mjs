#!/usr/bin/env node
// The release's skill-set manifest (graph @nks/nks-dev, node #14570): the version and the git
// hash of every file under skills/. By it the bridge lays the flat set without asking the GitHub
// REST API. The bridge itself lies under skills/ and cannot carry its own hash — hence a
// separate file at the root. js/build.mjs writes it last, when the other outputs stand.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";

const git = (root, ...args) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const blob = (body) =>
  createHash("sha1").update(`blob ${body.length}\0`).update(body).digest("hex");
const byPath = (a, b) => (a.path < b.path ? -1 : 1);

/**
 * The files under skills/ as `git add -A` would commit them; built — outputs not on the disk yet.
 * The mode of a tracked file is the one git records (the index), the same on every platform: a
 * Windows checkout has no executable bit to read, and the release is committed from a tree that has.
 */
export function filesOnDisk(root, built = new Map()) {
  const listed = git(root, "ls-files", "-z", "-co", "--exclude-standard", "--", "skills");
  const paths = new Set([
    ...listed.split("\0").filter(Boolean),
    ...[...built.keys()].filter((p) => p.startsWith("skills/")),
  ]);
  const tracked = new Map(
    git(root, "ls-files", "-s", "-z", "--", "skills")
      .split("\0")
      .filter(Boolean)
      .map((l) => /^(\d+) [0-9a-f]+ \d\t([\s\S]+)$/.exec(l))
      .filter(Boolean)
      .map((m) => [m[2], m[1]]),
  );
  const files = [];
  for (const path of paths) {
    const stat = lstatSync(join(root, path), { throwIfNoEntry: false });
    if (!stat && !built.has(path)) continue; // deleted in the working tree
    if (stat && !stat.isFile()) throw new Error(`${path}: not a file in the skill set`);
    const body = built.has(path) ? Buffer.from(built.get(path)) : readFileSync(join(root, path));
    const mode = tracked.get(path) ?? (stat && stat.mode & 0o100 ? "100755" : "100644");
    files.push({ path, mode, sha: blob(body) });
  }
  return files.sort(byPath);
}

const filesAt = (root, commit) =>
  git(root, "ls-tree", "-r", "-z", commit, "--", "skills")
    .split("\0")
    .filter(Boolean)
    .map((l) => /^(\d+) \w+ ([0-9a-f]+)\t([\s\S]+)$/.exec(l))
    .map(([, mode, sha, path]) => ({ path, mode, sha }))
    .sort(byPath);

export const manifestText = (version, files) =>
  `{\n  "version": ${JSON.stringify(version)},\n  "files": [\n` +
  files.map((f) => `    ${JSON.stringify(f)}`).join(",\n") +
  "\n  ]\n}\n";

/**
 * What is wrong with the manifest on the disk; right — null. On a release branch, and until it is
 * committed, it must equal skills/ on the disk. After a release the skill texts in main go on
 * ahead of the next one, and it is checked against the tree of the commit that wrote it.
 */
export function manifestFault(root, file, version, branch = "") {
  const text = readFileSync(join(root, file), "utf8");
  const changed = git(root, "status", "--porcelain", "--", file).trim() !== "";
  const current = branch || git(root, "rev-parse", "--abbrev-ref", "HEAD").trim();
  const commit =
    changed || current.startsWith("release-please--")
      ? null
      : git(root, "log", "-1", "--format=%H", "--", file).trim();
  const files = commit ? filesAt(root, commit) : filesOnDisk(root);
  if (text === manifestText(version, files)) return null;
  const where = commit ? `skills/ of its commit ${commit.slice(0, 8)}` : "skills/ on the disk";
  let have;
  try {
    have = JSON.parse(text);
  } catch {
    return "not JSON";
  }
  if (have.version !== version) return `version ${have.version}, the bridge ${version}`;
  const line = (f) => `${f.mode} ${f.sha} ${f.path}`;
  const [is, must] = [new Set((have.files ?? []).map(line)), new Set(files.map(line))];
  const off = [...is, ...must].filter((l) => !is.has(l) || !must.has(l)).map((l) => l.slice(48));
  return `differs from ${where}: ` + ([...new Set(off)].slice(0, 5).join(", ") || "order or form");
}
