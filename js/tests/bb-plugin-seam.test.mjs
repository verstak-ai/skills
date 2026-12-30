// The BB plugin beside the bridge (graph @nks/nks-dev, nodes #14531, #14555): BB builds the
// plugin's directory alone, so what it copies from the bridge is held together here.
import assert from "node:assert/strict";
import { test } from "node:test";

import { NOTIFIED_HARNESSES } from "../../extensions/bb-verstak/attach.ts";
import { bridgeJoin } from "../../extensions/bb-verstak/parts.ts";
import { tellText } from "../bridge/bbtext.ts";
import { NOTIFIED_CLIENTS } from "../shared/clients.ts";
import { wakeLine } from "../shared/wakeparts.ts";
import { BUILT_BRIDGE } from "./built.mjs";

const BRIDGE = process.env.VERSTAK_BRIDGE_PATH || BUILT_BRIDGE;

test("the plugin's list of harnesses that hear themselves is the bridge's", () => {
  assert.deepEqual([...NOTIFIED_HARNESSES].sort(), [...NOTIFIED_CLIENTS].sort());
});

const ME = "@tester:proba";
const author = { kind: "standing", standing: "@aleksei:probe", karta: { seq: 48, name: "Dev" } };
const frameOf = (n, body) => {
  const at = `2026-12-23T10:00:0${n}Z`;
  const line = { entry_id: n, at, kind: "said", key: "said", author };
  return {
    type: "message",
    realm: "r5",
    karta_seq: 931,
    frame_seq: n,
    channel_seq: 2,
    to: { realm: "r5", standing_seq: 1 },
    room: { seq: 7, entry_id: n, zachin: "Roof", realm: "r5", status: "open" },
    entry_id: n,
    event_kind: "room.said",
    to_standing: ME,
    addressee: ME,
    line: { ...line, fields: { to: { standing: ME } } },
    body,
    provenance: { from_standing: author.standing, from_karta_seq: 48, auth: "pat", via: "room" },
  };
};
const said = (n, body) => wakeLine({ frames: [frameOf(n, body)], raw: [] });

test("the bridge's own tell: one case is one line with the call that reads it, two go whole", () => {
  const line = tellText([{ frames: [frameOf(4, "first word")], raw: [] }]);
  assert.match(line, /^Verstak · case #7 “Roof” · message — /u);
  assert.match(line, /verstak_case\(.*action="history".*\)/u);
  assert.match(line, /since="3"/u);
  assert.doesNotMatch(line, /first word|\n|[\u0400-\u04ff]/u);
  const other = frameOf(5, "other word");
  other.room = { ...other.room, seq: 8 };
  const two = tellText([{ frames: [frameOf(4, "first word"), other], raw: [] }]);
  assert.match(two, /first word[\s\S]*other word/u);
});

test("two gathered wakes become one text of the built bridge, the case named once", async () => {
  const warned = [];
  const join = bridgeJoin(
    () => ({ nodeBin: process.execPath, bridgePath: BRIDGE, lang: "en", env: process.env }),
    (m) => void warned.push(m),
  );
  const { text, caption } = await join([said(1, "first word"), said(2, "second word")]);
  assert.deepEqual(warned, []);
  // The person's timeline shows this line alone (graph @nks/nks-dev, node #14772).
  assert.match(caption, /^Verstak · case #7 “Roof” · message — .* · and 1 more$/u);
  assert.doesNotMatch(caption, /first word|second word|\n/u);
  assert.match(text, /^\[verstak · /u);
  assert.match(text, /first word[\s\S]*second word/u);
  assert.equal(text.split("Roof").length - 1, 1, text);
  assert.doesNotMatch(text, /[\u0400-\u04ff]/u);
});
