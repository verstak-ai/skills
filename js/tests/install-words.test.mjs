// The words of the first installation, the command in PATH, the sign-in, the skills subcommand
// and the orchestrator's default (graph @nks/nks-dev, nodes #14570, #14646, #14655), in our
// words: every code of the contract with the doors has a word and never shows the code; a
// refusal before the first write says the machine is whole; the command is ours; the words
// name our home and our variable, never another delivery's.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { COMMAND, envName, HOME_BRIDGE_FILE, HOME_DIR } from "../delivery/product.ts";
import { CHILDREN } from "../delivery/words/children.ts";
import { CLI } from "../delivery/words/cli.ts";
import { HARNESS } from "../delivery/words/doctorharness.ts";
import { INSTALL } from "../delivery/words/install.ts";
import { LOGIN } from "../delivery/words/login.ts";
import { ORACLE_WORDS } from "../delivery/words/oracle.ts";
import { ORCHESTRA } from "../delivery/words/orchestra.ts";
import { ORCHESTRA_AUTO } from "../delivery/words/orchestra-auto.ts";
import { PERSON } from "../delivery/words/person.ts";
import { SKILL_CATCHUP } from "../delivery/words/skillcatchup.ts";
import { SKILLS } from "../delivery/words/skills.ts";
import { UPDATE } from "../delivery/words/update.ts";
import { REPO } from "./built.mjs";

// The name of the retired delivery is banned in tracked text; the RegExp is built in two parts.
const OTHER = new RegExp("is" + "kron|nks\\.lab", "i");

test("install: every step code and refusal code has a word, and the word never is the code", () => {
  const steps = [
    "bridge.laid",
    "bridge.same",
    "command.laid",
    "command.same",
    "command.foreign",
    "command.failed",
    "path.written",
    "path.same",
    "path.present",
    "path.skipped",
    "path.unknown",
    "path.torn",
    "path.edited",
    "path.failed",
    "opencode.laid",
    "opencode.same",
    "opencode.absent",
    "opencode.package",
    "opencode.link",
    "opencode.edited",
    "opencode.failed",
    "setup.laid",
    "setup.same",
    "setup.link",
    "setup.edited",
    "setup.failed",
    "roles.laid",
    "roles.same",
    "roles.edited",
    "roles.failed",
    "skills.laid",
    "skills.same",
    "skills.edited",
    "skills.foreign",
    "skills.failed",
    "orchestra.off",
    "orchestra.same",
    "orchestra.failed",
    "auto.on",
    "auto.refused",
    "auto.failed",
  ];
  const refusals = [
    "usage",
    "node",
    "dev_build",
    "not_published",
    "other_bytes",
    "manifest",
    "network",
    "home_link",
    "home_foreign",
    "record",
    "busy",
    "write",
  ];
  const said = { path: "/home/u/.verstak-bridge/verstak-bridge.mjs", why: "EACCES" };
  for (const code of steps) {
    const w = INSTALL.en.step(code, said);
    assert.ok(w.length > code.length, code);
    assert.ok(!/^[a-z]+(\.[a-z]+)?$/.test(w), `${code}: the word is the code`);
  }
  for (const code of refusals) assert.ok(INSTALL.en.refused(code, said).length > code.length, code);
  // A code outside the contract shows itself: the door reads it, the person sees the gap.
  assert.equal(INSTALL.en.step("bridge.nothing", said), "bridge.nothing");
});

test("install: a step that failed says the rest stands — the bridge is home before any of them", () => {
  const said = { path: "/h/.zshenv", why: "EACCES" };
  for (const code of ["command", "path", "opencode", "setup", "roles", "skills"]
    .map((part) => `${part}.failed`)
    .concat("command.foreign", "path.unknown", "path.torn", "path.edited", "skills.foreign")) {
    assert.match(INSTALL.en.step(code, said), /The rest is installed\./, code);
    assert.doesNotMatch(INSTALL.en.step(code, said), /Nothing on the machine has changed/, code);
  }
});

