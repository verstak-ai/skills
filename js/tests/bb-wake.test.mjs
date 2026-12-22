// BB wake contract (graph @nks/nks-dev, node #14393). Real seat door and
// delivery words, isolated queue receiver. No real BB thread or grant.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";

import { attachBbWake, detachBbWake } from "../bridge/bbwake.ts";
import { setConfig } from "../bridge/config.ts";
import { Door } from "../bridge/door.ts";
import { H } from "../bridge/holdstate.ts";
import { listenBlock, unheardListenBlock } from "../bridge/listen.ts";
import { state } from "../bridge/transport.ts";

test("agy in BB gets no blocking command and two successive frames enter its queue", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "verstak-bb-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const log = join(dir, "received");
  const cli = join(dir, "bb");
  writeFileSync(log, "");
  writeFileSync(
    cli,
    `#!/bin/sh
echo "$*" >> "${log}"
cat >> "${log}"
echo '{"ok":true,"delivery":"queued"}'
`,
    { mode: 0o700 },
  );
  setConfig({ authDir: dir, serverUrl: "http://127.0.0.1:1" });
  state.initParams = { clientInfo: { name: "antigravity" } };
  H.currentKey = "seat--42--_owner_project";
  H.door = new Door(H.currentKey, { onAttach() {}, lateEvent: () => null, onError: assert.fail });
  const recipe = /watchdog(?:-exit|-codex)? seat--|IsDaemon|run_command|Monitor/;
  assert.match(listenBlock(), recipe);
  process.env.BB_THREAD_ID = "thr_test";
  process.env.BB_CLI = join(dir, "missing");
  attachBbWake(H.door);
  for (const reply of [listenBlock(), unheardListenBlock()]) {
    assert.doesNotMatch(reply, recipe);
    assert.match(reply, /bb verstak attach seat--42--_owner_project/);
  }
  process.env.BB_CLI = cli;
  attachBbWake(H.door);
  t.after(() => detachBbWake(H.door));
  assert.doesNotMatch(listenBlock(), recipe);
  assert.match(listenBlock(), /bb thread tell/);
  assert.equal(unheardListenBlock(), null);
  for (const id of ["first", "second"]) {
    const frame = {
      type: "message",
      id,
      received_at: new Date().toISOString(),
      content_type: "text/plain",
      body: id,
      body_chars: id.length,
      realm: "@owner/project",
      karta_seq: 42,
      to_standing: "@tester:seat",
    };
    H.door.broadcast({ kind: "frame", frame, raw: JSON.stringify(frame) });
    for (let i = 0; i < 100 && !readFileSync(log, "utf8").includes(id); i++) await sleep(50);
    assert.ok(readFileSync(log, "utf8").includes(id), id);
  }
  assert.equal(readFileSync(log, "utf8").match(/thread tell thr_test --mode queue/g)?.length, 2);
});
