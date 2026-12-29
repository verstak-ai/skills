// Behavioural probes for narrow mediator mode in this delivery (graph @nks/nks-dev, nodes #12990,
// #12992, #13003, #13125):
//   (a) single-door skill fence (BRIDGE_SKILL === PRODUCT) allows skill("verstak"), SKILL.md and
//       methods/{oracle,collab,work}.md while blocking raw ontological/case methods and door-cases.md
//       across Skill, OpenCode skill({ id }), Read, Grep, Glob, Bash;
//   (b) built hooks/hooks.json PreToolUse (rituals.mjs) and SessionStart(compact) (onboard.mjs:
//       silent in unattached repo, two-step verstak_stand in bound repo);
//   (c) dev-oracle modes (collab, command, 1, off), narrow bridge surface/delegation, and narrow
//       context-gate recovery.
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { readArgs, setConfig } from "../bridge/config.ts";
import { contextCall, observeContext, observeSkill } from "../bridge/context-gate.ts";
import { keyOf } from "../bridge/holdrecord.ts";
import { H } from "../bridge/holdstate.ts";
import { state } from "../bridge/transport.ts";
import { BRIDGE_SKILL, envName, PRODUCT, tool } from "../delivery/index.ts";
import { devOracleCapabilities, setDevOracleMode } from "../shared/dev-oracle.ts";
import {
  isMediatorCaps,
  narrowBriefMode,
  touchesHiddenSkill,
} from "../shared/mediator-lifecycle.ts";
import { BUILT_BRIDGE, BUILT_ONBOARD_HOOK, BUILT_RITUALS_HOOK, REPO } from "./built.mjs";

const BRIDGE = process.env.VERSTAK_BRIDGE_PATH || BUILT_BRIDGE;

test("a mixed catalogue starts mediated while explicit single-mediator profiles keep their own route", () => {
  assert.equal(isMediatorCaps("graph,case,settings,oracle,collab"), true);
  assert.equal(narrowBriefMode("oracle,case"), "oracle_case");
  assert.equal(narrowBriefMode("graph,collab"), "graph_collab");
  assert.equal(narrowBriefMode("graph,case"), undefined);
});