test("install: a refusal before the first write says the machine is whole; our command is named", () => {
  const said = { path: "/h", why: "v4.19.0" };
  for (const code of [
    "usage",
    "dev_build",
    "not_published",
    "other_bytes",
    "manifest",
    "network",
    "home_link",
    "home_foreign",
    "record",
  ])
    assert.match(INSTALL.en.refused(code, said), /Nothing on the machine has changed\./, code);
  assert.equal(COMMAND, "verstak");
  assert.match(
    INSTALL.en.step("command.laid", { path: "/u/bin/verstak", why: "" }),
    /✓ the verstak command: \/u\/bin\/verstak/,
  );
  assert.match(
    INSTALL.en.step("orchestra.failed", said),
    /Turn it off yourself: verstak orchestra off/,
  );
  assert.match(
    INSTALL.en.planned("4.19.0", "/a\n/b"),
    /Verstak 4\.19\.0 would go here:\n\/a\n\/b\nNothing is written\./,
  );
  assert.match(INSTALL.en.installed("4.19.0"), /Verstak 4\.19\.0 is installed/);
  assert.match(
    INSTALL.en.uninstalled(false, "/h", true),
    /sign-in and the state stay in \/h.*named above/,
  );
  assert.doesNotMatch(INSTALL.en.notOurs(), OTHER);
});

test("the command's help names our command and our server; the .cmd words are ASCII", () => {
  const usage = PERSON.en.usage("4.19.0");
  assert.match(usage, /^Verstak 4\.19\.0\n/);
  for (const c of [
    "login",
    "status",
    "doctor",
    "update",
    "skills",
    "stop <seat>",
    "orchestra",
    "prepare",
    "use <en|url>",
    "install",
    "uninstall",
    "version",
  ])
    assert.match(usage, new RegExp(`^  verstak ${c.replace(/[<>|]/g, "\\$&")}\\s`, "m"), c);
  assert.equal(PERSON.en.about("nope"), null);
  assert.match(PERSON.en.about("status") ?? "", /^verstak status \[--json\]/);
  assert.match(PERSON.en.about("use") ?? "", /en — mcp\.verstak\.ai/);
  for (const w of [PERSON.en.cmdNoBridge(), PERSON.en.cmdNoNode(22)])
    assert.ok(!/[^\x20-\x7E]/.test(w), w);
  assert.doesNotMatch(
    usage + PERSON.en.title("1", "s") + PERSON.en.next("verstak doctor", "x"),
    OTHER,
  );
});

test("login, skills and the harness doctor: a refusal names what is whole and what to do", () => {
  assert.match(LOGIN.en.device("https://l", "ABCD", "12:00"), /code ABCD, valid until 12:00/);
  assert.match(
    LOGIN.en.noTerminal("verstak login"),
    /Run it in a terminal yourself: verstak login/,
  );
  assert.match(SKILLS.en.foreign("a, b"), /nothing was written.*a, b/);
  assert.match(SKILLS.en.edited("a"), /left as they are/);
  assert.match(SKILLS.en.notInstalled("verstak skills install"), /verstak skills install/);
  const H = HARNESS.en;
  assert.match(H.skillsEdited("a, b"), /the bridge neither updates nor removes them: a, b/);
  assert.match(
    H.skillsUnfinished("verstak update"),
    /the next taking of a seat finishes it, or verstak update/,
  );
  assert.match(
    H.skillsRecordBad("/h/skills.json"),
    /the bridge leaves the skills alone; remove the file/,
  );
  assert.ok(!("skillsRetiredChanged" in H), "the retired words are gone");
});

