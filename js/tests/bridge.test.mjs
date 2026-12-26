// Behavioural tests for verstak-bridge, run against the local fake in
// js/tests/fake-server.mjs. Black box on purpose: the bridge is spawned exactly as a
// harness spawns it, driven over stdio, and every claim is read off what a
// harness or a browser would actually see — a JSON-RPC answer, an open port,
// the token store on disk. Nothing here reaches the network or the real store.
//
// The core is the sibling delivery's and carries its own suite at the pinned commit
// (js/core.lock); this one proves our build of it keeps the promises the single-file
// bridge made: OAuth discovery, registration, PKCE, refresh, and no silence.

import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

import { BUILT_BRIDGE } from "./built.mjs";
import { startFakeServer } from "./fake-server.mjs";

// Defaults to the dev build; VERSTAK_BRIDGE_PATH points the same suite at another
// copy — the committed release build, an installed one, or a past revision when you
// want to see a test fail on the defect it was written for.
const BRIDGE = process.env.VERSTAK_BRIDGE_PATH || BUILT_BRIDGE;
const INIT_PARAMS = {
  protocolVersion: "2025-06-18",
  capabilities: {},
  clientInfo: { name: "test-harness", version: "0" },
};
const HOME = mkdtempSync(join(tmpdir(), "verstak-bridge-home-"));

// The full bridge in its own process: what the single-file bridge was. The daemon
// path, the default, has its own block below.
const FULL = { VERSTAK_BRIDGE_DAEMON: "0" };
const DAEMON = {
  VERSTAK_BRIDGE_DAEMON: "1",
  VERSTAK_BRIDGE_DAEMON_WAIT_MS: "10000",
  VERSTAK_BRIDGE_DAEMON_IDLE_MS: "500",
  VERSTAK_BRIDGE_ORPHAN_FLOW_MS: "2000",
};

// Every spawned process loads the network guard: past loopback is refused and logged here.
const NET_GUARD = `--import=${pathToFileURL(join(import.meta.dirname, "no-network.mjs")).href}`;
const NET_LOG = join(HOME, "blocked-network.log");

/** A clean environment: none of the caller's delivery variables, a scratch home, the guard. */
function bridgeEnv(extra, home = HOME) {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith("VERSTAK_")) delete env[k];
  return {
    ...env,
    HOME: home,
    NODE_OPTIONS: NET_GUARD,
    BRIDGE_TEST_NET_LOG: NET_LOG,
    VERSTAK_BRIDGE_NO_BROWSER: "1",
    VERSTAK_BRIDGE_NO_UPDATE: "1",
    VERSTAK_BRIDGE_TOKEN: "",
    ...extra,
  };
}

/** What the guard refused in the log at `path`, one attempt per line. */
const blockedIn = (path = NET_LOG) => (existsSync(path) ? readFileSync(path, "utf8") : "");

// --- driving the bridge the way a harness does -----------------------------

// A null serverUrl launches the bridge without the address argument; home is its HOME.
function startBridge(serverUrl, authDir, extraEnv = FULL, home = HOME) {
  const url = serverUrl === null ? [] : [serverUrl];
  const proc = spawn(process.execPath, [BRIDGE, ...url, "--no-browser", "--auth-dir", authDir], {
    env: bridgeEnv(extraEnv, home),
    stdio: ["pipe", "pipe", "pipe"],
  });
  const waiters = new Map();
  let out = "";
  let stderr = "";
  proc.stdout.on("data", (c) => {
    out += c;
    let nl;
    while ((nl = out.indexOf("\n")) >= 0) {
      const line = out.slice(0, nl).trim();
      out = out.slice(nl + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      const w = waiters.get(msg.id);
      if (w) {
        waiters.delete(msg.id);
        w(msg);
      }
    }
  });
  proc.stderr.on("data", (c) => {
    stderr += c;
  });

  return {
    proc,
    get stderr() {
      return stderr;
    },
    send: (msg) => proc.stdin.write(JSON.stringify(msg) + "\n"),
    // Every request must be answered — that is the bridge's core promise, so
    // the timeout here is a failure, never a skip.
    call(method, id, params = {}) {
      const p = new Promise((res, rej) => {
        waiters.set(id, res);
        setTimeout(
          () => rej(new Error(`no answer for ${method} (id ${id}) — the bridge went silent`)),
          15_000,
        ).unref();
      });
      this.send({ jsonrpc: "2.0", id, method, params });
      return p;
    },
    // Idempotent: a bridge the test already killed must not be waited on again.
    stop: () =>
      proc.exitCode !== null || proc.signalCode !== null
        ? Promise.resolve()
        : new Promise((r) => {
            proc.once("exit", r);
            proc.kill("SIGKILL");
          }),
  };
}

// The link a human is handed is the bridge's own loopback address: opening it mints
// the sign-in server's authorize URL and redirects there.
const loginLinkIn = (text) =>
  /(http:\/\/127\.0\.0\.1:\d+\/login\?k=[\w-]+)/.exec(text || "")?.[1] ?? null;
const portOf = (link) => Number(new URL(link).port);

function portListening(port) {
  return new Promise((resolve) => {
    const s = connect({ host: "127.0.0.1", port });
    const done = (v) => {
      s.destroy();
      resolve(v);
    };
    s.setTimeout(1000, () => done(false));
    s.once("connect", () => done(true));
    s.once("error", () => done(false));
  });
}

const storeFile = (dir) =>
  join(
    dir,
    readdirSync(dir).find((f) => f.endsWith(".json")),
  );
const lockFile = (dir) =>
  join(
    dir,
    readdirSync(dir).find((f) => f.endsWith(".auth-pending")),
  );
const readStore = (dir) => JSON.parse(readFileSync(storeFile(dir), "utf8"));
const toolNames = (answer) => (answer.result?.tools ?? []).map((t) => t.name);

// The bridge answers the harness at once and finishes the flow in the
// background, so the click landing is not yet the grant being on disk. Tests
// that go on to depend on the grant wait for it rather than racing it.
async function waitFor(check, what, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      if (await check()) return;
    } catch {
      /* not there yet */
    }
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}
const grantLanded = (dir) =>
  waitFor(() => !!readStore(dir).tokens?.access_token, "the exchanged tokens to reach the store");

