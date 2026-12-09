// Another live instance of the same harness session on this daemon (case №6388 [28]): a new
// instance of a session took the seat and died; the session itself lives in another thin bridge,
// which holds the seat or takes it back — a death window of one instance does not end it. The
// daemon names its sessions (daemon.ts); a full bridge in-process has none.
import { runIn, type Scope } from "../shared/scope.ts";
import { ownPidAlive } from "../shared/seam-entrance.ts";
import { sessionOfBridge } from "./holdrecord.ts";

type Lives = (harness: string, except: unknown) => boolean;

let lives: Lives = () => false;

/** The daemon's sessions: a live thin bridge (attached, or its pid alive) under a harness session. */
export function watchSessions(
  engines: Map<string, { scope: Scope | null }>,
  attached: Set<string>,
  pids: Map<string, number>,
): void {
  lives = (harness, except) =>
    [...engines].some(
      ([id, e]) =>
        e.scope !== except &&
        (attached.has(id) || ownPidAlive(pids.get(id))) &&
        (e.scope ? runIn(e.scope, sessionOfBridge) : sessionOfBridge()) === harness,
    );
}

/** The harness session lives in another instance on this daemon. */
export const sessionLivesElsewhere = (harness: string | null, except: unknown): boolean =>
  !!harness && lives(harness, except);
