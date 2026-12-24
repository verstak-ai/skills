// The door on BB (graph @nks/nks-dev, #14570): the plugin installs the core when there is none,
// shows the person what was done and hands over the sign-in. The door itself (door/) knows no BB.
import { cliCommand, type BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import {
  Door,
  homeCore,
  Login,
  PRODUCT,
  type Answer,
  type DoorMemory,
  type Lang,
  type Outcome,
} from "./door/index.ts";
import pkg from "./package.json" with { type: "json" };
import { noteOf } from "./setup-note.ts";
import { sayAnswer, sayLogin, sayPlan, sayStatus } from "./setup-say.ts";
import { WORDS } from "./setup-words.ts";

export interface SetupOptions {
  choices(): Promise<{ enabled: boolean; bridgePath: string; lang: Lang; orchestra: boolean }>;
  /** The core stands: attach and listen without a reload of the plugin. */
  onReady(): Promise<void>;
  seats(): { bound: number; listening: number };
}

const MEMORY = "door";
const json = { type: "boolean", description: "Emit machine-readable JSON" } as const;

export function registerSetup(bb: BbPluginApi, o: SetupOptions) {
  const note = (title: string, body: string): void => {
    bb.log.info(`${title}: ${body}`);
    const outputSchema = z.object({ ok: z.literal(true), channels: z.array(z.string()) });
    bb.sdk.plugins
      .callRpc({ pluginId: "push-notifications", method: "notifications.send", input: { title, body }, outputSchema })
      .catch((e: unknown) => bb.log.warn(`not notified: ${e instanceof Error ? e.message : String(e)}`));
  };
  const lang = async (): Promise<Lang> => (await o.choices()).lang;
  const memory = {
    get: async () => (await bb.storage.kv.get<DoorMemory>(MEMORY)) ?? {},
    set: (m: DoorMemory) => bb.storage.kv.set(MEMORY, m),
  };
  const door = new Door({
    door: `bb@${pkg.version}`,
    dir: () => bb.storage.experimental_directory(),
    bridge: async () => {
      const { bridgePath: path } = await o.choices();
      return { path, own: path !== homeCore() };
    },
    choices: async () => {
      const c = await o.choices();
      return { auto: c.enabled, lang: c.lang, orchestra: c.orchestra };
    },
    memory,
    onReady: o.onReady,
    tell: (outcome) =>
      void lang().then((l) => {
        const { title, body } = noteOf(outcome, l);
        note(title, body);
      }),
    log: (m) => bb.log.info(m),
  });
  const login = new Login({
    onEnd: (s) => void lang().then((l) => note(WORDS[l].status.login, sayLogin(s, l))),
  });
  bb.background.service(`${PRODUCT}-setup`, { start: (signal) => door.keep(signal) });
  bb.onDispose(() => {
    door.stop();
    login.stop();
  });

  return {
    setup: cliCommand({
      summary: "Install the Verstak core on this machine, or show what that would do",
      options: {
        plan: { type: "boolean", description: "Only show what would be put where; writes nothing" },
        json,
      },
      async run(input) {
        const { lang: l, enabled, bridgePath } = await o.choices();
        const a: Answer = input.options.plan ? await door.plan() : await door.setup();
        const exitCode = exitOf(a);
        const said = input.options.plan ? sayPlan(a as Outcome, l) : sayAnswer(a, l, enabled, bridgePath);
        const stdout = input.options.json ? JSON.stringify({ ok: exitCode === 0, outcome: a }, null, 2) : said;
        return { exitCode, stdout };
      },
    }),
    status: cliCommand({
      summary: "Show the Verstak core, Node, the last installation and the attached standings",
      options: { json },
      async run(input) {
        const { lang: l, enabled } = await o.choices();
        const { own, ...looked } = await door.look();
        const s = { ...looked, memory: await memory.get(), itself: enabled && !own, seats: o.seats(), login: login.state };
        return { exitCode: 0, stdout: input.options.json ? JSON.stringify(s, null, 2) : sayStatus(s, l) };
      },
    }),
    login: cliCommand({
      summary: "Sign in to Verstak: prints the link and a code for another device",
      options: { json },
      async run(input) {
        const l = await lang();
        const { core, node, path } = await door.look();
        const out = (ok: boolean, exitCode: number, state: object, said: string) => ({
          exitCode,
          stdout: input.options.json ? JSON.stringify({ ok, ...state }, null, 2) : said,
        });
        if (core.state !== "ready" || node.state !== "ready")
          return out(false, 1, { core, node }, WORDS[l].login.noCore);
        const s = await login.start(node.bin, path, l);
        return out(s.kind !== "failed", s.kind === "failed" ? 1 : 0, { login: s }, sayLogin(s, l));
      },
    }),
  };
}

/** The core's own exit codes where it was run: 1 — failed, 3 — needs the person, 4 — partly. */
function exitOf(a: Answer): number {
  if (["done", "stands", "planned", "no_plan"].includes(a.kind)) return 0;
  if (a.kind === "own_path" || a.kind === "node") return 3;
  return ("exit" in a && a.exit) || 1;
}
