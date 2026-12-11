// The prepare subcommand in our words (the core's cli/prepare*.ts; graph @nks/nks-dev, nodes
// #12877, #12884, #12885): one call writes the working folder's binding (.verstak.yaml or an entry
// in the daemon's registry), never creating or rewriting AGENTS.md, CLAUDE.md, REALITY.md or the
// harnesses' project configs; the repository's own start, push and merge hooks and OpenCode rituals
// plugins are named to the model for taking off. What is pinned here is the delivery side: the
// binding file's name, the left items and the guard in our words, an older verstak: cover carried
// into the binding, nothing in the answer or the files in another delivery's words. The core's
// behaviour beyond that is the sibling's suite.
//
// VERSTAK_BRIDGE_PATH points the probe at any copy: a bridge without prepare takes the argument as
// a launch — no files, no JSON answer.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { envName, PREPARE } from "../delivery/index.ts";
import { parseBindingYaml } from "../shared/binding.ts";
import { BUILT_BRIDGE, REPO } from "./built.mjs";

const BRIDGE = process.env.VERSTAK_BRIDGE_PATH || BUILT_BRIDGE;
const FOREIGN = new RegExp("\\p{Script=Cyrillic}|is" + "kron", "iu");
const scratch = mkdtempSync(join(tmpdir(), "verstak-prepare-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

// No key of the bridge under the probe: prepare never asks the graph for a holon or role.
const ENV = {
  ...process.env,
  HOME: scratch,
  [envName("BRIDGE_NO_UPDATE")]: "1",
  [envName("BRIDGE_AUTH_DIR")]: join(scratch, "auth"),
  [envName("BRIDGE_TOKEN")]: "",
};
let n = 0;
function repo() {
  const dir = join(scratch, `r${n++}`);
  mkdirSync(dir);
  spawnSync("git", ["init", "-q", dir]);
  spawnSync("git", ["-C", dir, "remote", "add", "origin", "git@github.com:acme/widget.git"]);
  return dir;
}

function prepare(dir, args = []) {
  const r = spawnSync(process.execPath, [BRIDGE, "prepare", "--dir", dir, "--json", ...args], {
    env: ENV,
    encoding: "utf8",
    timeout: 10000,
    input: "",
  });
  let out = null;
  try {
    out = JSON.parse(r.stdout);
  } catch {}
  return { status: r.status, out, stdout: r.stdout, stderr: r.stderr };
}

const read = (dir, f) => readFileSync(join(dir, f), "utf8");
const items = (list) => list.map((x) => (typeof x === "string" ? x : x.item));
const ADDR = ["--graph", "r7", "--holon", "12", "--agent-role", "34"];

test("prepare: a fresh repository gets .verstak.yaml and nothing else, exit 0", () => {
  const dir = repo();
  const { status, out, stdout, stderr } = prepare(dir, ADDR);
  assert.ok(out, `not JSON: ${stderr}`);
  assert.equal(status, 0);
  assert.deepEqual(Object.fromEntries(parseBindingYaml(read(dir, ".verstak.yaml"))), {
    graph: "r7",
    repository: "github.com/acme/widget",
    holon: "12",
    agent_role: "34",
  });
  assert.deepEqual(out.done, [".verstak.yaml"]);
  assert.deepEqual(out.left, []);
  for (const absent of ["AGENTS.md", "REALITY.md", "CLAUDE.md", ".claude/settings.json"])
    assert.equal(existsSync(join(dir, absent)), false, absent);
  assert.doesNotMatch(stdout, FOREIGN);
});

test("prepare: a second run changes nothing", () => {
  const dir = repo();
  prepare(dir, ADDR);
  const before = read(dir, ".verstak.yaml");
  const { status, out } = prepare(dir, ADDR);
  assert.equal(status, 0);
  assert.deepEqual(out.done, []);
  assert.deepEqual(out.kept, [".verstak.yaml"]);
  assert.equal(read(dir, ".verstak.yaml"), before);
});

test("prepare: the memory guard's words route the fact", () => {
  const w = PREPARE.en.guard("r7");
  assert.match(w, /^BLOCKED: local agent memory is forbidden entirely/);
  assert.match(w, /project graph r7/);
  assert.match(w, /minding method of the verstak skill/);
  assert.doesNotMatch(w, FOREIGN);
});

test("prepare: our own inline start, push and merge hooks come off; a script with branches is named in left (graph @nks/nks-dev, nodes #12949, #7601)", () => {
  const dir = repo();
  mkdirSync(join(dir, ".claude"));
  const start = `echo '{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"Load the verstak skill (/verstak) and run its Start section first."}}'`;
  const push = "jq -e 'git(?: -C [^ ]+)* push' && echo x || true";
  const merge = "jq -e 'gh pr merge' && echo y || true";
  writeFileSync(
    join(dir, ".claude/settings.json"),
    JSON.stringify({
      hooks: {
        SessionStart: [{ hooks: [{ type: "command", command: start }] }],
        PostToolUse: [{ matcher: "Bash", hooks: [push, merge].map((command) => ({ command })) }],
      },
    }),
  );
  const { status, out, stdout } = prepare(dir, ADDR);
  assert.equal(status, 0);
  assert.equal(existsSync(join(dir, ".claude/settings.json")), false);
  for (const f of ["hook.start.cleaned", "hook.push.cleaned", "hook.merge.cleaned"])
    assert.ok(out.done.includes(f), f);
  assert.doesNotMatch(stdout, FOREIGN);

  const scripted = repo();
  mkdirSync(join(scripted, ".claude/hooks"), { recursive: true });
  writeFileSync(
    join(scripted, ".claude/hooks/rites.sh"),
    `#!/usr/bin/env sh\n${start}\n${push}\n${merge}\n`,
  );
  const raw = JSON.stringify({
    hooks: {
      SessionStart: [{ hooks: [{ type: "command", command: "sh .claude/hooks/rites.sh" }] }],
      PostToolUse: [
        { matcher: "Bash", hooks: [{ type: "command", command: "sh .claude/hooks/rites.sh" }] },
      ],
    },
  });
  writeFileSync(join(scripted, ".claude/settings.json"), raw);
  const res = prepare(scripted, ADDR);
  assert.equal(res.status, 3);
  assert.equal(read(scripted, ".claude/settings.json"), raw);
  for (const f of ["hook.start", "hook.push", "hook.merge"]) {
    const left = res.out.left.find((x) => x.item === f);
    assert.match(left?.why ?? "", /the delivery carries the rituals/, f);
  }
  assert.doesNotMatch(res.stdout, FOREIGN);
});

test("prepare: an older verstak: cover in AGENTS.md moves into .verstak.yaml and leaves AGENTS.md", () => {
  const dir = repo();
  writeFileSync(
    join(dir, "AGENTS.md"),
    "---\nverstak: # repo addresses\n  graph: r7\n  holon: 12\n  agent_role: 34\n  rituals: start push\n---\n# body\n",
  );
  const { status } = prepare(dir, ADDR);
  assert.equal(status, 0);
  assert.equal(read(dir, "AGENTS.md"), "# body\n");
  assert.deepEqual(Object.fromEntries(parseBindingYaml(read(dir, ".verstak.yaml"))), {
    graph: "r7",
    repository: "github.com/acme/widget",
    holon: "12",
    agent_role: "34",
    rituals: "start push",
  });
});

test("prepare: an unknown ritual in .verstak.yaml is left to the model in our words", () => {
  const dir = repo();
  writeFileSync(
    join(dir, ".verstak.yaml"),
    "graph: r7\nholon: 12\nagent_role: 34\nrituals: start dance\n",
  );
  const { status, out } = prepare(dir, []);
  assert.equal(status, 3);
  const left = out.left.find((x) => x.item === "cover.rituals");
  assert.match(left?.why ?? "", /dance/);
  assert.match(left.why, /start push merge guard turn/);
});

test("prepare: another delivery's cover in AGENTS.md is refused, no binding written", () => {
  const dir = repo();
  writeFileSync(
    join(dir, "AGENTS.md"),
    "---\nother:\n  contract: 4\n---\n*(other: contract 4, stamp 2026-10-01)*\n",
  );
  const { status } = prepare(dir, ADDR);
  assert.equal(status, 1);
  assert.equal(existsSync(join(dir, ".verstak.yaml")), false);
});

test("prepare: in a linked git worktree, beside a foreign HTTP MCP entry in ~/.claude.json, an older cover still moves into .verstak.yaml without --graph (graph @nks/nks-dev, node #12966)", () => {
  const main = repo();
  writeFileSync(
    join(main, "AGENTS.md"),
    "---\nverstak:\n  graph: r5\n  holon: 36\n  agent_role: 363\n  contract: 16\n  stamp: 2026-12-01\n---\n# App\n",
  );
  const git = (...a) =>
    spawnSync("git", ["-C", main, "-c", "user.name=t", "-c", "user.email=t@e", ...a]);
  git("add", "AGENTS.md");
  git("commit", "-q", "-m", "init");
  const wt = join(scratch, `wt${n++}`);
  git("worktree", "add", "-q", "-b", "chore/yaml", wt, "HEAD");
  const home = join(scratch, `home${n++}`);
  mkdirSync(home, { recursive: true });
  // The observed Claude Code surface: ~/.claude.json mcpServers.<name>.url.
  writeFileSync(
    join(home, ".claude.json"),
    JSON.stringify({ mcpServers: { externalHttp: { url: "https://example.com/mcp" } } }),
  );
  const r = spawnSync(process.execPath, [BRIDGE, "prepare", "--dir", wt, "--json"], {
    env: { ...ENV, HOME: home, [envName("BRIDGE_URL")]: "http://127.0.0.1:18080/mcp" },
    encoding: "utf8",
    timeout: 10000,
    input: "",
  });
  assert.equal(r.status, 0, `${r.stderr}\n${r.stdout}`);
  assert.ok(JSON.parse(r.stdout));
  assert.equal(read(wt, "AGENTS.md"), "# App\n");
  assert.deepEqual(Object.fromEntries(parseBindingYaml(read(wt, ".verstak.yaml"))), {
    graph: "r5",
    repository: "github.com/acme/widget",
    holon: "36",
    agent_role: "363",
  });
});

test("prepare: a project's own gate after a push stays — an OpenCode rituals plugin running a repository script in execute.after, a Claude Code hook running scripts/… (graph @nks/nks-dev, node #12969)", () => {
  const surfaces = read(REPO, "skills/verstak/references/establish-mcp-harness-surfaces.md");
  const sample = surfaces.match(/```js\n([\s\S]*?)```/)[1];
  const gated = sample.replace(
    "input.result = {",
    [
      'const { execFile } = await import("node:child_process");',
      'const run = (f, a) => new Promise((res) => execFile(f, a, (_, so = "", se = "") => res(String(so) + String(se))));',
      'const gateOut = pushed ? await run(`${own}/scripts/check-repo-map.sh`, []) : "";',
      "input.result = { _gate: gateOut,",
    ].join("\n      "),
  );
  assert.notEqual(gated, sample, "the sample's result line moved: re-anchor this probe");
  const dir = repo();
  mkdirSync(join(dir, ".opencode", "plugins"), { recursive: true });
  writeFileSync(join(dir, ".opencode", "plugins", "verstak-rituals.js"), gated);
  const ritualPush =
    'jq -e "git(?: -C [^ ]+)* push" >/dev/null && echo \'{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"A push shipped nothing"}}\' || true';
  const gateSh =
    'p=$(cat); printf %s "$p" | jq -e "git(?: -C [^ ]+)* push" >/dev/null || exit 0; top=$(git rev-parse --show-toplevel); out=$("$top/scripts/check-repo-map.sh" 2>&1); exit 2';
  const gateBin =
    'p=$(cat); printf %s "$p" | jq -e "git(?: -C [^ ]+)* push" >/dev/null || exit 0; "$top/scripts/check-repo-map" >&2; exit 2';
  mkdirSync(join(dir, ".claude"), { recursive: true });
  writeFileSync(
    join(dir, ".claude", "settings.json"),
    JSON.stringify({
      hooks: {
        PostToolUse: [
          {
            matcher: "Bash",
            hooks: [ritualPush, gateSh, gateBin].map((command) => ({ type: "command", command })),
          },
        ],
      },
    }),
  );
  const r = prepare(dir, ADDR);
  assert.equal(r.status, 3, JSON.stringify(r.out));
  assert.equal(read(dir, ".opencode/plugins/verstak-rituals.js"), gated);
  assert.deepEqual(items(r.out.left), ["opencode.rituals"]);
  assert.ok(r.out.done.includes("hook.push.cleaned"), JSON.stringify(r.out.done));
  assert.deepEqual(JSON.parse(read(dir, ".claude/settings.json")).hooks.PostToolUse[0].hooks, [
    { type: "command", command: gateSh },
    { type: "command", command: gateBin },
  ]);
  assert.doesNotMatch(r.stdout, FOREIGN);
});