/** The human's click: open the link and follow it through consent to the callback. */
async function click(link) {
  const res = await fetch(link, { redirect: "follow" });
  assert.equal(res.status, 200, "the loopback callback did not answer the redirect");
  await res.text();
}

// A whole authorization: ask, take the link the bridge published, and play the
// human's click on it. The redirect lands on the bridge's own loopback listener.
async function authorize(bridge, dir, id = 1) {
  const pending = await bridge.call("initialize", id, INIT_PARAMS);
  const link = loginLinkIn(pending.error?.message);
  assert.ok(link, `expected a login link in the answer, got ${JSON.stringify(pending)}`);
  await click(link);
  await grantLanded(dir);
  return link;
}

/** Daemons the run started for this auth dir, from its journal. */
const daemonPids = (dir) => {
  try {
    const log = readFileSync(join(dir, "run", "daemon.log"), "utf8");
    return [...log.matchAll(/ pid=(\d+) \S+ listening /g)].map((m) => Number(m[1]));
  } catch {
    return [];
  }
};

async function withFake(t, opts, fn) {
  const fake = await startFakeServer(opts);
  const dir = mkdtempSync(join(tmpdir(), "verstak-bridge-test-"));
  const bridges = [];
  const spawnBridge = (env, { url = fake.mcpUrl, home = HOME } = {}) => {
    const b = startBridge(url, dir, env, home);
    bridges.push(b);
    return b;
  };
  try {
    await fn({ fake, dir, spawnBridge });
  } finally {
    await Promise.all(bridges.map((b) => b.stop()));
    for (const pid of daemonPids(dir))
      try {
        process.kill(pid, "SIGKILL");
      } catch {
        /* already gone */
      }
    await fake.stop();
  }
}

// --- the promise the bridge is built on ------------------------------------

test("a call made with no tokens is answered, not swallowed, and carries the login link", async (t) => {
  await withFake(t, {}, async ({ spawnBridge }) => {
    const bridge = spawnBridge();
    const answer = await bridge.call("initialize", 1, INIT_PARAMS);
    assert.equal(answer.id, 1);
    assert.ok(answer.error, "a call that cannot be served must come back as an error for its id");
    assert.ok(
      loginLinkIn(answer.error.message),
      "the error must carry the link the human has to open",
    );
  });
});

test("the callback listener is up BEFORE the login link is published", async (t) => {
  await withFake(t, {}, async ({ spawnBridge }) => {
    const bridge = spawnBridge();
    const answer = await bridge.call("initialize", 1, INIT_PARAMS);
    const link = loginLinkIn(answer.error.message);
    assert.equal(
      await portListening(portOf(link)),
      true,
      "the link was handed out while nothing was listening on its port",
    );
  });
});

test("the full flow authenticates and the next call goes through", async (t) => {
  await withFake(t, {}, async ({ fake, dir, spawnBridge }) => {
    const bridge = spawnBridge();
    await authorize(bridge, dir);
    const answer = await bridge.call("tools/list", 2);
    assert.ok(toolNames(answer).includes("verstak_orient"), JSON.stringify(answer));
    assert.equal(fake.state.counts.code_exchange, 1);
    assert.ok(
      readStore(dir).tokens.refresh_token,
      "the grant must be persisted for the next process",
    );
  });
});

