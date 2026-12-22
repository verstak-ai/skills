import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { STORE_MIGRATIONS, wakeStore } from "./store.ts";
import type { WatchBinding } from "./watcher.ts";

const seat = (name: string): WatchBinding => ({
  standingKey: `${name}--931--_nks_nks-dev`,
  threadId: `thr_${name}`,
  realm: "@nks/nks-dev",
  karta: "931",
  name,
});

/** A plugin database on disk, opened anew per life as BB does after a restart. */
function lives(): { open: () => DatabaseSync; done: () => void } {
  const dir = mkdtempSync(join(tmpdir(), "bb-verstak-store-"));
  const file = join(dir, "plugin.db");
  const opened: DatabaseSync[] = [];
  return {
    open: () => {
      const db = new DatabaseSync(file);
      for (const sql of STORE_MIGRATIONS) db.exec(sql);
      opened.push(db);
      return db;
    },
    done: () => {
      for (const db of opened) db.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test("kept frames come back oldest first and leave once accepted", () => {
  const l = lives();
  try {
    const { outbox } = wakeStore(l.open());
    const a = outbox.hold(seat("a"), "first");
    outbox.hold(seat("b"), "other seat");
    outbox.hold(seat("a"), "second");
    assert.deepEqual(outbox.pending(seat("a").standingKey, seat("a").threadId).map((p) => p.payload), ["first", "second"]);
    outbox.release(a);
    assert.deepEqual(outbox.pending(seat("a").standingKey, seat("a").threadId).map((p) => p.payload), ["second"]);
  } finally {
    l.done();
  }
});

test("a hand detach drops the seat's kept frames and outlives a BB restart; attaching again clears it", () => {
  const l = lives();
  try {
    const first = wakeStore(l.open());
    first.outbox.hold(seat("a"), "for the old thread");
    first.outbox.hold(seat("b"), "stays");
    first.detach(seat("a").standingKey);
    assert.deepEqual(first.outbox.pending(seat("a").standingKey, seat("a").threadId), [], "no old frame for a later thread");
    assert.equal(first.outbox.pending(seat("b").standingKey, seat("b").threadId).length, 1);

    const restarted = wakeStore(l.open());
    assert.deepEqual([...restarted.detachedKeys()], [seat("a").standingKey]);
    restarted.undetach(seat("a").standingKey);
    assert.deepEqual([...wakeStore(l.open()).detachedKeys()], []);
  } finally {
    l.done();
  }
});

test("failed sends stay with the original thread across restart and seat reuse", () => {
  const l = lives();
  try {
    const a = seat("a");
    wakeStore(l.open()).outbox.hold(a, "private to a");
    const { outbox } = wakeStore(l.open());
    assert.deepEqual(outbox.pending(a.standingKey, "thr_b"), []);
    assert.equal(outbox.pending(a.standingKey, a.threadId)[0]?.payload, "private to a");
  } finally {
    l.done();
  }
});
