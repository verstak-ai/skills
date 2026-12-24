// The plugin itself (server.ts) on a stand-in BB and a stand-in bridge: seats of a harness that
// hears itself (graph @nks/nks-dev, #14531).
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import plugin from "./server.ts";

const key = (name: string): string => `${name}--931--_nks_nks-dev`;

interface Seat {
  name: string;
  harness: string;
  thread: string;
}

/** One message to BB: the parts the thread's timeline shows, and the text for the agent alone. */
interface Sent {
  threadId: string;
  seen: string[];
  text: string;
}

/** The plugin on a base of its own; `start` runs its service, `seats` are what the bridge names. */
async function onBb(
  seats: Seat[],
  fn: (t: {
    db: DatabaseSync;
    sent: Sent[];
    logs: string[];
    attach: (key: string, thread: string) => Promise<string>;
    detach: (key: string | null, thread: string) => Promise<string>;
    /** Every read of a thread from the n-th on waits for the returned release; `waiting` — one does. */
    stall: (from: number) => { waiting: () => boolean; release: () => void };
    start: () => void;
  }) => Promise<void>,
): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), "bb-verstak-server-"));
  const bridgePath = join(dir, "bridge.mjs");
  const status = {
    sessions: seats.map((s) => ({
      attached: true,
      harness: s.harness,
      bb_thread_id: s.thread,
      cwd: dir,
      places: [{ name: s.name, realm: "@nks/nks-dev", karta: "931", listening: true, orchestra: false }],
    })),
  };
  writeFileSync(
    bridgePath,
    `if (process.argv[2] === "status") process.stdout.write(${JSON.stringify(JSON.stringify(status))});
else { process.stderr.write("listening on it\\n"); setInterval(() => {}, 1000); }
`,
  );
  const db = new DatabaseSync(join(dir, "data.db"));
  const sent: Sent[] = [];
  const logs: string[] = [];
  const log = (m: string): void => void logs.push(m);
  let service: ((signal: AbortSignal) => Promise<void>) | null = null;
  let tool: { execute: (args: unknown, ctx: unknown) => Promise<unknown> } | null = null;
  const disposers: Array<() => Promise<void> | void> = [];
  const bb = {
    settings: {
      define: () => ({
        get: async () => ({ enabled: true, bridgePath, lang: "en", autoAttachWorkspaceThreads: true }),
        onChange: () => undefined,
      }),
    },
    storage: {
      database: () => Object.assign(db, { name: join(dir, "data.db") }),
      migrate: (_db: unknown, sql: string[]) => sql.forEach((s) => db.exec(s)),
    },
    log: { info: log, warn: log, error: log },
    status: { needsConfiguration: log },
    events: { on: () => undefined },
    background: {
      // The seats' service alone: the one that installs the core has its own probes (setup.test.ts).
      service: (name: string, s: { start: typeof service }) =>
        void (name === "verstak-watchers" && (service = s.start)),
    },
    onDispose: (f: () => Promise<void>) => void disposers.push(f),
    cli: { register: () => undefined },
    agents: { registerTool: (t: typeof tool) => void (tool = t) },
    sdk: {
      threads: {
        get: async () => {
          reads += 1;
          if (gate && reads >= gate.from) {
            gate.waiting = true;
            await gate.opened;
          }
          return { archivedAt: null, status: "idle", environmentId: null };
        },
        queuedMessages: { list: async () => [] },
        send: async (m: { threadId: string; input: Array<{ text: string; visibility?: string }> }) => {
          if (m.input.some((p) => p.text.includes("poison"))) throw new Error("HTTP 409");
          sent.push({
            threadId: m.threadId,
            seen: m.input.filter((p) => p.visibility !== "agent-only").map((p) => p.text),
            text: m.input.filter((p) => p.visibility === "agent-only").map((p) => p.text).join(""),
          });
        },
      },
    },
  };
  let reads = 0;
  let gate: { from: number; waiting: boolean; opened: Promise<void> } | null = null;
  const abort = new AbortController();
  let running: Promise<void> | undefined;
  try {
    await plugin(bb as never);
    await fn({
      db,
      sent,
      logs,
      attach: async (standing_key, threadId) =>
        String(await tool!.execute({ action: "attach", standing_key }, { threadId, signal: abort.signal })),
      detach: async (standing_key, threadId) =>
        String(
          await tool!.execute(standing_key ? { action: "detach", standing_key } : { action: "detach", all: true }, {
            threadId,
            signal: abort.signal,
          }),
        ),
      stall: (from) => {
        let release = (): void => undefined;
        const opened = new Promise<void>((r) => (release = r));
        const g = { from, waiting: false, opened };
        gate = g;
        return { waiting: () => g.waiting, release };
      },
      start: () => void (running = service!(abort.signal)),
    });
  } finally {
    abort.abort();
    await running;
    for (const dispose of disposers.reverse()) await dispose();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

const bind = (db: DatabaseSync, name: string, thread: string): void =>
  void db
    .prepare(
      "INSERT INTO bindings (standing_key, thread_id, created_at_ms, updated_at_ms) VALUES (?, ?, 1, 1)",
    )
    .run(key(name), thread);
const hold = (db: DatabaseSync, name: string, thread: string, payload: string): void =>
  void db
    .prepare("INSERT INTO pending_wakes (standing_key, thread_id, payload, created_at_ms) VALUES (?, ?, ?, 1)")
    .run(key(name), thread, payload);
const bound = (db: DatabaseSync): string[] =>
  db.prepare("SELECT standing_key FROM bindings ORDER BY standing_key").all().map((r) => String(r.standing_key));
const kept = (db: DatabaseSync): string[] =>
  db.prepare("SELECT payload FROM pending_wakes ORDER BY id").all().map((r) => String(r.payload));
async function until(what: string, ok: () => boolean): Promise<void> {
  for (const end = Date.now() + 10_000; !ok(); await new Promise((r) => setTimeout(r, 20)))
    if (Date.now() > end) throw new Error(`timed out: ${what}`);
}

test("an attach by key: a self-hearing harness's seat is refused and not bound, a deaf one's is taken", async () => {
  await onBb(
    [
      { name: "oc", harness: "opencode-verstak", thread: "thr_oc" },
      { name: "cc", harness: "claude-code", thread: "thr_cc" },
    ],
    async ({ db, attach }) => {
      await assert.rejects(attach(key("oc"), "thr_oc"), /takes the frames itself.*just end your turn/u);
      assert.deepEqual(bound(db), []);
      assert.match(await attach(key("cc"), "thr_cc"), /"ok":true/u);
      assert.deepEqual(bound(db), [key("cc")]);
    },
  );
});

test("a start lets a bound self-hearing seat go; what was printed for its thread is still sent, once", async () => {
  await onBb(
    [
      { name: "oc", harness: "opencode-verstak", thread: "thr_oc" },
      { name: "cc", harness: "claude-code", thread: "thr_cc" },
    ],
    async ({ db, sent, start }) => {
      bind(db, "oc", "thr_oc");
      bind(db, "cc", "thr_cc");
      hold(db, "oc", "thr_oc", "printed before the harness took the seat");
      hold(db, "cc", "thr_cc", "still owed");
      start();
      await until("both kept frames", () => kept(db).length === 0);
      assert.deepEqual(bound(db), [key("cc")]);
      const to = (thread: string): string[] => sent.filter((s) => s.threadId === thread).map((s) => s.text);
      assert.equal(to("thr_oc").length, 1);
      assert.match(to("thr_oc")[0]!, /printed before the harness took the seat/u);
      assert.equal(to("thr_cc").length, 1);
    },
  );
});

test("the timeline gets one caption line, the whole frame goes to the agent alone (#14772)", async () => {
  const body = "Case №7\nthe whole word of the frame";
  const parts = (caption?: string): string =>
    JSON.stringify({ wake_parts: 1, text: body, ...(caption ? { caption } : {}), frames: [{}], raw: [] });
  const cases: Array<[string, string]> = [
    [parts("Anna · case №7\n· awaits an answer"), "Anna · case №7 · awaits an answer"],
    // An older bridge names no caption, and a plain text has none: the seat's head stands for it.
    [parts(), "[verstak · cc--931--_nks_nks-dev]"],
    [body, "[verstak · cc--931--_nks_nks-dev]"],
  ];
  for (const [payload, caption] of cases)
    await onBb([{ name: "cc", harness: "claude-code", thread: "thr_cc" }], async ({ db, sent, start }) => {
      bind(db, "cc", "thr_cc");
      hold(db, "cc", "thr_cc", payload);
      start();
      await until("the frame sent", () => sent.length > 0 && kept(db).length === 0);
      assert.deepEqual(sent.map((s) => s.seen), [[caption]]);
      assert.ok(sent[0]!.text.startsWith("\n\n"), "BB joins the parts without a gap of its own");
      assert.ok(sent[0]!.text.endsWith(body), sent[0]!.text);
    });
});

test("a seat a self-hearing harness took from another thread: the frames kept for that thread stay, and are said", async () => {
  await onBb([{ name: "moved", harness: "opencode-verstak", thread: "thr_new" }], async ({ db, sent, logs, start }) => {
    bind(db, "moved", "thr_old");
    hold(db, "moved", "thr_old", "printed for the old thread, taken by nobody");
    start();
    await until("the seat let go", () => bound(db).length === 0);
    await until("the log's word", () => logs.some((l) => /1 frame\(s\) kept for thr_old/u.test(l)));
    assert.deepEqual(kept(db), ["printed for the old thread, taken by nobody"]);
    assert.deepEqual(sent, []);
  });
});

test("frames owed by a seat already let go wait for a send BB takes, then leave", async () => {
  await onBb([{ name: "oc", harness: "opencode-verstak", thread: "thr_oc" }], async ({ db, sent, start }) => {
    hold(db, "oc", "thr_oc", "printed late");
    start();
    await until("the late frame sent", () => kept(db).length === 0);
    assert.deepEqual(sent.map((s) => s.threadId), ["thr_oc"]);
  });
});

test("a frame BB refuses among those owed by a seat let go does not hold the others", async () => {
  await onBb([{ name: "oc", harness: "opencode-verstak", thread: "thr_oc" }], async ({ db, sent, start }) => {
    bind(db, "oc", "thr_oc");
    for (const text of ["one", "poison", "two"]) hold(db, "oc", "thr_oc", text);
    start();
    await until("the good frames sent", () => kept(db).length === 1);
    assert.deepEqual(kept(db), ["poison"]);
    assert.match(sent.map((s) => s.text).join("\n"), /one[\s\S]*two/u);
  });
});

for (const how of ["by its key", "with all of the thread's"] as const)
  test(`a seat let go and then detached by hand ${how} sends none of its owed frames, even one on its way`, async () => {
    await onBb([{ name: "oc", harness: "opencode-verstak", thread: "thr_oc" }], async (t) => {
      hold(t.db, "oc", "thr_oc", "discarded by hand");
      const read = t.stall(2); // the first read is the check, the second stands right before the send
      t.start();
      await until("the send under way", read.waiting);
      await t.detach(how === "by its key" ? key("oc") : null, "thr_oc");
      read.release();
      await new Promise((r) => setTimeout(r, 200));
      assert.deepEqual(t.sent, []);
      assert.deepEqual(kept(t.db), []);
    });
  });
