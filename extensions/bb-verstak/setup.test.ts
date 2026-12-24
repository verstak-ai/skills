// The whole plugin on a machine without the core (graph @nks/nks-dev, #14570): it installs itself,
// comes alive without a reload, and its commands show the person what happened.
import assert from "node:assert/strict";
import type { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { event, onMachine, until } from "./door-kit.ts";
import { onBb } from "./setup-kit.ts";

const KEY = "seat--931--_nks_nks-dev";
const bind = (db: DatabaseSync): void =>
  void db.prepare("INSERT INTO bindings (standing_key, thread_id, created_at_ms, updated_at_ms) VALUES (?, 'thr_a', 1, 1)").run(KEY);
const WHOLE = [event("plan", "bridge", { path: "/h/b" }), event("step", "bridge.laid", { path: "/h/b" }), event("done", "installed")];

test("no core at the start: it is installed and the bound seat is listened to, without a reload", async () => {
  await onMachine(async (m) => {
    m.control({ out: WHOLE, words: "✓ bridge: /h/b", lays: true });
    await onBb(m, {}, async ({ marks, notes, cli }) => {
      await until("the seat is listened to", async () => /\[listening/u.test((await cli("list")).stdout ?? ""));
      assert.deepEqual(marks, [], "never marked: BB takes the mark off only by a reload");
      assert.equal(notes.length, 1);
      assert.match(notes[0]!.title, /installed/iu);
      assert.match(m.calls()[0]!.argv.join(" "), /^install --json --door bb@\d+\.\d+\.\d+ --lang en$/u);
      const { stdout, exitCode } = await cli("status");
      assert.equal(exitCode, 0);
      for (const word of ["99.1.0+kit", m.core, process.versions.node, "1 attached, 1 listening"]) assert.ok(stdout!.includes(word), `${word}\n${stdout}`);
    }, bind);
  });
});

test("a core that appears by another way brings the bound seat to life at the next round", async () => {
  await onMachine(async (m) => {
    m.control({ out: [event("failed", "home_link", { needs: "person" })], exit: 3 });
    await onBb(m, {}, async ({ cli }) => {
      await until("the refusal", async () => (await cli("status", "--json")).stdout!.includes('"kind": "person"'));
      m.stands();
      await until("the seat is listened to", async () => /\[listening/u.test((await cli("list")).stdout ?? ""), 25_000);
    }, bind);
  });
});

test("setup --plan shows what goes where; setup shows the outcome and how to undo it", async () => {
  await onMachine(async (m) => {
    m.control({ out: [event("plan", "bridge", { path: "/h/bridge.mjs" }), event("plan", "skills", { path: "/h/skills" }), event("done", "planned")] });
    await onBb(m, { enabled: false }, async ({ cli, notes }) => {
      const plan = await cli("setup", "--plan");
      assert.equal(plan.exitCode, 0);
      assert.match(plan.stdout!, /\/h\/bridge\.mjs[\s\S]*\/h\/skills/u);
      m.control({ out: WHOLE, words: "✓ bridge: /h/b", lays: true });
      const done = await cli("setup");
      assert.equal(done.exitCode, 0);
      assert.match(done.stdout!, /✓ bridge: \/h\/b[\s\S]*uninstall/u);
      assert.deepEqual(notes, [], "the person has the answer before them");
      assert.match((await cli("setup")).stdout!, /already/u);
      assert.equal(m.calls().length, 2);
    });
  });
});

test("the codes and the words of a refusal reach the person; --json gives them to a program", async () => {
  await onMachine(async (m) => {
    m.control({ out: [event("failed", "home_link", { path: m.core, needs: "person" })], words: "It is a link you made.", exit: 3 });
    await onBb(m, { enabled: false }, async ({ cli }) => {
      const said = await cli("setup");
      assert.equal(said.exitCode, 3);
      assert.match(said.stdout!, /It is a link you made\.[\s\S]*bb verstak setup/u);
      const { ok, outcome } = JSON.parse((await cli("setup", "--json")).stdout!) as { ok: boolean; outcome: { kind: string; events: unknown[] } };
      assert.deepEqual([ok, outcome.kind, outcome.events.length], [false, "person", 1]);
      m.control({ out: [{ protocol: 9, event: "aurora" }], exit: 5 });
      assert.match((await cli("setup")).stdout!, /newer than[\s\S]*"aurora"/u);
    });
  });
});

test("login gives the link and the code; without the core it says how to get it", async () => {
  await onMachine(async (m) => {
    await onBb(m, { enabled: false }, async ({ cli, notes }) => {
      const none = await cli("login");
      assert.equal(none.exitCode, 1);
      assert.match(none.stdout!, /bb verstak setup/u);
      m.stands();
      m.control({ login: [{ protocol: 1, event: "login", url: "http://127.0.0.1:1/go", code: "AB-12", device_url: "https://d.example" }], waits: true });
      const { stdout } = await cli("login");
      assert.match(stdout!, /http:\/\/127\.0\.0\.1:1\/go[\s\S]*https:\/\/d\.example[\s\S]*AB-12/u);
      m.control({ login: [{ protocol: 1, event: "done", account: "@person", already: false }] });
      await until("told", () => notes.length === 1);
      assert.match(`${notes[0]!.title} ${notes[0]!.body}`, /@person/u);
    });
  });
});
