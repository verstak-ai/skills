// The repository slice in our words (graph @nks/nks-dev, node #14505): only principles marked
// slice:agents reach the session; a holon with none marked says so and serves no other principle.
import assert from "node:assert/strict";
import { test } from "node:test";

import { holonSlice } from "../shared/holonslice.ts";

const page = (rows) => ({ text: ["Found:", ...rows].join("\n") });
const served = (marked) => async (_name, a) => {
  if (a.node_id) return { text: "⟦\nBody\n⟧" };
  if (a.given_as !== "grundsatz") return page([]);
  const rule = marked
    ? [
        "  📏 Working rule (#51, phenomenon, Pt/Va/Ad, v1) · arrows 1→ 1← — text",
        "     ↳ upadhi ← 🔧 Code change (#53, kriya) — applies the rule",
      ]
    : [];
  if (a.attrs_filter === "slice:agents") return page(rule);
  return page([...rule, "  📐 ADR (#52, phenomenon, Pt/Va/Ad, v1)"]);
};

test("the repository slice gives marked rules only", async () => {
  const block = await holonSlice(served(true), { realm: "@acme/a", holon: "5" });
  assert.match(block, /Working rule \(#51\)/);
  assert.doesNotMatch(block, /ADR|no marked rules|Code change/);
});

test("a holon whose principles are all unmarked says so", async () => {
  const block = await holonSlice(served(false), { realm: "@acme/b", holon: "6" });
  assert.match(block, /no marked rules in the holon \(@acme\/b, #6\)/);
  assert.doesNotMatch(block, /ADR|#52/);
});
