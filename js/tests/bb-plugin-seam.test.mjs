// The BB plugin beside the bridge (graph @nks/nks-dev, nodes #14531, #14555): BB builds the
// plugin's directory alone, so what it copies from the bridge is held together here.
import assert from "node:assert/strict";
import { test } from "node:test";

import { NOTIFIED_HARNESSES } from "../../extensions/bb-verstak/attach.ts";
import { bridgeJoin } from "../../extensions/bb-verstak/parts.ts";
import { NOTIFIED_CLIENTS } from "../shared/clients.ts";
import { wakeLine } from "../shared/wakeparts.ts";
import { BUILT_BRIDGE } from "./built.mjs";

const BRIDGE = process.env.VERSTAK_BRIDGE_PATH || BUILT_BRIDGE;

test("the plugin's list of harnesses that hear themselves is the bridge's", () => {
  assert.deepEqual([...NOTIFIED_HARNESSES].sort(), [...NOTIFIED_CLIENTS].sort());
});

const ME = "@tester:proba";
const author = { kind: "standing", standing: "@aleksei:probe", karta: { seq: 48, name: "Dev" } };
const said = (n, body) => {
  const at = `2026-12-23T10:00:0${n}Z`;
  const line = { entry_id: n, at, kind: "said", key: "said", author };
  const frame = {
    type: "message",
    id: `room-msg-${n}`,
    room: { id: "r-1", seq: 7, zachin: "Roof", realm: "@o/r", status: "open" },
    entry_id: n,
    event_kind: "room.said",
    to_standing: ME,
    addressee: ME,
    line: { ...line, fields: { to: { standing: ME } } },
    body,
    provenance: { from_standing: author.standing, from_karta_seq: 48, auth: "pat", via: "room" },
  };
  return wakeLine({ frames: [frame], raw: [] });
};

test("two gathered wakes become one text of the built bridge, the case named once", async () => {
  const warned = [];
  const join = bridgeJoin(
    () => ({ nodeBin: process.execPath, bridgePath: BRIDGE, lang: "en", env: process.env }),
    (m) => void warned.push(m),
  );
  const text = await join([said(1, "first word"), said(2, "second word")]);
  assert.deepEqual(warned, []);
  assert.match(text, /^\[verstak · /u);
  assert.match(text, /first word[\s\S]*second word/u);
  assert.equal(text.split("Roof").length - 1, 1, text);
  assert.doesNotMatch(text, /[\u0400-\u04ff]/u);
});