test("single-door skill fence (BRIDGE_SKILL === PRODUCT): allows the door and mediated methods, blocks raw methods and allows door references across tools", (t) => {
  assert.equal(BRIDGE_SKILL, PRODUCT);
  const workspace = mkdtempSync(join(tmpdir(), "verstak-fence-ws-"));
  t.after(() => rmSync(workspace, { recursive: true, force: true }));

  const mediated =
    "architect design integrity assembly inquiry weaving reconcile foreman autonomous rules feedback intake reality-audit verifier minding".split(
      " ",
    );
  for (const allowedSkill of [
    "verstak",
    "verstak:verstak",
    "oracle",
    "collab",
    "work",
    "impeccable",
    ...mediated,
  ]) {
    assert.equal(
      touchesHiddenSkill("Skill", { skill: allowedSkill }, false, workspace),
      false,
      `Claude Skill(${allowedSkill}) must be allowed`,
    );
    assert.equal(
      touchesHiddenSkill("skill", { id: allowedSkill }, false, workspace),
      false,
      `OpenCode skill({ id: "${allowedSkill}" }) must be allowed`,
    );
  }

  for (const blockedSkill of ["writing", "collaborate"]) {
    assert.equal(
      touchesHiddenSkill("Skill", { skill: blockedSkill }, false, workspace),
      true,
      `Claude Skill(${blockedSkill}) must be blocked`,
    );
    assert.equal(
      touchesHiddenSkill("skill", { id: blockedSkill }, false, workspace),
      true,
      `OpenCode skill({ id: "${blockedSkill}" }) must be blocked`,
    );
  }

  for (const allowedPath of [
    "/opt/plugin/skills/verstak/SKILL.md",
    "/opt/plugin/skills/verstak/references/door-cases.md",
    "/opt/plugin/skills/verstak/methods/oracle.md",
    "/opt/plugin/skills/verstak/methods/collab.md",
    "/opt/plugin/skills/verstak/methods/work.md",
    ...mediated.map((name) => `/opt/plugin/skills/verstak/methods/${name}.md`),
    "/opt/plugin/skills/verstak/methods/establish-mcp.md",
    "/opt/plugin/skills/verstak/methods/onboarding.md",
    "/opt/plugin/skills/verstak/methods/help.md",
    join(workspace, "skills/verstak/methods/writing.md"),
  ]) {
    assert.equal(
      touchesHiddenSkill("Read", { file_path: allowedPath }, false, workspace),
      false,
      `Read(${allowedPath}) must be allowed`,
    );
    assert.equal(
      touchesHiddenSkill("read", { filePath: allowedPath }, false, workspace),
      false,
      `OpenCode read(${allowedPath}) must be allowed`,
    );
  }

  const blockedPaths = [
    "/opt/plugin/skills/verstak/methods/writing.md",
    "/opt/plugin/skills/verstak/methods/collaborate.md",
    "/opt/plugin/skills/another/references/door-cases.md",
  ];
  for (const p of blockedPaths) {
    assert.equal(
      touchesHiddenSkill("Read", { file_path: p }, false, workspace),
      true,
      `Read(${p}) must be blocked`,
    );
    assert.equal(
      touchesHiddenSkill("read", { filePath: p }, false, workspace),
      true,
      `OpenCode read(${p}) must be blocked`,
    );
    assert.equal(
      touchesHiddenSkill("Grep", { path: p, pattern: "verstak" }, false, workspace),
      true,
      `Grep(${p}) must be blocked`,
    );
    assert.equal(
      touchesHiddenSkill("Glob", { path: p, pattern: "*.md" }, false, workspace),
      true,
      `Glob(${p}) must be blocked`,
    );
    assert.equal(
      touchesHiddenSkill("Bash", { command: `cd ${workspace} && cat ${p}` }, false, workspace),
      true,
      `Bash reading ${p} must be blocked even when mentioning workspace`,
    );
  }

  // Under Wave 1 (oracle,case -> allowCaseSkills=true), case methods are allowed while ontology methods stay blocked:
  assert.equal(
    touchesHiddenSkill(
      "Read",
      { file_path: "/opt/plugin/skills/verstak/methods/collaborate.md" },
      true,
      workspace,
    ),
    false,
  );
  assert.equal(
    touchesHiddenSkill(
      "Read",
      { file_path: "/opt/plugin/skills/verstak/methods/writing.md" },
      true,
      workspace,
    ),
    true,
  );
});

