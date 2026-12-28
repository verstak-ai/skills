// What the sessions of this bridge were given, and which stages have had their stop (graph
// @nks/nks-dev, nodes #14799, #14817–#14819): the bridge's own session, and beside it every child
// session of the harness that has no bridge of its own, each by a count of its own. A child that
// gets its own bridge takes its count along. What stands before the agent unknown — the count
// starts anew: a rule said twice costs room, a rule not said costs the rule.
import type { Stage } from "../delivery/stages.ts";
import { createGiven } from "../shared/agentgiven.ts";
import { resolveMindListedRealm } from "../shared/mindslice.ts";
import { scoped } from "../shared/scope.ts";
import { holdsStart } from "../shared/stagecan.ts";
import { canonRealm } from "./realms.ts";
import { state } from "./transport.ts";

/** The full address of a graph, as far as this session has linked it. */
export const fullRealm = (r: string): string => resolveMindListedRealm(canonRealm(r) || r);

const newCount = () => ({
  given: createGiven(fullRealm),
  halted: new Set<Stage>(),
  /** Stages with records that wait for the next answer, and the folder they were asked for. */
  waiting: new Map<Stage, string | null>(),
  /** The start was given to this session. */
  started: false,
  /** The stages ahead were named to it from a whole read (#14820). */
  named: false,
});
export type Count = ReturnType<typeof newCount>;

/** Children kept at once: the longest silent go first. */
const KIDS = 128;

export const S = scoped(() => ({
  ...newCount(),
  /** Child sessions of the harness this bridge speaks for, by the harness's id. */
  kids: new Map<string, Count>(),
  /** A narrow session's first oracle answer has asked for the start. */
  oracled: false,
  /** The human's own graph as the start established it; null — the human has none; undefined — not established. */
  mind: undefined as string | null | undefined,
  /** The session's folder as its start named it: a shared OpenCode server's bridge runs in another (#15299). */
  folder: null as string | null,
  /** The harness's own number of the session, by its last call. */
  session: null as string | null,
}));

/** The count of a child session, or the bridge's own session's. */
export function countOf(child?: string | null): Count {
  if (!child) return S;
  const n = S.kids.get(child) ?? newCount();
  S.kids.delete(child);
  S.kids.set(child, n); // the last asked for stands last
  for (const old of S.kids.keys()) if (S.kids.size > KIDS) S.kids.delete(old);
  return n;
}

/**
 * The context was compacted or restored: the count starts anew. The start then rides the next
 * answer by itself — unless the harness's half keeps it before the agent and asks for it.
 */
export function forgetStages(child?: string | null): void {
  if (child) return void S.kids.delete(child);
  S.given.forget();
  S.halted.clear();
  S.waiting.clear();
  if (S.started && !holdsStart(state.initParams)) S.waiting.set("start", null);
  S.started = S.named = false;
}

/** The seat came back to a process that has given this session nothing: what stands before the agent is unknown. */
export function startUnknown(): void {
  if (!S.started && !holdsStart(state.initParams)) S.waiting.set("start", null);
}

/** A child's count on its way to the child's own bridge; this bridge keeps it no more. */
export function handCount(child: string): { given: [string, number][]; started: boolean } {
  const n = S.kids.get(child);
  S.kids.delete(child);
  return { given: n?.given.list() ?? [], started: n?.started ?? false };
}

export function takeCount(handed: { given?: unknown; started?: unknown }): void {
  const rows = Array.isArray(handed.given) ? (handed.given as unknown[]) : [];
  for (const row of rows)
    if (Array.isArray(row) && typeof row[0] === "string" && typeof row[1] === "number")
      S.given.take(row[0], row[1]);
  if (handed.started === true) S.started = S.named = true;
}
