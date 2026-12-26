// Mediated entry and the separate fallback (graph @nks/nks-dev, node #15084).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { ROLES } from "../delivery/roles.ts";
import { COMPACTION } from "../delivery/words/compaction.ts";
import { ORACLE_WORDS } from "../delivery/words/oracle.ts";
import { RITUAL_START } from "../delivery/words/ritualstart.ts";
import { REPO } from "./built.mjs";

const read = (file) => readFileSync(join(REPO, file), "utf8");
const applied =
  "architect design integrity assembly inquiry weaving reconcile foreman autonomous rules feedback intake reality-audit verifier minding".split(
    " ",
  );
const forbidden =
  /\b(?:raw|holons?|kriyas?)\b|\bcases\.md|\bverstak_(?!oracle\b|collab\b|stand\b)[a-z]+/i;

test("mixed startup teaches the two mediators without claiming other tools are hidden", () => {
  const start = ORACLE_WORDS.en.oracleStart({
    graph: "r1",
    hasGraph: true,
    hasOracle: true,
    hasSecretary: true,
  });
  assert.match(start, /verstak_oracle/);
  assert.match(start, /verstak_collab/);
  assert.doesNotMatch(start, forbidden);
  assert.doesNotMatch(start, /hidden/);
  assert.doesNotMatch(ORACLE_WORDS.en.description(), forbidden);
  assert.match(ORACLE_WORDS.en.directToolsUnlockedNote(), /references\/direct\.md/);
});

test("the ordinary route stays mediated in both catalogues and has one reachable fallback", () => {
  for (const name of ["verstak", "oracle", "collab", "work", ...applied]) {
    const path = name === "verstak" ? "SKILL.md" : `methods/${name}.md`;
    const body = read("skills/verstak/" + path);
    const home = read("home/" + name + "/SKILL.md");
    for (const text of [body, home]) {
      assert.doesNotMatch(text, forbidden, name);
      assert.equal(
        text
          .split("\n")
          .filter((l) => /^If a mediator .*read `(?:references\/direct\.md|direct)`\.$/.test(l))
          .length,
        1,
        name,
      );
    }
    if (applied.includes(name)) {
      assert.ok(
        read("skills/verstak/references/direct.md").includes(`references/direct-${name}.md`),
      );
      assert.ok(read(`home/direct-${name}/SKILL.md`).includes("verstak_"));
    }
  }
});

test("the binding survives startup and the Antigravity tail preserves mediated recovery", () => {
  const start = RITUAL_START.en.start({ graph: "r5", holon: "12", role: "34" });
  assert.match(start, /r5.*#12.*#34/);
  const compact =
    ORACLE_WORDS.en.oracleCompact({
      graph: "r5",
      role: "34",
      seatName: "held",
      hasSecretary: true,
    }) + COMPACTION.en.agyTail();
  assert.match(compact, /context_restored=true.*name="held".*without take/);
  assert.match(compact, /verstak_oracle.*verstak_collab.*transcript\.jsonl/);
  assert.doesNotMatch(compact, forbidden);
  assert.doesNotMatch(start, forbidden);
});

// Owner's personal mind practice through the oracle for primary and delegated agents
// (graph @nks/nks-dev, node #15098): exercise in oracle, pointer in work, brief boundary in roles,
// and no leakage into direct.md.
test("oracle, work, and role briefs teach delegated mind through verstak_oracle without leaking into direct.md", () => {
  const oracle = read("skills/verstak/methods/oracle.md");
  const work = read("skills/verstak/methods/work.md");
  const direct = read("skills/verstak/references/direct.md");
  assert.match(oracle, /primary session or delegate.*verstak_oracle\(realm="mind"/);
  assert.match(oracle, /slice:companion/);
  assert.match(oracle, /own provenance.*retelling never carries the owner's will/);
  assert.match(work, /methods\/oracle\.md` §5/);
  assert.doesNotMatch(direct, /slice:companion|retelling never carries the owner's will/);
  for (const role of ROLES) {
    assert.match(role.body.en, /realm="mind".*verstak_oracle.*methods\/oracle\.md/, role.name);
    assert.doesNotMatch(
      role.body.en,
      /Personal memory is read-only|strictly read-only|zero write access to `mind`/i,
      role.name,
    );
  }
});
