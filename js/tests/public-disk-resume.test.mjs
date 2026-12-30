// Cold disk resume over WS against a local RFC 6455 test server
// (graph @nks/nks-dev, node #15447): persisted client_key + previous before subscribe,
// full hello.resume + hello.standings verification, atomic .hold commit, lost-hello replay,
// refusal without overwriting .hold, and zero UUIDs on the wire or in .hold records.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { setConfig } from "../bridge/config.ts";
import {
  commitDiskResume,
  prepareDiskResume,
  ResumeRefusedError,
  verifyResumeReceipt,
} from "../bridge/disk-resume.ts";
import { releaseStanding } from "../bridge/hold.ts";
import { channelSession, keyOf, readHoldRecord, writeHoldRecord } from "../bridge/holdrecord.ts";
import { resumeFromDiskOrRefusal } from "../bridge/resume.ts";
import { state } from "../bridge/transport.ts";
import { addressVersion } from "../shared/api/public-version.ts";
import { newScope, runIn } from "../shared/scope.ts";
import { HARNESS_SESSION_ENV } from "../shared/seam.ts";

const UUID_RE = /[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}|(?<![a-f\d])[a-f\d]{32}(?![a-f\d])/i;
const WS_MAGIC = ["258EAFA5", "E914", "47DA", "95CA", "C5AB0DC85B11"].join("-");

function wsFrame(opcode, payload) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, "utf8");
  if (data.length < 126) return Buffer.concat([Buffer.from([0x80 | opcode, data.length]), data]);
  if (data.length < 65536) {
    const hdr = Buffer.alloc(4);
    hdr[0] = 0x80 | opcode;
    hdr[1] = 126;
    hdr.writeUInt16BE(data.length, 2);
    return Buffer.concat([hdr, data]);
  }
  const hdr = Buffer.alloc(10);
  hdr[0] = 0x80 | opcode;
  hdr[1] = 127;
  hdr.writeBigUInt64BE(BigInt(data.length), 2);
  return Buffer.concat([hdr, data]);
}

