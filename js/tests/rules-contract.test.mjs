// A text contract of the two methods the 8.42.0 wave brings (graph @nks/nks-dev, nodes #14690,
// #14691, #14574): the stage list the method teaches is the one the bridge knows (js/delivery/
// stages.ts); the mark and the filters are written as the surface takes them; the routes to the
// methods lead to files that exist, in the door, the README and the conversation home; a method
// names only methods that exist, and no node of anyone's graph.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { STAGES } from "../delivery/stages.ts";
import { REPO } from "./built.mjs";

const read = (...p) => readFileSync(join(REPO, ...p), "utf8");
const METHODS = "skills/verstak/methods";
const rules = read("skills/verstak/references/direct-rules.md");
const verifier = read("skills/verstak/references/direct-verifier.md");
const door = read("skills/verstak/references/direct.md");
test("mediated methods route the whole stage list and independent acceptance", () => {
  const ordinary = read("skills/verstak/SKILL.md");
  assert.match(ordinary, /lasting instructions \*\*rules\*\*/);
  assert.match(ordinary, /independent acceptance by \*\*verifier\*\*/);
  const stages = [...read(METHODS, "rules.md").matchAll(/^\| `(\w+)` \|/gm)].map((m) => m[1]);
  assert.deepEqual(stages, [...STAGES]);
  assert.match(read(METHODS, "verifier.md"), /verstak_oracle/);
});
const readme = read("README.md");

test("the conversation home gives the door and applied methods example requests", () => {
  for (const name of [
    "verstak",
    "architect",
    "assembly",
    "design",
    "inquiry",
    "intake",
    "integrity",
    "weaving",
  ]) {
    assert.match(read("home", name, "SKILL.md"), /^description: .*Triggers: '[^']+'/m, name);
  }
});

test("the stages rules.md teaches are the bridge's closed list, in its order, with verify on a kriya only", () => {
  const table = rules.slice(rules.indexOf("## 4. The stage"), rules.indexOf("## 5. The text"));
  const taught = [...table.matchAll(/^\| `(\w+)` \|/gm)].map((m) => m[1]);
  assert.deepEqual(taught, [...STAGES]);
  assert.match(table, /\| `verify` \| checking what was made — on a kriya only/);
  assert.match(
    table,
    /it does not enter the others' turn, and a principle with this stage is read by nobody/,
  );
  assert.match(rules, /The list is closed: the bridge knows no other word\./);
  assert.match(rules, /Records of `edit` come right after the first edit/);
});

test("the mark is written as the surface takes it: a phenomenon with context, a kriya with its stage", () => {
  assert.match(rules, /`attrs=\{"slice":"agents"\}`/);
  assert.match(rules, /`attrs=\{"slice":"agents","stage":"<stage>"\}`/);
  assert.match(rules, /`given_as="grundsatz"`, `context` to the holon/);
  assert.match(
    rules,
    /what it eats \(`ahara`\) and what it produces \(`utpatti`\), each with `context` to the holon; the kriya itself has no such arrow/,
  );
  // The will is the person's, or a proposal — never a mode read off the words.
  assert.match(
    rules,
    /"decided", "always so" — `adhimoksha`, who said it in `reasoning`; your own proposal — `chanda`/,
  );
});

test("verifier takes the ways from the graph by the new filter and the former mark, REALITY.md second", () => {
  assert.match(
    verifier,
    /`verstak_search\(realm=<graph>, q="", node_type="kriya", context_holon=<holon>, attrs_filter="slice:agents;stage:verify", limit=100\)`/,
  );
  assert.match(
    verifier,
    /The same with `attrs_filter="slice:reality"` — the former mark of the same ways\./,
  );
  assert.match(verifier, /`verstak_look\(realm=<graph>, node_id=<holon>, breadcrumb=true\)`/);
  assert.match(verifier, /both searches with `transitive=false`/);
  assert.match(
    verifier,
    /`REALITY\.md` at the root of the folder, where there is one — the second source/,
  );
  assert.match(verifier, /"no way in the graph"/);
  assert.match(verifier, /what lies beyond its limit is at most `provisional`/);
  assert.match(
    verifier,
    /A line per claim: `VERDICT: verified\|provisional\|contradicted\|blocked`/,
  );
});

test("the door, the README and the home route to both methods, and both name methods that exist", () => {
  assert.match(
    door,
    /"always do so", a trap of the repository, a new way of checking → \*\*rules\*\*/,
  );
  assert.match(door, /"what verifies this" → \*\*verifier\*\*/);
  assert.match(
    door,
    /\| the person corrects how agents work; a trap of the repository or a new way of checking is found \| \*\*rules\*\* \|/,
  );
  assert.match(
    door,
    /\| you accept work someone else made; you are the verifying subagent \| \*\*verifier\*\* \|/,
  );
  assert.match(readme, /^\| `rules` \| Record a rule for agents/m);
  assert.match(readme, /^\| `verifier` \| Check work someone else made/m);
  for (const name of ["rules", "verifier"]) {
    assert.ok(existsSync(join(REPO, METHODS, `${name}.md`)), name);
    const home = read("home", name, "SKILL.md");
    assert.match(home, new RegExp(`^name: ${name}$`, "m"));
    assert.match(home, /Needs the verstak_\* tools\."$/m);
  }
  for (const [text, where] of [
    [rules, "rules.md"],
    [verifier, "verifier.md"],
  ])
    for (const m of text.matchAll(/\*\*([a-z-]+)\*\*/g)) {
      const name = m[1];
      if (["Use when", "Find what stands first"].includes(name)) continue;
      assert.ok(
        existsSync(join(REPO, METHODS, `${name}.md`)),
        `${where}: **${name}** is no method`,
      );
    }
});

test("an unloaded session is routed by the door's description and the phrasebook", () => {
  const description = read("skills/verstak/SKILL.md").split("\n")[2];
  assert.match(description, /a rule for agents/);
  assert.match(description, /what verifies this/);
  assert.ok(
    Buffer.byteLength(description) <= 1024,
    "the description stays inside the loaders' limit",
  );
  const phrasebook = read("skills/verstak/references/door-phrasebook.md");
  assert.match(phrasebook, /^\| \*\*rules\*\* ↔ \*\*writing\*\* \/ \*\*minding\*\* \|/m);
  assert.match(phrasebook, /^\| \*\*verifier\*\* ↔ \*\*reality-audit\*\* \|/m);
  assert.match(phrasebook, /^## rules — "a rule for agents"$/m);
  assert.match(phrasebook, /^## verifier — "check what was made"$/m);
});

test("the two methods carry no number of anyone's graph and no letter but English", () => {
  for (const [text, where] of [
    [rules, "rules.md"],
    [verifier, "verifier.md"],
  ]) {
    assert.doesNotMatch(text, /#\d{2,}/, `${where}: a node number under skills/`);
    assert.doesNotMatch(text, /\p{Script=Cyrillic}/u, `${where}: Cyrillic`);
    assert.ok(text.length < 40_000, `${where}: inside the client's output limit`);
    assert.ok(
      text.split("\n").every((l) => l.length <= 2000),
      `${where}: a line over 2000 characters`,
    );
  }
});
