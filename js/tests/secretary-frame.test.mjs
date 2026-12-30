// The English service heading and reply destination (graph @nks/nks-dev, node #15720).
import assert from "node:assert/strict";
import { test } from "node:test";

import { frameToText } from "../shared/frame-text.ts";
import { setLang } from "../shared/lang.ts";

test("the Secretary names the recipient and points only to the original message", () => {
  setLang("en");
  const service = { realm: "r5", standing_seq: 3 };
  const render = (about, karta_seq = 42) =>
    frameToText(
      {
        type: "message",
        realm: "r5",
        from: service,
        karta_seq,
        message_seq: 91,
        body: "Digest",
        provenance: {
          via: "channel",
          from_seat_kind: "service",
          from_karta_seq: 77,
          from_standing: "@test:secretary",
          about,
        },
      },
      "",
      false,
    );
  const plain = "Secretary (service) for role #42\nDigest";
  assert.equal(render(), plain);
  assert.equal(render(null, 0), "Secretary (service)\nDigest");
  assert.equal(
    render({ realm: "r7", room: 12, entry: 9 }),
    `${plain}\nReply in r7, case #12, to entry [9].`,
  );
  const word = {
    realm: "r7",
    from: { realm: "r7", standing_seq: 4 },
    from_standing: "@test:author",
    message_seq: 18,
  };
  assert.equal(render(word), `${plain}\nReply in r7 to @test:author with in_reply_to=18.`);
  assert.equal(render({ ...word, realm: "r5", from: service }), plain);
  assert.equal(render({ ...word, room: 12 }), plain);
});
