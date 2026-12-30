import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { isRunDir, repoName } from "../bridge/names.ts";
import { secretaryRetry, settleSecretary } from "../bridge/secretary-seat.ts";
import { FRAME_TEXT, PLACES, SECRETARY_WORDS } from "../delivery/index.ts";
import { wakeLine } from "../shared/wakeparts.ts";
import { BUILT_BRIDGE } from "./built.mjs";

test("wake-text addresses the reminder by graph, case and entry", () => {
  const room = randomUUID();
  const seat = randomUUID().replaceAll("-", "");
  const frame = {
    type: "message",
    realm: "r5",
    to_standing: "@a:runner",
    karta_seq: 48,
    provenance: {
      via: "platform",
      auth: "none",
      notice: "card_unanswered",
      notice_data: {
        room: { id: room, seq: 42, realm: "r5" },
        entry_id: 7,
        key: "review",
        to: { standing_id: seat, standing: "@a:runner", karta_seq: 48 },
      },
    },
  };
  const result = spawnSync(process.execPath, [BUILT_BRIDGE, "wake-text", "--lang", "en"], {
    input: JSON.stringify([wakeLine({ frames: [frame], raw: [] })]),
    encoding: "utf8",
    env: { ...process.env, VERSTAK_BRIDGE_NO_BROWSER: "1" },
  });
  assert.equal(result.status, 0);
  for (const text of [result.stdout, result.stderr]) {
    assert.ok(!text.includes(room) && !text.includes(seat));
  }
  assert.match(result.stdout, /case #42 .*r5.*\[7\].*review/);
});

test("the Secretary asks for a case number within the graph", () => {
  assert.match(SECRETARY_WORDS.en.room(), /case number/i);
  assert.doesNotMatch(SECRETARY_WORDS.en.room(), /uuid/i);
});

test("reminders and routing diagnostics omit legacy identifiers", () => {
  for (const id of [randomUUID(), randomUUID().replaceAll("-", "")]) {
    const facts = {
      realm: "r5",
      room: 42,
      roomId: id,
      entry: 7,
      key: "review",
      standing: "@a:runner",
      standingId: id,
      karta: 48,
    };
    for (const notice of ["card_unanswered", "line_due"]) {
      const text = FRAME_TEXT.en.clockNotice(notice, facts);
      assert.ok(!text.includes(id));
      assert.match(text, /case #42 .*r5.*\[7\].*@a:runner.*48/);
    }
    const note = PLACES.en.unmatched(id, id, facts.standing, facts.realm, false, "main");
    assert.ok(!note.includes(id));
    assert.match(note, /@a:runner.*r5/);
  }
});

test("a launch directory's UUID stays out of the seat's name, before and after git init", (t) => {
  const home = mkdtempSync(join(tmpdir(), "run-dir-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const dir = join(home, `verstak-${randomUUID()}`);
  mkdirSync(dir);
  assert.equal(repoName(dir), "verstak");
  assert.equal(spawnSync("git", ["init", "-q"], { cwd: dir }).status, 0);
  assert.equal(repoName(dir), "verstak");
  assert.ok(isRunDir(dir));
  assert.ok(!isRunDir(join(home, "verstak-skills")));
});

test("the mediators' service refusing a seat drops the secretary, a launch refusal does not", () => {
  const seat = { secretary: "auto" };
  for (const service of ["mediators' service", "mediator service"]) {
    const text = `register: nothing registered \u2014 the ${service} answered HTTP 400.`;
    assert.ok(secretaryRetry(seat, text));
    assert.ok(!secretaryRetry(seat, text, "spawned_for_mismatch"));
    assert.ok(!secretaryRetry({}, text));
  }
  assert.ok(!secretaryRetry(seat, "no such standing: take it with connect"));
});

test("register retries once when the session cannot pass a token to the mediator service", () => {
  const args = { secretary: "auto", name: "runner" };
  // English MCP 0.186.1 over stdio, request number normalized (graph @nks/nks-dev, node #15629).
  const text =
    'Error: verstak_channel action="register": nothing was registered — this session holds no token of its own to hand the mediator service, so the call was not sent; the other tools of this server answer as before. [request_seq=1]';
  assert.ok(
    !secretaryRetry(args, "Refused (403, forbidden): this session holds no token of its own"),
  );
  assert.ok(!secretaryRetry(args, text, "spawned_for_mismatch"));
  assert.ok(settleSecretary(args, false, undefined, text));
  assert.deepEqual(args, { name: "runner" });
  assert.ok(!settleSecretary(args, false, undefined, text));
});
