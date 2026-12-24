// The BB plugin is built by BB from its own directory alone, so the names its door needs are a
// copy (graph @nks/nks-dev, node #14570): this holds the copy to the delivery's own.
import assert from "node:assert/strict";
import { homedir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import * as door from "../../extensions/bb-verstak/door/product.ts";
import * as delivery from "../delivery/product.ts";

test("the names of the BB plugin's door are the delivery's", () => {
  const { PRODUCT, SKILL_SET, BRIDGE_SKILL, BRIDGE_FILE, HOME_DIR, HOME_BRIDGE_FILE } = delivery;
  assert.equal(door.PRODUCT, PRODUCT);
  assert.equal(door.envName("BRIDGE_RAW_URL"), delivery.envName("BRIDGE_RAW_URL"));
  assert.equal(door.CORE_IN_RELEASE, `skills/${BRIDGE_SKILL}/scripts/${BRIDGE_FILE}`);
  assert.equal(door.homeCore(), join(homedir(), HOME_DIR, HOME_BRIDGE_FILE));
  // One language, the delivery's.
  assert.deepEqual(Object.keys(door.TITLE), ["en"]);
  assert.equal(door.TITLE.en, "Verstak");
  const names = ["BRIDGE_RELEASES_PAGE_URL", "BRIDGE_RAW_URL"].map(delivery.envName);
  const was = names.map((n) => process.env[n]);
  for (const n of names) delete process.env[n];
  try {
    assert.equal(door.releasesPage(), `https://github.com/${SKILL_SET}/releases/latest`);
    assert.equal(door.rawBase(), `https://raw.githubusercontent.com/${SKILL_SET}`);
  } finally {
    names.forEach((n, i) => was[i] !== undefined && (process.env[n] = was[i]));
  }
});
