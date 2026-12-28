// Exercise the bridge's registration gate and MCP transport against a local double
// (graph @nks/nks-dev, nodes #15408, #15409). The server's deduplication is simulated.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { setConfig } from "../bridge/config.ts";
import { registerMove } from "../bridge/ratelimit.ts";
import { transferRegistration } from "../bridge/registergate.ts";
import { state } from "../bridge/transport.ts";

test("URL transfer requires an operator pair and reuses the operation after a lost MCP reply", async (t) => {
  const home = mkdtempSync(join(tmpdir(), "transfer-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const previous = {
    realm: "r5",
    standing_seq: 3,
    channel_seq: 8,
    holder_gen: 4,
    spawned_for: { room: 42, invite: 7 },
  };
  const standing = "@a:runner";
  const committed = new Map();
  let generation = previous.holder_gen;
  const requests = [];
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const rpc = JSON.parse(body);
    requests.push({ rpc, session: req.headers["mcp-session-id"], path: req.url });
    const key = rpc.params.arguments.idempotency_key;
    if (!committed.has(key)) {
      const previous_holder_gen = generation++;
      committed.set(key, { ...previous, standing, previous_holder_gen, holder_gen: generation });
    }
    if (requests.length === 1) return res.destroy();
    const receipt = committed.get(key);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(
      JSON.stringify({
        jsonrpc: "2.0",
        id: rpc.id,
        result: { content: [], structuredContent: { action: "register", seats: [receipt] } },
      }),
    );
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const from = `http://127.0.0.1:${server.address().port}/old`;
  const to = from.replace("/old", "/new");
  setConfig({ authDir: home, serverUrl: from, noBrowser: true, timeoutMs: 3000 });
  const bound = `sess_${"B".repeat(42)}A`;
  state.sessionId = state.standingSession = bound;
  const transfer = (plan) =>
    transferRegistration(
      registerMove("once"),
      { id: "r5/s3", main: true },
      previous,
      standing,
      "#48",
      to,
      plan,
    );
  const plan = { from, to, sameDatabase: true };
  for (const bad of [undefined, { ...plan, from: to, to: from }, { ...plan, sameDatabase: false }])
    await assert.rejects(transfer(bad), /unconfirmed_channel_transfer/);
  assert.equal(requests.length, 0);
  await assert.rejects(transfer(plan));
  assert.equal(requests.length, 1);
  assert.equal(generation, 5);
  const proof = await transfer(plan);
  assert.equal(requests.length, 2);
  assert.equal(generation, 5);
  for (const { rpc, session, path } of requests) {
    assert.equal(path, "/old");
    assert.equal(session, bound);
    assert.equal(rpc.method, "tools/call");
    assert.equal(rpc.params.name, "verstak_channel");
    assert.equal(rpc.params.arguments.action, "register");
    assert.deepEqual(rpc.params.arguments.previous, previous);
    assert.ok(rpc.params.arguments.idempotency_key);
  }
  assert.deepEqual(requests[0].rpc.params, requests[1].rpc.params);
  const [receipt] = committed.values();
  const hello = {
    type: "hello",
    public_addresses: "public-addresses-v1",
    channel_seq: 8,
    standings: [receipt],
  };
  assert.ok(proof.accepts(hello, to));
  assert.ok(!proof.accepts(hello, from));
  assert.ok(!proof.accepts({ ...hello, public_addresses: undefined }, to));
  assert.ok(!proof.accepts({ ...hello, standings: [{ ...receipt, realm: "r6" }] }, to));
  assert.ok(!proof.accepts({ ...hello, standings: [{ ...receipt, holder_gen: 6 }] }, to));
  assert.ok((await transfer(plan)).accepts(hello, to));
  assert.equal(requests.length, 2);
  state.sessionId = "changed";
  assert.ok(!proof.accepts(hello, to));
});
