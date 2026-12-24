// The PR #496 review delta (case #6584): the English delivery words and mediator prompts
// that reach shipped tool descriptions and runtime LLM prompts. Covers the accepted fixes:
//   - quotaExhausted formats platform spend in USD, cents-accurate, never RUB (the money
//     area returns USD amounts; graph @nks/nks-dev, node #13163);
//   - agentsOversize distinguishes above the Antigravity agy warn ceiling (24000) from
//     above the Codex project_doc_max_bytes max (32768; graph @nks/nks-dev, node #13258);
//   - ORACLE_PATTERNS.record routes open_room / parent_room and opening a child or new
//     case to the record branch, consistently with wantsOpenRoom;
//   - the narrow realm words name the binding, the held seat and the full @handle/graph
//     address, never the hidden verstak_realm(action="list");
//   - runtime prompts and descriptions carry no maintainer node refs and no numero signs
//     (English says case #N; input matching still accepts both # and №);
//   - the dsh graph_collab start tail loads the Start and the collab method;
//   - the own-human/Companion channel recipient matcher (graph @nks/nks-dev, nodes
//     #13142, #12981).
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  ORACLE_AGENT_CAPSULES,
  ORACLE_ATTENTIONS,
  ORACLE_PROMPTS,
  ORACLE_SKILL_SLICES,
  SECRETARY_PROMPTS,
} from "../delivery/mediator-prompts.ts";
import { extractCaseRefs, ORACLE_PATTERNS, stripSurfaceRefs } from "../delivery/oracle-surface.ts";
import { isOwnHumanOrCompanionStanding } from "../delivery/patterns/channel.ts";
import { ROLES } from "../delivery/roles.ts";
import { CONTRACT_WORDS } from "../delivery/words/contract.ts";
import { DSH } from "../delivery/words/dsh.ts";
import { ORACLE_WORDS } from "../delivery/words/oracle.ts";
import { SECRETARY_WORDS } from "../delivery/words/secretary.ts";

test("quotaExhausted names the helper and the billing doors, never a money figure", () => {
  // The word of the 8.42.0 wave: one line to the human, the doors once, no usage breakdown.
  const first = ORACLE_WORDS.en.quotaExhausted({
    kind: "oracle",
    unlocked: false,
    repeated: false,
  });
  assert.match(first, /Built-in model tokens are exhausted: the Memory Oracle is paused/);
  assert.match(first, /top up — \/me\/billing\?tab=pay, change plan — \/me\/billing\?tab=plans/);
  assert.match(first, /connect an own key \(BYOK, available on any paid plan\) — \/me\/providers/);
  assert.doesNotMatch(first, /\$|RUB|total tokens|paid via own key/);
  const repeated = ORACLE_WORDS.en.quotaExhausted({
    kind: "secretary",
    byokErrors: ["refused by the provider"],
    unlocked: true,
    repeated: true,
  });
  assert.ok(!repeated.includes("\n"), repeated);
  assert.match(
    repeated,
    /still paused.*The model the human chose refused: refused by the provider\./,
  );
});

test("the AGENTS.md size warning tells the agy warn ceiling and the Codex max apart", () => {
  // 24001..32768 bytes: above agy's ceiling only — Codex's is named, not claimed.
  for (const bytes of [24_001, 32_768]) {
    const w = CONTRACT_WORDS.en.agentsOversize(bytes);
    assert.match(w, new RegExp(`${bytes} bytes`));
    assert.match(w, /above the 24000-byte/);
    assert.match(w, /32768/);
    assert.match(w, /not exceeded/);
    assert.doesNotMatch(w, /above[^.;]*32768/, `${bytes} bytes must not claim above Codex`);
    assert.match(w, /never auto-modified/);
  }
  // Past the Codex max: both ceilings are claimed, no "not exceeded".
  const over = CONTRACT_WORDS.en.agentsOversize(33_000);
  assert.match(over, /33000 bytes/);
  assert.match(over, /above the 24000-byte/);
  assert.match(over, /above[^.;]*32768/);
  assert.doesNotMatch(over, /not exceeded/);
  assert.match(over, /never auto-modified/);
});

test("record routing recognizes open_room, parent_room and opening a child or new case, like wantsOpenRoom", () => {
  const openings = [
    "verstak_update(node_id=42, open_room=..., parent_room=12) via collab",
    "set parent_room on the assignment case",
    "open a child case for this subject",
    "open a new case on that node",
    "create a separate room for the errand",
    "attach a new case to the assignment",
    "starting a child room for the follow-up",
    "opening the sub case",
  ];
  for (const text of openings) {
    assert.ok(ORACLE_PATTERNS.wantsOpenRoom.test(text), `wantsOpenRoom must match: ${text}`);
    assert.ok(ORACLE_PATTERNS.record.test(text), `record must match: ${text}`);
  }
  // Plain reads and questions stay off the record branch.
  for (const text of [
    "what does the area map show",
    "who is affected by this change",
    "read the ledger summary of case 12",
    "what is our open balance",
  ]) {
    assert.doesNotMatch(text, ORACLE_PATTERNS.record, `record must not match: ${text}`);
  }
});