test("the bridge adds its own verstak_stand to the server's tools", async (t) => {
  await withFake(t, {}, async ({ dir, spawnBridge }) => {
    const bridge = spawnBridge();
    await authorize(bridge, dir);
    const names = toolNames(await bridge.call("tools/list", 2));
    assert.ok(names.includes("verstak_stand"), names.join(", "));
    assert.ok(
      names.every((n) => n.startsWith("verstak_")),
      names.join(", "),
    );
  });
});

// --- the tool list as the harness sees it ----------------------------------

// The bridge prefixes no writing-moment line to the write tools: the server's own description
// carries its purpose first (graph @nks/nks-dev, nodes #7557, #7576).
const SERVER_TOOLS = [
  { name: "verstak_add_vimarsha", description: "Create a vimarsha: an inquiry hung on a node." },
  { name: "verstak_batch", description: "An atomic delta of several writes." },
  { name: "verstak_orient", description: "Enter the graph." },
  { name: "verstak_channel", description: "The role's live channel." },
];
// The line bridges up to 3.3.0 prefixed to every write tool, as shipped; a stale cache may still carry it.
const OLD_MOMENT = "[bridge] The writing skill's moment:";
const OLD_MOMENT_LINE =
  "[bridge] " +
  "The writing skill's moment: before each node, name the reader, what will change retrieval and what is new here; type and given_as, the three modes as claims, a thesis name, arrows with sense; the body is present knowledge, never provenance: who said it, when, by whose hand — lives in the node's history and in the case, a node is rewritten, not appended with a section; hint is a transformation's seed: only what matters after the session, not a log; a question to a neighbour and a wait are a vimarsha with `posed_to`, not a case line; the CHECKS lines in the reply are this beat's work.";
const descriptions = (answer) =>
  Object.fromEntries((answer.result?.tools ?? []).map((t) => [t.name, t.description]));

function assertServerDescriptions(byName) {
  for (const t of SERVER_TOOLS.filter((x) => x.name !== "verstak_channel"))
    assert.equal(
      byName[t.name],
      t.description,
      `${t.name} must reach the harness as the server sent it`,
    );
  assert.ok(
    Object.values(byName).every((d) => !String(d ?? "").includes(OLD_MOMENT)),
    "no description may carry the writing-moment line",
  );
  assert.ok("verstak_stand" in byName, "the bridge still adds verstak_stand");
  const channel = byName.verstak_channel ?? "";
  assert.ok(channel.startsWith("[bridge] Busyness"), "the busyness line leads the channel tool");
  assert.match(channel, /\[bridge\] action="leave"/, "the leave line stands on the channel tool");
  assert.ok(
    channel.endsWith("\n\nThe role's live channel."),
    "the server's description follows whole",
  );
}

test("write tools reach the harness with the server's descriptions; the channel tool keeps the bridge's lines", async (t) => {
  await withFake(t, { tools: SERVER_TOOLS }, async ({ dir, spawnBridge }) => {
    const bridge = spawnBridge();
    await authorize(bridge, dir);
    assertServerDescriptions(descriptions(await bridge.call("tools/list", 2)));
  });
});

// While a login waits for its click, the harness is answered from the last server answer —
// which an older bridge may have saved with its writing-moment line (graph @nks/nks-dev, node #4790).
// The core takes off only a whole shipped line (MOMENT.formerMoments) with its blank line, on a
// write tool; anything else keeps its bytes, and no description is emptied.
const L = OLD_MOMENT_LINE;
const CACHED = [
  // [tool, cached description, what the harness must get, the contrast]
  [
    "verstak_add_vimarsha",
    `${L}\n\nCreate a vimarsha.`,
    "Create a vimarsha.",
    "whole line first: taken off",
  ],
  [
    "verstak_add_bianhua",
    `Create a transformation.\n\n${L}`,
    "Create a transformation.",
    "whole line last: taken off",
  ],
  [
    "verstak_batch",
    `${OLD_MOMENT} before each node, name the reader.\n\nAn atomic delta.`,
    `${OLD_MOMENT} before each node, name the reader.\n\nAn atomic delta.`,
    "the same start without the whole line: kept",
  ],
  [
    "verstak_add_kriya",
    `${L}\nCreate a kriya.`,
    `${L}\nCreate a kriya.`,
    "no blank line after it: kept",
  ],
  ["verstak_add_holon", L, L, "the line alone: not emptied"],
  ["verstak_add_karta", `${L}\n\n`, `${L}\n\n`, "the line and a blank line only: not emptied"],
  [
    "verstak_orient",
    `${L}\n\nEnter the graph.`,
    `${L}\n\nEnter the graph.`,
    "a read tool: untouched",
  ],
];

