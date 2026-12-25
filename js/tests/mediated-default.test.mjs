// Mediated entry and the separate fallback (graph @nks/nks-dev, node #15084).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { ORACLE_WORDS } from "../delivery/words/oracle.ts";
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
