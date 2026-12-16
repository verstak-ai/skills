// The declared Claude Code wrappers must reach the daemon-facing hook when
// narrow mode comes from the server (graph @nks/nks-dev, node #13258).
// This observes wrapper execution, not a live harness or daemon.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";

import { REPO } from "./built.mjs";

const root = process.env.VERSTAK_HOOKS_ROOT || REPO;
const doc = JSON.parse(readFileSync(join(root, "hooks/hooks.json"), "utf8"));
const commandFor = (event) => {
  const entries = doc.hooks[event];
  const entry =
    event === "PreToolUse"
      ? entries.find((item) => item.matcher === "Skill|Read|Bash|Grep|Glob")
      : entries[0];
  assert.ok(entry, `missing ${event} wrapper`);
  return entry.hooks[0].command;
};

function probe(t, event, serverMode, supportsPrompt = true) {
  const dir = mkdtempSync(join(tmpdir(), "verstak-flow-hook-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const plugin = join(dir, "plugin");
  const auth = join(dir, "auth");
  mkdirSync(join(plugin, "hooks"), { recursive: true });
  mkdirSync(auth);
  if (serverMode) writeFileSync(join(auth, "server-flow-mode.json"), '{"mode":"mediated"}');
  writeFileSync(
    join(plugin, "hooks/rituals.mjs"),
    `${supportsPrompt ? "// UserPromptSubmit\n" : ""}process.stdout.write("hook-loaded");\n`,
  );
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("VERSTAK_")),
  );
  const run = spawnSync("/bin/sh", ["-c", commandFor(event)], {
    cwd: dir,
    env: {
      ...env,
      PATH: `${dirname(process.execPath)}:${process.env.PATH}`,
      HOME: dir,
      CLAUDE_PLUGIN_ROOT: plugin,
      VERSTAK_BRIDGE_AUTH_DIR: auth,
      VERSTAK_BRIDGE_NO_BROWSER: "1",
    },
    encoding: "utf8",
    input: JSON.stringify({ hook_event_name: event, cwd: dir }),
    timeout: 10_000,
  });
  assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
  return run.stdout;
}

for (const event of ["PreToolUse", "SessionEnd"]) {
  test(`${event} reaches the hook with only server-synced mode`, (t) => {
    assert.equal(probe(t, event, true), "hook-loaded");
  });
  test(`${event} remains silent without any narrow-mode signal`, (t) => {
    assert.equal(probe(t, event, false), "");
  });
}

test("UserPromptSubmit reaches a capable hook without a stale local mode gate", (t) => {
  assert.equal(probe(t, "UserPromptSubmit", false), "hook-loaded");
});

test("the wrappers remain silent for an older hook without prompt support", (t) => {
  for (const event of ["PreToolUse", "UserPromptSubmit", "SessionEnd"])
    assert.equal(probe(t, event, true, false), "");
});
