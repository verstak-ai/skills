// Exercise the bridge's registration gate, MCP transport and Origin-B transfer arrival
// against local doubles (graph @nks/nks-dev, nodes #15408, #15409, #15447).
// The server's deduplication is simulated.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { setConfig } from "../bridge/config.ts";
import { releaseStanding } from "../bridge/hold.ts";
import { keyOf, readHoldRecord, writeHoldRecord } from "../bridge/holdrecord.ts";
import { registerMove } from "../bridge/ratelimit.ts";
import { transferRegistration } from "../bridge/registergate.ts";
import { resumeFromDiskOrRefusal } from "../bridge/resume.ts";
import { prepareTransferArrival } from "../bridge/transfer-arrival.ts";
import { state } from "../bridge/transport.ts";
import { addressVersion } from "../shared/api/public-version.ts";
import { newScope, runIn } from "../shared/scope.ts";
import { HARNESS_SESSION_ENV } from "../shared/seam.ts";

const UUID_RE = /[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}|(?<![a-f\d])[a-f\d]{32}(?![a-f\d])/i;
const WS_MAGIC = ["258EAFA5", "E914", "47DA", "95CA", "C5AB0DC85B11"].join("-");

function wsFrame(opcode, payload) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, "utf8");
  if (data.length < 126) return Buffer.concat([Buffer.from([0x80 | opcode, data.length]), data]);
  const hdr = Buffer.alloc(4);
  hdr[0] = 0x80 | opcode;
  hdr[1] = 126;
  hdr.writeUInt16BE(data.length, 2);
  return Buffer.concat([hdr, data]);
}

