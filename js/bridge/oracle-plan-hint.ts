// The plan hint beside an oracle call, form of version 1 (graph @nks/nks-dev, node #15813): numbers
// alone, bound to the triple as it leaves. A part is one line of what; the bridge counts its
// interval itself and takes only line indexes from the harness, so none of the harness's words can
// travel. Any fault drops the hint whole: a call without it runs the same.
import { PLAN_VERSION, type PlanLimits } from "./oracle-plan-support.ts";

export interface Triple {
  what: string;
  why: string;
  provenance: string;
}

interface PlanPart {
  /** UTF-16 interval [start, end) of the line in what, its closing LF inside. */
  start: number;
  end: number;
  /** The line of why. */
  goal: number;
  /** The line of provenance. */
  basis: number;
  /** Lines of what. */
  depends_on: number[];
  directions: number[];
}
export interface PlanHint {
  version: typeof PLAN_VERSION;
  triple_lengths: number[];
  triple_fnv1a: number;
  parts: PlanPart[];
}
export type TripleLines = Record<keyof Triple, string[]>;

const MIN_PARTS = 2;
const MAX_PARTS = 12;

const trimmed = (t: Triple): string[] => [t.what.trim(), t.why.trim(), t.provenance.trim()];

/**
 * The triple by lines, when version 1 can split it: 2 to 12 lines of what, and in no field an empty
 * line — the form does not say whether one is counted, and the bridge does not guess. Else null.
 */
export function planLines(t: Triple): TripleLines | null {
  const [what, why, provenance] = trimmed(t).map((field) => field.split("\n"));
  if (what.length < MIN_PARTS || what.length > MAX_PARTS) return null;
  if ([...what, ...why, ...provenance].some((line) => !line.trim())) return null;
  return { what, why, provenance };
}

/** FNV-1a, 32 bits, over the UTF-16 code units of the trimmed triple's JSON array. */
function tripleSum(fields: string[]): number {
  const text = JSON.stringify(fields);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

class Fault extends Error {}

const inside = (i: unknown, lines: number): i is number =>
  typeof i === "number" && Number.isInteger(i) && i >= 0 && i < lines;

/** Indexes into a field of `lines` lines, each once; `min` — how many there must be. */
function indexes(v: unknown, lines: number, min = 0): number[] {
  if (!Array.isArray(v)) throw new Fault();
  const out = [...new Set(v as unknown[])];
  if (out.length < min || !out.every((i) => inside(i, lines))) throw new Fault();
  return out as number[];
}

/** One index into a field of `lines` lines; the home drops a hint with -1 here (graph @nks/nks-dev, #15813). */
function index(v: unknown, lines: number): number {
  if (!inside(v, lines)) throw new Fault();
  return v as number;
}

/** Whether every part can be settled after those it depends on. */
function settles(parts: PlanPart[]): boolean {
  const done = new Set<number>();
  for (let before = -1; before !== done.size;) {
    before = done.size;
    parts.forEach((p, i) => p.depends_on.every((d) => done.has(d)) && done.add(i));
  }
  return done.size === parts.length;
}

const depthOf = (v: unknown): number =>
  v && typeof v === "object" ? 1 + Math.max(0, ...Object.values(v).map(depthOf)) : 0;

/** Within the gateway's limits, the hint's own object being level 1. */
export const planFits = (hint: PlanHint, limits: PlanLimits): boolean =>
  Buffer.byteLength(JSON.stringify(hint)) <= limits.maxBytes && depthOf(hint) <= limits.maxDepth;

/** The hint for this triple out of the planner's text; null — the text gives none. */
export function planHintOf(text: string, triple: Triple): PlanHint | null {
  const lines = planLines(triple);
  if (!lines) return null;
  try {
    const bare = text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/, "$1");
    const raw = (JSON.parse(bare) as { parts?: unknown } | null)?.parts;
    if (!Array.isArray(raw) || raw.length !== lines.what.length) return null;
    let at = 0;
    const parts = lines.what.map((line, i): PlanPart => {
      const p = (raw[i] ?? {}) as Record<string, unknown>;
      const start = at;
      at += line.length + (i < lines.what.length - 1 ? 1 : 0);
      return {
        start,
        end: at,
        goal: index(p.goal, lines.why.length),
        basis: index(p.basis, lines.provenance.length),
        depends_on: indexes(p.depends_on, lines.what.length),
        directions: indexes(p.directions, lines.what.length, 1),
      };
    });
    if (!settles(parts)) return null;
    const fields = trimmed(triple);
    return {
      version: PLAN_VERSION,
      triple_lengths: fields.map((f) => f.length),
      triple_fnv1a: tripleSum(fields),
      parts,
    };
  } catch {
    return null;
  }
}
