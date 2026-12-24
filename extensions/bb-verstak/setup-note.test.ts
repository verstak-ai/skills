// An outcome nobody asked for (graph @nks/nks-dev, #14570): its notification names the very action,
// and `bb verstak status` — a reading command — shows the outcome whole, as `setup` would.
import assert from "node:assert/strict";
import test from "node:test";
import { event, onMachine, until, type Control } from "./door-kit.ts";
import { onBb, type Bb } from "./setup-kit.ts";

/** What BB leaves of a notification (the skill push-notifications). */
const [TITLE_MAX, BODY_MAX] = [80, 180];

async function background(c: (home: string) => Control, set: object, fn: (note: Bb["notes"][0], status: string, home: string) => void): Promise<void> {
  await onMachine(async (m) => {
    m.control(c(m.home));
    await onBb(m, { ...set }, async ({ cli, notes }) => {
      await until("the notification", () => notes.length > 0);
      const had = m.calls().length;
      const { stdout } = await cli("status");
      assert.equal(m.calls().length, had, "status installs nothing");
      const [note] = notes;
      assert.ok(note!.title.length <= TITLE_MAX && note!.body!.length <= BODY_MAX, `${note!.body!.length}: ${note!.body}`);
      assert.match(note!.body!, /bb verstak status/u);
      fn(note!, stdout!, m.home);
    });
  });
}

test("code 3: the notification names what to do and where, status has the core's whole explanation", async () => {
  const words = "It is a link you made: Verstak does not touch it. Nothing has changed. Remove it and repeat.";
  await background(
    (home) => ({ out: [event("failed", "home_link", { path: `${home}/.verstak-bridge/verstak-bridge.mjs`, needs: "person" })], words, exit: 3 }),
    {},
    (note, status) => {
      assert.match(note.body!, /remove[^.]*~\/\.verstak-bridge\/verstak-bridge\.mjs/iu);
      assert.ok(status.includes(words), status);
      assert.match(status, /bb verstak setup/u);
    },
  );
});

test("code 4: the unfinished part is named in the notification, status has every step and how to undo", async () => {
  const words = "✓ bridge: /h/b\n! the skills are not installed: the names entry, recall are taken.";
  await background(
    (home) => ({
      out: [event("step", "bridge.laid"), event("step", "path.written", { needs: "new_terminal" }), event("step", "skills.foreign", { path: `${home}/.agents/skills`, needs: "person" }), event("step", "setup.failed", { needs: "retry" }), event("done", "partial")],
      words,
      exit: 4,
      lays: true,
    }),
    {},
    (note, status) => {
      assert.match(note.body!, /skills?[^.]*~\/\.agents\/skills/iu);
      assert.match(note.body!, /1 more/u, "the second unfinished part is counted, a new terminal is not");
      assert.ok(status.includes(words), status);
      assert.match(status, /uninstall/u);
    },
  );
});

test("unknown codes and lines: the notification stays within BB's limit, status shows them as they came", async () => {
  const deep = `/${"deep/".repeat(60)}file`;
  await background(
    () => ({ out: [event("failed", "aurora", { path: deep, needs: "person" }), { protocol: 9, event: "gate" }], exit: 3 }),
    {},
    (note, status) => {
      assert.match(note.body!, /aurora/u);
      assert.ok(status.includes('{"protocol":9,"event":"gate"}') && status.includes(deep), status);
    },
  );
});

test("a passing failure names itself and says the plugin repeats; a foreign line and a deep path are shown whole", async () => {
  // The record of what is installed is unreadable: the person's move is named with the short path.
  await background(
    (home) => ({ out: [event("failed", "record", { path: `${home}/.verstak-bridge/install.json`, needs: "person" })], words: "The record of what is installed is unreadable.", exit: 3 }),
    {},
    (note, status) => {
      assert.match(note.body!, /remove the unreadable file[^.]*~\/\.verstak-bridge\/install\.json/iu);
      assert.ok(status.includes("The record of what is installed is unreadable."));
    },
  );
  await background(
    () => ({ out: [event("step", "bridge.laid"), event("failed", "busy", { needs: "retry" })], words: "Another process is changing it.", exit: 1, lays: true }),
    {},
    (note, status) => {
      assert.match(`${note.title} ${note.body}`, /not finished.*itself/isu);
      assert.doesNotMatch(`${note.body} ${status}`, /GitHub was not reached/u);
      assert.ok(status.includes("Another process is changing it."), status);
    },
  );
});

test("a sign-in that failed is explained in words, not by the core's bare code", async () => {
  for (const [error, lang, says] of [
    ["declined", "en", /declined/u],
    ["token_refused", "en", /personal token[\s\S]*~\/\.verstak-bridge\/token/u],
    ["discovery failed", "en", /discovery failed/u],
  ] as const)
    await onMachine(async (m) => {
      m.stands();
      m.control({ login: [{ protocol: 1, event: "failed", error }], loginExit: 1 });
      await onBb(m, { enabled: false, lang }, async ({ cli }) => {
        const { stdout, exitCode } = await cli("login");
        assert.equal(exitCode, 1);
        assert.match(stdout!, says);
      });
    });
});
