// The records for agents given by the stage of work, in our words (graph @nks/nks-dev, nodes
// #14574, #14597): the stages are one closed list; every word starts with the mark the core
// finds the block by; a long record is named, never cut; the roles and the guard name the
// stage-verify mark and read the former slice:reality as the same.
import assert from "node:assert/strict";
import { test } from "node:test";

import { ROLES } from "../delivery/roles.ts";
import {
  AGENTS_SLICE,
  FORMER_AGENTS_SLICES,
  FORMER_VERIFY_SLICE,
  STAGES,
  START_KRIYA,
} from "../delivery/stages.ts";
import { AGENT_RECORDS } from "../delivery/words/agentrecords.ts";
import { REALITY_GUARD } from "../delivery/words/realityguard.ts";
import { REALITY_MIGRATE } from "../delivery/words/realitymigrate.ts";

const W = AGENT_RECORDS.en;

test("the stages are one closed list in the order of the work", () => {
  assert.deepEqual(STAGES, [
    "start",
    "branch",
    "edit",
    "push",
    "merge",
    "human",
    "subagent",
    "verify",
    "finish",
  ]);
  assert.equal(AGENTS_SLICE, "agents");
  assert.deepEqual(FORMER_AGENTS_SLICES, ["ways"]);
  assert.equal(FORMER_VERIFY_SLICE, "reality");
  // The owner's choice is open (case №6873 [13]); the line is held here and nowhere else.
  assert.equal(START_KRIYA, "body");
});

test("every word of the stage records starts with the mark the core finds the block by", () => {
  const mark = W.mark();
  assert.equal(mark, "Verstak · rules");
  // The words the core finds a block by: the head of a stage's records, the unread sources, the
  // missing answer, the absent personal memory, the repeat after a compaction.
  for (const w of [W.head("edit", 5), W.unread("#844", true), W.absent(), W.repeated()])
    assert.ok(w.startsWith(mark), w);
  // The inner lines carry no mark: the block is found once, by its head.
  for (const w of [
    W.personal(),
    W.left(3),
    W.tooLong("#14525", "12"),
    W.halted(),
    W.after(),
    W.late(),
    W.noAnswer(),
  ])
    assert.ok(!w.startsWith(mark) && w.length > 0, w);
});

test("the head names the stage and the count; a long record is named, not cut", () => {
  assert.match(W.head("edit", 5), /rules of the stage: editing files \(5\)\./);
  assert.match(W.head("verify", 2), /checking what was done \(2\)\./);
  assert.match(W.tooLong("#14525", "12"), /#14525 whole before the work/);
  assert.match(W.halted(), /read the rules above and repeat it/);
});

test("the words carry our tools, our home and our binding, never another delivery's", () => {
  assert.match(W.noAnswer(), /node ~\/\.verstak-bridge\/verstak-bridge\.mjs update/);
  assert.match(W.noAnswer(), /`holon` of `\.verstak\.yaml`/);
  assert.doesNotMatch(W.noAnswer(), new RegExp("is" + "kron", "i"));
  assert.match(W.personal(), /never go into briefs, PRs, the project's graph or commits/);
  // Unread sources are named apart: a holon, the human's own graph, or both.
  assert.equal(
    W.unread("#844", false),
    "Verstak · rules not read: holon #844 — the bridge reads them for its next word; the work goes on without them.",
  );
  assert.match(W.unread("", true), /^Verstak · rules not read: the human's own graph — /);
});

test("the verifier and reviewer roles name the stage-verify mark and the verifier skill", () => {
  const body = (name) => ROLES.find((r) => r.name === name)?.body.en ?? "";
  assert.match(body("verifier"), /load the \*\*verifier\*\* skill/);
  assert.match(body("verifier"), /`slice="agents"`, `stage="verify"`/);
  assert.match(body("verifier"), /the former mark is `slice:reality`/);
  assert.match(body("verifier"), /no way in the graph/);
  assert.match(body("reviewer"), /`slice:agents` with `stage="verify"`/);
});

test("the guard and the migration name the ways of checking by the new mark", () => {
  assert.match(
    REALITY_GUARD.en.noSeat("@acme/a"),
    /slice:agents with the stage verify, or slice:reality/,
  );
  assert.match(
    REALITY_GUARD.en.notSteward("12", "@acme/a", "34"),
    /verstak_add_vimarsha with posed_to="#34"/,
  );
  const narrow = REALITY_MIGRATE.en.notice("@acme/a", "844", "8498", true);
  const wide = REALITY_MIGRATE.en.notice("@acme/a", "844", "8498", false);
  for (const w of [narrow, wide]) assert.match(w, /^\[slice:agents;stage:verify\] /);
  assert.match(wide, /attrs=\{"slice":"agents","stage":"verify"\}/);
  assert.match(wide, /by the rules method/);
  assert.doesNotMatch(narrow + wide, /attrs\.slice="reality"/);
});
