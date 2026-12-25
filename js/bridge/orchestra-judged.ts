// The calls this machine has judged and did not raise (graph @nks/nks-dev, node #14681): not its
// own — by the role's kind, the choice of a description, the default's measure, or named to
// another machine — or its own fault: no fitting checkout, no bb, no Orca. Such a call may hang in
// the queue for days; for its sake alone the timer's tact reads mind once per window, so that a
// mended description or machine still reaches it — by up to a window late, which status says; a
// person's `step` judges at once. What passes by itself is no judgement: a wait for a slot or for
// a launch of unclear outcome, an unread role, a refusal the case has not taken yet. The daemon's
// memory alone: every raising tact judges all hanging calls anew.
import { envName, ORCHESTRA } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { limitedUntil, RATE_LIMIT } from "../shared/provider-limit.ts";
import { inheritCall, platformCall } from "./orchestra-inherit.ts";
import { refusable } from "./orchestra-refuse.ts";
import { type Run, runKey } from "./orchestra-runs.ts";

type Row = Record<string, unknown>;
type Runs = Record<string, Run>;

export const REREAD_MS = Number(process.env[envName("ORCHESTRA_REREAD_MS")]) || 10 * 60_000;

/** Refusals that stand only until something answers; a transient read's codes are not
 * refusable at all (orchestra-refuse.ts, #14872). */
const PASSING = new Set(["launch_unclear"]);

interface Verdict {
  form: string;
  /** null — passed by in silence. */
  code: string | null;
  hint?: string;
  limitedModel?: string;
}
interface Page {
  at: number;
  /** By the call's key: the row as it was judged, and its code. */
  calls: Map<string, Verdict>;
}
const pages = new Map<string, Page>();

const keyOf = (row: Row): string => runKey(String(row.realm), String(row.room), Number(row.invite));

/** What the judgement rests on: the call itself, and for the platform's call our own runs. Our
 * refusal of it is no change of the call. */
function formOf(row: Row, runs: Runs): string {
  const { refusals: _refusals, ...call } = row;
  const heir = platformCall(row) ? inheritCall(row, runs) : null;
  return JSON.stringify([call, heir && ("code" in heir ? heir.code : heir.row.launcher)]);
}

/** A raising tact begins: what it judges takes the place of what was judged before. `told` — the
 * case holds this refusal. */
export function judging(
  authDir: string,
  runs: Runs,
  told: (row: Row, code: string) => boolean,
): (row: Row, code: string, silent: boolean, hint?: string, limitedModel?: string) => void {
  const calls: Page["calls"] = new Map();
  pages.set(authDir, { at: Date.now(), calls });
  return (row, code, silent, hint, limitedModel) => {
    if (PASSING.has(code)) return;
    if (code.endsWith("_elsewhere") || (refusable(code) && (silent || told(row, code))))
      calls.set(keyOf(row), {
        form: formOf(row, runs),
        code: silent ? null : code,
        hint,
        limitedModel,
      });
  };
}

const verdict = (authDir: string, row: Row, runs: Runs): Verdict | undefined => {
  const known = pages.get(authDir)?.calls.get(keyOf(row));
  return known?.form === formOf(row, runs) ? known : undefined;
};

/** Whether these calls ask for the descriptions: one is new, or the window of the judged is over. */
export const unjudged = (authDir: string, calls: Row[], runs: Runs, now = Date.now()): boolean =>
  calls.some((row) => {
    const v = verdict(authDir, row, runs);
    return !v || (v.code === RATE_LIMIT && !limitedUntil(authDir, "opencode", v.limitedModel));
  }) ||
  (calls.length > 0 && now - (pages.get(authDir)?.at ?? 0) >= REREAD_MS);

/** Mind did not answer: for the judged calls it is asked again a window later, not at every tact. */
export function rereadLater(authDir: string): void {
  const page = pages.get(authDir);
  if (page) page.at = Date.now();
}

/** The person changed what the calls were judged by: the next tact judges them all anew. */
export const forgetJudged = (authDir: string): void => void pages.delete(authDir);

/** The judged calls' rows in a tact that read nothing: said as they were, for status. */
export const judgedRows = (authDir: string, calls: Row[], runs: Runs): string[] =>
  calls.flatMap((row) => {
    const { code, hint } = verdict(authDir, row, runs) ?? {};
    if (!code) return [];
    const w = words(ORCHESTRA);
    const why = refusable(code) ? w.caseRefusedAlready(code) : code;
    const line = hint ? `${why} — ${hint}` : why;
    return [w.leadRow(String(row.realm), String(row.room), Number(row.invite), line)];
  });
