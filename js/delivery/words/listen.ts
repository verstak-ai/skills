// The bridge block in connect and verstak_stand answers (LISTEN): the own-harness listening
// line, watchdog commands; watchdog flags as a ready string.
import type { Lang } from "../lang.ts";
import { tool } from "../protocol.ts";

export interface ListenWords {
  block: (listen: string) => string;
  unheard: (listen: string) => string;
  monitor: (self: string, key: string, where: string) => string;
  exit: (self: string, key: string, where: string) => string;
  codex: (self: string, key: string, where: string) => string;
  self: (pi: boolean) => string;
  /** An autonomous run by the orchestrator's call (graph @nks/nks-dev, node #13209): the bridge
   * daemon itself holds the waking. */
  orchestra: () => string;
  bbWake: () => string;
  /** A BB thread the human opened slept unloaded while a word came to its seat `seat` (#14829). */
  bbAsleep: (seat: string) => string;
  bbPlugin: (key: string) => string;
  claude: (monitor: string, exit: string) => string;
  codexLine: (codex: string, exit: string) => string;
  /** Antigravity CLI (agy): its MCP notifications do not wake a sleeping session — a background run_command with watchdog-exit does. */
  agy: (self: string, key: string, where: string) => string;
  agyLine: (agy: string) => string;
  any: (monitor: string, exit: string, codex: string, agy: string) => string;
}

export const LISTEN: Readonly<Record<Lang, ListenWords>> = {
  en: {
    block: (listen) =>
      `[verstak-bridge] The bridge holds this standing's socket (a "no one listens" line above predates this).` +
      `\n${listen}` +
      `\nBusy line: ${tool("stand")}(realm, status) on this seat; an empty status clears it.` +
      `\nFrames also come as MCP notifications (logger verstak-channel).`,
    unheard: (listen) => `[verstak-bridge] No watchdog on this seat — frames pile up. ${listen}`,
    monitor: (self, key, where) =>
      `under Monitor — node "${self}" watchdog ${key}${where}, largest timeout_ms, re-armed when it ends (Claude Code)`,
    exit: (self, key, where) =>
      `as a background task — node "${self}" watchdog-exit ${key}${where} (exits on the first message)`,
    codex: (self, key, where) =>
      `in Codex, within one shell command — node "${self}" watchdog-codex ${key}${where} & …; kill %1 (a separate nohup command dies)`,
    self: (pi) =>
      `The ${pi ? "pi extension" : "OpenCode plugin"} listens itself — no watchdog needed: frames enter the turn by their kind, a graph question posed to a role at the next turn.`,
    orchestra: () =>
      "The bridge orchestrator daemon listens and wakes the session by id — do not start a separate watchdog-exit in an autonomous run.",
    bbWake: () =>
      "The bridge queues frames in this BB thread via bb thread tell. End your turn normally. Never start a watchdog in BB. It blocks the human's next message.",
    bbAsleep: (seat) =>
      `[verstak · ${seat}] While BB kept this thread unloaded, a word came to your seat. It enters the turn by itself, right after this line: read it and answer where it came from.`,
    bbPlugin: (key) =>
      `Inside BB, never start a watchdog. It blocks the human's next message. Use bb verstak attach ${key} with the BB plugin verstak, then end your turn. Without the plugin, tell the human that frames wait for the next turn.`,
    claude: (monitor, exit) => `Listen: ${monitor}; without Monitor — ${exit}.`,
    codexLine: (codex, exit) => `Listen: ${codex}; without the app-server door — ${exit}.`,
    agy: (self, key, where) =>
      `in Antigravity CLI (agy) MCP notifications do not wake a sleeping session — keep a background run_command (WaitMsBeforeAsync=500, IsDaemon=false, NotificationTimeoutSeconds large or empty): node "${self}" watchdog-exit ${key}${where} (it exits zero on messages, and by that exit agy wakes); re-arm immediately after every exit until the command actually goes into the background; one exit may carry several frames — read them all`,
    agyLine: (agy) => `Listen: ${agy}.`,
    any: (monitor, exit, codex, agy) => `Listen: ${monitor}; ${exit}; ${codex}; ${agy}.`,
  },
};
