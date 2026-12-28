// Behavioural probes of the machine daemon's orchestration door through this delivery (the
// core's bridge/orchestra.ts, bridge/orchestra-door.ts, cli/orchestra.ts; graph @nks/nks-dev,
// nodes #7513, #7514, #8202): the flag, the named graph boundary and the daemon's local entrance,
// spoken in our words and our environment names. The daemon is real — raised by the subcommand
// against no server, for the door needs no session. The tact's reading of the queues is the
// sibling's suite, against its fake graph server; it is not repeated here.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { BRIEF_MAX } from "../bridge/orchestra-start.ts";
import { envName, ORCHESTRA, SPAWN_LINE, tool } from "../delivery/index.ts";
import { firstLineSpawn } from "../shared/spawned-for.ts";
import { BUILT_BRIDGE } from "./built.mjs";

const BRIDGE = process.env.VERSTAK_BRIDGE_PATH || BUILT_BRIDGE;
const CONSENT = { [envName("ORCHESTRA")]: "1" };
const NO_DAEMON = /the machine daemon is not running/;

function cli(args, env = {}) {
  const proc = spawn(process.execPath, [BRIDGE, "orchestra", ...args, "--lang", "en"], {
    env: { ...process.env, [envName("BRIDGE_NO_UPDATE")]: "1", ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let out = "";
  let err = "";
  proc.stdout.on("data", (c) => (out += c));
  proc.stderr.on("data", (c) => (err += c));
  return new Promise((resolve) => {
    proc.once("exit", (code, signal) => resolve({ code, signal, out, err }));
    setTimeout(() => proc.kill("SIGKILL"), 30_000).unref();
  });
}

function raiseDaemon(dir, env = {}) {
  const proc = spawn(process.execPath, [BRIDGE, "daemon", "--auth-dir", dir], {
    env: {
      ...process.env,
      // Status checks Orca's CLI schema. Keep this offline flag probe independent
      // of the host's installed launchers and their response times.
      PATH: dir,
      [envName("BRIDGE_NO_UPDATE")]: "1",
      // A leaked daemon of a failed probe leaves on its own long before the runner's patience.
      [envName("BRIDGE_DAEMON_IDLE_MS")]: "15000",
      ...env,
    },
    stdio: ["ignore", "ignore", "pipe"],
  });
  return () =>
    new Promise((resolve) => {
      if (proc.exitCode !== null || proc.signalCode !== null) return resolve();
      proc.once("exit", resolve);
      setTimeout(resolve, 5000).unref();
      proc.kill("SIGKILL");
    });
}

/** Until the daemon's door answers — or the cause why it never did. */
async function untilDoor(dir) {
  const until = Date.now() + 20_000;
  for (;;) {
    const r = await cli(["status", "--auth-dir", dir]);
    if (!NO_DAEMON.test(r.err)) return r;
    if (Date.now() > until) throw new Error(`the door never answered: ${r.err}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

function authDir(t) {
  const dir = mkdtempSync(join(tmpdir(), "verstak-orchestra-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const flagAt = (dir) => join(dir, "run", "orchestra.json");
const flagOf = (dir) => JSON.parse(readFileSync(flagAt(dir), "utf8"));

test("orchestra: no daemon — the op is refused aloud, nothing written", async (t) => {
  const dir = authDir(t);
  const r = await cli(["on", "--auth-dir", dir]);
  assert.equal(r.code, 1, `exit 1, not ${r.code}: ${r.err}${r.out}`);
  assert.match(r.err, NO_DAEMON, r.err);
  assert.ok(!existsSync(flagAt(dir)), "nothing was written without a daemon");
});

test("orchestra: on without the machine's consent — refused naming our variable, the flag untouched", async (t) => {
  const dir = authDir(t);
  const stop = raiseDaemon(dir);
  try {
    await untilDoor(dir);
    const r = await cli(["on", "--realm", "@x/one", "--auth-dir", dir]);
    assert.equal(r.code, 1, r.err);
    assert.match(r.err, /has not admitted the orchestrator/, r.err);
    assert.ok(r.err.includes(`${envName("ORCHESTRA")}=1`), r.err);
    // Run on pipes, as an agent's shell runs it: a terminal's consent is named, none is given.
    assert.match(r.err, /typed at a terminal/, r.err);
    assert.ok(!existsSync(flagAt(dir)), "the refusal wrote no flag");
  } finally {
    await stop();
  }
});

test("orchestra: on with consent — the flag lies next to the grant, the boundary grows, off clears", async (t) => {
  const dir = authDir(t);
  const stop = raiseDaemon(dir, CONSENT);
  try {
    await untilDoor(dir);
    const on = await cli(["on", "--realm", "@x/one", "--realm", "@x/two", "--auth-dir", dir]);
    assert.equal(on.code, 0, on.err);
    assert.match(on.out, /the orchestrator is on/);
    assert.deepEqual(flagOf(dir), { on: true, realms: ["@x/one", "@x/two"] });
    const more = await cli(["on", "--realm", "@x/three", "--auth-dir", dir]);
    assert.equal(more.code, 0, more.err);
    assert.deepEqual(flagOf(dir).realms, ["@x/one", "@x/two", "@x/three"], "on extends");
    const st = await cli(["status", "--auth-dir", dir]);
    assert.equal(st.code, 0, st.err);
    assert.match(st.out, /^on; named boundary: @x\/one, @x\/two, @x\/three/);
    const off = await cli(["off", "--auth-dir", dir]);
    assert.equal(off.code, 0, off.err);
    assert.match(off.out, /the orchestrator is off/);
    assert.deepEqual(flagOf(dir), { on: false, realms: [] });
    assert.match((await cli(["status", "--auth-dir", dir])).out, /^off/);
  } finally {
    await stop();
  }
});

// The permission to work without confirmations is the person's alone (graph @nks/nks-dev, nodes
// #14851, #14853): run on pipes, as an agent's shell runs it, `auto on` is refused and no word lands.
test("orchestra auto: an agent's shell is refused and writes nothing; off needs no terminal", async (t) => {
  const dir = authDir(t);
  const stop = raiseDaemon(dir);
  const word = () => {
    const f = join(dir, "run", "orchestra-auto.json");
    return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null;
  };
  try {
    await untilDoor(dir);
    const before = word();
    const r = await cli(["auto", "on", "--auth-dir", dir]);
    assert.equal(r.code, 1, r.out);
    assert.match(r.err, /only the person can take the confirmations away.*orchestra auto on/s);
    assert.ok(r.err.includes(`${envName("ORCHESTRA_AUTO")}=1`), r.err);
    assert.deepEqual(word(), before);
    assert.notEqual(word()?.on, true);
    assert.match((await cli(["auto", "maybe", "--auth-dir", dir])).err, /usage/);
    const off = await cli(["auto", "off", "--auth-dir", dir]);
    assert.equal(off.code, 0, off.err);
    assert.match(off.out, /work carefully/);
    assert.equal(word().on, false);
  } finally {
    await stop();
  }
});

// A short rN does not ride the api's REST doors; the refusal names the full address by the
// owner's real handle, never the @owner placeholder (graph @nks/nks-dev, node #8521).
test("orchestra: a short rN boundary is refused naming the full address, never @owner", async (t) => {
  const dir = authDir(t);
  const stop = raiseDaemon(dir, CONSENT);
  try {
    await untilDoor(dir);
    const on = await cli(["on", "--realm", "r5", "--auth-dir", dir]);
    assert.equal(on.code, 1, on.out);
    assert.match(on.err, /r5/, on.err);
    assert.match(on.err, /full address — the owner's handle\/slug from the list of graphs/, on.err);
    assert.doesNotMatch(on.err, /@owner/, on.err);
    const st = await cli(["status", "--auth-dir", dir]);
    assert.doesNotMatch(st.out, /r5/, st.out);
  } finally {
    await stop();
  }
});

test("orchestra: the flag outlives the daemon — a new daemon reads what lies", async (t) => {
  const dir = authDir(t);
  const first = raiseDaemon(dir, CONSENT);
  await untilDoor(dir);
  const on = await cli(["on", "--realm", "@x/kept", "--auth-dir", dir]);
  assert.equal(on.code, 0, on.err);
  await first();
  const second = raiseDaemon(dir, CONSENT);
  try {
    const st = await untilDoor(dir);
    assert.equal(st.code, 0, st.err);
    assert.match(st.out, /^on; named boundary: @x\/kept/);
  } finally {
    await second();
  }
});

test("orchestra: a line that is no known op is answered in our words, and the door stays alive", async (t) => {
  const dir = authDir(t);
  const stop = raiseDaemon(dir);
  const ask = (line) =>
    new Promise((resolve, reject) => {
      const s = connect(join(dir, "run", "orchestra.sock"));
      s.setTimeout(10_000, () => {
        s.destroy();
        reject(new Error("the door stayed silent"));
      });
      s.on("error", reject);
      s.on("connect", () => s.write(line + "\n"));
      let buf = "";
      s.on("data", (c) => {
        buf += c;
        const nl = buf.indexOf("\n");
        if (nl < 0) return;
        s.destroy();
        try {
          resolve(JSON.parse(buf.slice(0, nl)));
        } catch (e) {
          reject(e);
        }
      });
    });
  try {
    await untilDoor(dir);
    const junk = await ask(JSON.stringify({ op: "levitate", realms: [] }));
    assert.equal(junk.ok, false, JSON.stringify(junk));
    assert.match(junk.said, /orchestra: unknown op/, JSON.stringify(junk));
    const broken = await ask("{not json");
    assert.equal(broken.ok, false, JSON.stringify(broken));
    assert.match(broken.said, /orchestra: unknown op/, JSON.stringify(broken));
    const st = await cli(["status", "--auth-dir", dir]);
    assert.equal(st.code, 0, st.err);
    assert.match(st.out, /^off/);
  } finally {
    await stop();
  }
});

test("orchestra: the usage names the subcommand, the dry run and the launcher in our CLI help", async () => {
  const r = await cli([]);
  const said = `${r.out}${r.err}`;
  assert.match(
    said,
    /usage: orchestra <on\|off\|status\|step \[--dry-run\] \[--only case\/invite\]\|demands>/,
    said,
  );
  assert.match(
    said,
    /orchestra on --launcher <name> \[--adapter bb\|orca\|bridge\] \[--harness <name>\] \[--model <id>\]…/,
    said,
  );
  // A launcher's attributes without --launcher, or a dry run of anything but step, is no command.
  for (const args of [
    ["on", "--model", "m"],
    ["on", "--dry-run"],
  ]) {
    const bad = await cli(args);
    assert.equal(bad.code, 1, args.join(" "));
    assert.match(bad.err, /^usage: orchestra/, `${args.join(" ")}: ${bad.err}`);
  }
});

// on --launcher describes the launcher in mind before the flag moves (the core's
// bridge/orchestra-describe.ts); against no server the description cannot be read, and a name
// the description reading would not take is refused before any read — both leave no flag.
test("orchestra: on --launcher that cannot describe the launcher is refused in our words, no flag", async (t) => {
  const dir = authDir(t);
  const stop = raiseDaemon(dir, CONSENT);
  try {
    await untilDoor(dir);
    const long = "a".repeat(80);
    const tooLong = await cli(["on", "--launcher", long, "--model", "m", "--auth-dir", dir]);
    assert.equal(tooLong.code, 1, tooLong.out);
    assert.match(
      tooLong.err,
      new RegExp(`launcher name ${long} is longer than \\d+ characters`),
      tooLong.err,
    );
    assert.match(tooLong.err, /the flag is not moved/, tooLong.err);
    const unread = await cli(["on", "--launcher", "orca", "--auth-dir", dir]);
    assert.equal(unread.code, 1, unread.out);
    assert.match(unread.err, /the description of launcher orca did not read or write/, unread.err);
    assert.ok(!existsSync(flagAt(dir)), "no flag without the description");
  } finally {
    await stop();
  }
});

// The raised agent's one-line prompt: our spawned_for mark, the pair, then a brief sending it
// into its case by our case tool — short enough to be submitted, not left as a paste (the
// core's bridge/orchestra-start.ts refuses a longer one as brief_too_long; graph @nks/nks-dev,
// node #10537). The raise itself is the sibling's suite.
test("orchestra: the raised agent's prompt carries our mark and fits the submitted line", () => {
  const room = "42";
  const realm = "r5";
  const brief = ORCHESTRA.en.brief(realm, 12345, room, 999);
  assert.ok(
    brief.includes(realm) &&
      brief.includes(room) &&
      brief.includes(tool("collab")) &&
      !brief.includes(tool("case")),
    brief,
  );
  const prompt = `${SPAWN_LINE} ${JSON.stringify({ realm, spawned_for: { invite: 999, room: Number(room) }, karta: 12345 })} ${brief}`;
  assert.equal(SPAWN_LINE, "verstak/spawned_for:");
  assert.ok(prompt.length <= BRIEF_MAX, `${prompt.length} > ${BRIEF_MAX}: ${prompt}`);
  const seen = firstLineSpawn(prompt);
  assert.deepEqual(seen?.pair, { realm, invite: 999, room: Number(room) });
  assert.equal(seen?.karta, 12345);
});

test("orchestra: the dsh agent's brief opens with our launch line and joins the case", () => {
  const room = "42";
  const brief = ORCHESTRA.en.dshBrief("r5", 8498, room);
  assert.ok(brief.startsWith(`verstak r5 #8498 case ${room}`), brief);
  assert.ok(
    brief.includes(`join through ${tool("collab")}`) && !brief.includes(tool("case")),
    brief,
  );
});

// A clone of a repository Orca does not know runs in the daemon's background and is said in
// status and in the dry run, never hidden (the core's bridge/orchestra-clone.ts,
// orchestra-cloning.ts; the clone itself is the sibling's suite, against its fake orca).
test("orchestra: a clone is said in our words — its status line and both dry-run outcomes", () => {
  const line = ORCHESTRA.en.cloneOut(
    "github.com/o/r",
    "failed",
    "exit 128",
    "2026-11-10T10:00:00Z",
  );
  assert.equal(line, "clone of github.com/o/r: failed (exit 128) (2026-11-10T10:00:00Z)");
  assert.equal(
    ORCHESTRA.en.cloneOut("github.com/o/r", "cloning", "", "t"),
    "clone of github.com/o/r: cloning (t)",
  );
  const would = ORCHESTRA.en.planClone("https://github.com/o/r", "/src/o/r");
  assert.match(would, /would clone https:\/\/github\.com\/o\/r into \/src\/o\/r/, would);
  const refused = ORCHESTRA.en.planNoClone("clone_refused (not_allowed)");
  assert.match(refused, /would not clone: clone_refused \(not_allowed\)/, refused);
  const running = ORCHESTRA.en.planNoClone("cloning");
  assert.doesNotMatch(running, /would not clone/, running);
  assert.match(running, /a clone is already running/, running);
});
