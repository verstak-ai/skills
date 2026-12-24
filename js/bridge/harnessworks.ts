// Whether the harness session works now, by its own word with the pulse (pulse.ts): a turn, work
// beside it, or a result about to open a turn (graph @nks/nks-dev, node #14753). The daemon keeps a
// bb runtime by it (places.ts seatHolders); never sent on the wire.
import { scoped } from "../shared/scope.ts";

/** Between a background work's end and the turn its result opens. */
const RESULT_MS = 10_000;

const W = scoped(() => ({ turn: false, background: 0, over: 0 }));

/** `state` — the turn's, as told so far; `background` — the word's own count, if it named one. */
export function noteHarnessWork(state: string | undefined, background: unknown): void {
  W.turn = state === "busy";
  if (typeof background !== "number" || !(background >= 0)) return;
  if (W.background && !background) W.over = Date.now();
  W.background = background;
}

export const harnessWorks = (): boolean =>
  W.turn || W.background > 0 || Date.now() - W.over < RESULT_MS;