function wsClose(code, reason = "") {
  const r = Buffer.from(reason, "utf8");
  const body = Buffer.alloc(2 + r.length);
  body.writeUInt16BE(code, 0);
  r.copy(body, 2);
  return wsFrame(0x8, body);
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
    const key = req.headers["sec-websocket-key"];
    const accept = createHash("sha1").update(`${key}${WS_MAGIC}`).digest("base64");
    socket.write(
      "HTTP/1.1 101 Switching Protocols\r\n" +
        "Upgrade: websocket\r\n" +
        "Connection: Upgrade\r\n" +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    let buf = Buffer.alloc(0);
    const conn = {
      url: req.url ?? "",
      sendJson: (obj) => socket.write(wsFrame(0x1, JSON.stringify(obj))),
      close: (code = 1000, reason = "") => {
        socket.write(wsClose(code, reason));
        socket.end();
      },
      destroy: () => socket.destroy(),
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
        } else if (len === 127) {
          if (buf.length < 10) return;
          len = Number(buf.readBigUInt64BE(2));
          off = 10;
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

function seedTwoGraphChannel(home, serverUrl, wsUrl) {
  mkdirSync(join(home, "standings"), { recursive: true });
  const primaryKey = keyOf("@org/dev", "48", "runner");
  const extraKey = keyOf("@org/ops", "52", "runner");
  const baseAt = Date.now() - 1000;
  writeHoldRecord(
    primaryKey,
    {
      realm: "@org/dev",
      karta: "48",
      name: "runner",
      url: wsUrl,
      statusUrl: null,
      cwd: home,
      client: "test-harness",
      key: primaryKey,
      channel_session: "old-proc-session-1",
      binding: { realm: "r5", standing_seq: 3, channel_seq: 11, holder_gen: 4 },
      server: serverUrl,
      at: baseAt,
    },
    false,
    baseAt,
  );
  writeHoldRecord(
    extraKey,
    {
      realm: "@org/ops",
      karta: "52",
      name: "runner",
      url: wsUrl,
      statusUrl: null,
      cwd: home,
      client: "test-harness",
      key: extraKey,
      channel_session: "old-proc-session-1",
      spawned_for: { realm: "r6", room: 42, invite: 7 },
      binding: { realm: "r6", standing_seq: 9, channel_seq: 11, holder_gen: 2 },
      server: serverUrl,
      at: baseAt,
    },
    false,
    baseAt,
  );
  return { primaryKey, extraKey };
}

function validHelloFor(attempt, { bump = 1, replayed = false } = {}) {
  return {
    type: "hello",
    public_addresses: addressVersion,
    channel_seq: 11,
    ping_interval_seconds: 30,
    pending: 1,
    standings: attempt.entries.map((e) => ({
      realm: e.prev.realm,
      standing_seq: e.prev.standing_seq,
      channel_seq: e.prev.channel_seq,
      holder_gen: e.prev.holder_gen + bump,
      standing: `@a:${e.rec.name}`,
      karta_seq: Number(e.rec.karta),
      ...(e.prev.spawned_for ? { spawned_for: e.prev.spawned_for } : {}),
    })),
    resume: {
      client_key: attempt.payload.client_key,
      replayed,
      standings: attempt.entries.map((e) => ({
        realm: e.prev.realm,
        standing_seq: e.prev.standing_seq,
        channel_seq: e.prev.channel_seq,
        previous_holder_gen: e.prev.holder_gen,
        holder_gen: e.prev.holder_gen + bump,
        spawned_for: e.prev.spawned_for,
      })),
    },
  };
}

test("prepareDiskResume persists client_key + previous and verifyResumeReceipt rejects incomplete or legacy receipts", async (t) => {
  const home = mkdtempSync(join(tmpdir(), "disk-resume-unit-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const serverUrl = "http://127.0.0.1:9999/mcp";
  const wsUrl = "ws://127.0.0.1:9999/places/v1/channel/ws/tok_public_resume_unit";

  await runIn(freshScope("unit-resume", home), async () => {
    setConfig({ authDir: home, serverUrl, noBrowser: true, timeoutMs: 3000 });
    const { primaryKey, extraKey } = seedTwoGraphChannel(home, serverUrl, wsUrl);
    const primaryRec = readHoldRecord(primaryKey);
    assert.ok(primaryRec);

    const attempt = prepareDiskResume(primaryKey, primaryRec, serverUrl, home, "new-session-2");
    assert.equal(attempt.entries.length, 2);
    assert.deepEqual(
      attempt.payload.previous.map((p) => [p.realm, p.standing_seq, p.holder_gen, p.spawned_for]),
      [
        ["r5", 3, 4, null],
        ["r6", 9, 2, { room: 42, invite: 7 }],
      ],
    );
    const persistedPath = join(home, "operation-keys", `${attempt.payload.client_key}.resume.json`);
    const persistedRaw = readFileSync(persistedPath, "utf8");
    assert.doesNotMatch(persistedRaw, UUID_RE);
    assert.deepEqual(JSON.parse(persistedRaw), {
      client_key: attempt.payload.client_key,
      session_id: "new-session-2",
      previous: attempt.payload.previous,
      server: serverUrl,
      pid: process.pid,
    });

    // Server mismatch and invalid binding are refused before any socket work.
    assert.throws(
      () => prepareDiskResume(primaryKey, primaryRec, "http://127.0.0.1:9998/mcp", home, "s"),
      /unconfirmed_channel_transfer/,
    );
    assert.throws(
      () =>
        prepareDiskResume(
          primaryKey,
          {
            ...primaryRec,
            binding: { realm: "bad", standing_seq: 3, channel_seq: 11, holder_gen: 4 },
          },
          serverUrl,
          home,
          "s",
        ),
      ResumeRefusedError,
    );

    const okHello = validHelloFor(attempt, { bump: 1, replayed: false });
    // Negative controls: plain +1 without hello.resume, wrong client_key, +2 jump, missing explicit null,
    // changed spawned_for, missing seat, legacy id key, mismatched standings generation.
    const badHellos = [
      { ...okHello, resume: undefined },
      { ...okHello, resume: { ...okHello.resume, client_key: "other-key" } },
      { ...okHello, resume: { ...okHello.resume, replayed: "yes" } },
      {
        ...okHello,
        standings: okHello.standings.map((s) => ({ ...s, holder_gen: s.holder_gen + 1 })),
        resume: {
          ...okHello.resume,
          standings: okHello.resume.standings.map((s) => ({ ...s, holder_gen: s.holder_gen + 1 })),
        },
      },
      {
        ...okHello,
        resume: {
          ...okHello.resume,
          standings: okHello.resume.standings.map((s, i) =>
            i === 0 ? { ...s, spawned_for: undefined } : s,
          ),
        },
      },
      {
        ...okHello,
        resume: {
          ...okHello.resume,
          standings: okHello.resume.standings.map((s, i) =>
            i === 1 ? { ...s, spawned_for: { room: 42, invite: 8 } } : s,
          ),
        },
      },
      {
        ...okHello,
        resume: { ...okHello.resume, standings: [okHello.resume.standings[0]] },
      },
      {
        ...okHello,
        resume: {
          ...okHello.resume,
          standings: okHello.resume.standings.map((s, i) =>
            i === 0 ? { ...s, standing_id: "legacy" } : s,
          ),
        },
      },
      {
        ...okHello,
        standings: okHello.standings.map((s, i) =>
          i === 0 ? { ...s, holder_gen: s.holder_gen + 1 } : s,
        ),
      },
    ];
    for (const [idx, bad] of badHellos.entries()) {
      assert.equal(verifyResumeReceipt(attempt, bad), null, `badHello[${idx}] must be rejected`);
      assert.equal(commitDiskResume(attempt, wsUrl, bad, "new-session-2"), false);
      assert.equal(readHoldRecord(primaryKey)?.binding?.holder_gen, 4);
      assert.equal(readHoldRecord(extraKey)?.binding?.holder_gen, 2);
    }

    // Valid receipt commits both seats atomically and leaves no UUIDs on disk.
    assert.equal(commitDiskResume(attempt, wsUrl, okHello, "new-session-2"), true);
    assert.equal(attempt.completed, true);
    const r5After = readHoldRecord(primaryKey);
    const r6After = readHoldRecord(extraKey);
    assert.equal(r5After?.binding?.holder_gen, 5);
    assert.equal(r6After?.binding?.holder_gen, 3);
    assert.equal(r5After?.channel_session, "new-session-2");
    assert.equal(r6After?.channel_session, "new-session-2");
    assert.doesNotMatch(JSON.stringify([r5After, r6After]), UUID_RE);
  });
});

test("cold disk resume over WS uses a fresh process session, replays after lost hello, and stops cleanly on refusal", async (t) => {
  const home = mkdtempSync(join(tmpdir(), "disk-resume-ws-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));

  const seenSubscribes = [];
  const committedByKey = new Map();
  let mode = "drop-first-then-replay";

  const wsServer = startWsServer((conn) => {
    conn.onMessage = (msg) => {
      if (msg.type !== "subscribe") return;
      seenSubscribes.push(msg);
      assert.equal(msg.public_addresses, addressVersion);
      assert.doesNotMatch(JSON.stringify(msg), UUID_RE);

      if (mode === "holder_changed") {
        conn.sendJson({ type: "error", code: "holder_changed" });
        conn.close(1008, "holder_changed");
        return;
      }
      if (mode === "missing_receipt") {
        conn.sendJson({
          type: "hello",
          public_addresses: addressVersion,
          channel_seq: 11,
          ping_interval_seconds: 30,
          pending: 0,
          standings: msg.resume.previous.map((p) => ({
            realm: p.realm,
            standing_seq: p.standing_seq,
            channel_seq: p.channel_seq,
            holder_gen: p.holder_gen + 1,
            standing: "@a:runner",
            karta_seq: p.realm === "r5" ? 48 : 52,
            ...(p.spawned_for ? { spawned_for: p.spawned_for } : {}),
          })),
        });
        return;
      }

      const { client_key, previous } = msg.resume;
      const replayed = committedByKey.has(client_key);
      if (!replayed) {
        committedByKey.set(
          client_key,
          previous.map((p) => ({
            realm: p.realm,
            standing_seq: p.standing_seq,
            channel_seq: p.channel_seq,
            previous_holder_gen: p.holder_gen,
            holder_gen: p.holder_gen + 1,
            spawned_for: p.spawned_for,
          })),
        );
        // Simulate lost hello after API commit: drop socket before replying.
        conn.destroy();
        return;
      }
      const receiptStandings = committedByKey.get(client_key);
      conn.sendJson({
        type: "hello",
        public_addresses: addressVersion,
        channel_seq: 11,
        ping_interval_seconds: 30,
        pending: 1,
        standings: receiptStandings.map((s) => ({
          realm: s.realm,
          standing_seq: s.standing_seq,
          channel_seq: s.channel_seq,
          holder_gen: s.holder_gen,
          standing: "@a:runner",
          karta_seq: s.realm === "r5" ? 48 : 52,
          ...(s.spawned_for ? { spawned_for: s.spawned_for } : {}),
        })),
        resume: { client_key, replayed: true, standings: receiptStandings },
      });
    };
  });

  const port = await wsServer.listen();
  t.after(() => wsServer.close());
  const serverUrl = `http://127.0.0.1:${port}/mcp`;
  const wsUrl = `ws://127.0.0.1:${port}/places/v1/channel/ws/tok_public_resume_ws`;

  // 1. Fresh process without HARNESS_SESSION_ENV must NOT inherit old-proc-session-1 from .hold.
  await runIn(freshScope("ws-fresh-no-env", home), async () => {
    setConfig({ authDir: home, serverUrl, noBrowser: true, timeoutMs: 3000 });
    const { primaryKey, extraKey } = seedTwoGraphChannel(home, serverUrl, wsUrl);
    mode = "holder_changed";
    const res = await resumeFromDiskOrRefusal("@org/dev", "48", "runner");
    assert.deepEqual(res, { refusal: "holder_changed" });
    assert.equal(seenSubscribes.length, 1);
    assert.notEqual(seenSubscribes[0].session_id, "old-proc-session-1");
    assert.equal(seenSubscribes[0].session_id, channelSession());
    // Refusal must leave .hold untouched.
    assert.equal(readHoldRecord(primaryKey)?.binding?.holder_gen, 4);
    assert.equal(readHoldRecord(extraKey)?.binding?.holder_gen, 2);
  });

  // 2. Plain +1 hello without hello.resume is refused as resume_receipt_mismatch, .hold untouched.
  await runIn(
    freshScope("ws-missing-receipt", home, { [HARNESS_SESSION_ENV]: "sess-stable-2" }),
    async () => {
      setConfig({ authDir: home, serverUrl, noBrowser: true, timeoutMs: 3000 });
      const { primaryKey, extraKey } = seedTwoGraphChannel(home, serverUrl, wsUrl);
      mode = "missing_receipt";
      const res = await resumeFromDiskOrRefusal("@org/dev", "48", "runner");
      assert.deepEqual(res, { refusal: "resume_receipt_mismatch" });
      assert.equal(readHoldRecord(primaryKey)?.binding?.holder_gen, 4);
      assert.equal(readHoldRecord(extraKey)?.binding?.holder_gen, 2);
    },
  );

  // 3. Lost hello after commit + replay with the same client_key commits +1 once to both .hold records.
  await runIn(
    freshScope("ws-lost-hello-replay", home, { [HARNESS_SESSION_ENV]: "sess-stable-3" }),
    async () => {
      setConfig({ authDir: home, serverUrl, noBrowser: true, timeoutMs: 3000 });
      const { primaryKey, extraKey } = seedTwoGraphChannel(home, serverUrl, wsUrl);
      mode = "drop-first-then-replay";
      const before = seenSubscribes.length;
      const res = await resumeFromDiskOrRefusal("@org/dev", "48", "runner");
      try {
        assert.ok(
          res && "pending" in res,
          `expected successful resume, got ${JSON.stringify(res)}`,
        );
        assert.equal(res.pending, 1);
        const batch = seenSubscribes.slice(before);
        assert.equal(batch.length, 2, "expected initial attempt + one replay after lost hello");
        assert.equal(batch[0].resume.client_key, batch[1].resume.client_key);
        assert.deepEqual(batch[0].resume.previous, batch[1].resume.previous);
        assert.equal(batch[0].session_id, "sess-stable-3");
        // Exactly one generation bump committed atomically to both seats.
        assert.equal(readHoldRecord(primaryKey)?.binding?.holder_gen, 5);
        assert.equal(readHoldRecord(extraKey)?.binding?.holder_gen, 3);
        assert.equal(readHoldRecord(primaryKey)?.channel_session, "sess-stable-3");
        assert.equal(readHoldRecord(extraKey)?.channel_session, "sess-stable-3");
      } finally {
        releaseStanding("test cleanup", false);
        state.standing = null;
      }
    },
  );
});
