// The launch basis in our names and words (the core's shared/spawned-for.ts and the stand tool;
// graph @nks/nks-dev, node #9959): the pair rides VERSTAK_SPAWNED_FOR or the stand tool's
// spawned_for, a malformed pair is refused in our words before any seat, and the stand tool
// describes the field in our words. The admission itself (register's echo, the initial prompt,
// rebinding) is the sibling's suite.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  launchAdmission,
  resolveRegisterLaunch,
  resolveStandLaunch,
} from "../bridge/claimdelivery.ts";
import { setConfig } from "../bridge/config.ts";
import { resolveShortRealm, shortRealm } from "../bridge/realms.ts";
import { runStand } from "../bridge/stand.ts";
import { standTool } from "../bridge/standtool.ts";
import { state } from "../bridge/transport.ts";
import { SPAWNED_FOR, SPAWNED_FOR_ENV, tool } from "../delivery/index.ts";
import { newScope, runIn } from "../shared/scope.ts";
import { parseSpawn, spawnJson } from "../shared/spawned-for.ts";

const ROOM = 42;

test("the launch envelope preserves the graph and numeric pair", () => {
  assert.equal(SPAWNED_FOR_ENV, "VERSTAK_SPAWNED_FOR");
  assert.deepEqual(spawnJson(`{"realm":"r5","spawned_for":{"invite":3,"room":${ROOM}}}`), {
    realm: "r5",
    invite: 3,
    room: ROOM,
  });
});

test("a malformed pair is refused in our words, never seating", () => {
  for (const bad of [
    "{}",
    `{"realm":"r5","spawned_for":{"invite":0,"room":${ROOM}}}`,
    `{"realm":"r5","spawned_for":{"invite":3,"room":"${ROOM}"}}`,
    `{"realm":"r5","spawned_for":{"invite":3,"invite":4,"room":${ROOM}}}`,
    `{"spawned_for":{"invite":3,"room":${ROOM}}}`,
    "not json",
  ])
    assert.throws(() => spawnJson(bad), { message: SPAWNED_FOR.en.invalid() }, bad);
  assert.throws(() => parseSpawn([1, ROOM], "r5"), { message: SPAWNED_FOR.en.invalid() });
  assert.match(SPAWNED_FOR.en.connect(), new RegExp(`Use ${tool("stand")}:`));
});

test("giving up on an unconfirmed pair names the invitation, the case and the count in English", () => {
  const said = SPAWNED_FOR.en.gaveUp(5, ROOM, 3);
  assert.ok(said.includes("invitation 3"), said);
  assert.ok(said.includes(`case ${ROOM}`), said);
  assert.ok(said.includes("5 times"), said);
  assert.doesNotMatch(said, /[\u0400-\u04FF]/);
});

test("the stand tool offers spawned_for with our description and the strict pair", () => {
  const t = standTool();
  assert.equal(t.name, tool("stand"));
  const f = t.inputSchema.properties.spawned_for;
  assert.equal(f.description, SPAWNED_FOR.en.schema());
  assert.deepEqual(f.required, ["invite", "room"]);
  assert.equal(f.additionalProperties, false);
  for (const key of f.required)
    assert.deepEqual(f.properties[key], {
      type: "integer",
      minimum: 1,
      maximum: Number.MAX_SAFE_INTEGER,
    });
});

// A seat taken or already held by the pair is told to join its case before any work, through
// our case tool; the seat words carry the pair as given.
test("a taken or held seat is sent into its case by our case tool", () => {
  const join = `${tool("case")}(action="join", realm="@x/g", room="${ROOM}")`;
  const taken = SPAWNED_FOR.en.taken("@x/g", ROOM, 7);
  assert.ok(taken.includes(join), taken);
  assert.match(taken, /invitation 7 of case /, taken);
  const held = SPAWNED_FOR.en.held("@x:seat", "@x/g", ROOM, 7);
  assert.ok(held.includes(join), held);
  assert.match(held, /seat @x:seat for invitation 7/, held);
  assert.match(held, /no second seat/, held);
});

function freshScope(id, cwd) {
  return newScope(
    id,
    { env: {}, cwd, pid: process.pid, path: process.execPath },
    (k) => k === SPAWNED_FOR_ENV,
  );
}

test("cold @owner/slug launch admission defers short-realm lookup and keeps refusals", async () => {
  const list = async () => "    @org/dev  r5  Dev\n";
  await runIn(freshScope("cold-admission", process.cwd()), async () => {
    assert.equal(shortRealm("@org/dev"), null);
    const standCall = {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: tool("stand"),
        arguments: { realm: "@org/dev", karta: "#48", spawned_for: { invite: 7, room: ROOM } },
      },
    };
    assert.equal(launchAdmission(standCall), null);

    const badStand = {
      ...standCall,
      id: 2,
      params: {
        name: tool("stand"),
        arguments: { realm: "@org/dev", karta: "#48", spawned_for: { invite: 0, room: ROOM } },
      },
    };
    const badReply = launchAdmission(badStand);
    assert.equal(badReply?.result?.isError, true);
    assert.equal(badReply?.result?.content?.[0]?.text, SPAWNED_FOR.en.invalid());

    const connectCall = {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: tool("channel"),
        arguments: {
          action: "connect",
          realm: "@org/dev",
          karta: "#48",
          spawned_for: { invite: 7, room: ROOM },
        },
      },
    };
    const connectReply = launchAdmission(connectCall);
    assert.equal(connectReply?.result?.isError, true);
    assert.equal(connectReply?.result?.content?.[0]?.text, SPAWNED_FOR.en.connect());

    // The stand learns the graph's rN before it judges the pair; without one the pair is refused.
    const launch = { realm: "@org/dev", karta: "#48", spawned_for: { invite: 7, room: ROOM } };
    const cold = await resolveStandLaunch(launch, "@org/dev", list);
    assert.equal(cold.error, SPAWNED_FOR.en.invalid());
    assert.ok(!cold.cold, "only a satellite judges the pair again later");

    assert.equal(await resolveShortRealm("@org/dev", list), "r5");
    const resolved = await resolveStandLaunch(launch, "@org/dev", list);
    assert.equal(resolved.error, undefined);
    assert.deepEqual(resolved.basis, { realm: "r5", invite: 7, room: ROOM });

    const missing = await resolveStandLaunch(
      { realm: "@org/missing", karta: "#48", spawned_for: { invite: 7, room: ROOM } },
      "@org/missing",
      list,
    );
    assert.equal(missing.error, SPAWNED_FOR.en.invalid());
  });

  await runIn(freshScope("cold-register", process.cwd()), async () => {
    const ch = {
      action: "register",
      realm: "@org/dev",
      karta: "#48",
      name: "reg-seat",
      spawned_for: { invite: 7, room: ROOM },
    };
    const err = await resolveRegisterLaunch(ch, list);
    assert.equal(err, null);
    assert.deepEqual(ch.spawned_for, { invite: 7, room: ROOM });
    assert.equal(shortRealm("@org/dev"), "r5");
  });
});

