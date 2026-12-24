// System wake-ups of one batch in our words: one platform section under one head naming every
// seat, each fragment as it came (graph @nks/nks-dev, nodes #14710, #14708). The layout itself is
// the core's, probed in the sibling's suite; here — our section title and the built bridge. The
// frames' form is the sibling's probe at the commit in js/core.lock (js/tests/frame-layout.test.mjs).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

import { layoutText } from "../shared/frame-layout.ts";
import { quiet } from "../shared/quietframe.ts";
import { wakeLine } from "../shared/wakeparts.ts";
import { BUILT_BRIDGE } from "./built.mjs";

const PLATFORM = "🔔 Platform — wake-up";
const MINE = {
  realm: "@tester/graph",
  to_standing: "@tester:home",
  to_standing_id: "id-home",
  karta_seq: 11,
};
const OTHER = {
  realm: "@other/graph",
  to_standing: "@tester:other",
  to_standing_id: "id-other",
  karta_seq: 22,
};
const HEAD = "[verstak · @tester/graph · @tester:home (#11); @other/graph · @tester:other (#22)]\n";
const wake = (id, body, seat = MINE, extra = {}) => ({
  type: "message",
  id,
  origin: "platform",
  provenance: { via: "platform" },
  body,
  ...seat,
  ...extra,
});
const batch = () => [
  wake("post-1", "POST-1"),
  wake("post-2", "POST-2", OTHER),
  wake("tact-3", "TACT-3", OTHER, { provenance: { via: "platform", wake: "look_up" } }),
];
const times = (text, part) => text.split(part).length - 1;

test("three wake-ups of two graphs: one platform title, both seats in the head, fragments as they came", () => {
  const text = layoutText(batch());
  assert.ok(text.startsWith(HEAD), text);
  assert.equal(times(text, PLATFORM), 1, text);
  assert.doesNotMatch(text, /platform — wake-up/, "no «who» line per fragment");
  for (const p of ["POST-1", "POST-2", "TACT-3"]) assert.equal(times(text, p), 1, text);
  assert.ok(!quiet(text), "our title is known as addressed to the seat");
});

test("wake-text of the built bridge lays three gathered wakes out as one platform section", () => {
  const parts = batch().map((f) => wakeLine({ frames: [f], raw: [] }));
  const r = spawnSync(process.execPath, [BUILT_BRIDGE, "wake-text", "--lang", "en"], {
    input: JSON.stringify(parts),
    encoding: "utf8",
  });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(
    r.stdout.startsWith(`${HEAD}\n${PLATFORM}\nPOST-1\n(realm="@other/graph")\nPOST-2\nTACT-3`),
    r.stdout,
  );
  assert.equal(times(r.stdout, "🔔"), 1, r.stdout);
});