test("the narrow realm words name the binding, held seat and full address, never the hidden realm listing", () => {
  for (const w of [ORACLE_WORDS.en.realm(), SECRETARY_WORDS.en.realm()]) {
    assert.doesNotMatch(w, /verstak_realm|action="list"/, w);
    assert.match(w, /\.verstak\.yaml/, w);
    assert.match(w, /held seat/, w);
    assert.match(w, /@handle\/graph/, w);
    assert.match(w, /\brN\b/, w);
    assert.match(w, /\bmind\b/, w);
  }
});

test("runtime prompts and descriptions carry no maintainer node refs, no maintainer graph or realm, no numero signs", () => {
  const runtime = [
    ["decisionModel", ORACLE_PROMPTS.en.decisionModel()],
    ...ORACLE_ATTENTIONS.map((a) => [`baseCanon(${a})`, ORACLE_PROMPTS.en.baseCanon(a, "record")]),
    ...ORACLE_SKILL_SLICES.map((s) => [`skillSlice(${s})`, ORACLE_PROMPTS.en.skillSlice(s)]),
    ["writeGuardFooter", ORACLE_PROMPTS.en.writeGuardFooter("anumita", false)],
    ["writeGuardFooter(owner)", ORACLE_PROMPTS.en.writeGuardFooter("pramanita", true)],
    ["tierDirective(craft,read)", ORACLE_PROMPTS.en.tierDirective("craft", false)],
    ["tierDirective(craft,write)", ORACLE_PROMPTS.en.tierDirective("craft", true)],
    ["tierDirective(critique)", ORACLE_PROMPTS.en.tierDirective("critique", true)],
    ["tierDirective(architect)", ORACLE_PROMPTS.en.tierDirective("architect", true)],
    ["tierDirective(architectWeave)", ORACLE_PROMPTS.en.tierDirective("architectWeave", true)],
    ["finalSynthesis", ORACLE_PROMPTS.en.finalSynthesis()],
    ...ORACLE_AGENT_CAPSULES.filter((c) => c !== "none").map((c) => [
      `agentCapsule(${c})`,
      ORACLE_PROMPTS.en.agentCapsule(c),
    ]),
    ["noRefsDirective", ORACLE_PROMPTS.en.noRefsDirective()],
    ["prefetchTruncated", ORACLE_PROMPTS.en.prefetchTruncated(100, 500)],
    ["memoryHookFilter(user_word)", ORACLE_PROMPTS.en.memoryHookFilter("user_word")],
    ["memoryHookFilter(session_end)", ORACLE_PROMPTS.en.memoryHookFilter("session_end")],
    ["secretary system(seat)", SECRETARY_PROMPTS.en.system(true, true)],
    ["secretary system(no seat)", SECRETARY_PROMPTS.en.system(false, false)],
    ["secretary finalSynthesis", SECRETARY_PROMPTS.en.finalSynthesis(true)],
    ["secretary finalSynthesis(no refs)", SECRETARY_PROMPTS.en.finalSynthesis(false)],
    ["inboundTriage", SECRETARY_PROMPTS.en.inboundTriage()],
    ["steerPrefix", SECRETARY_PROMPTS.en.steerPrefix()],
    ["followUpPrefix", SECRETARY_PROMPTS.en.followUpPrefix()],
    [
      "fallbackHumanSteer",
      SECRETARY_PROMPTS.en.fallbackHumanSteer("3", "s.dev", "word", {
        messageId: "m1",
        author: "s.dev",
      }),
    ],
    ["oracle description", ORACLE_WORDS.en.description()],
    ["secretary description", SECRETARY_WORDS.en.description()],
    ["oracle provenance", ORACLE_WORDS.en.provenance()],
    ["oracle showRefs", ORACLE_WORDS.en.showRefs()],
    ["oracle guardOwnerAct", ORACLE_WORDS.en.guardOwnerAct("merge the branch")],
    ["secretary room", SECRETARY_WORDS.en.room()],
    ["secretary showRefs", SECRETARY_WORDS.en.showRefs()],
  ];
  for (const [name, text] of runtime) {
    assert.doesNotMatch(text, /#[0-9]{2,}/, `${name} carries a maintainer node ref: ${text}`);
    assert.doesNotMatch(text, /@nks\//, `${name} names the maintainer graph: ${text}`);
    assert.doesNotMatch(text, /methodology/, `${name} names the maintainer realm: ${text}`);
    assert.doesNotMatch(text, /№/, `${name} uses a numero sign: ${text}`);
  }
});

test("English runtime words say case #N; input matching still accepts both # and numero references", () => {
  assert.match(ORACLE_WORDS.en.provenance(), /case #N/);
  assert.match(ORACLE_WORDS.en.guardOwnerAct("merge the branch"), /case #N record/);
  assert.match(SECRETARY_WORDS.en.room(), /case #N/);
  assert.match(SECRETARY_PROMPTS.en.finalSynthesis(true), /case numbers #N/);
  assert.match(ORACLE_PROMPTS.en.baseCanon("recall", "ask"), /case #N/);

  // Input side: the numero sign stays a accepted case-reference form (the server prints it).
  assert.ok(ORACLE_PATTERNS.ambientCaseRef.test("see case #12"));
  assert.ok(ORACLE_PATTERNS.ambientCaseRef.test("see case №12"));
  assert.deepEqual(extractCaseRefs("case №6459 and №6460"), [6459, 6460]);
  assert.equal(stripSurfaceRefs("open case #12 first"), "open case first");
  assert.equal(stripSurfaceRefs("open case №12 first"), "open case first");
});

test("the dsh graph_collab start tail loads the Start and the collab method", () => {
  for (const w of [
    DSH.en.startListen("graph_collab"),
    DSH.en.startResumed("graph_collab"),
    DSH.en.startSeated("place", "9", "@x/dev", false, "graph_collab"),
    DSH.en.startSeated("place", "9", "@x/dev", true, "graph_collab"),
  ]) {
    assert.match(w, /follow its Start and the method collab \(`methods\/collab\.md`\)/, w);
  }
  // The full profile still points at the Start alone; narrow oracle modes keep their own list.
  assert.match(DSH.en.startListen(undefined), /follow its Start\./);
  assert.match(
    DSH.en.startListen("oracle_collab"),
    /follow only the methods oracle, work, and collab/,
  );
});

test("the channel recipient matcher admits only the own human and their Companion", () => {
  const admits = isOwnHumanOrCompanionStanding;
  // The session's own human, in either case, with surrounding space trimmed.
  assert.equal(admits("@alari", "alari"), true);
  assert.equal(admits("@Alari", "alari"), true);
  assert.equal(admits("@alari", "ALARI"), true);
  assert.equal(admits("  @alari  ", " alari "), true);
  // Their Companion: bare, or with a separator and a suffix.
  assert.equal(admits("@alari:companion", "alari"), true);
  assert.equal(admits("@alari:Companion", "alari"), true);
  assert.equal(admits("@alari:companion-2", "alari"), true);
  assert.equal(admits("@alari:companion.window", "alari"), true);
  assert.equal(admits("@alari:companion-x_1.2", "alari"), true);
  assert.equal(admits("@alari:companion ", "alari"), true);
  // Not the own human's receiver: other handles, other seats, malformed companions.
  assert.equal(admits("@other", "alari"), false);
  assert.equal(admits("@alari:window", "alari"), false);
  assert.equal(admits("@alari:companionfoo", "alari"), false, "a separator is required");
  assert.equal(admits("@alari:companion-", "alari"), false, "a suffix must follow the separator");
  assert.equal(admits("@alari:companion@evil", "alari"), false);
  assert.equal(admits("@alari/sub", "alari"), false);
  assert.equal(admits("alari", "alari"), false, "no @");
  // A handle with regex metacharacters is matched literally, and an unusable own handle
  // admits nothing.
  assert.equal(admits("@a.b-c", "a.b-c"), true);
  assert.equal(admits("@aXb-c", "a.b-c"), false);
  assert.equal(admits("@alari", ""), false);
  assert.equal(admits("@alari", "not a handle!"), false);
});

test("the verifier and reviewer roles name the ways of checking before acceptance", () => {
  // The repository slice of the former wave (holonslice) gave way to the stage records (graph
  // @nks/nks-dev, nodes #14574, #14597): the role bodies carry the stage-verify mark themselves.
  const body = (name) => ROLES.find((r) => r.name === name)?.body.en ?? "";
  assert.match(body("verifier"), /ways of checking live in the graph.*`stage="verify"`/);
  assert.match(
    body("reviewer"),
    /ways of checking \(kriyas marked `slice:agents` with `stage="verify"`/,
  );
  for (const name of ["verifier", "reviewer"])
    assert.doesNotMatch(body(name), /`slice:reality` kriyas \(`transitive=false`, a bounded class/);
});