test("the orchestrator's default: status says by whose word it is on and how to turn it off", () => {
  const O = ORCHESTRA.en;
  assert.match(
    O.statusBy("default", "verstak orchestra off"),
    /^on by default, the person did not switch it on themselves; to switch off: verstak orchestra off$/,
  );
  assert.match(O.statusBy("terminal", "x"), /switched on by the person at a terminal/);
  assert.match(
    O.statusBy("variable", "x"),
    new RegExp(`admitted by the variable ${envName("ORCHESTRA")}`),
  );
  assert.match(O.statusLaunchers("bb, claude"), /launchers of this machine: bb, claude/);
  assert.match(O.statusLeftOut("dsh"), /no careful permission mode can be set for them here/);
  assert.match(
    O.defaultNotice("verstak orchestra off"),
    /^Tell the person: the orchestrator is on by default on this machine.*verstak orchestra off$/,
  );
  assert.match(O.registered("bb", "12", "h"), /written in mind \(#12\) with default values: h/);
  assert.equal(O.registered("bb", "", "h"), "launcher bb written in mind with default values: h");
  assert.match(O.registerFailed("", "why"), /launcher of this machine not written in mind/);
  assert.match(O.leadRead("10:00", 5), /within 5 min/);
});

test("the raised agents' mode: only the person takes confirmations away, the way back is named", () => {
  const A = ORCHESTRA_AUTO.en;
  const variable = envName("ORCHESTRA_AUTO");
  assert.match(A.careful("ON"), /work carefully.*Only the person.*typing at a terminal: ON$/);
  for (const by of ["terminal", "variable", "inherited", "command"]) {
    const said = A.auto(by, "OFF");
    assert.match(said, /without confirmations \(.+\)\. To return to the careful mode: OFF$/);
    assert.doesNotMatch(said, /undefined/);
  }
  assert.ok(A.auto("variable", "OFF").includes(variable));
  assert.match(A.notAdmitted("ON"), /nothing is written.*hand the person this command/);
  assert.ok(A.notAdmitted("ON").includes(`${variable}=1`));
  assert.match(A.price(), /without confirmations/);
  assert.match(ORCHESTRA.en.usage(), /orchestra auto <on\|off>/);
  assert.match(CLI.en.usage("4.20.0", ""), /auto on\|auto off/);
});

test("the catch-up words: the bridge lays its own flat set; foreign names are the person's decision", () => {
  const S = SKILL_CATCHUP.en;
  assert.ok(!("gate" in S) && !("audit" in S), "the writer gate and the audit are gone with npx");
  assert.match(
    S.notice(
      "~/.agents/skills",
      "verstak-ai/skills",
      "4.18.0",
      "4.19.0",
      "manual",
      "verstak update",
    ),
    /the bridge lays its own flat set itself only from a release build/,
  );
  assert.match(
    S.foreign("~/.agents/skills", "4.18.0", "4.19.0", '["a"]'),
    /nothing was written.*\["a"\].*theirs to decide/,
  );
  assert.match(
    S.failed("~/.agents/skills", "4.18.0", "4.19.0", "E", "verstak skills install"),
    /Every skill on the disk is whole; the bridge tries again at the next seat-taking/,
  );
  assert.match(
    S.updated("r", "4.18.0", "4.19.0", "s", true, "", ""),
    /"r" v4\.18\.0 → v4\.19\.0, stamp s; reread the verstak skill/,
  );
  assert.match(
    S.updated("r", "4.19.0", "4.19.0", "s", false, '["x"]', "y"),
    /the interrupted laying of v4\.19\.0 is finished.*no rereading is needed.*Retired names removed: \["x"\]\. Changed on this machine and left as they are: y\./,
  );
});

test("the quota word: one line when repeated, the billing doors once; hidden tools are named", () => {
  const O = ORACLE_WORDS.en;
  const again = O.quotaExhausted({ kind: "secretary", repeated: true, unlocked: true });
  assert.ok(!again.includes("\n"), again);
  assert.match(
    again,
    /the Case Secretary is still paused.*do not tell them again and do not repeat the call.*Work with the direct tools \(verstak_orient, verstak_case/,
  );
  const first = O.quotaExhausted({
    kind: "oracle",
    byokErrors: ["a", "b", "c"],
    unlocked: false,
    repeated: false,
  });
  assert.match(first, /The model the human chose refused: a; b\./);
  assert.match(first, /top up — \/me\/billing\?tab=pay.*\/me\/companion#byok/);
  assert.doesNotMatch(first, /direct graph and case tools/);
  assert.match(
    O.hiddenToolsNote("verstak_oracle", "verstak_orient, verstak_case"),
    /^\[bridge\] verstak_oracle: hidden in this session — do not call them\. Open here: verstak_orient, verstak_case\./,
  );
  assert.match(
    O.directToolsUnlockedNote(),
    /load the `verstak` skill and read references\/direct\.md.*tell the human to restart the session/,
  );
});

test("the CLI help and the update words name the new subcommands and our home update, never npx", () => {
  const usage = CLI.en.usage("4.19.0", "");
  for (const line of [
    /verstak-bridge\.mjs install \[--plan\] \[--json\] \[--door <host>@<version>\] \[--no-modify-path\] \[--no-orchestra \| --auto\]/,
    /verstak-bridge\.mjs uninstall \[--purge\]/,
    /verstak-bridge\.mjs skills <install\|status\|remove>/,
    /verstak-bridge\.mjs login \[--json\] \[--no-browser\]/,
  ])
    assert.match(usage, line);
  assert.match(
    UPDATE.en.moveFlat(),
    new RegExp(`^node ~/${HOME_DIR}/${HOME_BRIDGE_FILE} update \\(it lays the skills too`),
  );
  assert.doesNotMatch(UPDATE.en.moveFlat() + CLI.en.stepSkills("SETUP.md", true), /npx/);
  // No word of the delivery names the tool the wave retired.
  const words = readdirSync(new URL("../delivery/words", import.meta.url));
  assert.ok(!words.some((f) => /^(holonslice|mindslice|standards)\.ts$/.test(f)), words.join());
});

test("the help names prepare's present flags, none the binding retired", () => {
  const line = CLI.en
    .usage("4.19.0", "")
    .split("\n")
    .find((l) => l.includes(`${HOME_BRIDGE_FILE} prepare `));
  assert.ok(line, "the help has a line for prepare");
  for (const flag of ["--mode", "--ensure", "--roles", "--mute-onboard"])
    assert.ok(line.includes(flag), flag);
  assert.doesNotMatch(line, /--contract|--stamp|--case|cover, stubs/);
});

test("uninstall --purge warns that the bridge's whole directory goes, a file of one's own with it", () => {
  const usage = CLI.en
    .usage("4.19.0", "")
    .split("\n")
    .find((l) => l.includes(`${HOME_BRIDGE_FILE} uninstall `));
  assert.match(usage, /--purge — the whole bridge home too: .*any other file put there/);
  const done = INSTALL.en.uninstalled(true, `/u/${HOME_DIR}`, true);
  assert.ok(done.includes(`the whole /u/${HOME_DIR}`) && /any other file/.test(done), done);
  for (const purged of [true, false])
    assert.doesNotMatch(INSTALL.en.uninstalled(purged, "/h", true), /what is not ours stays/i);
  assert.match(
    JSON.stringify(readFileSync(join(REPO, "SETUP.md"), "utf8")),
    /a file of your own put there/,
  );
});

test("launch and recovery preserve the invitation and distinguish retry from an uncertain launch", () => {
  const hint = ORCHESTRA.en.bbStandBrief("/work dir", '{"invite":42,"room":"abc"}');
  assert.match(hint, /cwd="\/work dir"/);
  assert.match(hint, /spawned_for=\{"invite":42,"room":"abc"\}/);
  const a = ORCHESTRA_AUTO.en;
  assert.match(a.unfinishedContinue("abc", "build", 2), /abc.*build.*2/);
  assert.match(a.dueContinue("abc", "deadline"), /abc.*deadline/);
  assert.match(a.stalledSignal("build", 3), /build.*3/);
  for (const kind of ["retry", "unclear"]) {
    const line = CHILDREN.en.unit({
      kind,
      room: "abc",
      invite: 42,
      since: "10:00",
      reason: "offline",
      until: "11:00",
    });
    assert.match(line, /abc.*42.*offline/);
    assert.ok(line.includes("11:00") === (kind === "retry"));
  }
});