test("built hooks/hooks.json: PreToolUse (rituals.mjs) enforces single-door fence and SessionStart(compact) (onboard.mjs) stays silent in unattached repo while giving two-step verstak_stand in bound repo", (t) => {
  const tmp = mkdtempSync(join(tmpdir(), "verstak-narrow-hooks-"));
  const authDir = join(tmp, "auth");
  const repo = join(tmp, "repo");
  const unattached = join(tmp, "unattached");
  const pluginRoot = join(tmp, "plugin");
  t.after(() => rmSync(tmp, { recursive: true, force: true }));

  mkdirSync(join(authDir, "standings"), { recursive: true });
  mkdirSync(join(repo, ".git"), { recursive: true });
  mkdirSync(join(unattached, ".git"), { recursive: true });
  mkdirSync(join(pluginRoot, "hooks"), { recursive: true });
  copyFileSync(BUILT_RITUALS_HOOK, join(pluginRoot, "hooks", "rituals.mjs"));
  copyFileSync(BUILT_ONBOARD_HOOK, join(pluginRoot, "hooks", "onboard.mjs"));
  writeFileSync(join(repo, ".verstak.yaml"), "graph: @nks/nks-dev\nholon: 844\nagent_role: 8498\n");
  setDevOracleMode("collab", { dir: repo, authDir });

  const hooksJson = JSON.parse(readFileSync(join(REPO, "hooks", "hooks.json"), "utf8"));
  const narrowPreEntry = hooksJson.hooks.PreToolUse.find((e) => /\bSkill\b/.test(e.matcher ?? ""));
  assert.ok(narrowPreEntry, "hooks/hooks.json must declare PreToolUse Skill|Read|Bash|Grep|Glob");
  assert.ok(
    hooksJson.hooks.UserPromptSubmit?.length,
    "hooks/hooks.json must declare UserPromptSubmit",
  );
  assert.ok(hooksJson.hooks.SessionEnd?.length, "hooks/hooks.json must declare SessionEnd");

  const baseEnv = {
    ...process.env,
    CLAUDE_PLUGIN_ROOT: pluginRoot,
    [envName("BRIDGE_AUTH_DIR")]: authDir,
    [envName("BRIDGE_NO_UPDATE")]: "1",
    CLAUDE_PROJECT_DIR: "",
  };

  const runPreHook = (payload) =>
    spawnSync(narrowPreEntry.hooks[0].command, {
      shell: true,
      cwd: repo,
      input: JSON.stringify({ hook_event_name: "PreToolUse", cwd: repo, ...payload }),
      env: baseEnv,
      encoding: "utf8",
      timeout: 5000,
    });

  const deniedMethod = runPreHook({
    tool_name: "Read",
    tool_input: { file_path: "/opt/plugin/skills/verstak/methods/writing.md" },
  });
  assert.equal(deniedMethod.status, 0, deniedMethod.stderr);
  const deniedOut = JSON.parse(deniedMethod.stdout).hookSpecificOutput;
  assert.equal(deniedOut?.permissionDecision, "deny");
  assert.match(deniedOut?.permissionDecisionReason ?? "", /verstak_oracle/);

  const allowedDoor = runPreHook({ tool_name: "Skill", tool_input: { skill: "verstak" } });
  assert.equal(allowedDoor.status, 0, allowedDoor.stderr);
  assert.equal(allowedDoor.stdout.trim(), "", "built rituals.mjs must allow Skill(verstak)");

  const allowedSlim = runPreHook({
    tool_name: "Read",
    tool_input: { file_path: "/opt/plugin/skills/verstak/methods/work.md" },
  });
  assert.equal(allowedSlim.status, 0, allowedSlim.stderr);
  assert.equal(allowedSlim.stdout.trim(), "", "built rituals.mjs must allow methods/work.md");

  const compactCmd = hooksJson.hooks.SessionStart.find((e) => e.matcher === "compact").hooks[0]
    .command;
  const runCompact = (cwdDir) =>
    spawnSync(compactCmd, {
      shell: true,
      cwd: tmpdir(),
      input: JSON.stringify({
        session_id: "s-narrow",
        transcript_path: "/dev/null",
        cwd: cwdDir,
        hook_event_name: "SessionStart",
        source: "compact",
      }),
      env: { ...baseEnv, [envName("DEV_ORACLE")]: "collab" },
      encoding: "utf8",
      timeout: 5000,
    });

  const unboundOut = runCompact(unattached);
  assert.equal(unboundOut.status, 0, unboundOut.stderr);
  assert.equal(
    unboundOut.stdout,
    "",
    "compact hook must stay silent in an unattached repo even when VERSTAK_DEV_ORACLE is set",
  );

  writeFileSync(
    join(authDir, "standings", "s1.hold"),
    JSON.stringify({
      realm: "@nks/nks-dev",
      karta: 8498,
      name: "m3.skills",
      cwd: repo,
      client: "claude-code",
      url: "u",
      at: Date.now(),
    }),
  );
  const boundOut = runCompact(repo);
  assert.equal(boundOut.status, 0, boundOut.stderr);
  assert.match(boundOut.stdout, /verstak_oracle/);
  assert.match(boundOut.stdout, /verstak_collab/);
  assert.match(boundOut.stdout, /\bwork\b/);
  assert.match(boundOut.stdout, /context_restored=true/);
  assert.match(boundOut.stdout, /karta="#8498", name="m3\.skills"/);
  assert.doesNotMatch(boundOut.stdout, /verstak_look|verstak_history/);
});

