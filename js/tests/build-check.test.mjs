// Exercise the shipped-output gate in an isolated tree, never rewriting repo outputs.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

import { BUILT_ONBOARD_HOOK, REPO } from "./built.mjs";

/** The dev mark as js/build.mjs reads it from the delivery's version source. */
const devMark = (root) =>
  `"${/^export const CHANNEL_MARK: string = "([^"]+:dev)";$/m.exec(readFileSync(join(root, "js/delivery/version.ts"), "utf8"))[1]}"`;

const OUTPUTS = [
  "skills/verstak/scripts/verstak-bridge.mjs",
  "skills/verstak/scripts/opencode-plugin.js",
  "extensions/verstak.js",
];
const VERSION_LINE = /^var VERSION = "[^"]+";$/m;
/** The unversioned outputs: no embedded VERSION, each absent from main until its first release. */
const HOOKS = [
  "hooks/onboard.mjs",
  "hooks/rituals.mjs",
  "skills/verstak/references/dsh-plugin/index.js",
  "skills/verstak/references/agy-plugin/hook.mjs",
];
const HOOK = HOOKS[0];

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "verstak-build-check-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "js/delivery"), { recursive: true });
  copyFileSync(join(REPO, "js/build.mjs"), join(root, "js/build.mjs"));
  copyFileSync(join(REPO, "js/skills-manifest.mjs"), join(root, "js/skills-manifest.mjs"));
  copyFileSync(join(REPO, "js/delivery/version.ts"), join(root, "js/delivery/version.ts"));
  // The manifest's name is read from the product source, as text.
  copyFileSync(join(REPO, "js/delivery/product.ts"), join(root, "js/delivery/product.ts"));
  symlinkSync(join(REPO, "js/node_modules"), join(root, "js/node_modules"), "dir");
  const source = readFileSync(join(root, "js/delivery/version.ts"), "utf8");
  const version = /^export const VERSION = "([^"]+)";/m.exec(source)[1];
  for (const rel of OUTPUTS) {
    const text = readFileSync(join(REPO, rel), "utf8");
    assert.match(text, VERSION_LINE, `${rel} must carry the esbuild VERSION declaration`);
    const path = join(root, rel);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text.replace(VERSION_LINE, `var VERSION = "${version}";`));
  }
  for (const hook of HOOKS)
    if (existsSync(join(REPO, hook))) {
      mkdirSync(dirname(join(root, hook)), { recursive: true });
      copyFileSync(join(REPO, hook), join(root, hook));
    }
  return root;
}

function check(root) {
  return spawnSync(process.execPath, [join(root, "js/build.mjs"), "--check"], {
    encoding: "utf8",
  });
}

test("check-js accepts release outputs carrying exactly the source stamp", async (t) => {
  // The stamp of this tree, whatever it is: from 4.19.0 on such a release carries its manifest.
  const version = /^export const VERSION = "([^"]+)";/m.exec(
    readFileSync(join(REPO, "js/delivery/version.ts"), "utf8"),
  )[1];
  const root = gitFixture(t, version);
  writeFileSync(join(root, MANIFEST), await manifestOf(root));
  const result = check(root);
  assert.equal(result.status, 0, result.stderr);
});

test("check-js rejects outputs left behind by a release-please version bump", (t) => {
  const root = fixture(t);
  const path = join(root, "js/delivery/version.ts");
  writeFileSync(
    path,
    readFileSync(path, "utf8").replace(
      /^export const VERSION = "[^"]+";/m,
      'export const VERSION = "99.0.0";',
    ),
  );
  const result = check(root);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  for (const rel of OUTPUTS) assert.ok(result.stderr.includes(rel), result.stderr);
  assert.match(result.stderr, /stamped version 99\.0\.0/);
});

/** The fixture with every committed output at version v and the onboarding hook absent. */
function withoutHook(t, v) {
  const root = fixture(t);
  rmSync(join(root, HOOK), { force: true });
  for (const rel of OUTPUTS) {
    const path = join(root, rel);
    writeFileSync(path, readFileSync(path, "utf8").replace(VERSION_LINE, `var VERSION = "${v}";`));
  }
  const source = join(root, "js/delivery/version.ts");
  writeFileSync(
    source,
    readFileSync(source, "utf8").replace(
      /^export const VERSION = "[^"]+";/m,
      `export const VERSION = "${v}";`,
    ),
  );
  return root;
}

test("check-js lets the onboarding hook be absent before the release that first ships it", (t) => {
  const result = check(withoutHook(t, "3.9.0"));
  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.stdout.includes(`${HOOK}: first ships with 3.10.0`), result.stdout);
});

test("check-js requires the onboarding hook from the release that first ships it", (t) => {
  const result = check(withoutHook(t, "3.10.0"));
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.ok(result.stderr.includes(`${HOOK}: missing`), result.stderr);
});

