// Seat moves (stand, resume, check) run one at a time, per session
// (graph @nks/nks-dev, node #5140): a stand colliding with a watchdog tick would give two
// holdStanding and a stray released. Daemon sessions do not wait for each other.
import { AsyncLocalStorage } from "node:async_hooks";

import { scoped } from "../shared/scope.ts";

const Q = scoped(() => ({ chain: Promise.resolve() as Promise<unknown> }));
/** Marks the code a seat move runs: it never waits for the moves (movesSettled). */
const inMove = new AsyncLocalStorage<true>();

export function serialized<T>(fn: () => Promise<T>): Promise<T> {
  const run = (): Promise<T> => inMove.run(true, fn);
  const p = Q.chain.then(run, run);
  Q.chain = p.then(
    () => undefined,
    () => undefined,
  );
  return p;
}

/**
 * The seat moves this session queued so far, settled — at once from inside one. A stand holds
 * the seat between its connect and its register: the standing is already this seat, the session
 * not yet bound to it, and its own register binds it (standing.ts replayStanding).
 */
export const movesSettled = (): Promise<void> =>
  inMove.getStore() ? Promise.resolve() : Q.chain.then(() => undefined);