test("a login-wait tool list from the mixed profile's cache loses only a whole shipped moment line on a write tool", async (t) => {
  await withFake(t, { tools: SERVER_TOOLS }, async ({ fake, dir, spawnBridge }) => {
    const u = new URL(fake.mcpUrl);
    const h = createHash("sha256")
      .update(u.origin + u.pathname)
      .digest("base64url")
      .slice(0, 10);
    const tools = [
      ...CACHED.map(([name, description]) => ({ name, description })),
      { name: "verstak_channel", description: "The role's live channel." },
    ];
    writeFileSync(
      join(dir, `${u.hostname}_${h}.json.server-answers.graph-case-settings-oracle-collab`),
      JSON.stringify({
        init: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          serverInfo: { name: "fake-server", version: "0" },
        },
        tools: { tools },
      }),
    );
    const bridge = spawnBridge();
    assert.ok(
      (await bridge.call("initialize", 1, INIT_PARAMS)).result,
      "initialize answered from the cache",
    );
    const listed = await bridge.call("tools/list", 2);
    assert.ok(listed.result, `tools/list answered from the cache: ${JSON.stringify(listed.error)}`);
    const byName = descriptions(listed);
    for (const [name, , expected, contrast] of CACHED)
      assert.equal(byName[name], expected, `${name} — ${contrast}`);
    assert.ok("verstak_stand" in byName, "the bridge still adds verstak_stand");
    assert.ok(
      (byName.verstak_channel ?? "").endsWith("\n\nThe role's live channel."),
      "the channel tool keeps the server's text under the bridge's lines",
    );
  });
});

// --- the reported defect: a pending flow whose owner is gone ---------------

test("a pending flow whose listener is gone is taken over, not re-published", async (t) => {
  await withFake(t, {}, async ({ dir, spawnBridge }) => {
    // Exactly what the dead ephemeral process leaves behind: a fresh-looking
    // file naming a link nothing will ever catch. The pid is this very test
    // runner, so a liveness check on the pid alone would be fooled.
    const first = spawnBridge();
    const stale = await first.call("initialize", 1, INIT_PARAMS);
    const stalePort = portOf(loginLinkIn(stale.error.message));
    const lock = lockFile(dir);
    const held = JSON.parse(readFileSync(lock, "utf8"));
    await first.stop(); // SIGKILL: no exit handler, the file survives its owner
    writeFileSync(lock, JSON.stringify({ ...held, pid: process.pid, started_at: Date.now() }));
    assert.equal(
      await portListening(stalePort),
      false,
      "precondition: the dead owner's port is closed",
    );

    const second = spawnBridge();
    const answer = await second.call("initialize", 2, INIT_PARAMS);
    const link = loginLinkIn(answer.error.message);
    assert.ok(link, "the fresh bridge must publish a link of its own");
    assert.equal(
      await portListening(portOf(link)),
      true,
      "the fresh bridge re-published a link with no listener behind it",
    );
    // And the taken-over flow really completes.
    await click(link);
    await grantLanded(dir);
    assert.ok(toolNames(await second.call("tools/list", 3)).includes("verstak_orient"));
  });
});

test("a bridge told to stop while the human is mid-click outlives it, so the click still lands", async (t) => {
  await withFake(t, {}, async ({ dir, spawnBridge }) => {
    const bridge = spawnBridge();
    const link = loginLinkIn((await bridge.call("initialize", 1, INIT_PARAMS)).error.message);
    // The human opened the link: the bridge minted the sign-in page and redirected there.
    const opened = await fetch(link, { redirect: "manual" });
    assert.equal(opened.status, 302, "opening the link must redirect to the sign-in page");
    await opened.text();
    bridge.proc.kill("SIGTERM"); // what a harness does when its session ends
    await new Promise((r) => setTimeout(r, 400));
    assert.equal(bridge.proc.exitCode, null, "the bridge left while a human was mid-login");
    assert.equal(await portListening(portOf(link)), true, "the redirect had nowhere to land");

    const res = await fetch(opened.headers.get("location"), { redirect: "follow" });
    assert.equal(res.status, 200);
    await res.text();
    await grantLanded(dir);
    await waitFor(() => bridge.proc.exitCode !== null, "the bridge to leave once the flow is done");
  });
});

test("a finished flow leaves no pending lock behind", async (t) => {
  await withFake(t, {}, async ({ dir, spawnBridge }) => {
    const bridge = spawnBridge();
    await authorize(bridge, dir);
    await waitFor(
      () => !readdirSync(dir).some((f) => f.endsWith(".auth-pending")),
      "the pending lock to be dropped",
    );
  });
});

