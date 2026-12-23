// A bb launch that failed after its call was taken (graph @nks/nks-dev, #13826): the queue no
// longer hands the call out, so the row itself is what a later tact launches again. A failed
// `bb thread spawn` may still have made its thread (a lost answer): bb's own list is asked first
// (orchestra-bb-threads.ts) — a thread found is adopted, an unread list launches nothing. The
// repeat passes a fresh raise's own gates against the descriptions of this tact: an admission
// withdrawn refuses the row, a full limit waits. After LAUNCH_TRIES failures, or near the api's
// own return of an unseated take as a new call (10 min, #12746), the row is refused too: its tree
// goes, its slot is free, the case is told (refuseTaken). Only a lost answer whose list never
// reads stays in ambiguity, as a spawn timeout does.
import { realpathSync } from "node:fs";

import { ORCHESTRA } from "../delivery/index.ts";
import { devOracleCapabilities } from "../shared/dev-oracle.ts";
import { words } from "../shared/lang.ts";
import { narrowBriefMode } from "../shared/mediator-lifecycle.ts";
import { bbReady, type BbSpec } from "./orchestra-bb.ts";
import { bbGate, type BbSeen } from "./orchestra-bb-gate.ts";
import { LAUNCH_TRIES, launchBb, unlaunchedBb } from "./orchestra-bb-proc.ts";
import { madeThread } from "./orchestra-bb-threads.ts";
import { orchestraAdmitted, readOrchestraFlag } from "./orchestra-flag.ts";
import type { Launcher, Launchers } from "./orchestra-launcher-types.ts";
import { coverRefusal, homeOf } from "./orchestra-raise-gates.ts";
import { refusable } from "./orchestra-refuse.ts";
import { resolveInvite } from "./orchestra-resolve.ts";
import { type Run, writeRuns } from "./orchestra-runs.ts";
import type { Take } from "./orchestra-take.ts";
import { readyTree } from "./orchestra-tree-check.ts";
import { removeUnlaunched } from "./orchestra-tree-drop.ts";
import { sameTreePath, treePath } from "./orchestra-tree-path.ts";

/** No launch past this from the take: the api hands an unseated take out anew after 10 min. */
const TAKE_MS = 8 * 60_000;

/** What a fresh raise is judged by, handed to the repeat (orchestra-lead.ts). */
export interface RelaunchGates {
  ls: Launchers;
  role: (row: Record<string, unknown>) => Promise<string | null>;
  canon: (name: string) => Promise<string | null>;
  take: Take;
  /** The graphs this tact leads: a row of another one only waits for its term. */
  led: readonly string[];
}

/** A row whose launch definitely stands still: `bb` is written before every spawn. */
const waiting = (r: Run): boolean => r.state === "preparing" && !!r.relaunch && !r.bb;

/** Nothing said of the admission: something did not answer this time. It counts as a failure. */
const unanswered = (code: string): boolean =>
  code.endsWith("_unreadable") ||
  ["bb_missing", "bb_unavailable", "bb_host_unknown", "checkout_cover_unresolved"].includes(code);

async function refuseRun(
  authDir: string,
  runs: Record<string, Run>,
  key: string,
  why: string,
): Promise<string> {
  const r = runs[key];
  r.state = "refused";
  r.why = why;
  writeRuns(authDir, runs);
  const kept = await removeUnlaunched(authDir, runs, key);
  if (r.tree) {
    r.tree.state = kept ? "retained" : "removed";
    if (kept) r.tree.why = kept;
  }
  writeRuns(authDir, runs);
  return kept ? `${why}, ${kept}` : why;
}

interface Admitted {
  own: Launcher;
  spec: BbSpec;
  project: string;
}

