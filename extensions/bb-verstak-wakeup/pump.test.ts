import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_RETRY_MS, retryDelay } from "./pump.ts";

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