test("dev-oracle modes (collab, command, 1, off) and narrow context-gate recovery + upstream mediator delegation", async (t) => {
  const tmp = mkdtempSync(join(tmpdir(), "verstak-dev-oracle-"));
  const authDir = join(tmp, "auth");
  const repo = join(tmp, "repo");
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  mkdirSync(authDir, { recursive: true });
  mkdirSync(repo, { recursive: true });
  execFileSync("git", ["init", "-q"], { cwd: repo });
  writeFileSync(join(repo, ".verstak.yaml"), "graph: @nks/nks-dev\nholon: 844\nagent_role: 8498\n");

  const prevDevEnv = process.env[envName("DEV_ORACLE")];
  delete process.env[envName("DEV_ORACLE")];
  t.after(() => {
    if (prevDevEnv === undefined) delete process.env[envName("DEV_ORACLE")];
    else process.env[envName("DEV_ORACLE")] = prevDevEnv;
  });

  // 1. dev-oracle modes: collab -> oracle,collab; command -> graph,collab; 1 / on -> oracle,case; off -> undefined
  assert.equal(devOracleCapabilities(repo, authDir), undefined);
  assert.equal(setDevOracleMode("collab", { dir: repo, authDir }), "oracle,collab");
  assert.equal(devOracleCapabilities(repo, authDir), "oracle,collab");
  assert.equal(setDevOracleMode("command", { dir: repo, authDir }), "graph,collab");
  assert.equal(devOracleCapabilities(repo, authDir), "graph,collab");
  assert.equal(setDevOracleMode("on", { dir: repo, authDir }), "oracle,case");
  assert.equal(devOracleCapabilities(repo, authDir), "oracle,case");
  assert.equal(setDevOracleMode("off", { dir: repo, authDir }), "off");
  assert.equal(devOracleCapabilities(repo, authDir), undefined);

  process.env[envName("DEV_ORACLE")] = "1";
  assert.equal(devOracleCapabilities(repo, authDir), "oracle,case");
  writeFileSync(
    join(repo, ".verstak.yaml"),
    "graph: @nks/nks-dev\nholon: 844\nagent_role: 8498\nrole_tier: command\n",
  );
  assert.equal(devOracleCapabilities(repo, authDir), "graph,collab");
  process.env[envName("DEV_ORACLE")] = "off";
  assert.equal(devOracleCapabilities(repo, authDir), undefined);
  delete process.env[envName("DEV_ORACLE")];

  // 2. Narrow context-gate recovery: collapse refuses verstak_oracle with narrowRefused, loading door/work or context_restored releases it
  const prevStanding = state.standing;
  const prevHolder = H.holder;
  const prevKey = H.currentKey;
  const prevUnheard = H.unheard;
  t.after(() => {
    state.standing = prevStanding;
    H.holder = prevHolder;
    H.currentKey = prevKey;
    H.unheard = prevUnheard;
  });

  setConfig(
    readArgs(["https://mcp.verstak.ai/", "--auth-dir", authDir, "--capabilities", "oracle,collab"]),
  );
  state.standing = { realm: "@nks/nks-dev", karta: "8498", name: "narrow.probe" };
  H.currentKey = keyOf("@nks/nks-dev", "8498", "narrow.probe");
  H.holder = { alive: true };
  H.unheard = false;

  await observeContext({ context: 160000, window: 200000, model: "m1" });
  await observeContext({ context: 30000, window: 200000, model: "m1" });

  const oracleMsg = {
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: {
      name: tool("oracle"),
      arguments: { realm: "@nks/nks-dev", what: "map", why: "start", provenance: "start" },
    },
  };
  const refused1 = await contextCall(oracleMsg);
  assert.equal(refused1?.result?.isError, true);
  const refusalText = refused1?.result?.content?.[0]?.text ?? "";
  assert.match(refusalText, /methods\/oracle\.md/);
  assert.match(refusalText, /methods\/work\.md/);
  assert.match(refusalText, /context_restored=true/);

  // Loading the single-door skill `verstak` releases the recovery mark:
  await observeSkill({ phase: "begin", id: "c1", skill: "verstak" });
  await observeSkill({ phase: "end", id: "c1", skill: "verstak", ok: true });
  assert.equal(contextCall(oracleMsg), null);

  // A second collapse is also released by loading `work`, and a third by explicit `context_restored=true`:
  await observeContext({ context: 160000, window: 200000, model: "m1" });
  await observeContext({ context: 20000, window: 200000, model: "m1" });
  assert.equal((await contextCall(oracleMsg))?.result?.isError, true);
  await observeSkill({ phase: "begin", id: "c2", skill: "work" });
  await observeSkill({ phase: "end", id: "c2", skill: "work", ok: true });
  assert.equal(contextCall(oracleMsg), null);

  await observeContext({ context: 160000, window: 200000, model: "m1" });
  await observeContext({ context: 20000, window: 200000, model: "m1" });
  assert.equal((await contextCall(oracleMsg))?.result?.isError, true);
  const confirmed = await contextCall({
    jsonrpc: "2.0",
    id: 2,
    method: "tools/call",
    params: {
      name: tool("stand"),
      arguments: { realm: "@nks/nks-dev", context_restored: true },
    },
  });
  assert.ok(!confirmed?.result?.isError);
  assert.equal(contextCall(oracleMsg), null);

  // The same server supplies a cached mixed catalogue and an explicit restricted profile.
  for (const restricted of [false, true]) await probeCatalogue(t, repo, authDir, restricted);
});