/** The gates of a fresh raise in its order; what launchBb needs, or the refusal's code. */
async function admit(
  authDir: string,
  runs: Record<string, Run>,
  key: string,
  g: RelaunchGates,
  seen: BbSeen,
): Promise<Admitted | { code: string; hint?: string }> {
  const r = runs[key];
  const roleWhy = await g.role({ ...r });
  if (roleWhy) return { code: roleWhy };
  // A waiting row runs nothing: neither this one nor another stands in its way to the limit.
  const running = Object.fromEntries(Object.entries(runs).filter(([, x]) => !waiting(x)));
  const resolved = resolveInvite({ ...r }, g.ls, running);
  // Moved to another machine's description, the call is still ours by the take: told, not left.
  if ("code" in resolved)
    return resolved.code.endsWith("_elsewhere") ? { code: "launcher_host_moved" } : resolved;
  const { own } = resolved;
  const spec = own.harnesses[r.harness].bb;
  if (!spec) return { code: "harness_not_offered" };
  const gate = await bbGate(own, spec, { ...r }, g.canon, seen);
  if ("code" in gate) return gate;
  const source = treePath(realpathSync.native(gate.worktree));
  if (!r.tree || !sameTreePath(r.tree.source, source)) return { code: "checkout_changed" };
  if (!(await readyTree(authDir, key, r, source))) return { code: "tree_identity_unverified" };
  const home = !!homeOf(own, r.realm, r.karta);
  const uncovered = await coverRefusal(r.worktree, r.realm, r.karta, g.canon, home);
  if (uncovered) return { code: uncovered };
  // Taken again by the same account it is the same take; a call closed, withdrawn or joined since
  // is refused here, and nothing is launched for it.
  const notOurs = await g.take(r.realm, r.room, r.invite);
  if (notOurs) return { code: notOurs };
  return { own, spec, project: gate.project };
}

async function relaunch(
  authDir: string,
  runs: Record<string, Run>,
  key: string,
  past: NonNullable<Run["relaunch"]>,
  g: RelaunchGates,
  seen: BbSeen,
): Promise<string> {
  const r = runs[key];
  // The thread first, by the bb that was asked for it: it exists whatever is admitted now.
  const br = await bbReady(past);
  const made = "code" in br ? br : await madeThread(br.bin, r);
  if ("id" in made && made.id) {
    const at = new Date().toISOString();
    const { provider, project, bin } = past;
    r.bb = { provider, project, ...(bin ? { bin } : {}), thread: made.id, dispatched_at: at };
    r.at = at;
    r.state = "launched";
    delete r.why;
    delete r.relaunch;
    writeRuns(authDir, runs);
    return "launched (bb_thread_found)";
  }
  if ("id" in made) delete past.unsure; // bb's whole list says there is no thread
  writeRuns(authDir, runs);
  const last = r.why && refusable(r.why) ? r.why : "bb_spawn_failed";
  if (past.fails >= LAUNCH_TRIES || Date.now() - Date.parse(past.taken) > TAKE_MS) {
    if (!past.unsure) return refuseRun(authDir, runs, key, last);
    r.state = "ambiguity";
    writeRuns(authDir, runs);
    return `${last}, bb_threads_unreadable`;
  }
  if (!g.led.includes(r.realm)) return "outside_boundary";
  const got = await admit(authDir, runs, key, g, seen);
  if ("own" in got) {
    if ("code" in made) return unlaunchedBb(authDir, runs, key, made.code);
    r.at = new Date().toISOString();
    const narrow = narrowBriefMode(devOracleCapabilities(r.worktree, authDir));
    return launchBb(authDir, runs, key, got.own, got.spec, got.project, narrow);
  }
  if (got.code === "limit_reached") return got.code;
  // A thread that may exist keeps the row until the list is read: no refusal over a live agent.
  if (past.unsure && "code" in made) return unlaunchedBb(authDir, runs, key, made.code);
  if (unanswered(got.code)) return unlaunchedBb(authDir, runs, key, got.code);
  const said = await refuseRun(authDir, runs, key, got.code);
  return got.hint ? `${said} — ${got.hint}` : said;
}

/** The tact's turn of the launches that failed after their take, before any new call. `unread` —
 * the graphs of the boundary this tact could not read: their rows are left as they lie. */
export async function relaunchBb(
  authDir: string,
  runs: Record<string, Run>,
  g: RelaunchGates,
  unread: ReadonlySet<string>,
  gone?: { gone: boolean },
): Promise<string[]> {
  const said: string[] = [];
  const seen: BbSeen = {};
  for (const [key, r] of Object.entries(runs)) {
    if (!waiting(r) || !r.relaunch || unread.has(r.realm)) continue;
    // Switched off while the tact goes: the row waits for the switch or its term.
    if (gone?.gone || !readOrchestraFlag(authDir)?.on || !orchestraAdmitted(authDir)) break;
    const what = await relaunch(authDir, runs, key, r.relaunch, g, seen);
    said.push(words(ORCHESTRA).leadRow(r.realm, r.room, r.invite, what));
  }
  return said;
}
