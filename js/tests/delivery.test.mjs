// The delivery layer's own contracts: one version, stamped in one place and mirrored
// by the plugin manifest; the channel mark in the build; the satellite entry code
// launching this delivery's home bridge; the server address and names it ships.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { BUILD_TOOL_PREFIX, parseConfig } from "../delivery/config.ts";
import { CONTEXT_DOOR } from "../delivery/context-gate.ts";
import { DEFAULT_LANG, langOfServer, LANGS } from "../delivery/lang.ts";
import {
  BRIDGE_FILE,
  BRIDGE_NAME,
  BUILD_SERVER_URL,
  DSH_PROFILE,
  HOME_BRIDGE_FILE,
  HOME_DIR,
  PRODUCT,
  SATELLITE_CODE,
} from "../delivery/product.ts";
import {
  FRAME_MARK,
  MODEL_HEALTH_HEADER,
  ORACLE_PLAN_CAPABILITY,
  ORCHESTRA_HEADER,
  serverProtocol,
  STRUCTURED_CAPABILITY,
  tool,
  TOOL_PREFIX,
} from "../delivery/protocol.ts";
import { casesLeft } from "../opencode/casesleft.ts";
import { W as leadWords } from "../opencode/leadwords.ts";
import { versionIn } from "../shared/version.ts";
import { BUILT_BRIDGE, BUILT_CHANNEL, REPO } from "./built.mjs";

const SOURCE = "js/delivery/version.ts";
const read = (rel) => readFileSync(join(REPO, rel), "utf8");
const source = read(SOURCE);

function tsFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? e.name === "node_modules"
        ? []
        : tsFiles(join(dir, e.name))
      : e.name.endsWith(".ts")
        ? [join(dir, e.name)]
        : [],
  );
}

test("release-please stamps the version in the delivery layer and nowhere else in js/", () => {
  const config = JSON.parse(read("release-please-config.json"));
  const generic = config.packages["."]["extra-files"]
    .filter((f) => f.path.startsWith("js/"))
    .map((f) => f.path);
  assert.deepEqual(generic, [SOURCE]);
  assert.match(source, /^export const VERSION = "\d+\.\d+\.\d+"; \/\/ x-release-please-version$/m);
  const stamped = tsFiles(join(REPO, "js")).filter((f) =>
    readFileSync(f, "utf8").includes("x-release-please-version"),
  );
  assert.deepEqual(stamped, [join(REPO, SOURCE)]);
});

test("the built bridge carries the plugin's version and the mark of its channel", () => {
  const version = /^export const VERSION = "([^"]+)"/m.exec(source)[1];
  const mark = /^export const CHANNEL_MARK: string = "([^"]+)";$/m.exec(source)[1];
  const name = /^export const BUILD_MARK = "([^"]+)";$/m.exec(source)[1];
  assert.equal(mark, `${name}:dev`);
  assert.equal(name, `${PRODUCT}-build`);
  assert.equal(version, JSON.parse(read(".claude-plugin/plugin.json")).version);
  const bridge = readFileSync(BUILT_BRIDGE, "utf8");
  assert.match(bridge, new RegExp(`^var VERSION = "${version.replaceAll(".", "\\.")}";`, "m"));
  // The dev build carries the dev mark; the committed outputs of a release PR carry the release's.
  const built = BUILT_CHANNEL === "release" ? `${name}:release` : mark;
  assert.ok(bridge.includes(`"${built}"`), `the ${BUILT_CHANNEL} bridge must carry ${built}`);
});

test("versionIn reads this delivery's bridge and not another's", () => {
  const text = (mark) => `const VERSION = "9.9.9";\n${mark ? `var CHANNEL_MARK = "${mark}";` : ""}`;
  assert.equal(versionIn(text("other-build:release")), null, "another product's release");
  assert.equal(versionIn(text("other-build:dev")), null, "another product's dev build");
  assert.equal(versionIn(text(`${PRODUCT}-build:release`)), "9.9.9", "this product's release");
  assert.equal(versionIn(text(`${PRODUCT}-build:dev`)), "9.9.9", "this product's dev build");
  assert.equal(versionIn(text("")), "9.9.9", "the single-file bridge, released without a mark");
});

test("the satellite entry code launches this delivery's home bridge", () => {
  assert.ok(
    SATELLITE_CODE.includes(`homedir(),'${HOME_DIR}','${HOME_BRIDGE_FILE}')`),
    `SATELLITE_CODE must join ${HOME_DIR}/${HOME_BRIDGE_FILE}: ${SATELLITE_CODE}`,
  );
});

test("the dsh profile ships in the door's references, our bridge and variables only (graph @nks/nks-dev, node #10777)", () => {
  assert.equal(DSH_PROFILE, "references/dsh-profile.yml");
  const profile = readFileSync(
    join(import.meta.dirname, "..", "..", "skills", "verstak", DSH_PROFILE),
    "utf8",
  );
  assert.match(profile, /\.verstak-bridge\/verstak-bridge\.mjs/);
  assert.match(profile, /VERSTAK_BRIDGE_TOKEN/);
});

test("the names our skills write stay the bridge's names", () => {
  assert.equal(BRIDGE_NAME, "verstak-bridge");
  assert.equal(HOME_DIR, ".verstak-bridge");
  assert.equal(HOME_BRIDGE_FILE, "verstak-bridge.mjs");
  assert.equal(BRIDGE_FILE, "verstak-bridge.mjs");
  // The build values; this process may run under a machine's config.json, so the live
  // ones are held to the build only in the bridge's black-box suite.
  assert.equal(BUILD_TOOL_PREFIX, "verstak_");
  assert.equal(tool("stand"), `${TOOL_PREFIX}stand`);
  assert.equal(BUILD_SERVER_URL, "https://mcp.verstak.ai/");
  assert.equal(STRUCTURED_CAPABILITY, "verstak/structured");
  assert.equal(ORACLE_PLAN_CAPABILITY, "verstak/oracle-plan");
  assert.equal(serverProtocol.refusal, "verstak/refusal");
  assert.equal(FRAME_MARK, "[verstak]");
});

