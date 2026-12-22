// The bridge block in the connect and stand answers: one listen line for the own
// harness (graph nks-dev: #5047).
import { fileURLToPath } from "node:url";

import { LISTEN } from "../delivery/index.ts";
import { isCodexClient, NOTIFIED_CLIENTS, PI_CLIENT } from "../shared/clients.ts";
import { lang, words } from "../shared/lang.ts";
import { defaultAuthDir } from "../shared/standings.ts";
import { bbThread } from "./bbrun.ts";
import { bbWakeHeld } from "./bbwake.ts";
import { CFG } from "./config.ts";
import { doors, heldKey } from "./hold.ts";
import { isOrchestraLaunch } from "./orchestra-launch.ts";
import { state } from "./transport.ts";

/** Handshake client name — tells the bridge the harness (graph nks-dev: #5047). */
function clientName(): string {
  const info = (state.initParams as { clientInfo?: { name?: unknown } } | null)?.clientInfo;
  return typeof info?.name === "string" ? info.name : "";
}

/** The bridge block with the listen command — one line for the own harness, all for an unknown one (#5047). */
export function listenBlock(realm?: string): string | null {
  const key = heldKey(realm); // the seat of this graph on the channel (#5838); no graph — the main one
  if (!key) return null;
  return words(LISTEN).block(listenLine(key));
}

/** The seat's door: the graph named, else the one the bridge leads. */
const doorOf = (key: string) => doors().find((d) => d.key === key);

/** The listen line when no watchdog is attached to this graph's seat and the harness needs one; else null. */
export function unheardListenBlock(realm?: string): string | null {
  const key = heldKey(realm);
  if (!key || NOTIFIED_CLIENTS.has(clientName()) || isOrchestraLaunch(key)) return null;
  const door = doorOf(key);
  if ((door?.clients.size ?? 0) > 0 || bbWakeHeld(door)) return null;
  return words(LISTEN).unheard(listenLine(key));
}

/** The harness hears every seat of the channel itself (pi's extension, the OpenCode plugin); null — it needs a watchdog. */
export function selfHeard(): "pi" | "opencode" | null {
  const client = clientName();
  if (!NOTIFIED_CLIENTS.has(client)) return null;
  return client === PI_CLIENT ? "pi" : "opencode";
}

/** The own harness's single listen line for seat `key`. */
function listenLine(key: string): string {
  const W = words(LISTEN);
  const self = fileURLToPath(import.meta.url);
  // The watchdog derives the socket dir like the bridge: tell it where when not default.
  const authArg = CFG.authDir === defaultAuthDir() ? "" : ` --auth-dir "${CFG.authDir}"`;
  // The watchdog does not know the server address, so the bridge names the language.
  const where = `${authArg} --lang ${lang()}`;
  const client = clientName();
  const monitor = W.monitor(self, key, where);
  const exit = W.exit(self, key, where);
  const codex = W.codex(self, key, where);
  const agy = W.agy(self, key, where);
  // claude-code observed in the Claude Code handshake; Codex by substring, its handshake not observed.
  // agy (#11439) by either spelling, its handshake not observed either — so the line for an
  // unknown harness carries its recipe too.
  if (NOTIFIED_CLIENTS.has(client)) return W.self(client === PI_CLIENT);
  if (isOrchestraLaunch(key)) return W.orchestra();
  // Inside BB the bridge wakes the thread itself: no blocking watchdog-exit command.
  if (bbWakeHeld(doorOf(key))) return W.bbWake();
  // No bb CLI to wake with: the BB plugin does. The command would lock the thread (#14391).
  if (bbThread()) return W.bbPlugin(key);
  if (client === "claude-code") return W.claude(monitor, exit);
  if (isCodexClient(client)) return W.codexLine(codex, exit);
  if (/antigravity|\bagy\b/i.test(client)) return W.agyLine(agy);
  return W.any(monitor, exit, codex, agy);
}
