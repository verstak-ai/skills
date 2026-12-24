// The core's file is home, and the door's own installation has not come to its end (graph
// @nks/nks-dev, #14570, #14651): the file is no proof of an installation.
import assert from "node:assert/strict";
import { existsSync, rmSync } from "node:fs";
import test from "node:test";
import type { NodeLook } from "./door/index.ts";
import { doorOn, event, NODE, onMachine, settle, until, WHOLE } from "./door-kit.ts";

/** The bridge is laid, and the last write of the record meets another writer. */
const BUSY = { out: [event("step", "bridge.laid"), event("failed", "busy", { needs: "retry" })], exit: 1, lays: true };
const page = "/releases/latest";

test("the bridge is laid, then a passing failure: repeated by itself by the home core, without a download", async () => {
  await onMachine(async (m) => {
    m.control(BUSY);
    const t = doorOn(m);
    t.keep();
    await until("repeated", () => m.calls().length >= 3);
    m.control({ out: WHOLE });
    await until("finished", () => t.told.at(-1)?.kind === "done");
    const had = m.calls().length;
    await settle();
    await t.stop();
    assert.deepEqual(t.told.map((o) => o.kind), ["network", "done"]);
    assert.equal(m.calls().length, had, "finished: not called again");
    assert.equal(m.asked.filter((u) => u === page).length, 1);
    assert.ok(m.calls().slice(1).every((c) => c.self === m.core));
  });
});

test("the person's word finishes such an installation, also in the next life of BB", async () => {
  await onMachine(async (m) => {
    m.control(BUSY);
    const first = doorOn(m);
    assert.equal((await first.door.setup()).kind, "network");
    m.control({ out: WHOLE });
    const next = doorOn(m, {}, first.memory);
    assert.equal((await next.door.setup()).kind, "done");
    assert.equal((await next.door.setup()).kind, "stands");
    assert.deepEqual([m.calls().length, m.calls()[1]!.self], [2, m.core]);
  });
});

test("a cut installation is not forgotten while there is no Node", async () => {
  await onMachine(async (m) => {
    m.control({ lays: true, hangs: true });
    const first = doorOn(m);
    first.keep();
    await until("half-way", () => existsSync(m.core));
    await first.stop();
    m.control({ out: WHOLE });
    let node: NodeLook = { state: "absent" };
    const next = doorOn(m, { node: () => node }, first.memory);
    next.keep();
    await until("told of no Node", () => next.told.at(-1)?.kind === "node");
    node = NODE;
    await until("finished", () => next.told.at(-1)?.kind === "done");
    await next.stop();
    assert.equal(m.calls().length, 2);
  });
});

test("a refused check waits for the person though the bridge is laid", async () => {
  await onMachine(async (m) => {
    m.control({ ...BUSY, out: [event("step", "bridge.laid"), event("failed", "other_bytes", { needs: "release" })] });
    const t = doorOn(m);
    t.keep();
    await until("told", () => t.told.length === 1);
    await settle();
    assert.deepEqual([t.told[0]!.kind, m.calls().length], ["refused", 1]);
    m.control({ out: WHOLE });
    assert.equal((await t.door.setup()).kind, "done");
    await t.stop();
  });
});

test("the unfinished core taken away by the person does not come back by itself", async () => {
  await onMachine(async (m) => {
    m.control(BUSY);
    const first = doorOn(m);
    await first.door.setup();
    rmSync(m.core);
    const next = doorOn(m, {}, first.memory);
    next.keep();
    await settle();
    await next.stop();
    assert.deepEqual([m.calls().length, existsSync(m.core)], [1, false]);
  });
});

test("the door's attempt laid nothing and the core came by another way: it stands, the door leaves it", async () => {
  await onMachine(async (m) => {
    m.control({ out: [event("failed", "network", { needs: "network" })], exit: 1 });
    const t = doorOn(m);
    await t.door.setup();
    m.stands();
    t.keep();
    await settle();
    assert.equal((await t.door.setup()).kind, "stands");
    await t.stop();
    assert.equal(m.calls().length, 1);
  });
});
