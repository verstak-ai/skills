// A seat registered by one of the daemon's own sessions, told the moment the register is accepted
// (graph @nks/nks-dev, node #12904): the orchestrator binds a headless run's seat then — when the
// session's thin bridge, by its pair, lies in the run's proven process tree — instead of waiting
// for a pass that finds the run's process still alive (a fast turn ended first, LAB). Only a
// session scope with a launch pair tells it; who listens is named once by the orchestrator.
import type { SpawnedFor } from "../shared/spawned-for.ts";

export interface Registered {
  realm: string;
  /** The seat's id from the register answer. */
  seat: string;
  holder_gen: number;
  /** The session's launch pair (spawned_for). */
  pair: SpawnedFor;
  /** The session's thin bridge — its pid, and the session that names it (its birth's key). */
  pid: number;
  session: string;
}

let hook: ((r: Registered) => void) | null = null;

export const onRegistered = (fn: (r: Registered) => void): void => {
  hook = fn;
};

export const registered = (r: Registered): void => {
  hook?.(r);
};