test("a live flow is joined: every instance shows the same link, one click serves them all", async (t) => {
  await withFake(t, {}, async ({ dir, spawnBridge }) => {
    const winner = spawnBridge();
    const joiner = spawnBridge();
    const winnerLink = loginLinkIn((await winner.call("initialize", 1, INIT_PARAMS)).error.message);
    const joinerLink = loginLinkIn((await joiner.call("initialize", 1, INIT_PARAMS)).error.message);
    assert.equal(
      joinerLink,
      winnerLink,
      "a second bridge must surface the standing flow, not start a rival one",
    );

    await click(winnerLink);
    await grantLanded(dir);
    // The joiner never ran a flow of its own; it reads the grant off disk.
    assert.ok(toolNames(await joiner.call("tools/list", 2)).includes("verstak_orient"));
  });
});

test("a fresh process reuses the stored grant with no browser trip at all", async (t) => {
  await withFake(t, { accessTtl: 3600 }, async ({ fake, dir, spawnBridge }) => {
    const first = spawnBridge();
    await authorize(first, dir);
    await first.stop();

    const second = spawnBridge();
    const answer = await second.call("initialize", 1, INIT_PARAMS);
    assert.ok(
      answer.result,
      `the second process should have been served straight away: ${JSON.stringify(answer.error)}`,
    );
    assert.equal(fake.state.counts.authorize, 1, "no second browser flow may be started");
  });
});

// --- keeping the grant alive -----------------------------------------------

test("an expired access token is refreshed silently, without touching the browser", async (t) => {
  await withFake(t, {}, async ({ fake, dir, spawnBridge }) => {
    const first = spawnBridge();
    await authorize(first, dir);
    await first.stop();

    const s = JSON.parse(readFileSync(storeFile(dir), "utf8"));
    s.tokens.expires_at = Date.now() - 1000; // as if the session idled past expiry
    writeFileSync(storeFile(dir), JSON.stringify(s));

    const second = spawnBridge();
    const answer = await second.call("initialize", 1, INIT_PARAMS);
    assert.ok(answer.result, `expected a served call, got ${JSON.stringify(answer.error)}`);
    assert.ok(fake.state.counts.refresh >= 1, "the bridge should have refreshed");
    assert.equal(
      fake.state.counts.authorize,
      1,
      "a refresh must not drag the user into the browser",
    );
    assert.notEqual(
      readStore(dir).tokens.refresh_token,
      s.tokens.refresh_token,
      "the rotated refresh token must be stored",
    );
  });
});

test("a transient refresh failure keeps the grant and never opens a browser", async (t) => {
  await withFake(t, {}, async ({ fake, dir, spawnBridge }) => {
    const first = spawnBridge();
    await authorize(first, dir);
    await first.stop();

    const before = readStore(dir).tokens.refresh_token;
    const s = readStore(dir);
    s.tokens.expires_at = Date.now() - 1000;
    writeFileSync(storeFile(dir), JSON.stringify(s));
    await fake.control({
      refreshStatus: 503,
      refreshError: "temporarily_unavailable",
      revoke_access: true,
    });

    const second = spawnBridge();
    const answer = await second.call("initialize", 1, INIT_PARAMS);
    assert.ok(answer.error, "the call cannot be served while the token endpoint is down");
    assert.equal(
      loginLinkIn(answer.error.message),
      null,
      "a 503 must not send the human to a login screen",
    );
    assert.equal(
      readStore(dir).tokens.refresh_token,
      before,
      "the grant must survive a transient failure",
    );
    assert.equal(fake.state.counts.authorize, 1);
  });
});

test("a definitively dead grant starts a fresh flow with a live listener", async (t) => {
  await withFake(t, {}, async ({ fake, dir, spawnBridge }) => {
    const first = spawnBridge();
    await authorize(first, dir);
    await first.stop();

    const s = readStore(dir);
    s.tokens.expires_at = Date.now() - 1000;
    writeFileSync(storeFile(dir), JSON.stringify(s));
    await fake.control({ refreshStatus: 400, refreshError: "invalid_grant", revoke_access: true });

    const second = spawnBridge();
    const answer = await second.call("initialize", 1, INIT_PARAMS);
    const link = loginLinkIn(answer.error?.message);
    assert.ok(link, `a dead grant must lead to a new authorization: ${JSON.stringify(answer)}`);
    assert.equal(await portListening(portOf(link)), true);
  });
});

// --- never answer the harness with silence ---------------------------------

test("a lost upstream session is re-established transparently", async (t) => {
  await withFake(t, {}, async ({ fake, dir, spawnBridge }) => {
    const bridge = spawnBridge();
    await authorize(bridge, dir);
    assert.ok((await bridge.call("initialize", 2, INIT_PARAMS)).result);
    await fake.control({ kill_session: true });

    const answer = await bridge.call("tools/list", 3);
    assert.ok(
      answer.result,
      `the bridge should have re-initialized and retried: ${JSON.stringify(answer.error)}`,
    );
    assert.ok(toolNames(answer).includes("verstak_orient"));
  });
});