test("runStand handles cold @owner/slug and rN with spawned_for, and refuses malformed rN pairs", async (t) => {
  const home = mkdtempSync(join(tmpdir(), "stand-spawned-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const calls = [];
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const rpc = JSON.parse(body);
    const name = rpc.params?.name;
    const args = rpc.params?.arguments ?? {};
    calls.push({ name, args });
    let result = { content: [{ type: "text", text: "" }] };
    if (name === tool("realm") && args.action === "list") {
      result = { content: [{ type: "text", text: "    @org/dev  r5  Dev\n" }] };
    } else if (name === tool("channel") && args.action === "list") {
      result = {
        content: [{ type: "text", text: "Active standings (0):\n" }],
        structuredContent: { action: "list", seats: [], folded: 0 },
      };
    } else if (name === tool("channel") && args.action === "connect") {
      result = {
        content: [{ type: "text", text: "connected" }],
        structuredContent: {
          action: "connect",
          seats: [
            {
              realm: "r5",
              standing_seq: 1,
              channel_seq: 8,
              holder_gen: 1,
              standing: `@a:${args.name}`,
              karta_seq: Number(args.karta),
            },
          ],
        },
      };
    } else if (name === tool("channel") && args.action === "register") {
      result = {
        content: [{ type: "text", text: "registered" }],
        structuredContent: {
          action: "register",
          seats: [
            {
              realm: "r5",
              standing_seq: 1,
              channel_seq: 8,
              holder_gen: 1,
              standing: `@a:${args.name}`,
              karta_seq: Number(args.karta),
              ...(args.spawned_for ? { spawned_for: args.spawned_for } : {}),
            },
          ],
        },
      };
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ jsonrpc: "2.0", id: rpc.id, result }));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}/mcp`;

  for (const scenario of [
    { id: "cold-canon", realm: "@org/dev", name: "cold-canon", invite: 7 },
    { id: "short-rn", realm: "r5", name: "short-seat", invite: 9 },
  ]) {
    const start = calls.length;
    await runIn(freshScope(scenario.id, home), async () => {
      setConfig({ authDir: home, serverUrl: url, noBrowser: true, timeoutMs: 3000 });
      state.sessionId = `sess_${scenario.id}`;
      const msg = {
        jsonrpc: "2.0",
        id: 10,
        method: "tools/call",
        params: {
          name: tool("stand"),
          arguments: {
            realm: scenario.realm,
            karta: "#48",
            name: scenario.name,
            cwd: home,
            spawned_for: { invite: scenario.invite, room: ROOM },
          },
        },
      };
      assert.equal(launchAdmission(msg), null);
      const reply = await runStand(msg);
      assert.ok(!reply.result?.isError, reply.result?.content?.[0]?.text);
      assert.equal(shortRealm("@org/dev"), "r5");
    });
    const seen = calls.slice(start);
    const conn = seen.find((c) => c.name === tool("channel") && c.args.action === "connect");
    const reg = seen.find((c) => c.name === tool("channel") && c.args.action === "register");
    assert.equal(conn?.args.realm, "@org/dev");
    assert.equal(conn?.args.spawned_for, undefined);
    assert.equal(reg?.args.realm, "@org/dev");
    assert.deepEqual(reg?.args.spawned_for, { invite: scenario.invite, room: ROOM });
  }

  const beforeBad = calls.length;
  await runIn(freshScope("short-rn-bad", home), async () => {
    setConfig({ authDir: home, serverUrl: url, noBrowser: true, timeoutMs: 3000 });
    state.sessionId = "sess_bad";
    const reply = await runStand({
      jsonrpc: "2.0",
      id: 11,
      method: "tools/call",
      params: {
        name: tool("stand"),
        arguments: {
          realm: "r5",
          karta: "#48",
          name: "bad-seat",
          cwd: home,
          spawned_for: { invite: 9, room: "bad" },
        },
      },
    });
    assert.equal(reply.result?.isError, true);
    assert.equal(reply.result?.content?.[0]?.text, SPAWNED_FOR.en.invalid());
  });
  const badCalls = calls.slice(beforeBad);
  assert.equal(
    badCalls.filter(
      (c) => c.name === tool("channel") && ["connect", "register"].includes(c.args.action),
    ).length,
    0,
  );
});
