// The harness's blocking question tool refused by the delivery (graph @nks/nks-dev, nodes #10397,
// #11719, #12883): the Claude Code plugin's PreToolUse entry on AskUserQuestion runs the delivery's
// rituals hook (hooks/rituals.mjs), which hands the bridge's daemon the decision — with a local
// fallback — by the folder's binding: a folder attached by .verstak.yaml (or an older verstak:
// cover the bridge carries over) is refused, an unattached one or another delivery's is left alone.
// Temporary trees only; the hook runs from the dev build (rites-kit.mjs).
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { CONTRACT_SUPPORT, QUESTIONS } from "../delivery/index.ts";
import { REPO } from "./built.mjs";
import { claude, COVER, repo } from "./rites-kit.mjs";

const FOREIGN = new RegExp("\\p{Script=Cyrillic}|is" + "kron", "iu");
const hooks = JSON.parse(readFileSync(join(REPO, "hooks/hooks.json"), "utf8")).hooks;
const refusals = (hooks.PreToolUse ?? []).filter((e) => e.matcher === "AskUserQuestion");
const ask = (dir) =>
  claude(dir, {
    hook_event_name: "PreToolUse",
    tool_name: "AskUserQuestion",
    tool_input: { questions: [] },
  });

test("hooks.json: one PreToolUse entry on the exact name AskUserQuestion, through the rituals hook", () => {
  assert.equal(refusals.length, 1);
  assert.equal(refusals[0].hooks.length, 1);
  assert.match(refusals[0].hooks[0].command, /'rituals\.mjs'/);
  // Shell-neutral, as the other entries: no character a shell reads inside double quotes.
  assert.doesNotMatch(refusals[0].hooks[0].command.slice('node -e "'.length, -1), /["$`]/);
});

test("the hook refuses in a folder attached by .verstak.yaml and under an older cover", () => {
  const bound = repo({ agents: null });
  writeFileSync(join(bound, ".verstak.yaml"), "graph: r7\nholon: 12\nagent_role: 34\n");
  const old = repo({ agents: COVER });
  for (const dir of [bound, old]) {
    const r = ask(dir);
    assert.equal(r?.permissionDecision, "deny", dir);
    assert.doesNotMatch(r.permissionDecisionReason ?? "", FOREIGN);
  }
});

test("the hook leaves an unattached folder and another delivery's cover alone", () => {
  const bare = repo({ agents: null });
  const theirs = repo({ agents: COVER.replace("verstak:", "neighbour:") });
  for (const dir of [bare, theirs]) assert.notEqual(ask(dir)?.permissionDecision, "deny", dir);
});

test("the refusal's words send the question to a case's ask card, in English", () => {
  const w = QUESTIONS.en.claude();
  assert.match(w, /AskUserQuestion/);
  assert.match(w, /\bask card\b/);
  assert.match(w, /verstak_case/);
  assert.doesNotMatch(w, FOREIGN);
});

test("the support boundary: 11 stays the lowest, 16 the last contract align wrote", () => {
  assert.deepEqual(CONTRACT_SUPPORT, { minimum: 11, target: 16 });
});
