import assert from "node:assert/strict";
import test from "node:test";
import { batches, DEFAULT_RETRY_MS, DeliveryPump, retryDelay, threadFree, threadLane } from "./pump.ts";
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
  const t = { busy: true, sent: [] as string[] };
  const pump = new DeliveryPump({
    outbox,
    binding: BINDING,
    signal: abort.signal,
    retryMs: [20],
    holdMs: 20,
    ready: async () => !t.busy,
    onWake: async (_b, payload) => {
      if (o.refuse && payload.includes(o.refuse)) throw new Error("HTTP 409");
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

test("after one refused frame the later ones are joined again (one turn, not one each)", async () => {
  const p = pumped({ refuse: "poison" });
  try {
    for (const f of ["poison", "one"]) p.frame(f);
    p.t.busy = false;
    p.pump.kick();
    await wait(80);
    assert.deepEqual(p.t.sent, ["one"]);
    for (const f of ["two", "three", "four"]) p.frame(f);
    await wait(40);
    p.t.busy = false;
    p.pump.kick();
    await wait(80);
    assert.deepEqual(p.t.sent, ["one", "two\n\nthree\n\nfour"]);
    assert.deepEqual(p.outbox.pending(BINDING).map((h) => h.payload), ["poison"]);
  } finally {
    await p.stop();
  }
});

test("a BB that refuses everything for a while gets the whole message afterwards", async () => {
  const o: { refuse?: string } = { refuse: "frame" };
  const p = pumped(o);
  try {
    for (let i = 1; i <= 3; i++) p.frame(`frame ${i}`);
    p.t.busy = false;
    p.pump.kick();
    await wait(70);
    assert.deepEqual(p.t.sent, []);
    delete o.refuse;
    await wait(80);
    assert.equal(p.t.sent[0], "frame 1\n\nframe 2\n\nframe 3");
  } finally {
    await p.stop();
  }
});

test("two seats of one thread do not both wake it: the second sees the first one's turn", async () => {
  const lane = threadLane();
  let busy = false;
  const sent: string[] = [];
  const wake = (thread: string, seat: string) =>
    lane(thread, async () => {
      const free = !busy;
      await wait(10);
      if (!free) return false;
      await wait(10);
      busy = true;
      sent.push(seat);
    });
  assert.deepEqual(await Promise.all([wake("thr_a", "a"), wake("thr_a", "b")]), [undefined, false]);
  assert.deepEqual(sent, ["a"]);
  await assert.rejects(lane("thr_a", async () => Promise.reject(new Error("409"))));
  assert.equal(await lane("thr_a", async () => "goes on"), "goes on");

  const stop = new AbortController();
  let ran = false;
  const first = lane("thr_a", () => wait(20));
  const waiting = lane("thr_a", async () => void (ran = true), stop.signal);
  stop.abort();
  await first;
  assert.equal(await waiting, false);
  assert.equal(ran, false, "a watcher stopped in the lane sends nothing: its successor has the frame");
});
