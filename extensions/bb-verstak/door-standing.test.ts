// The door beside a core that stands, was taken away or was left half-way; its look at Node
// (graph @nks/nks-dev, #14570).
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { findNode, look, type Door } from "./door/index.ts";
import { doorOn, event, NODE, onMachine, paperMemory, settle, until } from "./door-kit.ts";

async function kept(door: Door, fn: () => Promise<void>): Promise<void> {
  const abort = new AbortController();
  const loop = door.keep(abort.signal);
  try {
    await fn();
  } finally {
    abort.abort();
    await loop;
  }
}

test("the core stands: nothing is asked, downloaded or called, by itself or by the person's word", async () => {
  await onMachine(async (m) => {
    m.stands();
    const { door } = doorOn(m);
    await kept(door, async () => {
      await settle();
      assert.deepEqual(await door.setup(), { kind: "stands", version: "99.1.0+kit" });
    });
    assert.deepEqual([m.asked, m.calls()], [[], []]);
  });
});

test("a core the person took away is not brought back by itself, only by their word", async () => {
  await onMachine(async (m) => {
    m.control({ out: [event("done", "installed")], lays: true });
    m.stands();
    const memory = paperMemory();
    const { door } = doorOn(m, {}, memory);
    await kept(door, async () => {
      await until("the core seen", () => memory.now.seen === true);
      rmSync(m.core);
      await settle();
      assert.deepEqual([m.asked, m.calls()], [[], []]);
      assert.deepEqual([(await door.setup()).kind, existsSync(m.core)], ["done", true]);
    });
  });
});

test("an installation cut by a stop of BB is finished at the next start", async () => {
  await onMachine(async (m) => {
    m.control({ lays: true, hangs: true });
    const memory = paperMemory();
    await kept(doorOn(m, {}, memory).door, async () => {
      await until("half-way", () => existsSync(m.core));
    });
    assert.equal(memory.now.begun, true);
    m.control({ out: [event("done", "installed")] });
    await kept(doorOn(m, {}, memory).door, async () => {
      await until("finished", () => memory.now.outcome?.kind === "done");
    });
    assert.deepEqual([m.calls().length, m.calls()[1]!.self], [2, m.core]);
    assert.equal(memory.now.begun, undefined);
  });
});

test("two calls at once are one installation", async () => {
  await onMachine(async (m) => {
    m.control({ out: [event("done", "installed")], lays: true });
    const { door } = doorOn(m);
    const [a, b] = await Promise.all([door.setup(), door.setup()]);
    assert.deepEqual([a.kind, b.kind, m.calls().length], ["done", "done", 1]);
  });
});

test("wakeups off or a bridge path of the person's own: the door installs nothing by itself", async () => {
  await onMachine(async (m) => {
    await kept(doorOn(m, { auto: false }).door, settle);
    const own = doorOn(m, { own: true }).door;
    await kept(own, settle);
    assert.equal((await own.setup()).kind, "own_path");
    assert.deepEqual([m.asked, m.calls()], [[], []]);
  });
});

test("the plan is the core's own and writes nothing; a core without the flag is told so", async () => {
  await onMachine(async (m) => {
    m.control({ out: [event("plan", "bridge", { path: m.core }), event("done", "planned")], lays: true });
    const memory = paperMemory();
    const { door } = doorOn(m, {}, memory);
    const plan = await door.plan();
    assert.equal(plan.kind, "planned");
    assert.ok(m.calls()[0]!.argv.includes("--plan"));
    m.control({ out: [event("failed", "usage", { needs: "usage" })], exit: 2 });
    assert.equal((await door.plan()).kind, "no_plan");
    assert.deepEqual([existsSync(m.core), memory.now, readdirSync(m.files)], [false, {}, []]);
  });
});

test("the look: absent, ready with its version, broken; it writes nothing", async () => {
  await onMachine(async (m) => {
    assert.deepEqual((await look(m.core, NODE)).core, { state: "absent" });
    m.stands();
    assert.deepEqual((await look(m.core, NODE)).core, { state: "ready", version: "99.1.0+kit" });
    assert.deepEqual((await look(m.core, { state: "absent" })).core, { state: "unchecked" });
    m.stands("throw new Error('torn')");
    const { core } = await look(m.core, NODE);
    assert.equal(core.state, "broken");
    assert.deepEqual(readdirSync(dirname(m.core)), ["verstak-bridge.mjs"]);
  });
});

test("Node is looked for on PATH and in its known places: the first of 22 and newer, else the old one is named", { skip: process.platform === "win32" }, async () => {
  await onMachine(async (m) => {
    const fake = (name: string, says: string): string => {
      const bin = join(m.root, name, "node");
      mkdirSync(dirname(bin));
      writeFileSync(bin, `#!/bin/sh\n${says}\n`);
      chmodSync(bin, 0o755);
      return bin;
    };
    const old = fake("old", "echo v18.19.0");
    const shim = fake("shim", "echo 'no version is set' >&2; exit 126");
    const good = fake("good", "echo v24.1.0");
    const at = (...bins: string[]) => ({ PATH: bins.map(dirname).join(":") });
    assert.deepEqual(await findNode(at(shim), []), { state: "absent" });
    assert.deepEqual(await findNode({}, []), { state: "absent" });
    assert.deepEqual(await findNode(at(shim, old), []), { state: "old", bin: old, version: "18.19.0" });
    assert.deepEqual(await findNode(at(shim, old, good), []), { state: "ready", bin: good, version: "24.1.0" });
    assert.deepEqual(await findNode(at(old), [good]), { state: "ready", bin: good, version: "24.1.0" });
    assert.deepEqual(await findNode({ ...at(old), VERSTAK_NODE: good }, []), { state: "ready", bin: good, version: "24.1.0" });
  });
});