function startWsServer(onConnect) {
  const sockets = new Set();
  const server = createServer((_req, res) => {
    res.writeHead(404);
    res.end();
  });
  server.on("upgrade", (req, socket) => {
    if ((req.url ?? "").includes("/channel/mux")) {
      socket.write("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    const accept = createHash("sha1")
      .update(`${req.headers["sec-websocket-key"]}${WS_MAGIC}`)
      .digest("base64");
    socket.write(
      "HTTP/1.1 101 Switching Protocols\r\n" +
        "Upgrade: websocket\r\n" +
        "Connection: Upgrade\r\n" +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    let buf = Buffer.alloc(0);
    const conn = {
      sendJson: (obj) => socket.write(wsFrame(0x1, JSON.stringify(obj))),
      onMessage: null,
    };
    socket.on("data", (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      while (buf.length >= 2) {
        const opcode = buf[0] & 0x0f;
        const masked = (buf[1] & 0x80) !== 0;
        let len = buf[1] & 0x7f;
        let off = 2;
        if (len === 126) {
          if (buf.length < 4) return;
          len = buf.readUInt16BE(2);
          off = 4;
        }
        const need = off + (masked ? 4 : 0) + len;
        if (buf.length < need) return;
        let payload = buf.subarray(off + (masked ? 4 : 0), need);
        if (masked) {
          const mask = buf.subarray(off, off + 4);
          payload = Buffer.from(payload);
          for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
        }
        buf = buf.subarray(need);
        if (opcode === 0x8) {
          socket.end();
          return;
        }
        if (opcode === 0x1) conn.onMessage?.(JSON.parse(payload.toString("utf8")));
      }
    });
    onConnect(conn);
  });
  return {
    async listen() {
      await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
      return server.address().port;
    },
    async close() {
      for (const s of sockets) s.destroy();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

function freshScope(id, cwd, env = {}) {
  return newScope(
    id,
    { env, cwd, pid: process.pid, path: process.execPath },
    (k) => k === HARNESS_SESSION_ENV,
  );
}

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

test("Origin-B URL transfer arrival separates #15408 from #15447 disk resume with zero UUIDs", async (t) => {
  const home = mkdtempSync(join(tmpdir(), "transfer-arrival-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));

  const seenSubscribes = [];
  let helloVariant = "valid";

  const wsServer = startWsServer((conn) => {
    conn.onMessage = (msg) => {
      if (msg.type !== "subscribe") return;
      seenSubscribes.push(msg);
      assert.equal(msg.public_addresses, addressVersion);
      assert.doesNotMatch(JSON.stringify(msg), UUID_RE);
      const seat = {
        realm: "r5",
        standing_seq: 3,
        channel_seq: 8,
        holder_gen: helloVariant === "wrong_gen" ? 6 : 5,
        standing: "@a:runner",
        karta_seq: 48,
        spawned_for: { room: 42, invite: 7 },
      };
      conn.sendJson({
        type: "hello",
        public_addresses: addressVersion,
        channel_seq: 8,
        ping_interval_seconds: 30,
        pending: 1,
        standings: [seat],
      });
    };
  });

  const port = await wsServer.listen();
  t.after(() => wsServer.close());
  const from = `http://127.0.0.1:${port}/origin-a`;
  const to = `http://127.0.0.1:${port}/origin-b`;
  const wsUrl = `ws://127.0.0.1:${port}/places/v1/channel/ws/tok_public_transfer_arrival`;

  const previous = {
    realm: "r5",
    standing_seq: 3,
    channel_seq: 8,
    holder_gen: 4,
    spawned_for: { room: 42, invite: 7 },
  };
  const receipt = {
    ...previous,
    standing: "@a:runner",
    previous_holder_gen: 4,
    holder_gen: 5,
  };
  const planPath = join(home, "transfer.json");
  const writePlan = (plan, mode = 0o600) => {
    writeFileSync(planPath, JSON.stringify(plan), { mode });
    chmodSync(planPath, mode);
  };
  const seedSeat = () => {
    mkdirSync(join(home, "standings"), { recursive: true });
    const key = keyOf("@org/dev", "48", "runner");
    const at = Date.now() - 1000;
    writeHoldRecord(
      key,
      {
        realm: "@org/dev",
        karta: "48",
        name: "runner",
        url: wsUrl,
        statusUrl: null,
        cwd: home,
        client: "test-harness",
        key,
        channel_session: "origin-a-session",
        spawned_for: { realm: "r5", room: 42, invite: 7 },
        binding: { realm: "r5", standing_seq: 3, channel_seq: 8, holder_gen: 4 },
        server: to,
        at,
      },
      false,
      at,
    );
    return key;
  };

  // 1. Loose permissions or multi-seat channel reject #15408 transfer arrival.
  await runIn(freshScope("transfer-arrival-guards", home), async () => {
    setConfig({ authDir: home, serverUrl: to, noBrowser: true, timeoutMs: 3000 });
    const key = seedSeat();
    const rec = readHoldRecord(key);
    assert.ok(rec);
    writePlan({ from, to, sameDatabase: true, previous, receipt }, 0o644);
    assert.equal(prepareTransferArrival(key, rec, to, home, "sess-b"), null);
    writePlan({ from, to, sameDatabase: true, previous, receipt }, 0o600);
    assert.equal(prepareTransferArrival(key, rec, from, home, "sess-b"), null);
    assert.ok(prepareTransferArrival(key, rec, to, home, "sess-b"));
    // Second active seat on the same channel disables single-seat transfer arrival.
    const extraKey = keyOf("@org/ops", "52", "runner");
    writeHoldRecord(extraKey, { ...rec, realm: "@org/ops", karta: "52", key: extraKey });
    assert.equal(prepareTransferArrival(key, rec, to, home, "sess-b"), null);
    writeHoldRecord(extraKey, {
      ...rec,
      realm: "@org/ops",
      karta: "52",
      key: extraKey,
      left: true,
    });
  });

  // 2. Origin-B hello mismatch refuses without updating .hold and never sends subscribe.resume.
  await runIn(
    freshScope("transfer-arrival-mismatch", home, { [HARNESS_SESSION_ENV]: "sess-origin-b-1" }),
    async () => {
      setConfig({ authDir: home, serverUrl: to, noBrowser: true, timeoutMs: 3000 });
      const key = seedSeat();
      writePlan({ from, to, sameDatabase: true, previous, receipt }, 0o600);
      helloVariant = "wrong_gen";
      const before = seenSubscribes.length;
      const res = await resumeFromDiskOrRefusal("@org/dev", "48", "runner");
      assert.deepEqual(res, { refusal: "unconfirmed_channel_transfer" });
      assert.equal(seenSubscribes.length, before + 1);
      assert.equal("resume" in seenSubscribes[before], false);
      assert.equal(readHoldRecord(key)?.binding?.holder_gen, 4);
    },
  );

  // 3. Valid Origin-B arrival sends subscribe without resume, verifies hello.standings against
  // receipt.holder_gen, and atomically commits .hold with zero UUIDs.
  await runIn(
    freshScope("transfer-arrival-ok", home, { [HARNESS_SESSION_ENV]: "sess-origin-b-2" }),
    async () => {
      setConfig({ authDir: home, serverUrl: to, noBrowser: true, timeoutMs: 3000 });
      const key = seedSeat();
      writePlan({ from, to, sameDatabase: true, previous, receipt }, 0o600);
      helloVariant = "valid";
      const before = seenSubscribes.length;
      const res = await resumeFromDiskOrRefusal("@org/dev", "48", "runner");
      try {
        assert.ok(
          res && "pending" in res,
          `expected successful transfer arrival, got ${JSON.stringify(res)}`,
        );
        assert.equal(res.pending, 1);
        assert.equal(seenSubscribes.length, before + 1);
        assert.equal("resume" in seenSubscribes[before], false);
        const after = readHoldRecord(key);
        assert.equal(after?.binding?.holder_gen, 5);
        assert.equal(after?.channel_session, "sess-origin-b-2");
        assert.doesNotMatch(JSON.stringify(after), UUID_RE);
      } finally {
        releaseStanding("test cleanup", false);
        state.standing = null;
      }
    },
  );
});
