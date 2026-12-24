// Kept wakes that go together become one text laid out by the bridge (graph @nks/nks-dev, #14555);
// a bridge that cannot answer costs the layout, never a frame.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { bridgeJoin, joinTexts, textOf } from "./parts.ts";
import { batches, DeliveryPump } from "./pump.ts";
import { memoryOutbox, type WatchBinding } from "./watcher.ts";

const parts = (n: number, pad = ""): string =>
  JSON.stringify({ wake_parts: 1, text: `text ${n}`, frames: [{ n, pad }], raw: [] });

async function withBridge(
  code: string,
  fn: (j: ReturnType<typeof bridgeJoin>, warned: string[]) => Promise<void>,
): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), "bb-parts-"));
  const bridgePath = join(dir, "bridge.mjs");
  writeFileSync(bridgePath, code);
  const warned: string[] = [];
  try {
    await fn(
      bridgeJoin(
        () => ({ nodeBin: process.execPath, bridgePath, lang: "ru", env: process.env }),
        (m) => void warned.push(m),
      ),
      warned,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const ECHO = `let s = "";
process.stdin.on("data", (c) => (s += c)).on("end", () =>
  process.stdout.write(process.argv.slice(2).join(" ") + " of " + JSON.parse(s).length));`;

test("a payload reads as its own text; a plain or broken one as it is", () => {
  assert.equal(textOf(parts(1)), "text 1");
  assert.equal(textOf("Case #1"), "Case #1");
  assert.equal(textOf('{"wake_parts":1, cut'), '{"wake_parts":1, cut');
  assert.equal(joinTexts([parts(1), "plain"]), "text 1\n\nplain");
});

test("several kept wakes are laid out by the bridge; one alone does not ask it", async () => {
  await withBridge(ECHO, async (join, warned) => {
    // This stand-in answers as a bridge older than the caption: its plain text is the wake.
    assert.deepEqual(await join([parts(1), "plain", parts(2)]), {
      text: "wake-text --lang ru --caption of 3",
      caption: null,
    });
    assert.deepEqual(await join([parts(1)]), { text: "text 1", caption: null });
    assert.deepEqual(await join(["one", "two"]), { text: "one\n\ntwo", caption: null });
    assert.deepEqual(warned, []);
  });
});

test("the caption comes with the parts of one wake and with the bridge's layout of several (#14772)", async () => {
  const one = JSON.stringify({ wake_parts: 1, text: "text", caption: "Anna · №7", frames: [], raw: [] });
  const laid = `process.stdin.resume().on("end", () =>
  process.stdout.write(JSON.stringify({ wake_text: 1, caption: "Anna · №7 +1", text: "laid out" })));`;
  await withBridge(laid, async (join, warned) => {
    assert.deepEqual(await join([one]), { text: "text", caption: "Anna · №7" });
    assert.deepEqual(await join([one, parts(2)]), { text: "laid out", caption: "Anna · №7 +1" });
    assert.deepEqual(warned, []);
  });
});

test("a bridge that fails or says nothing leaves the texts as printed, and the log says so", async () => {
  for (const code of ["process.exit(2);", ""]) {
    await withBridge(code, async (join, warned) => {
      assert.deepEqual(await join([parts(1), parts(2)]), { text: "text 1\n\ntext 2", caption: null });
      assert.equal(warned.length, 1);
    });
  }
});

test("a message is filled by the texts' length, not by the frames kept beside them", () => {
  const held = [1, 2, 3].map((id) => ({ id, payload: parts(id, "x".repeat(20_000)) }));
  assert.equal(batches(held, 16_000).length, 1);
});

test("the pump hands gathered wakes to the join once and releases them all", async () => {
  const binding: WatchBinding = { standingKey: "s--1--_o_r", threadId: "thr", realm: "@o/r", karta: "1", name: "s" };
  const outbox = memoryOutbox();
  for (const n of [1, 2, 3]) outbox.hold(binding, parts(n));
  const abort = new AbortController();
  const sent: string[] = [];
  const asked: number[] = [];
  const pump = new DeliveryPump({
    outbox,
    binding,
    signal: abort.signal,
    join: async (p) => (asked.push(p.length), { text: `joined ${p.length}`, caption: "one line" }),
    onWake: async (_b, text, caption) => void sent.push(`${caption}: ${text}`),
  });
  try {
    await new Promise((r) => setTimeout(r, 60));
    assert.deepEqual([asked, sent, outbox.pending(binding)], [[3], ["one line: joined 3"], []]);
  } finally {
    abort.abort();
    await pump.done;
  }
});