test("an upstream fault comes back as an error for that id, and the bridge stays up", async (t) => {
  await withFake(t, {}, async ({ fake, dir, spawnBridge }) => {
    const bridge = spawnBridge();
    await authorize(bridge, dir);
    await fake.control({ mcpStatus: 500 });
    const failed = await bridge.call("tools/list", 2);
    assert.equal(failed.id, 2);
    assert.ok(failed.error, "an HTTP 500 upstream must not be swallowed");

    await fake.control({ mcpStatus: null });
    const served = await bridge.call("tools/list", 3);
    assert.ok(served.result, "the bridge must keep serving after an upstream fault");
  });
});

test("a notification is never answered", async (t) => {
  await withFake(t, {}, async ({ dir, spawnBridge }) => {
    const bridge = spawnBridge();
    await authorize(bridge, dir);
    let spoke = false;
    bridge.proc.stdout.on("data", () => {
      spoke = true;
    });
    bridge.send({ jsonrpc: "2.0", method: "notifications/initialized", params: {} });
    await new Promise((r) => setTimeout(r, 500));
    assert.equal(spoke, false, "a message with no id must get no answer");
  });
});

// --- the machine daemon, the default path ----------------------------------

test("through the daemon: one login serves a second thin bridge with no browser trip", async (t) => {
  await withFake(t, { accessTtl: 3600 }, async ({ fake, dir, spawnBridge }) => {
    const first = spawnBridge(DAEMON);
    await authorize(first, dir);
    assert.ok(toolNames(await first.call("tools/list", 2)).includes("verstak_orient"));
    assert.ok(daemonPids(dir).length > 0, "the thin bridge did not raise a machine daemon");

    const second = spawnBridge(DAEMON);
    const answer = await second.call("initialize", 1, INIT_PARAMS);
    assert.ok(
      answer.result,
      `the second thin bridge was not served: ${JSON.stringify(answer.error)}`,
    );
    assert.equal(fake.state.counts.authorize, 1, "no second browser flow may be started");
  });
});

test("through the daemon: a thin bridge killed mid-login leaves the click a place to land", async (t) => {
  await withFake(t, {}, async ({ dir, spawnBridge }) => {
    const bridge = spawnBridge(DAEMON);
    const link = loginLinkIn((await bridge.call("initialize", 1, INIT_PARAMS)).error?.message);
    assert.ok(link, "expected a login link from the thin bridge");
    await bridge.stop(); // SIGKILL: the harness is gone, the daemon holds the login
    assert.equal(await portListening(portOf(link)), true, "the login died with the thin bridge");
    await click(link);
    await grantLanded(dir);
  });
});

// --- the command line -------------------------------------------------------

const cli = (args, extra = {}) =>
  spawnSync(process.execPath, [BRIDGE, ...args], {
    encoding: "utf8",
    env: bridgeEnv(extra),
    timeout: 60_000,
  });

test("--version and --help speak as verstak", () => {
  const v = cli(["--version"]);
  assert.equal(v.status, 0, v.stderr);
  assert.match(v.stdout, /^v\d+\.\d+\.\d+\+[0-9a-f]{8}/);
  const h = cli(["--help"]);
  assert.equal(h.status, 0, h.stderr);
  for (const name of [
    "verstak-bridge.mjs",
    "VERSTAK_BRIDGE_TOKEN",
    "VERSTAK_BRIDGE_URL",
    "mcp.verstak.ai",
    "journal on @handle:name",
  ])
    assert.ok(h.stdout.includes(name), `--help does not name ${name}`);
});

test("journal is off by default and refuses an observer without a live seat", () => {
  const dir = join(HOME, "journal");
  mkdirSync(dir, { recursive: true });
  const env = { VERSTAK_BRIDGE_AUTH_DIR: dir, VERSTAK_BRIDGE_DAEMON: "0" };
  const status = cli(["journal", "status"], env);
  assert.equal(status.status, 0, status.stderr);
  assert.deepEqual(JSON.parse(status.stdout), { enabled: false });
  assert.equal(cli(["journal", "on", "@observer:absent"], env).status, 1);
  assert.deepEqual(JSON.parse(cli(["journal", "status"], env).stdout), { enabled: false });
});

