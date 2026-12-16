// Delivery routing through the pinned core's actual heuristic planner. Case
// opening must select a writable branch, not merely match a standalone regex.
import assert from "node:assert/strict";
import { test } from "node:test";

import { decideOraclePlan } from "../bridge/oracle-decision.ts";
import { envName } from "../delivery/product.ts";
import { newScope, runIn } from "../shared/scope.ts";
import { BUILT_BRIDGE, REPO } from "./built.mjs";

test("the heuristic planner gives project case opening the record branch and writing canon", async () => {
  const key = envName("ORACLE_DECISION_MODE");
  const scope = newScope(
    "case-opening-routing",
    {
      env: { [key]: "heuristic" },
      cwd: REPO,
      pid: process.pid,
      path: BUILT_BRIDGE,
    },
    (name) => name === key,
  );
  const context = { sessionKey: "case-opening-routing", seat: "test.seat", history: [] };
  await runIn(scope, async () => {
    for (const intent of [
      "Open a child case on this subject",
      "Attach a new case to the existing node",
      "Set open_room and parent_room on the subject",
    ]) {
      const plan = await decideOraclePlan(intent, context, "");
      assert.equal(plan.branch, "record", intent);
      assert.equal(plan.decisionSource, "policy");
      assert.ok(plan.slices.includes("writing"), intent);
    }
    const read = await decideOraclePlan("Who holds the existing case?", context, "");
    assert.equal(read.branch, "ask");
  });
});
