import assert from "node:assert/strict";
import test from "node:test";
import { batches, DEFAULT_RETRY_MS, DeliveryPump, retryDelay, threadFree } from "./pump.ts";
import { memoryOutbox, type WatchBinding } from "./watcher.ts";

test("the retry of a refused send backs off to a cap of 5 minutes", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6].map((n) => retryDelay(n)),
    [2_000, 5_000, 15_000, 30_000, 60_000, 120_000, 300_000],
  );
  assert.equal(retryDelay(50), 300_000);
  assert.equal(retryDelay(1_000_000), 300_000);
  assert.equal(Math.max(...DEFAULT_RETRY_MS), 300_000);
  assert.equal(retryDelay(9, [10, 20]), 20, "a given schedule caps at its last step");
});

const BINDING: WatchBinding = {
  standingKey: "seat--1--_o_r",
  threadId: "thr_a",
  realm: "@o/r",
  karta: "1",
  name: "seat",
};
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** A pump over a stand-in thread: a wake starts a turn, `busy` is the turn. */
function pumped(o: { refuse?: string } = {}) {
  const outbox = memoryOutbox();
  const abort = new AbortController();
  const t = { busy: true, down: false, refused: 0, sent: [] as string[] };
  const pump = new DeliveryPump({
    outbox,
    binding: BINDING,
    signal: abort.signal,
    retryMs: [20],
    holdMs: 20,
    ready: async () => {
      if (t.down) throw new Error("HTTP 503");
      return !t.busy;
    },
    onWake: async (_b, payload) => {
      if (o.refuse && payload.includes(o.refuse)) {
        t.refused += 1;
        throw new Error("HTTP 409");
      }
      t.sent.push(payload);
      t.busy = true;
    },
  });
  const frame = (text: string): void => {
    outbox.hold(BINDING, text);
    pump.kick();
  };
  return { t, outbox, pump, frame, stop: () => (abort.abort(), pump.done) };
}

test("frames for a busy thread are held and leave as one message when it is free (#14497)", async () => {
  const p = pumped();
  try {
    for (let i = 1; i <= 57; i++) p.frame(`frame ${i}`);
    await wait(80);
    assert.deepEqual(p.t.sent, [], "nothing stands in BB's queue ahead of the human's word");
    p.t.busy = false;
    p.pump.kick();
    await wait(60);
    assert.equal(p.t.sent.length, 1);
    assert.equal(p.t.sent[0], Array.from({ length: 57 }, (_, i) => `frame ${i + 1}`).join("\n\n"));
    assert.deepEqual(p.outbox.pending(BINDING), []);
    p.frame("later");
    await wait(60);
    assert.equal(p.t.sent.length, 1, "the woken thread is busy again");
    p.t.busy = false; // no idle event: the hold looks again itself
    await wait(80);
    assert.equal(p.t.sent[1], "later");
  } finally {
    await p.stop();
  }
});

test("a frame BB refuses inside a joined message does not hold the others", async () => {
  const p = pumped({ refuse: "poison" });
  try {
    for (const f of ["poison", "one", "two"]) p.frame(f);
    for (let i = 0; i < 8; i++) {
      p.t.busy = false;
      await wait(40);
    }
    assert.deepEqual(p.t.sent.join("\n\n").split("\n\n"), ["one", "two"]);
    assert.deepEqual(p.outbox.pending(BINDING).map((h) => h.payload), ["poison"]);
  } finally {
    await p.stop();
  }
});

test("after a refused frame is set apart, later frames are joined again (#14513)", async () => {
  const p = pumped({ refuse: "poison" });
  try {
    for (const f of ["poison", "one", "two"]) p.frame(f);
    for (let i = 0; i < 8; i++) {
      p.t.busy = false;
      await wait(40);
    }
    const before = p.t.sent.length;
    p.t.busy = true;
    for (const f of ["three", "four", "five"]) p.frame(f);
    await wait(40);
    p.t.busy = false;
    p.pump.kick();
    await wait(60);
    assert.deepEqual(p.t.sent.slice(before), ["three\n\nfour\n\nfive"], "one turn, not three");
    assert.deepEqual(p.outbox.pending(BINDING).map((h) => h.payload), ["poison"], "kept, not lost");
    assert.ok(p.t.refused > 1, "and tried again");
  } finally {
    await p.stop();
  }
});

