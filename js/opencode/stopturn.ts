// A stopped session's turn opened by the channel (graph @nks/nks-dev, nodes #7439, #8223): a word
// OpenCode took into the session's queue before the stop stays there — the plugin's session
// domain has no inbox.cancel — and opens a turn once the interrupt is through. Its model request
// is the last place to refuse it. A channel prompt carries the delivery's metadata key
// (channel.ts deliver), which the human cannot type; the prompt hook remembers the id of each
// message admitted with it, and the context hook refuses a stopped session's request whose latest
// user message is one of those. The text's frame mark is not the sign: a human may type it. The
// ids lie per session in a registry on globalThis, shared by the process's instances like the
// stops (halts.ts): bounded per session, gone with the session's end or the explicit stand that
// lifts its stop — a live session's stand keeps them, so a later stop covers them. They also
// lie on disk beside where the stop record goes, written at each admission, with the same
// lifetime: a plugin restarted before the stop or while it stands still knows them.
/* eslint-disable @typescript-eslint/no-explicit-any -- the process registry lives on globalThis */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { GLOBAL_PREFIX, method, PRODUCT } from "../delivery/index.ts";
import type { Bridge } from "../shared/bridge-client.ts";
import { bbNotice } from "./bb-input.ts";
import { authDir } from "./bridge-io.ts";
import { checkpoint } from "./hook-context.ts";

/** The metadata key of a prompt the channel lays (channel.ts). */
export const CHANNEL_PROMPT = `${PRODUCT}:channel`;
const observed = new Map<string, string>();
const pendingPerson = new Map<string, string>();

export function seated(
  session: string,
  pulse: (s: string) => void,
  bridge: () => Bridge | null,
): void {
  pulse(session);
  void Promise.resolve().then(() => flushPersonSaid(session, bridge()));
}

export async function flushPersonSaid(session: string, bridge: Bridge | null): Promise<void> {
  const at = pendingPerson.get(session);
  if (!at || !bridge) return;
  try {
    await bridge.request(method("person_said"), { observed_at: at }, { timeoutMs: 1500 });
    if (pendingPerson.get(session) === at) pendingPerson.delete(session);
  } catch {
    // Keep the signal until the next held notification.
  }
}

/** Only an ordinary prompt to the root is a local human-input signal. */
export async function personSaid(
  p: {
    sessionID: string;
    messageID: string;
    metadata?: Record<string, unknown>;
    prompt: { text: string };
  },
  launch: string,
  closed: boolean,
  bridge: Bridge | null,
  ride: () => void,
): Promise<void> {
  ride();
  const session = String(p.sessionID);
  const key = `${session}\n${String(p.messageID)}`;
  const at = observed.get(key) ?? new Date().toISOString();
  observed.delete(key);
  if (launch !== p.prompt.text || p.metadata?.[CHANNEL_PROMPT] === true) return;
  if (bbNotice(launch)) return;
  pendingPerson.set(session, at);
  if (!closed) await flushPersonSaid(session, bridge);
}

/**
 * A safety cap on a session's remembered channel messages; the oldest goes past it. They go by
 * use: once the turn a message opened has run to its end in a live session (turnEnded).
 */
const KEPT = 1000;

/** Per session: another session's traffic never pushes a stopped session's message out. */
const laid = (): Map<string, Set<string>> =>
  ((globalThis as any)[`${GLOBAL_PREFIX}ChannelTurnsBySession`] ??= new Map());
/** Per session: the channel messages whose turn has started in a live session. */
const running = (): Map<string, Set<string>> =>
  ((globalThis as any)[`${GLOBAL_PREFIX}ChannelTurnsRunning`] ??= new Map());

interface Message {
  role: unknown;
  id?: unknown;
  metadata?: unknown;
  content?: unknown;
}

/**
 * The ids a user message answers for: its own and, only for a checkpoint compaction put in its
 * place, the original's it keeps in metadata.keepID — told apart as hook-context.ts does (#9867):
 * a keepID on a human's input is no sign.
 */
const idsOf = (m: Message): string[] =>
  [m.id, checkpoint(m)].filter((x): x is string => typeof x === "string");

