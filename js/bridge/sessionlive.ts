// Another live instance of the same harness session on this daemon (case №6388 [28]): a new
// instance of a session took the seat and died; the session itself lives in another thin bridge,
// which holds the seat or takes it back — a death window of one instance does not end it. The
// daemon names its sessions (daemon.ts); a full bridge in-process has none.
import { currentScope, runIn, type Scope, sessionParentPid } from "../shared/scope.ts";
import { ownPidAlive } from "../shared/seam-entrance.ts";
import { conversationKeys, watchConversations } from "./conversation.ts";
import { sessionOfBridge } from "./holdrecord.ts";
import { H } from "./holdstate.ts";

type Lives = (harness: string, except: unknown) => boolean;

let lives: Lives = () => false;
/** The daemon's other live sessions that pass the test, asked in the scope of each. */
let others: (keep: () => boolean) => Scope[] = () => [];

/** The daemon's sessions: a live thin bridge (attached, or its pid alive) under a harness session. */
export function watchSessions(
  engines: Map<string, { scope: Scope | null }>,
  attached: Set<string>,
  pids: Map<string, number>,
): void {
  others = (keep) =>
    [...engines].flatMap(([id, { scope }]) =>
      scope &&
      scope !== currentScope() &&
      (attached.has(id) || ownPidAlive(pids.get(id))) &&
      runIn(scope, keep)
        ? [scope]
        : [],
    );
  watchConversations(
    (key) =>
      others(() => !!H.currentKey && conversationKeys(sessionOfBridge()).includes(key)).length > 0,
  );
  lives = (harness, except) =>
    [...engines].some(
      ([id, e]) =>
        e.scope !== except &&
        (attached.has(id) || ownPidAlive(pids.get(id))) &&
        (e.scope ? runIn(e.scope, sessionOfBridge) : sessionOfBridge()) === harness,
    );
}

/** The daemon's other live sessions that pass the test. */
export const neighboursWhere = (keep: () => boolean): Scope[] => others(keep);

/** The seat `key` is held by another live process (graph @nks/nks-dev, node #14878). A former
 * bridge of this same harness session and process, or one whose harness is gone, is none (#6702). */
export function neighbourHolds(key: string): boolean {
  const me = sessionOfBridge();
  const mine = sessionParentPid();
  return others(() => H.currentKey === key && H.evictedKey !== key).some((s) => {
    const its = s.origin?.ppid;
    if (its && !ownPidAlive(its)) return false;
    const theirs = runIn(s, sessionOfBridge); // unnamed: a thin bridge of an earlier build
    const another = !me || (!!theirs && theirs !== me);
    return another || (!!its && !!mine && its !== mine);
  });
}

/** The harness session lives in another instance on this daemon. */
export const sessionLivesElsewhere = (harness: string | null, except: unknown): boolean =>
  !!harness && lives(harness, except);
