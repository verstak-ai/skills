// Delivery projections of the shared core's instruction budget and Codex hook
// timeout (graph @nks/nks-dev, node #13258). These inspect files and the installer,
// not a live harness loading them.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { installCodexHooks } from "../cli/codex-hook.ts";
import * as contract from "../delivery/contract.ts";
import { CONTRACT_WORDS } from "../delivery/words/contract.ts";
import { agentsBudgetWarning, repoAgentsBudgetWarning } from "../shared/covercontract.ts";
import { BUILT_BRIDGE, REPO } from "./built.mjs";

test("the delivery warns at the lowest supported harness instruction ceiling", () => {
  assert.deepEqual(contract.AGENTS_BUDGET, {
    targetBytes: 20_480,
    warnBytes: 24_000,
    maxBytes: 32_768,
  });
  const words = CONTRACT_WORDS.en.agentsOversize(24_001);
  assert.match(words, /24001/);
  assert.match(words, /24000/);
  assert.match(words, /32768/);
  assert.match(words, /never auto-modified/);
});

test("repository instructions fit below the 24000-byte truncation ceiling", () => {
  const bytes = readFileSync(join(REPO, "AGENTS.md")).length;
  assert.ok(bytes <= 24_000, `AGENTS.md is ${bytes} bytes`);
});

test("the instruction warning counts bytes and combines ancestor files without rewriting them", () => {
  for (const size of [0, 20_480, 23_999, 24_000])
    assert.equal(agentsBudgetWarning(size), null, `${size} bytes`);
  for (const size of [24_001, 32_768, 32_769])
    assert.match(agentsBudgetWarning(size), new RegExp(String(size)));

  const root = mkdtempSync(join(tmpdir(), "verstak-instruction-budget-"));
  try {
    const child = join(root, "nested");
    mkdirSync(child);
    const file = join(root, "AGENTS.md");
    assert.equal(repoAgentsBudgetWarning(child, "en", root), null, "missing instructions");
    const rootText = "x".repeat(12_000);
    writeFileSync(file, rootText);
    writeFileSync(join(child, "AGENTS.md"), "x".repeat(12_000));
    assert.equal(repoAgentsBudgetWarning(child, "en", root), null, "exact aggregate ceiling");
    writeFileSync(join(child, "AGENTS.md"), `${"x".repeat(11_999)}\u00e9`);
    assert.match(repoAgentsBudgetWarning(child, "en", root), /24001/, "UTF-8 byte count");
    assert.equal(readFileSync(file, "utf8"), rootText, "no automatic edit");
    rmSync(join(child, "AGENTS.md"));
    symlinkSync(file, join(child, "AGENTS.md"));
    assert.equal(repoAgentsBudgetWarning(child, "en", root), null, "same file counts once");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the plugin's SessionEnd hook stays within the 3-second timeout", () => {
  const doc = JSON.parse(readFileSync(join(REPO, "hooks/hooks.json"), "utf8"));
  const hooks = doc.hooks.SessionEnd.flatMap((entry) => entry.hooks);
  assert.ok(hooks.length > 0);
  for (const hook of hooks) assert.equal(hook.timeout, 3);
});

test("Codex installation repairs only this delivery's oversized SessionEnd hooks", () => {
  const dir = mkdtempSync(join(tmpdir(), "verstak-codex-timeout-"));
  try {
    const own = (timeout) => ({
      type: "command",
      command: 'node "/bridge/verstak-bridge.mjs" codex-hook',
      ...(timeout === undefined ? {} : { timeout }),
    });
    const other = { type: "command", command: "other-hook", timeout: 10 };
    const original = {
      custom: "preserved",
      hooks: { SessionEnd: [{ hooks: [own(10), own(undefined), own(2), other] }] },
    };
    writeFileSync(join(dir, "hooks.json"), JSON.stringify(original));
    const file = installCodexHooks(dir, "/bridge/verstak-bridge.mjs");
    const doc = JSON.parse(readFileSync(file, "utf8"));
    assert.equal(doc.custom, "preserved");
    assert.deepEqual(
      doc.hooks.SessionEnd[0].hooks.map((hook) => hook.timeout),
      [3, 3, 2, 10],
    );
    assert.deepEqual(doc.hooks.SessionEnd[0].hooks[3], other);
    installCodexHooks(dir, "/bridge/verstak-bridge.mjs");
    assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), doc, "installation is idempotent");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the built bridge's public Codex installer repairs stale SessionEnd timeouts", () => {
  const dir = mkdtempSync(join(tmpdir(), "verstak-built-codex-timeout-"));
  try {
    const file = join(dir, "hooks.json");
    writeFileSync(
      file,
      JSON.stringify({
        hooks: {
          SessionEnd: [
            {
              hooks: [
                {
                  type: "command",
                  command: `node "${join(dir, ".verstak-bridge", "verstak-bridge.mjs")}" codex-hook`,
                  timeout: 10,
                },
              ],
            },
          ],
        },
      }),
    );
    const run = spawnSync(
      process.execPath,
      [BUILT_BRIDGE, "codex-hook", "--install", "--codex-home", dir],
      {
        encoding: "utf8",
        timeout: 10_000,
        env: {
          ...process.env,
          HOME: dir,
          VERSTAK_BRIDGE_AUTH_DIR: join(dir, "auth"),
          VERSTAK_BRIDGE_NO_BROWSER: "1",
        },
      },
    );
    assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
    assert.equal(JSON.parse(run.stdout).installed, file);
    const doc = JSON.parse(readFileSync(file, "utf8"));
    assert.equal(doc.hooks.SessionEnd[0].hooks[0].timeout, 3);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