/** Next to the stop record (halts.ts opencode-stopped.*): the session's channel messages. */
const fileOf = (session: string): string =>
  join(
    authDir(),
    `opencode-stopped-input.${createHash("sha256").update(session).digest("hex").slice(0, 16)}.json`,
  );

/** The session's channel messages a restarted plugin left on disk; undefined — none. */
function loaded(session: string): Set<string> | undefined {
  try {
    const r = JSON.parse(readFileSync(fileOf(session), "utf8")) as {
      session?: unknown;
      ids?: unknown;
    };
    if (r.session !== session || !Array.isArray(r.ids)) return undefined;
    const ids = new Set(r.ids.filter((x): x is string => typeof x === "string"));
    laid().set(session, ids);
    return ids;
  } catch {
    return undefined;
  }
}

/**
 * The session's channel messages go to disk (at each admission, and at its stop — channel.ts).
 * null — written or nothing to write; a message — the disk refused.
 */
export function persistTurns(session: string): string | null {
  const mine = laid().get(session);
  if (!mine?.size) return null;
  try {
    mkdirSync(authDir(), { recursive: true, mode: 0o700 });
    writeFileSync(fileOf(session), JSON.stringify({ session, ids: [...mine] }), { mode: 0o600 });
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

/**
 * The prompt hook: a message admitted with the channel's metadata is remembered by its id, on
 * disk at once — a plugin restarted before a stop still knows it. The disk's refusal back as
 * persistTurns gives it.
 */
export function admitted(session: string, message: string, metadata: unknown): string | null {
  observed.set(`${session}\n${message}`, new Date().toISOString());
  if (observed.size > 1000) observed.delete(observed.keys().next().value as string);
  if ((metadata as Record<string, unknown> | undefined)?.[CHANNEL_PROMPT] !== true) return null;
  const mine = laid().get(session) ?? loaded(session) ?? new Set<string>();
  laid().set(session, mine);
  mine.add(message);
  for (const old of mine) if (mine.size > KEPT) mine.delete(old);
  return persistTurns(session);
}

/** The request's latest user message was laid by the channel — itself or the checkpoint in its place. */
export function channelTurn(session: string, messages: readonly Message[] | undefined): boolean {
  const last = [...(messages ?? [])].reverse().find((m) => m?.role === "user");
  const mine = laid().get(session) ?? loaded(session);
  return !!last && !!mine && idsOf(last).some((id) => mine.has(id));
}

/**
 * A live session's model request (the context hook, past the refusal): the channel message it
 * answers for has its turn running. A stopped session's request counts for nothing here.
 */
export function turnStarted(session: string, messages: readonly Message[] | undefined): void {
  const last = [...(messages ?? [])].reverse().find((m) => m?.role === "user");
  const mine = laid().get(session);
  if (!last || !mine) return;
  for (const id of idsOf(last))
    if (mine.has(id)) running().set(session, (running().get(session) ?? new Set()).add(id));
}

const ENDS = new Set<unknown>([
  "session.execution.succeeded",
  "session.idle",
  "session.execution.failed",
  "session.execution.interrupted",
]);

/**
 * A session's turn ended (OpenCode's event): in a live session (`halted` false) the channel
 * messages whose turn ran are used — they go; a stopped session keeps every one, its refused
 * turn's message too. The disk's refusal back as persistTurns gives it.
 */
export function turnEnded(ev: unknown, halted: (s: string) => boolean): string | null {
  const e = ev as { type?: unknown; data?: { sessionID?: unknown } } | null;
  const s = e?.data?.sessionID;
  if (typeof s !== "string" || !ENDS.has(e?.type)) return null;
  const ran = running().get(s);
  running().delete(s);
  if (!ran?.size || halted(s)) return null;
  const mine = laid().get(s);
  for (const id of ran) mine?.delete(id);
  if (mine?.size) return persistTurns(s);
  forgetTurns(s);
  return null;
}

/** The session ended, or an explicit stand lifted its stop: its remembered messages go. */
export function forgetTurns(session: string): void {
  laid().delete(session);
  running().delete(session);
  try {
    unlinkSync(fileOf(session));
  } catch {
    /* none on disk */
  }
}

/* eslint-enable @typescript-eslint/no-explicit-any */