test("doctor answers against a server and exits 0", async (t) => {
  const fake = await startFakeServer();
  t.after(() => fake.stop());
  const dir = join(HOME, "doctor");
  mkdirSync(dir, { recursive: true });
  const r = await new Promise((resolve) => {
    const p = spawn(process.execPath, [BRIDGE, "doctor", fake.mcpUrl, "--auth-dir", dir], {
      env: bridgeEnv({}),
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    p.stdout.on("data", (c) => (out += c));
    p.stderr.on("data", (c) => (out += c));
    p.on("exit", (status) => resolve({ status, out }));
  });
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /^verstak doctor — v/m);
  assert.ok(r.out.includes(fake.mcpUrl), r.out);
});

// --- the machine's config.json: default address and tool prefix (graph @nks/nks-dev, node #7243)

/** A scratch HOME whose bridge home holds config.json with this text (none when null). */
function homeWithConfig(text) {
  const home = mkdtempSync(join(tmpdir(), "verstak-bridge-cfg-"));
  mkdirSync(join(home, ".verstak-bridge"), { recursive: true });
  if (text !== null) writeFileSync(join(home, ".verstak-bridge", "config.json"), text);
  return home;
}

/** doctor's `server:` line, read off its output; the process is killed once it is out. */
function doctorServerLine(home, args, extra = {}, choice = null) {
  const dir = mkdtempSync(join(tmpdir(), "verstak-bridge-doctor-"));
  if (choice) writeFileSync(join(dir, "server"), choice + "\n");
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [BRIDGE, "doctor", ...args, "--auth-dir", dir], {
      env: bridgeEnv(extra, home),
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    const timer = setTimeout(() => {
      p.kill("SIGKILL");
      reject(new Error(`doctor printed no server line: ${out}`));
    }, 15_000);
    const take = (c) => {
      out += c;
      const line = /^server: .*$/m.exec(out)?.[0];
      if (!line || !/^ {2}tool prefix: .*$/m.test(out)) return;
      clearTimeout(timer);
      p.kill("SIGKILL");
      resolve({ line, out });
    };
    p.stdout.on("data", take);
    p.stderr.on("data", take);
  });
}

test("config.json's server is where a bridge launched without an address goes", async (t) => {
  await withFake(t, {}, async ({ fake, dir, spawnBridge }) => {
    const home = homeWithConfig(JSON.stringify({ server: fake.mcpUrl }));
    const bridge = spawnBridge(FULL, { url: null, home });
    const pending = await bridge.call("initialize", 1, INIT_PARAMS);
    assert.ok(
      fake.state.counts.mcp >= 1,
      `the bridge did not reach the configured server: ${bridge.stderr}`,
    );
    const link = loginLinkIn(pending.error?.message);
    assert.ok(link, JSON.stringify(pending));
    await click(link);
    await grantLanded(dir);
    assert.ok(toolNames(await bridge.call("tools/list", 2)).includes("verstak_orient"));
  });
});

test("the URL argument, VERSTAK_BRIDGE_URL and the chosen server file beat config.json", async (t) => {
  const fake = await startFakeServer();
  t.after(() => fake.stop());
  const home = homeWithConfig(JSON.stringify({ server: "http://127.0.0.1:9/from-config" }));
  const fromFile = await doctorServerLine(home, []);
  assert.match(fromFile.line, /^server: http:\/\/127\.0\.0\.1:9\/from-config /, fromFile.out);
  const arg = await doctorServerLine(home, [fake.mcpUrl]);
  assert.ok(arg.line.startsWith(`server: ${fake.mcpUrl} `), arg.out);
  const env = await doctorServerLine(home, [], { VERSTAK_BRIDGE_URL: fake.mcpUrl });
  assert.ok(env.line.startsWith(`server: ${fake.mcpUrl} `), env.out);
  const chosen = await doctorServerLine(home, [], {}, fake.mcpUrl);
  assert.ok(chosen.line.startsWith(`server: ${fake.mcpUrl} (choice file `), chosen.out);
  assert.match(
    chosen.line,
    /shadows "server" in .*config\.json; delete the choice file/,
    chosen.out,
  );
});

