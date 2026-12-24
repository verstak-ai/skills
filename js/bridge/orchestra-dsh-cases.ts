// How a sleeping run of the bridge's own is retired (graph @nks/nks-dev: #5042 — a raised agent is
// retired only by the platform's composition signal, no exceptions; #7493 v9 — a sleep is an
// announced absence the daemon holds; #12963 — a late dormancy end that raised the role only an
// hour later; #5041, #10995 v15): as a live raised agent — the
// orchestrator counts no wakes and judges no "open share". The platform counts the seat's
// composition (cases, its own open lines, unanswered questions to it) on its own wakes of the seat
// and, after it stayed empty across them, writes "to stop" (cause idle_due) on the raised tape;
// then the orchestrator re-reads the tape and orders the seat to stop with composition_empty.
// A live park also permits the fresh empty composition to trigger this order immediately (#14725);
// the server rechecks all obligations under the seat lock. Besides that, an explicit stop or own
// leave ends the sleep; no window, no closed case, no answered ask does. Every word to the seat or
// its role wakes it. The rule is not per harness: it holds for every run whose continuation
// returns to the same session — dsh's `--session-id` and the headless harnesses' own returns
// (orchestra-headless-run.ts) — and its seat is parked while it sleeps (dshpark.ts).
import type { Run } from "./orchestra-runs.ts";

/** The harnesses whose continuation returns to the same session: their sleep is led so. */
const SAME_SESSION = new Set(["dsh", "pi", "claude", "codex", "agy"]);

/** A harness whose sleeping seat the daemon parks (dshparkend.ts). */
export const parkedHarness = (harness: string): boolean => SAME_SESSION.has(harness);

/** The runs retired by the platform's composition signal while they sleep. */
export const caseLed = (r: Run): boolean => !!r.dsh && SAME_SESSION.has(r.harness);