test("one language, whatever the server", () => {
  assert.deepEqual([...LANGS], ["en"]);
  assert.equal(DEFAULT_LANG, "en");
  for (const url of [BUILD_SERVER_URL, "https://example.org/mcp", "not a url"])
    assert.equal(langOfServer(url), "en");
});

test("the launch line has this delivery's own word: the sibling's line does not raise this plugin", async () => {
  const { LAUNCH_LINE, LAUNCH_WORD } = await import("../delivery/patterns/launch.ts");
  assert.notEqual(LAUNCH_WORD, "start", "the sibling delivery's launch word");
  assert.match(`${LAUNCH_WORD} @o/g #931 case #12 from @a:b`, LAUNCH_LINE);
  // A bare seat name is a seat address too, as the board prints it.
  assert.equal(
    LAUNCH_LINE.exec(`${LAUNCH_WORD} @o/g #931 case #12 from m.repo.model`)?.[4],
    "m.repo.model",
  );
  assert.doesNotMatch("start @o/g #931 case #12", LAUNCH_LINE);
  assert.doesNotMatch("Verstak review PR #143", LAUNCH_LINE);
  const spelled = [];
  for (const f of [
    "skills/verstak/SKILL.md",
    ...readdirSync(join(REPO, "skills/verstak/methods")).map((n) => `skills/verstak/methods/${n}`),
    ...readdirSync(join(REPO, "skills/verstak/references"))
      .filter((n) => n.endsWith(".md"))
      .map((n) => `skills/verstak/references/${n}`),
    ".claude/settings.json",
  ]) {
    for (const m of read(f).matchAll(
      /\b(\w+) (?:<graph>|graph|GRAPH) (?:<role>|role|ROLE) case #N/g,
    ))
      spelled.push(`${f}: ${m[1]}`);
  }
  assert.ok(spelled.length > 0);
  assert.deepEqual(
    spelled.filter((s) => !s.endsWith(`: ${LAUNCH_WORD}`)),
    [],
  );
});

test("config.json keeps what is valid and says every refusal", () => {
  const said = [];
  const say = (w) => said.push(w);
  assert.deepEqual(parseConfig('{"server":"https://x.example/mcp","tool_prefix":"kit_"}', say), {
    server: "https://x.example/mcp",
    tool_prefix: "kit_",
  });
  assert.deepEqual(said, []);
  assert.deepEqual(parseConfig("[]", say), {});
  assert.deepEqual(parseConfig('{"tool_prefix":"kit","server":"https://ok.example/","x":1}', say), {
    server: "https://ok.example/",
  });
  assert.equal(said.length, 3, said.join("\n"));
  assert.match(said[1], /unknown key "x"/);
  assert.match(said[2], /"tool_prefix" must match/);
});

// The server's own English prose (nks-mcp src/formatters/room.ts): a false "none" ends a lead
// too early, so an answer read as neither must throw, never count as none.
test("a lead's last case is read off the English server prose", async () => {
  const left = (text) =>
    casesLeft({ request: async () => ({ content: [{ type: "text", text }] }) }, "");
  assert.equal(
    await left("Cases of this session (2):\n  №652 · zachin — sitting · @h:n\n  №7 — sitting"),
    2,
  );
  for (const none of [
    "No cases under the narrowing you asked for. The listing answers BOTH halves when you ask for neither — where you sit and who calls you — so drop 'relation' before reading this as \"no cases\".",
    "No cases of @h:x under the narrowing you asked for.",
    "No cases: the seat @h:x sits in none and is called to none.",
    "No cases: this session's standings sit in none and are called to none.",
  ])
    assert.equal(await left(none), 0, none);
  for (const unread of [
    "Cases of this session (1):",
    "Cases of this session (1):\n  1f0c2a9e-… — sitting",
    "\u0414\u0435\u043b \u043f\u043e\u0434 \u0437\u0430\u043f\u0440\u043e\u0448\u0435\u043d\u043d\u044b\u043c \u0441\u0443\u0436\u0435\u043d\u0438\u0435\u043c \u043d\u0435\u0442.", // the Russian "none",
    "No case is held on #5.",
  ])
    await assert.rejects(left(unread), /unread answer/, unread);
});

// The context recovery gate (the core's bridge/context-gate.ts) releases its mark when the door
// skill alone is loaded again: that door is our one skill, by its frontmatter name.
test("the context gate's door is our skill", () => {
  const door = /^name:\s*(\S+)$/m.exec(
    readFileSync(join(REPO, "skills", "verstak", "SKILL.md"), "utf8"),
  )?.[1];
  assert.equal(CONTEXT_DOOR, door);
});

// A lead child's end (core 8.17.0): the plugin no longer retells the child's last text to the
// parent — the server's child_ended tells the parent of the seat's end; the plugin logs one line.
test("a lead child's end is a log line naming the server's child_ended, not a retold report", () => {
  const said = leadWords().endSaid("child", "it left its seat");
  assert.equal(
    said,
    "Verstak: subagent child has ended — it left its seat; the server tells the parent of its seat's end (child_ended)",
  );
  assert.match(said, /^Verstak: /);
});

// Live orchestrator invites poll headers (graph @nks/nks-dev, node #15101).
test("model health header derives from the product name beside the orchestra header", () => {
  assert.equal(ORCHESTRA_HEADER, "X-Verstak-Orchestra");
  assert.equal(MODEL_HEALTH_HEADER, "X-Verstak-Model-Health");
});