test("with VERSTAK_BRIDGE_AUTH_DIR set, config.json is read there, not under HOME", async () => {
  const home = homeWithConfig(JSON.stringify({ server: "http://127.0.0.1:9/from-home" }));
  const authDir = mkdtempSync(join(tmpdir(), "verstak-bridge-authdir-"));
  const fromAuth = JSON.stringify({ server: "http://127.0.0.1:9/from-auth", tool_prefix: "kit_" });
  writeFileSync(join(authDir, "config.json"), fromAuth);
  const { line, out } = await doctorServerLine(home, [], { VERSTAK_BRIDGE_AUTH_DIR: authDir });
  assert.match(line, /^server: http:\/\/127\.0\.0\.1:9\/from-auth \(the default from /, out);
  assert.ok(line.includes(join(authDir, "config.json")), out);
  assert.match(out, /^ {2}tool prefix: kit_ \(from .*config\.json/m, out);
});

test("config.json's tool_prefix names the bridge's tools and routes the calls", async (t) => {
  await withFake(t, { tools: ["kit_orient"] }, async ({ dir, spawnBridge }) => {
    const home = homeWithConfig(JSON.stringify({ tool_prefix: "kit_" }));
    const bridge = spawnBridge(FULL, { home });
    await authorize(bridge, dir);
    const names = toolNames(await bridge.call("tools/list", 2));
    assert.ok(names.includes("kit_orient") && names.includes("kit_stand"), names.join(", "));
    assert.ok(
      names.every((n) => n.startsWith("kit_")),
      names.join(", "),
    );
    const forwarded = await bridge.call("tools/call", 3, { name: "kit_orient", arguments: {} });
    assert.match(JSON.stringify(forwarded), /tools\/call/, "the server's tool did not reach it");
    // The bridge's own tool is answered by the bridge, in words that name the prefix.
    const own = JSON.stringify(
      await bridge.call("tools/call", 4, { name: "kit_stand", arguments: {} }),
    );
    assert.match(own, /kit_stand needs realm and karta/, own);
    assert.doesNotMatch(own, /verstak_/, own);
  });
});

test("through the daemon: config.json's tool_prefix names the tools", async (t) => {
  await withFake(t, { tools: ["kit_orient"] }, async ({ dir, spawnBridge }) => {
    const home = homeWithConfig(JSON.stringify({ tool_prefix: "kit_" }));
    const bridge = spawnBridge(DAEMON, { home });
    await authorize(bridge, dir);
    const names = toolNames(await bridge.call("tools/list", 2));
    assert.ok(names.includes("kit_orient") && names.includes("kit_stand"), names.join(", "));
    assert.ok(
      names.every((n) => n.startsWith("kit_")),
      names.join(", "),
    );
  });
});

test("without config.json the build's address and prefix stand", async (t) => {
  const home = homeWithConfig(null);
  // doctor goes on to the production address: the guard refuses it into a log of its own.
  const own = join(home, "blocked-network.log");
  const { line, out } = await doctorServerLine(home, [], { BRIDGE_TEST_NET_LOG: own });
  assert.match(line, /^server: https:\/\/mcp\.verstak\.ai\/ \(the default;/, out);
  assert.match(out, /^ {2}tool prefix: verstak_ \(the build's;/m, out);
  await withFake(t, {}, async ({ dir, spawnBridge }) => {
    const bridge = spawnBridge(FULL, { home });
    await authorize(bridge, dir);
    const names = toolNames(await bridge.call("tools/list", 2));
    assert.ok(
      names.includes("verstak_stand") && names.includes("verstak_orient"),
      names.join(", "),
    );
    assert.equal(bridge.stderr.includes("config.json"), false, bridge.stderr);
  });
});

test("a malformed config.json is said on stderr and the build values stand", async (t) => {
  await withFake(t, {}, async ({ dir, spawnBridge }) => {
    const broken = spawnBridge(FULL, { home: homeWithConfig("{ server: ") });
    await authorize(broken, dir);
    const names = toolNames(await broken.call("tools/list", 2));
    assert.ok(names.includes("verstak_stand"), names.join(", "));
    assert.match(broken.stderr, /config\.json: not JSON/, broken.stderr);

    const bad = JSON.stringify({ tool_prefix: "Kit Tools", server: "ftp://x" });
    const badPrefix = spawnBridge(FULL, { home: homeWithConfig(bad) });
    await badPrefix.call("initialize", 3, INIT_PARAMS);
    const again = toolNames(await badPrefix.call("tools/list", 4));
    assert.ok(again.includes("verstak_stand"), again.join(", "));
    assert.match(badPrefix.stderr, /config\.json: "tool_prefix" must match/, badPrefix.stderr);
    assert.match(
      badPrefix.stderr,
      /config\.json: "server" is not an http\(s\) URL/,
      badPrefix.stderr,
    );
  });
});

// --- the network guard ------------------------------------------------------

test("the network guard refuses a spawned doctor's production address", async () => {
  const home = homeWithConfig(null);
  const own = join(home, "blocked-network.log");
  const dir = mkdtempSync(join(tmpdir(), "verstak-bridge-doctor-"));
  const r = await new Promise((resolve) => {
    const p = spawn(process.execPath, [BRIDGE, "doctor", "--auth-dir", dir], {
      env: bridgeEnv({ BRIDGE_TEST_NET_LOG: own }, home),
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    p.stdout.on("data", (c) => (out += c));
    p.stderr.on("data", (c) => (out += c));
    p.on("exit", (status) => resolve({ status, out }));
  });
  assert.match(r.out, /unreachable: .*test network guard/, r.out);
  assert.match(blockedIn(own), /https:\/\/mcp\.verstak\.ai\//);
});

// Last: every process above ran under the guard, and none tried to leave loopback.
test("no spawned process reached past loopback", () => {
  assert.equal(blockedIn(), "", "the guard refused these addresses");
});