test("check-js rejects a dev-built onboarding hook", (t) => {
  const root = fixture(t);
  mkdirSync(join(root, "hooks"), { recursive: true });
  writeFileSync(
    join(root, HOOK),
    readFileSync(BUILT_ONBOARD_HOOK, "utf8") + `// ${devMark(root)}\n`,
  );
  const result = check(root);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.ok(result.stderr.includes(`${HOOK}: carries the dev mark`), result.stderr);
});

/** The skill-set manifest (graph @nks/nks-dev, node #14570): its committed path and the release that first ships it. */
const MANIFEST = "skills-manifest.json";
const MANIFEST_FIRST = "4.19.0";

/** A fixture that is a git repository holding skills/, as the manifest's check needs. */
function gitFixture(t, v) {
  // The fixture with every output standing (the onboarding hook among them) at version v.
  const root = withoutHook(t, v);
  mkdirSync(join(root, "hooks"), { recursive: true });
  copyFileSync(join(REPO, HOOK), join(root, HOOK));
  const git = (...args) =>
    spawnSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  git("init", "-q");
  mkdirSync(join(root, "skills/verstak"), { recursive: true });
  writeFileSync(join(root, "skills/verstak/SKILL.md"), "---\nname: verstak\n---\n\ndoor\n");
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "fixture");
  return root;
}

async function manifestOf(root) {
  // A file URL: on Windows the ESM loader takes an absolute path only as file://.
  const { filesOnDisk, manifestText } = await import(
    pathToFileURL(join(root, "js/skills-manifest.mjs")).href
  );
  const version = /^export const VERSION = "([^"]+)";/m.exec(
    readFileSync(join(root, "js/delivery/version.ts"), "utf8"),
  )[1];
  return manifestText(version, filesOnDisk(root));
}

test("check-js lets the manifest be absent before the release that first ships it", (t) => {
  const result = check(gitFixture(t, "4.18.0"));
  assert.equal(result.status, 0, result.stderr);
  assert.ok(
    result.stdout.includes(`${MANIFEST}: first ships with ${MANIFEST_FIRST}`),
    result.stdout,
  );
});

test("check-js requires the manifest from the release that first ships it", (t) => {
  const result = check(withoutHook(t, MANIFEST_FIRST));
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.ok(result.stderr.includes(`${MANIFEST}: missing`), result.stderr);
});

test("check-js accepts a manifest equal to skills/ and rejects one that differs", async (t) => {
  const root = gitFixture(t, MANIFEST_FIRST);
  writeFileSync(join(root, MANIFEST), await manifestOf(root));
  const good = check(root);
  assert.equal(good.status, 0, good.stdout + good.stderr);
  // A skill text changed after the manifest was written: the manifest no longer equals skills/.
  writeFileSync(join(root, "skills/verstak/SKILL.md"), "---\nname: verstak\n---\n\nchanged\n");
  const stale = check(root);
  assert.equal(stale.status, 1, stale.stdout + stale.stderr);
  assert.match(stale.stderr, /skills-manifest\.json: differs from skills\//);
  // A manifest of another version names the version, not the files.
  writeFileSync(join(root, "skills/verstak/SKILL.md"), "---\nname: verstak\n---\n\ndoor\n");
  writeFileSync(
    join(root, MANIFEST),
    (await manifestOf(root)).replace(/"version": "[^"]+"/, '"version": "0.0.1"'),
  );
  const other = check(root);
  assert.equal(other.status, 1, other.stdout + other.stderr);
  assert.match(other.stderr, /skills-manifest\.json: version 0\.0\.1, the bridge 4\.19\.0/);
});

test("bundle-sync checks the release build before committing it", () => {
  const workflow = readFileSync(join(REPO, ".github/workflows/release-please.yml"), "utf8");
  const build = workflow.indexOf("run: make build-release");
  const check = workflow.indexOf("run: make check-js", build);
  const commit = workflow.indexOf("git commit", build);
  assert.ok(build >= 0 && check > build && commit > check);
});

for (const rel of OUTPUTS) {
  test(`check-js rejects a wrong embedded version in ${rel}`, (t) => {
    const root = fixture(t);
    const path = join(root, rel);
    const text = readFileSync(path, "utf8");
    // Leave the expected version elsewhere: substring presence is not equality.
    writeFileSync(
      path,
      `${text.replace(VERSION_LINE, 'var VERSION = "0.0.0-wrong";')}\n// ${text.match(VERSION_LINE)[0]}\n`,
    );
    const result = check(root);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.ok(result.stderr.includes(rel), result.stderr);
    assert.match(result.stderr, /version/);
  });
}

for (const kind of ["missing", "duplicate"]) {
  test(`check-js rejects a ${kind} embedded VERSION declaration`, (t) => {
    const root = fixture(t);
    const path = join(root, OUTPUTS[0]);
    const text = readFileSync(path, "utf8");
    writeFileSync(
      path,
      kind === "missing"
        ? text.replace(VERSION_LINE, "")
        : `${text}\n${text.match(VERSION_LINE)[0]}\n`,
    );
    const result = check(root);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /exactly one embedded VERSION/);
  });
}
