// The sign-in through the door: the core's `login --json`, its link and its code for another device
// (graph @nks/nks-dev, #14570).
import assert from "node:assert/strict";
import test from "node:test";
import { Login, type LoginState } from "./door/index.ts";
import { onMachine, until, type Machine } from "./door-kit.ts";

const URL = "http://127.0.0.1:42000/go";
const asked = { protocol: 1, event: "login", url: URL, code: "ABCD-1234", device_url: "https://x.example/device" };

async function withLogin(m: Machine, fn: (l: Login, ended: LoginState[], start: () => Promise<LoginState>) => Promise<void>): Promise<void> {
  const ended: LoginState[] = [];
  const login = new Login({ onEnd: (s) => void ended.push(s) });
  m.stands();
  try {
    await fn(login, ended, () => login.start(process.execPath, m.core, "en"));
  } finally {
    login.stop();
  }
}

test("the link and the code come at once, the core waits on; the end is told", async () => {
  await onMachine(async (m) => {
    m.control({ login: [asked], waits: true });
    await withLogin(m, async (login, ended, start) => {
      const s = await start();
      assert.deepEqual(s, { kind: "pending", url: URL, code: "ABCD-1234", deviceUrl: "https://x.example/device" });
      assert.deepEqual(await start(), s, "a second call joins the same sign-in");
      assert.equal(m.calls().length, 1);
      assert.deepEqual(m.calls()[0]!.argv, ["login", "--json", "--lang", "en"]);
      assert.equal(m.calls()[0]!.electron, null);
      m.control({ login: [{ protocol: 1, event: "done", account: "@person", already: false }] });
      await until("the end", () => ended.length === 1);
      assert.deepEqual([ended[0], login.state], [{ kind: "done", account: "@person", already: false }, ended[0]]);
    });
  });
});

test("no code for another device: the link alone", async () => {
  await onMachine(async (m) => {
    m.control({ login: [{ protocol: 1, event: "login", url: URL }], waits: true });
    await withLogin(m, async (_l, _e, start) => assert.deepEqual(await start(), { kind: "pending", url: URL }));
  });
});

test("signed in already: said at once, and not told as an event", async () => {
  await onMachine(async (m) => {
    m.control({ login: [{ protocol: 1, event: "done", account: "@person", already: true }] });
    await withLogin(m, async (_l, ended, start) => {
      assert.deepEqual(await start(), { kind: "done", account: "@person", already: true });
      assert.deepEqual(ended, []);
    });
  });
});

test("a refusal after the link is told; a core without the command answers in its own words", async () => {
  await onMachine(async (m) => {
    m.control({ login: [asked], waits: true });
    await withLogin(m, async (_l, ended, start) => {
      await start();
      m.control({ login: [{ protocol: 1, event: "failed", error: "declined" }], loginExit: 1 });
      await until("the end", () => ended.length === 1);
      assert.deepEqual(ended[0], { kind: "failed", why: "declined" });
      m.control({ words: "not a URL: login", loginExit: 1 });
      assert.deepEqual(await start(), { kind: "failed", why: "not a URL: login" });
      m.control({ login: [{ protocol: 3, event: "gate" }], loginExit: 0 });
      assert.deepEqual(await start(), { kind: "failed", why: '{"protocol":3,"event":"gate"}', newer: true });
    });
  });
});