test("several refused frames are set apart one after another, the good ones all go once", async () => {
  const p = pumped({ refuse: "poison" });
  try {
    for (const f of ["one", "poison 1", "two", "three", "poison 2", "four"]) p.frame(f);
    for (let i = 0; i < 20; i++) {
      p.t.busy = false;
      await wait(30);
    }
    assert.deepEqual(p.t.sent.join("\n\n").split("\n\n"), ["one", "two", "three", "four"]);
    assert.deepEqual(p.outbox.pending(BINDING).map((h) => h.payload), ["poison 1", "poison 2"]);
  } finally {
    await p.stop();
  }
});

test("frames refused only while BB took nothing are joined again once it does (#14513)", async () => {
  const o: { refuse?: string } = { refuse: "frame" };
  const p = pumped(o);
  try {
    p.t.busy = false;
    const frames = [1, 2, 3, 4, 5, 6].map((i) => `frame ${i}`);
    for (const f of frames) p.frame(f);
    await wait(300);
    o.refuse = undefined;
    for (let i = 0; i < 8; i++) {
      await wait(40);
      p.t.busy = false;
    }
    assert.deepEqual(p.t.sent.join("\n\n").split("\n\n"), frames);
    assert.ok(p.t.sent.length <= 2, `one probing frame, then the rest together: ${p.t.sent.length} turns`);
  } finally {
    await p.stop();
  }
});

test("BB not answering the check of the thread does not split the gathered frames", async () => {
  const p = pumped();
  try {
    p.t.down = true;
    for (const f of ["one", "two", "three"]) p.frame(f);
    await wait(60);
    p.t.down = false;
    p.t.busy = false;
    await wait(60);
    assert.deepEqual(p.t.sent, ["one\n\ntwo\n\nthree"]);
  } finally {
    await p.stop();
  }
});

test("two seats of one thread do not wake it together: the second waits for the turn's end (#14513)", async () => {
  const t = { busy: false, sent: [] as string[] };
  const outbox = memoryOutbox();
  const abort = new AbortController();
  const seats = ["a", "b"].map((name) => ({ ...BINDING, name, standingKey: `${name}--1--_o_r` }));
  for (const b of seats) outbox.hold(b, `frame of ${b.name}`);
  const pumps = seats.map(
    (binding) =>
      new DeliveryPump({
        outbox,
        binding,
        signal: abort.signal,
        holdMs: 20,
        ready: async () => {
          const free = !t.busy;
          await wait(10);
          return free;
        },
        onWake: async (_b, payload) => {
          await wait(10);
          t.sent.push(payload);
          t.busy = true;
        },
      }),
  );
  try {
    await wait(120);
    assert.deepEqual(t.sent, ["frame of a"], "one wake, one turn");
    t.busy = false;
    await wait(120);
    assert.deepEqual(t.sent, ["frame of a", "frame of b"]);
  } finally {
    abort.abort();
    await Promise.all(pumps.map((p) => p.done));
  }
});

test("a joined message carries whole frames up to the limit", () => {
  const held = ["aaaa", "bbbb", "cccc", "d".repeat(30)].map((payload, id) => ({ id, payload }));
  assert.deepEqual(batches(held, 10).map((b) => b.map((h) => h.id)), [[0, 1], [2], [3]]);
});

test("a thread takes a wake only out of a turn and with no wake of the plugin still queued", () => {
  const row = (originPluginId: string | null, state = "waiting") => ({ originPluginId, state });
  for (const s of ["active", "starting", "stopping", "pending"]) assert.equal(threadFree(s, [], "me"), false, s);
  assert.equal(threadFree("idle", [], "me"), true);
  assert.equal(threadFree("error", [], "me"), true);
  assert.equal(threadFree("idle", [row("me")], "me"), false);
  assert.equal(threadFree("idle", [row(null), row("other"), row("me", "failed_exhausted")], "me"), true);
});
