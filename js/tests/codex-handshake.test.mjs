// Codex's handshake before the sign-in (graph @nks/nks-dev, node #14518): the plugin marks the
// bridge a required server, and a required server whose handshake fails ends the whole session.
// The core answers in the server's place (bridge/handshakeanswer.ts) and carries its own suite at the
// pinned commit; this one proves our build does it under our names and words, and that any other
// client keeps the refusal. VERSTAK_BRIDGE_PATH points the probe at another copy.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

import { BUILT_BRIDGE, REPO } from "./built.mjs";
import { startFakeServer } from "./fake-server.mjs";

const BRIDGE = process.env.VERSTAK_BRIDGE_PATH || BUILT_BRIDGE;
// The committed release build: the daemon an updated plugin finds already running.
const RELEASE = join(REPO, "skills", "verstak", "scripts", "verstak-bridge.mjs");
const NET_GUARD = `--import=${pathToFileURL(join(import.meta.dirname, "no-network.mjs")).href}`;
const LIST_CHANGED = "notifications/tools/list_changed";
const CODEX = "codex-mcp-client";

async function waitFor(what, fn, ms = 10_000) {
  const until = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > until) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 25));
  }
}

function startBridge(url, home, extra, path = BRIDGE) {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith("VERSTAK_")) delete env[k];
  const proc = spawn(process.execPath, [path, url, "--no-browser", "--auth-dir", home], {
    env: {
      ...env,
      HOME: home,
      NODE_OPTIONS: NET_GUARD,
      BRIDGE_TEST_NET_LOG: join(home, "blocked-network.log"),
      VERSTAK_BRIDGE_NO_BROWSER: "1",
      VERSTAK_BRIDGE_NO_UPDATE: "1",
      VERSTAK_BRIDGE_DAEMON: "0",
      // A probe's daemon never decides about the orchestrator on this machine (the default of
      // 4.19.0, js/bridge/orchestra-default.ts): with the variable stripped above it is set here.
      VERSTAK_ORCHESTRA_DEFAULT: "0",
      VERSTAK_BRIDGE_NET_BACKOFF_MS: "20,20,20",
      ...extra,
    },
    stdio: ["pipe", "pipe", "ignore"],
  });
  const heard = [];
  createInterface({ input: proc.stdout }).on("line", (l) => l.trim() && heard.push(JSON.parse(l)));
  const exited = new Promise((r) => proc.once("exit", r));
  const send = (msg) => proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", ...msg }) + "\n");
  let seq = 0;
  const request = (method, params = {}) => {
    const id = ++seq;
    send({ id, method, params });
    return waitFor(`the answer to ${method}`, () => heard.find((m) => m.id === id));
  };
  return {
    heard,
    request,
    async initialize(name) {
      const m = await request("initialize", {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name, version: "0" },
      });
      if (m.result) send({ method: "notifications/initialized" });
      return m;
    },
    call: () => request("tools/call", { name: "verstak_me", arguments: { action: "whoami" } }),
    changed: () => heard.some((m) => m.method === LIST_CHANGED),
    // Stdin closed, as a harness leaves: a daemon session ends with it.
    stop() {
      proc.stdin.end();
      setTimeout(() => proc.kill("SIGKILL"), 3000).unref();
      return exited;
    },
  };
}

/** A daemon with a sign-in begun waits for the person past its idle window: the probe ends its own. */
function endDaemon(home) {
  try {
    const pid = Number(/\d+/.exec(readFileSync(join(home, "run", "daemon.lock"), "utf8"))?.[0]);
    if (pid > 0) process.kill(pid, "SIGKILL");
  } catch {
    /* no daemon in this home, or it has left */
  }
}

