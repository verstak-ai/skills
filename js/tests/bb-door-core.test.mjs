// The BB plugin's door against the core of this very tree (graph @nks/nks-dev, nodes #14570,
// #14651): extensions/bb-verstak/door calls the built bridge's own `install --json`, published by
// a stand-in GitHub. The plugin's suite speaks to a paper core; here the two sides meet — the
// plan of the real core in our words, read by the door's own reader of the protocol; and a file
// of a working copy refused by the core, read by the same reader as the refusal it is.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { Door } from "../../extensions/bb-verstak/door/index.ts";
import { sayAnswer, sayPlan } from "../../extensions/bb-verstak/setup-say.ts";
import { BRIDGE_FILE, BRIDGE_SKILL, envName, HOME_DIR } from "../delivery/product.ts";
import { VERSION } from "../delivery/version.ts";
import { filesOnDisk, manifestText } from "../skills-manifest.mjs";
import { BUILT_BRIDGE, REPO } from "./built.mjs";

/** The dev build as the release publishes it: the same bytes with the channel mark of a release. */
const DEV = readFileSync(BUILT_BRIDGE, "utf8");
const RELEASE = DEV.replaceAll('"verstak-build:dev"', '"verstak-build:release"');
const CORE = `skills/${BRIDGE_SKILL}/scripts/${BRIDGE_FILE}`;
const blob = (text) =>
  createHash("sha1")
    .update(`blob ${Buffer.byteLength(text)}\0`)
    .update(text)
    .digest("hex");
const PARTS = ["bridge", "command", "path", "opencode", "setup", "roles", "skills"];

/**
 * A stand-in GitHub under this tree's version: it serves `served` at the core's address and names
 * `published` in the manifest — the same text for an honest release, another for a tampered one.
 */
async function standIn(published, served = published) {
  const files = filesOnDisk(REPO).map((f) =>
    f.path === CORE ? { ...f, sha: blob(published) } : f,
  );
  const asked = [];
  const server = createServer((req, res) => {
    const url = req.url ?? "";
    asked.push(url);
    if (url === "/releases/latest")
      return void res.writeHead(302, { location: `/o/r/releases/tag/v${VERSION}` }).end();
    if (url === `/raw/v${VERSION}/skills-manifest.json`)
      return void res.end(manifestText(VERSION, files));
    if (url === `/raw/v${VERSION}/${CORE}`) return void res.end(served);
    res.writeHead(404).end();
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const at = `http://127.0.0.1:${server.address().port}`;
  return {
    asked,
    env: {
      [envName("BRIDGE_RELEASES_PAGE_URL")]: `${at}/releases/latest`,
      [envName("BRIDGE_RAW_URL")]: `${at}/raw`,
    },
    stop: async () => {
      server.closeAllConnections();
      await new Promise((r) => server.close(r));
    },
  };
}

/** A door on an isolated home; nothing here reaches the machine's own home or GitHub. */
async function doorScene(t, fn) {
  const root = mkdtempSync(join(tmpdir(), "verstak-bb-door-"));
  const home = join(root, "home");
  const files = join(root, "plugin-files");
  mkdirSync(home);
  mkdirSync(files);
  // Model an installed program before its first launch, with no settings yet.
  mkdirSync(join(root, "OpenCode.app"));
  const source = await standIn(RELEASE);
  const was = { ...process.env };
  for (const k of Object.keys(process.env)) if (k.startsWith(envName(""))) delete process.env[k];
  Object.assign(process.env, source.env, {
    HOME: home,
    USERPROFILE: home,
    [envName("DOCTOR_APPS")]: root,
    [envName("BRIDGE_NO_UPDATE")]: "1",
    [envName("BRIDGE_NO_BROWSER")]: "1",
    [envName("ORCHESTRA_DEFAULT")]: "0",
  });
  let memory = {};
  const d = { told: [], choices: { auto: true, lang: "en", orchestra: true }, files, home };
  d.door = new Door({
    door: "bb@0.1.0",
    dir: () => files,
    bridge: async () => ({ path: join(home, HOME_DIR, BRIDGE_FILE), own: false }),
    choices: async () => d.choices,
    memory: { get: async () => memory, set: async (m) => void (memory = m) },
    onReady: async () => {},
    tell: (o) => void d.told.push(o),
    log: () => {},
    lookMs: 50,
    retryMs: [50],
  });
  try {
    await fn({ ...d, source, home });
  } finally {
    d.door.stop();
    for (const k of Object.keys(process.env)) delete process.env[k];
    Object.assign(process.env, was);
    await source.stop();
    rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}
const codes = (o, event = "step") => o.events.filter((e) => e.event === event).map((e) => e.code);

test("the plan of the real core names every part in our words, and writes nothing", async (t) => {
  await doorScene(t, async (d) => {
    const o = await d.door.plan();
    assert.deepEqual(
      [o.kind, o.exit, o.foreign, o.tag],
      ["planned", 0, [], `v${VERSION}`],
      o.words,
    );
    assert.deepEqual([...new Set(codes(o, "plan"))], PARTS);
    assert.deepEqual(
      [readdirSync(d.home), readdirSync(d.files)],
      [[], []],
      "a plan writes nothing",
    );
    const said = sayPlan(o, "en");
    assert.match(said, new RegExp(`^The installation of Verstak v${VERSION} will put here:`));
    for (const part of [
      "the bridge",
      "the verstak command",
      "subagent roles",
      "skills",
      "uninstall",
    ])
      assert.ok(said.includes(part), `${part} missing from:\n${said}`);
    assert.ok(
      said.includes(`node "${join(process.env.HOME, HOME_DIR, BRIDGE_FILE)}" uninstall`),
      said,
    );
    // The setting off: the plan carries the refusal of the orchestrator.
    d.choices.orchestra = false;
    assert.ok(codes(await d.door.plan(), "plan").includes("orchestra"));
    assert.ok(
      d.source.asked.includes(`/raw/v${VERSION}/${CORE}`),
      "the core was taken from the release's address",
    );
  });
});

test("a file of a working copy is refused by the core and read by the door as that refusal", async (t) => {
  await doorScene(t, async (d) => {
    // The release names other bytes than the file at its address: the core's own check refuses it.
    const other = await standIn(`${RELEASE}\n// other bytes\n`, RELEASE);
    Object.assign(process.env, other.env);
    try {
      const o = await d.door.setup();
      assert.deepEqual([o.kind, o.exit], ["refused", 1], o.words);
      const end = o.events.find((e) => e.event === "failed");
      assert.deepEqual([end?.code, end?.needs], ["other_bytes", "release"]);
      const said = sayAnswer(o, "en", true, "");
      assert.match(said, /is not the release's bytes|its content is not what the release/);
      assert.match(said, /Verstak is not installed/);
      assert.deepEqual(
        readdirSync(d.home),
        [],
        "a refusal before the first write leaves the home as it was",
      );
    } finally {
      await other.stop();
    }
  });
});
