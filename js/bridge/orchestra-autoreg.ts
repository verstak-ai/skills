// The launcher descriptions the tact writes by itself (graph @nks/nks-dev, nodes #14646, #10096):
// right after it read the person's own, for each way of raising found on this machine that has no
// description here — any launcher name, a broken card too — one with the defaults' values, named
// after the adapter and the host. Once per machine and adapter (orchestra-memory.ts). Nobody signed
// in or no live place — no tact and no writing: the first sign-in brings it by itself (#11048).
import { hostname } from "node:os";

import { ORCHESTRA } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { mcpSession } from "../shared/mcpsession.ts";
import { autoPermitted } from "./orchestra-auto.ts";
import { capabilities, type Capability } from "./orchestra-capabilities.ts";
import { defaultRefused } from "./orchestra-default.ts";
import { LAUNCHER_DEFAULTS } from "./orchestra-defaults.ts";
import { layCard } from "./orchestra-describe.ts";
import type { Adapter, Launchers } from "./orchestra-launcher-types.ts";
import { LAUNCHER_MAX, parseLauncher } from "./orchestra-launchers.ts";
import { type OrchestraMemory, readMemory, writeMemory } from "./orchestra-memory.ts";
import { widen, widenings } from "./orchestra-widen.ts";
import { throughGate } from "./returngate.ts";
import { throughWindow } from "./windowfetch.ts";

/** A refused writing (a quota, a server's no) is not knocked at every tact. */
const RETRY_MS = 10 * 60_000;
const notBefore = new Map<string, number>();
/** Mind asked for the comparison alone and unread: not asked for it again before this. */
const askAfter = new Map<string, number>();
/** The ways of raising mind had no description of when it was last compared with this machine;
 * absent — not compared yet, or the writing was refused. The daemon's memory alone: a new daemon
 * compares once anew (#14681). */
const compared = new Map<string, string>();

const undescribed = async (memory: OrchestraMemory): Promise<Capability[]> =>
  (await capabilities((a: Adapter) => !!memory.settled[a])).filter((c) => c.harnesses.length);

/** Whether a tact with nothing to raise still reads mind: once per daemon, then only when this
 * machine can raise by a way not described and not seen at the last comparison. */
export async function registrationDue(authDir: string): Promise<boolean> {
  const held = Math.max(notBefore.get(authDir) ?? 0, askAfter.get(authDir) ?? 0);
  if (defaultRefused() || held > Date.now()) return false;
  const last = compared.get(authDir);
  if (last === undefined) return true;
  const now = JSON.stringify(await undescribed(readMemory(authDir)));
  if (now === "[]") compared.set(authDir, now);
  return now !== "[]" && now !== last;
}

/** The person's permission changed what the card should offer: compared anew by the next tact. */
export function registrationAgain(authDir: string): void {
  compared.delete(authDir);
  notBefore.delete(authDir);
}

/** Mind did not answer the comparison: the next tacts leave it alone for a while. */
export const registrationUnread = (authDir: string): void =>
  void askAfter.set(authDir, Date.now() + RETRY_MS);

/** The card of one capability as the defaults have it. */
export function defaultCard(c: Capability, host = hostname()): Record<string, unknown> {
  const { limit, models, offers } = LAUNCHER_DEFAULTS;
  return {
    launcher: `${c.adapter}-${host}`.slice(0, LAUNCHER_MAX),
    host,
    adapter: c.adapter,
    auto: true,
    limit,
    harnesses: Object.fromEntries(c.harnesses.map((h) => [h, { models, ...offers[c.adapter][h] }])),
  };
}

/** The adapters whose description lies in mind for this machine, remembered as settled; a card
 * renamed since is known by its new name, an erased one as gone — settled all the same. */
function settle(authDir: string, ls: Launchers): OrchestraMemory {
  const memory = readMemory(authDir);
  const before = JSON.stringify(memory.settled);
  for (const { adapter, launcher } of ls.here)
    if (adapter) memory.settled[adapter] ??= { launcher, at: new Date().toISOString() };
  const readable = ls.whole && ls.here.every((c) => c.adapter);
  for (const [adapter, s] of Object.entries(memory.settled)) {
    const cards = ls.here.filter((c) => c.adapter === adapter);
    if (!cards.length && readable) s.gone = true;
    if (!cards.length) continue;
    delete s.gone;
    if (!cards.some((c) => c.launcher === s.launcher)) s.launcher = cards[0].launcher;
  }
  if (JSON.stringify(memory.settled) !== before) writeMemory(authDir, memory);
  return memory;
}

/** Writes what is missing and takes it into this tact's launchers; the lines of the tact. */
export async function registerDefaults(
  authDir: string,
  mcpUrl: string,
  token: string,
  ls: Launchers,
): Promise<string[]> {
  if (defaultRefused()) return [];
  const memory = settle(authDir, ls);
  if ((notBefore.get(authDir) ?? 0) > Date.now()) return [];
  const missing = await undescribed(memory);
  compared.set(authDir, JSON.stringify(missing));
  // A card whose adapter or machine cannot be read may be this very one: nothing beside it.
  if (!ls.whole || ls.here.some((c) => !c.adapter)) missing.length = 0;
  const wider = autoPermitted(authDir) ? await widenings(ls, memory) : [];
  if (!missing.length && !wider.length) return [];
  const w = words(ORCHESTRA);
  const said: string[] = [];
  const s = mcpSession(mcpUrl, token, "orchestra", throughWindow);
  let launcher = "";
  try {
    await throughGate(mcpUrl, () => s.open(), "open");
    for (const c of missing) {
      const card = defaultCard(c);
      const body = JSON.stringify(card);
      launcher = String(card.launcher);
      const { seq } = await layCard(s, launcher, body, w.registerReason());
      memory.settled[c.adapter] = { launcher, at: new Date().toISOString(), auto: true };
      writeMemory(authDir, memory);
      const own = parseLauncher(body);
      if (!("code" in own)) ls.own.set(launcher, { ...own, seq: Number(seq) || undefined });
      said.push(w.registered(launcher, seq, c.harnesses.join(", ")));
    }
    // A card just written is widened in this very reading, by its own number.
    for (const x of missing.length && autoPermitted(authDir)
      ? await widenings(ls, memory)
      : wider) {
      launcher = x.own.launcher;
      said.push(await widen(s, authDir, ls, memory, x));
    }
  } catch (e) {
    // Written or not, the next reading of mind says; it comes before any second writing.
    notBefore.set(authDir, Date.now() + RETRY_MS);
    compared.delete(authDir);
    said.push(w.registerFailed(launcher, (e as Error).message));
  } finally {
    await s.close();
  }
  return said;
}