async function withBridge(url, extra, fn, firstPath) {
  const home = mkdtempSync(join(tmpdir(), "verstak-codex-hs-"));
  const bridges = [];
  const open = (path) => {
    bridges.push(startBridge(url, home, extra, path));
    return bridges.at(-1);
  };
  try {
    await fn(open(firstPath), open);
  } finally {
    await Promise.all(bridges.map((b) => b.stop()));
    endDaemon(home);
    rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

const names = (m) => (m.result?.tools ?? []).map((t) => t.name);
const linkIn = (m) => /http:\/\/127\.0\.0\.1:\d+\/login\?k=[\w-]+/.exec(JSON.stringify(m))?.[0];

/** The handshake answered in the server's place, under our names and in our words. */
async function shakesHands(b) {
  const init = await b.initialize(CODEX);
  assert.equal(init.result?.serverInfo?.name, "verstak-bridge", JSON.stringify(init));
  const list = await b.request("tools/list");
  assert.deepEqual(names(list), ["verstak_me"], JSON.stringify(list));
  assert.match(list.result.tools[0].description, /^Verstak is not connected yet/);
}

for (const [mode, extra] of [
  ["the full bridge", {}],
  ["the machine's daemon", { VERSTAK_BRIDGE_DAEMON: "1", VERSTAK_BRIDGE_DAEMON_IDLE_MS: "300" }],
])
  test(`${mode}: Codex with no login shakes hands, the one tool carries the link, the server's list follows the sign-in`, async () => {
    const fake = await startFakeServer({ tools: ["verstak_me", "verstak_orient"] });
    try {
      await withBridge(fake.mcpUrl, extra, async (b) => {
        await shakesHands(b);
        const link = linkIn((await b.call()).error);
        assert.ok(link, "the call must carry the sign-in link");
        await (await fetch(link)).text();
        await waitFor(
          "a call to go through after the sign-in",
          async () => (await b.call()).result,
        );
        await waitFor("tools/list_changed after the sign-in", () => b.changed());
        assert.ok(names(await b.request("tools/list")).includes("verstak_orient"));
        const ids = b.heard.filter((m) => m.id !== undefined).map((m) => m.id);
        assert.equal(new Set(ids).size, ids.length, `an id was answered twice: ${ids}`);
      });
    } finally {
      await fake.stop();
    }
  });

test("a daemon of the committed release already running: Codex with no login still shakes hands", async () => {
  const fake = await startFakeServer();
  const extra = { VERSTAK_BRIDGE_DAEMON: "1", VERSTAK_BRIDGE_DAEMON_IDLE_MS: "300" };
  try {
    await withBridge(
      fake.mcpUrl,
      extra,
      async (holder, open) => {
        const refused = await holder.initialize("claude-code");
        assert.ok(linkIn(refused.error), "the release's daemon is up");
        const b = open(BRIDGE);
        await shakesHands(b);
        assert.ok(linkIn((await b.call()).error), "the call must carry the sign-in link");
      },
      RELEASE,
    );
  } finally {
    await fake.stop();
  }
});

test("Codex with the server unreachable shakes hands, and the call says so", async () => {
  const hole = createServer();
  await new Promise((r) => hole.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${hole.address().port}/mcp`;
  await new Promise((r) => hole.close(r));
  await withBridge(url, { VERSTAK_BRIDGE_TOKEN: "pat" }, async (b) => {
    await shakesHands(b);
    assert.ok((await b.call()).error);
  });
});

test("Codex with a server that never answers shakes hands at the limit", async () => {
  const sockets = new Set();
  const silent = createServer((s) => {
    sockets.add(s);
    s.on("error", () => {});
  });
  await new Promise((r) => silent.listen(0, "127.0.0.1", r));
  const env = { VERSTAK_BRIDGE_TOKEN: "pat", VERSTAK_BRIDGE_HANDSHAKE_LIMIT_MS: "400" };
  try {
    await withBridge(`http://127.0.0.1:${silent.address().port}/mcp`, env, shakesHands);
  } finally {
    for (const s of sockets) s.destroy();
    await new Promise((r) => silent.close(r));
  }
});

test("another client keeps the refusal with the link", async () => {
  const fake = await startFakeServer();
  try {
    await withBridge(fake.mcpUrl, {}, async (b) => {
      const init = await b.initialize("claude-code");
      assert.ok(linkIn(init.error), JSON.stringify(init));
    });
  } finally {
    await fake.stop();
  }
});