async function probeCatalogue(t, repo, authDir, restricted) {
  const receivedOracle = [];
  const initHeaders = [];
  const srv = createServer(async (req, res) => {
    if (req.url === "/api/version" && req.method === "GET") {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ public_addresses: "public-addresses-v1" }));
    }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
    if (body.method === "initialize") {
      initHeaders.push({
        caps: req.headers["x-capabilities"] ?? null,
        client: body.params?.clientInfo?.name,
      });
      res.writeHead(200, {
        "content-type": "application/json",
        "mcp-session-id": `sess_${"A".repeat(43)}`,
      });
      res.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            protocolVersion: "2025-06-18",
            capabilities: { tools: {} },
            serverInfo: { name: "verstak", version: "0.174.0" },
          },
        }),
      );
      return;
    }
    if (body.id === undefined) {
      res.writeHead(202);
      res.end();
      return;
    }
    if (body.method === "tools/list") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            tools: [
              { name: "verstak_orient", description: "Orient", inputSchema: { type: "object" } },
              { name: "verstak_case", description: "Case", inputSchema: { type: "object" } },
              {
                name: "verstak_oracle",
                description: "Oracle",
                inputSchema: {
                  type: "object",
                  properties: {
                    what: { type: "string" },
                    why: { type: "string" },
                    provenance: { type: "string" },
                  },
                },
              },
              {
                name: "verstak_collab",
                description: "Collab",
                inputSchema: { type: "object", properties: { what: { type: "string" } } },
              },
            ],
          },
        }),
      );
      return;
    }
    if (body.method === "tools/call" && body.params?.name === "verstak_oracle") {
      receivedOracle.push(body.params.arguments);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            content: [{ type: "text", text: "Area #844 is clean." }],
            _meta: {
              "verstak/mediator": { kind: "oracle", branch: "orient", nodes: [{ seq: 844 }] },
            },
          },
        }),
      );
      return;
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ jsonrpc: "2.0", id: body.id, result: {} }));
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  t.after(() => srv.close());

  const proc = spawn(
    process.execPath,
    [
      BRIDGE,
      `http://127.0.0.1:${srv.address().port}/mcp`,
      "--no-browser",
      "--auth-dir",
      authDir,
      ...(restricted ? ["--capabilities", "oracle,collab"] : []),
    ],
    {
      cwd: repo,
      env: {
        ...process.env,
        [envName("BRIDGE_NO_BROWSER")]: "1",
        [envName("BRIDGE_NO_UPDATE")]: "1",
        [envName("BRIDGE_DAEMON")]: "0",
        [envName("BRIDGE_TOKEN")]: "verstak_pat_test",
      },
      stdio: ["pipe", "pipe", "pipe"],
    },
  );
  const waiters = new Map();
  let buf = "";
  proc.stdout.on("data", (c) => {
    buf += c;
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.id !== undefined) waiters.get(msg.id)?.(msg);
    }
  });
  let rpcId = 0;
  const call = (method, params = {}) => {
    const id = ++rpcId;
    const p = new Promise((res, rej) => {
      waiters.set(id, res);
      setTimeout(() => rej(new Error(`timeout on ${method}`)), 10000).unref();
    });
    proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    return p;
  };
  t.after(
    () =>
      new Promise((r) => {
        if (proc.exitCode !== null) return r();
        proc.once("exit", r);
        proc.stdin.end();
        setTimeout(() => proc.kill("SIGKILL"), 2000).unref();
      }),
  );

  await call("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "narrow-test", version: "1" },
  });
  const listed = await call("tools/list", {});
  const names = listed.result.tools.map((x) => x.name).sort();
  if (!restricted) {
    for (const name of [
      "verstak_oracle",
      "verstak_collab",
      "verstak_stand",
      "verstak_case",
      "verstak_orient",
    ])
      assert.ok(names.includes(name), `default catalogue lacks ${name}`);
  } else {
    assert.deepEqual(names, ["verstak_collab", "verstak_oracle", "verstak_stand"]);

    const deniedRaw = await call("tools/call", {
      name: "verstak_orient",
      arguments: { realm: "@nks/nks-dev" },
    });
    assert.equal(deniedRaw.result?.isError, true);
    assert.match(deniedRaw.result.content[0].text, /verstak_oracle/);
    assert.match(deniedRaw.result.content[0].text, /verstak_collab/);
  }
  const okOracle = await call("tools/call", {
    name: "verstak_oracle",
    arguments: { what: "Area overview", why: "Start task", provenance: "session start" },
  });
  assert.ok(!okOracle.result?.isError);
  assert.equal(receivedOracle.length, 1);
  assert.equal(receivedOracle[0].client_context?.graph, "@nks/nks-dev");
  // The harness is asked intention / text / provenance; the wire keeps what / why (#15557).
  const oracle = listed.result.tools.find((x) => x.name === "verstak_oracle");
  assert.deepEqual(Object.keys(oracle.inputSchema.properties).slice(0, 3), [
    "intention",
    "text",
    "provenance",
  ]);
  const okPublic = await call("tools/call", {
    name: "verstak_oracle",
    arguments: { intention: "Start task", text: "Area overview", provenance: "session start" },
  });
  assert.ok(!okPublic.result?.isError);
  assert.equal(receivedOracle[1].what, "Area overview");
  assert.equal(receivedOracle[1].why, "Start task");
  for (const [args, said] of [
    [{ text: "Area overview" }, /only text came/],
    [{ provenance: "session start" }, /purpose of the request is not named/],
    [{ intention: "a", text: "b", why: "c", what: "d" }, /pairs do not match/],
  ]) {
    const refused = await call("tools/call", { name: "verstak_oracle", arguments: args });
    assert.equal(refused.result?.isError, true);
    assert.match(refused.result.content[0].text, said);
  }
  assert.equal(receivedOracle.length, 2, "a refused call sends nothing");
  if (restricted) assert.equal(initHeaders[0]?.caps, "graph,case,oracle,collab");
  // The pinned core opens an independent, unfiltered stand-slice session for
  // mediator context; only the harness session advertises its capabilities.
  assert.ok(
    initHeaders.slice(1).every((h) => h.client === "stand-slice" && h.caps === null),
    `unexpected extra initialize headers: ${JSON.stringify(initHeaders)}`,
  );
}
