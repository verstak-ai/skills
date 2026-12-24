// The door to the core's installation (graph @nks/nks-dev, #14570, #14651): what it does on every
// outcome of `install --json`, and when it asks again by itself.
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import test from "node:test";
import type { NodeLook, Outcome } from "./door/index.ts";
import { doorOn, event, onMachine, NODE, settle, TAG, until, WHOLE } from "./door-kit.ts";

test("no core: the fresh tag's file is downloaded and its install called by the found Node, the events are read", async () => {
  await onMachine(async (m) => {
    m.control({ out: WHOLE, words: "✓ bridge", lays: true });
    const t = doorOn(m);
    t.keep();
    await until("the outcome", () => t.told.length > 0);
    await t.stop();
    assert.deepEqual(m.asked, ["/releases/latest", `/raw/${TAG}/skills/verstak/scripts/verstak-bridge.mjs`]);
    const [call, ...more] = m.calls();
    assert.deepEqual(more, []);
    assert.deepEqual(call!.argv, ["install", "--json", "--door", "bb@0.0.1", "--lang", "en"]);
    assert.ok(call!.self.includes("files"), "run from the plugin's own directory");
    assert.equal(call!.electron, null, "the child is not told it is Electron's node");
    const [o] = t.told;
    assert.deepEqual([o!.kind, o!.tag, o!.exit, o!.words], ["done", TAG, 0, "✓ bridge"]);
    assert.deepEqual(o!.events.map((e) => `${e.event} ${e.code}`), ["plan bridge", "plan skills", "step bridge.laid", "done installed"]);
    assert.equal(t.ready(), 1);
    assert.deepEqual(readdirSync(m.files), [], "the downloaded file is not kept");
  });
});

test("the person's refusal of the orchestrator is passed on, and only it", async () => {
  await onMachine(async (m) => {
    m.control({ out: WHOLE, lays: true });
    await doorOn(m, { orchestra: false }).door.setup();
    assert.ok(m.calls()[0]!.argv.includes("--no-orchestra"));
  });
});

test("no Node or an old one: nothing is downloaded, the find is told; Node comes and the installation goes on", async () => {
  await onMachine(async (m) => {
    m.control({ out: WHOLE, lays: true });
    let node: NodeLook = { state: "absent" };
    const t = doorOn(m, { node: () => node });
    t.keep();
    await until("told of no Node", () => t.told.length === 1);
    node = { state: "old", bin: "/usr/bin/node", version: "18.19.0" };
    await until("told of the old one", () => t.told.length === 2);
    await settle();
    assert.deepEqual([m.asked, m.calls(), readdirSync(m.files)], [[], [], []]);
    assert.deepEqual(t.told.map((o) => [o.kind, o.node]), [["node", { state: "absent" }], ["node", node]]);
    node = NODE;
    await until("installed", () => existsSync(m.core));
    await t.stop();
  });
});

test("no network: asked again after a pause by itself, nothing written, told once", async () => {
  await onMachine(async (m) => {
    m.control({ out: WHOLE, lays: true });
    m.offline = true;
    const t = doorOn(m);
    t.keep();
    await until("a second ask", () => m.asked.length >= 3);
    assert.deepEqual([m.calls(), existsSync(m.core)], [[], false]);
    assert.deepEqual(t.told.map((o) => o.kind), ["network"]);
    m.offline = false;
    await until("installed", () => t.told.length === 2);
    await t.stop();
    assert.equal(t.told[1]!.kind, "done");
  });
});

test("the core's own network failure is a network failure; a refused check waits for the person", async () => {
  await onMachine(async (m) => {
    m.control({ out: [event("failed", "network", { needs: "network" })], exit: 1 });
    const t = doorOn(m);
    t.keep();
    await until("asked again", () => m.calls().length >= 2);
    m.control({ out: [event("failed", "other_bytes", { needs: "release" })], exit: 1 });
    await until("the refusal", () => t.told.at(-1)?.kind === "refused");
    const had = m.calls().length;
    await settle();
    assert.equal(m.calls().length, had, "not repeated");
    m.control({ out: WHOLE, lays: true });
    assert.equal((await t.door.setup()).kind, "done");
    await t.stop();
  });
});

test("code 3 and needs: told to the person, not repeated, also after a restart of BB", async () => {
  await onMachine(async (m) => {
    m.control({ out: [event("failed", "home_link", { path: m.core, needs: "person" })], words: "remove the link", exit: 3 });
    const t = doorOn(m);
    t.keep();
    await until("told", () => t.told.length === 1);
    await t.stop();
    assert.deepEqual([t.told[0]!.kind, t.told[0]!.words, t.told[0]!.events[0]!.needs], ["person", "remove the link", "person"]);
    const again = doorOn(m, {}, t.memory);
    again.keep();
    await settle();
    await again.stop();
    assert.equal(m.calls().length, 1);
  });
});

test("code 4: what is done is named and works; the person's word finishes it by the home core, without a download", async () => {
  await onMachine(async (m) => {
    m.control({ out: [event("step", "bridge.laid"), event("step", "skills.foreign", { needs: "person" }), event("done", "partial")], exit: 4, lays: true });
    const t = doorOn(m);
    t.keep();
    await until("told", () => t.told.length === 1);
    assert.deepEqual([t.told[0]!.kind, t.ready()], ["partial", 1]);
    await settle();
    assert.equal(m.calls().length, 1, "not repeated by itself");
    const asked = m.asked.length;
    m.control({ out: WHOLE });
    assert.equal((await t.door.setup()).kind, "done");
    await t.stop();
    assert.deepEqual([m.asked.length, m.calls()[1]!.self], [asked, m.core]);
  });
});

test("an unknown protocol or event does not break the door: raw lines are kept, the core is named newer", async () => {
  await onMachine(async (m) => {
    const alien = { protocol: 2, event: "stage", what: "x" };
    m.control({ out: [alien, event("sparkle", "x"), "not json"], exit: 7 });
    const t = doorOn(m);
    const o = (await t.door.setup()) as Outcome;
    assert.deepEqual([o.kind, o.exit, o.foreign], ["refused", 7, [JSON.stringify(alien), JSON.stringify(event("sparkle", "x")), "not json"]]);
    m.control({ out: [alien], lays: true });
    const good = (await t.door.setup()) as Outcome;
    assert.deepEqual([good.kind, good.foreign.length], ["done", 1]);
  });
});

test("the core says done and is not there: not taken for an installation", async () => {
  await onMachine(async (m) => {
    m.control({ out: WHOLE });
    const t = doorOn(m);
    assert.equal((await t.door.setup()).kind, "refused");
    assert.equal(t.ready(), 0);
  });
});
