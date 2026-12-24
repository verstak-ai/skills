// The skill-set manifest of the release (graph @nks/nks-dev, node #14570): every file under
// skills/ with the hash git gives it, the version of the bridge, written last; a manifest
// that disagrees with skills/ names where it differs.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { filesOnDisk, manifestFault, manifestText } from "../skills-manifest.mjs";
import { REPO } from "./built.mjs";

const git = (...args) =>
  execFileSync("git", args, {
    cwd: REPO,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();

test("the manifest lists skills/ as git would commit it, with git's own hashes", () => {
  const files = filesOnDisk(REPO);
  const paths = files.map((f) => f.path);
  assert.ok(paths.includes("skills/verstak/SKILL.md"));
  assert.ok(paths.includes("skills/verstak/scripts/verstak-bridge.mjs"));
  for (const p of paths) assert.ok(p.startsWith("skills/"), p);
  assert.deepEqual(paths, [...paths].sort());
  const door = files.find((f) => f.path === "skills/verstak/SKILL.md");
  assert.equal(door.sha, git("hash-object", "skills/verstak/SKILL.md"));
  assert.equal(door.mode, "100644");
  // Built outputs not on the disk yet join by their bytes.
  const built = new Map([["skills/verstak/scripts/verstak-bridge.mjs", "// built\n"]]);
  const withBuilt = filesOnDisk(REPO, built).find(
    (f) => f.path === "skills/verstak/scripts/verstak-bridge.mjs",
  );
  assert.equal(
    withBuilt.sha,
    execFileSync("git", ["hash-object", "--stdin"], {
      input: "// built\n",
      encoding: "utf8",
    }).trim(),
  );
});

test("a tracked file's mode is git's, not the disk's: a Windows checkout has no bit to read", (t) => {
  const root = mkdtempSync(join(tmpdir(), "verstak-manifest-mode-"));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const git = (...args) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  git("init", "-q");
  mkdirSync(join(root, "skills/a/scripts"), { recursive: true });
  const file = join(root, "skills/a/scripts/run.sh");
  writeFileSync(file, "#!/bin/sh\n");
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "fixture");
  // The index says executable, as after a commit from a tree that had the bit; the disk does not.
  git("update-index", "--chmod=+x", "skills/a/scripts/run.sh");
  chmodSync(file, 0o644);
  const [entry] = filesOnDisk(root).filter((f) => f.path === "skills/a/scripts/run.sh");
  assert.equal(entry.mode, "100755");
});

test("the manifest's text is the version and the files, one a line; a wrong one names its fault", () => {
  const text = manifestText("4.19.0", [{ path: "skills/a/SKILL.md", mode: "100644", sha: "abc" }]);
  assert.equal(
    text,
    '{\n  "version": "4.19.0",\n  "files": [\n    {"path":"skills/a/SKILL.md","mode":"100644","sha":"abc"}\n  ]\n}\n',
  );
  // A manifest is checked against skills/ on the disk while it is uncommitted on a branch that
  // is not a release's (dist/ is ignored by git, so a copy there is such a manifest): one written
  // from the disk passes; a wrong version and a non-JSON text name their fault.
  const dev = join(REPO, "dist", "dev", "skills-manifest.json");
  const version = JSON.parse(readFileSync(dev, "utf8")).version;
  const bad = join(REPO, "dist", "dev", "skills-manifest.bad.json");
  writeFileSync(bad, manifestText(version, filesOnDisk(REPO)));
  assert.equal(manifestFault(REPO, "dist/dev/skills-manifest.bad.json", version), null);
  writeFileSync(
    bad,
    manifestText(version, filesOnDisk(REPO)).replace(
      `"version": ${JSON.stringify(version)}`,
      '"version": "0.0.1"',
    ),
  );
  assert.equal(
    manifestFault(REPO, "dist/dev/skills-manifest.bad.json", version),
    `version 0.0.1, the bridge ${version}`,
  );
  writeFileSync(bad, "not json");
  assert.equal(manifestFault(REPO, "dist/dev/skills-manifest.bad.json", version), "not JSON");
});
