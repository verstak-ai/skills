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
//   - the dsh graph_collab start tail loads the Start and the collab method.
import assert from "node:assert/strict";
import { test } from "node:test";

import { ORACLE_PROMPTS } from "../delivery/mediator-prompts.ts";
import { ORACLE_PATTERNS, stripSurfaceRefs } from "../delivery/oracle-surface.ts";
import { ROLES } from "../delivery/roles.ts";
import { CONTRACT_WORDS } from "../delivery/words/contract.ts";
import { DSH } from "../delivery/words/dsh.ts";
import { MIND_FENCE } from "../delivery/words/mindfence.ts";
import { ORACLE_WORDS } from "../delivery/words/oracle.ts";
import { SECRETARY_WORDS } from "../delivery/words/secretary.ts";

test("an unconfirmed graph address has a distinct refusal and a next step", () => {
  const text = MIND_FENCE.en.unconfirmed("r42");
  assert.match(text, /could not confirm.*r42/);
  assert.match(text, /check the graph address/i);
  assert.doesNotMatch(text, /personal memory fence|read-only/i);
});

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
    ["memoryHookFilter(user_word)", ORACLE_PROMPTS.en.memoryHookFilter("user_word")],
    ["memoryHookFilter(session_end)", ORACLE_PROMPTS.en.memoryHookFilter("session_end")],
    ["oracle description", ORACLE_WORDS.en.description()],
    ["secretary description", SECRETARY_WORDS.en.description()],
    ["secretary noServer", SECRETARY_WORDS.en.noServer()],
    ["oracle provenance", ORACLE_WORDS.en.provenance()],
    ["oracle showRefs", ORACLE_WORDS.en.showRefs()],
    ["oracle noServer", ORACLE_WORDS.en.noServer()],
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
  assert.match(SECRETARY_WORDS.en.room(), /case #N/);

  // Input side: the numero sign stays a accepted case-reference form (the server prints it).
  assert.ok(ORACLE_PATTERNS.ambientCaseRef.test("see case #12"));
  assert.ok(ORACLE_PATTERNS.ambientCaseRef.test("see case №12"));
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
    /start with the methods oracle, work, and collab/,
  );
});

test("the verifier and reviewer roles name the ways of checking before acceptance", () => {
  for (const name of ["verifier", "reviewer"]) {
    const body = ROLES.find((r) => r.name === name).body.en;
    assert.match(body, /ways of checking.*ask `verstak_oracle`.*carrier, falsifier and ceiling/);
    assert.match(body, /REALITY\.md/);
  }
});

// The mixed catalogue still teaches mediation (graph @nks/nks-dev, node #15084).
test("role files use the mediators even when other tools are present", () => {
  for (const role of ROLES) {
    const body = role.body.en;
    assert.doesNotMatch(
      role.description.en + "\n" + body,
      /\bverstak_(?!(?:oracle|collab|stand)\b)\w+|\b(?:raw|holons?|kriyas?)\b|cases\.md/i,
      role.name,
    );
    assert.match(body, /verstak_oracle/, role.name);
    assert.deepEqual(
      body.split("\n").filter((line) => line.includes("direct.md")),
      ["If a mediator is missing or fails, read `references/direct.md`."],
      role.name,
    );
    if (["reader", "recaller"].includes(role.name)) {
      assert.match(body, /take no seat/, role.name);
      assert.doesNotMatch(body, /verstak_stand\(|verstak_collab/, role.name);
      continue;
    }
    assert.equal(body.match(/verstak_stand\(/g)?.length, 1, role.name);
    assert.match(body, /already seated/, role.name);
    assert.match(body, /satellite_of=/, role.name);
    if (role.name === "oracle-architect") {
      assert.deepEqual(role.tail, ["--capabilities", "oracle"]);
      assert.doesNotMatch(body, /verstak_collab/);
    } else {
      assert.match(body, /verstak_collab/, role.name);
      assert.match(body, /take card/, role.name);
      assert.match(body, /leave/, role.name);
    }
  }
});
