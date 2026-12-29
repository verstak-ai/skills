// The conversation a session serves (graph @nks/nks-dev, nodes #14875, #14877): what a person sees
// as one thread of work — a bb thread, an orchestrator's launch, a harness session. A seat belongs
// to it, not to the process: the hold record carries its key, and a new process of the same
// conversation returns to the seat by it. The key is internal: neither the seat's name nor the
// agent nor the platform sees it. A satellite lives for its errand and has none.
import { SPAWNED_FOR_ENV } from "../delivery/index.ts";
import { envOf, scoped } from "../shared/scope.ts";
import { legacySpawn, spawnJson } from "../shared/spawned-for.ts";
import { foreignThread, ownThread } from "./bbrun.ts";
import { harnessName } from "./client.ts";
import { CFG } from "./config.ts";

/** The conversation as a hold record names it: the key first laid and those learned later. */
export interface Talk {
  conversation?: string;
  conversation_also?: string[];
}

function launchKey(): string | null {
  const env = foreignThread() ? undefined : envOf(SPAWNED_FOR_ENV);
  if (!env) return null;
  // A launch of an earlier build keeps the key that build laid (#15408): it stays on this disk.
  const legacy = legacySpawn(env);
  if (legacy) return `run:${legacy.room}/${legacy.invite}`;
  try {
    const p = spawnJson(env);
    return p ? `run:${p.realm}/${p.room}/${p.invite}` : null;
  } catch {
    return null; // the stand refuses it on its own path
  }
}

/** This session's keys, the first applicable step first; empty — not recognized. */
export function conversationKeys(session: string | null): string[] {
  if (CFG.satellite) return [];
  const thread = ownThread();
  const harness = harnessName();
  return [
    thread && `bb:${thread}`,
    launchKey(),
    session && harness && `harness:${harness}:${session}`,
  ].filter((k): k is string => !!k);
}

const keysIn = (t: Talk | null | undefined): string[] =>
  t?.conversation ? [t.conversation, ...(t.conversation_also ?? [])] : [];

/** The record is of this session's conversation, under the same harness. */
export function sameConversation(rec: Talk & { client?: string }, session: string | null): boolean {
  if (rec.client !== harnessName()) return false;
  const mine = conversationKeys(session);
  return keysIn(rec).some((k) => mine.includes(k));
}

/** The seat came back to this process, not taken by it: its name is the conversation's. */
const R = scoped(() => ({ key: null as string | null }));
export const noteReturned = (key: string): void => void (R.key = key);
export const returnedKey = (): string | null => R.key;

/** Another live session of the conversation holds its seat (sessionlive.ts). */
let heldBeside: (key: string) => boolean = () => false;
export const watchConversations = (fn: (key: string) => boolean): void => void (heldBeside = fn);

/**
 * The key fields of a record being written over `prev` (the same seat's): the key once laid
 * stays, what is learned later is added beside. Another conversation that took the seat lays its
 * own. A neighbour — a second live session of a conversation whose seat is held — signs none: a
 * later return must find one seat by the key, the holder's.
 */
export function talkOver(prev: Talk | null | undefined, session: string | null): Talk {
  const mine = conversationKeys(session);
  const had = keysIn(prev);
  const kept = !mine.length || had.some((k) => mine.includes(k)) ? had : [];
  if (!kept.length && mine.length && heldBeside(mine[0])) return {};
  const [conversation, ...also] = new Set([...kept, ...mine]);
  return conversation ? { conversation, ...(also.length ? { conversation_also: also } : {}) } : {};
}
