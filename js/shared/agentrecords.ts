// A record for agents read off its node's card (graph @nks/nks-dev, nodes #14574, #14597): the mark
// slice/stage, the number with its version, the body uncut — and the pick of a stage. The former
// marks read as the same pair until the nodes are marked anew.
import {
  AGENTS_SLICE,
  FORMER_AGENTS_SLICES,
  FORMER_VERIFY_SLICE,
  type Stage,
  STAGES,
} from "../delivery/stages.ts";

/** Where the record was found: the standards holon's principles are for agents without a mark. */
export type RecordSource = "holon" | "standards" | "mind";

export interface AgentRecord {
  realm: string;
  seq: string;
  version: number;
  type: string;
  name: string;
  body: string;
  /** null — for the whole work. */
  stage: Stage | null;
}

const HEAD = /^\s*(\S.*?) \(#(\d+), ([a-z]+), v(\d+)\)\s*$/;
const ATTR = /^\s+(slice|stage): (\S+)\s*$/;

const stageOf = (word: string | undefined): Stage | null =>
  (STAGES as readonly string[]).includes(word ?? "") ? (word as Stage) : null;

/**
 * The record on a card; a node not meant for agents — null; a refusal or a card cut short —
 * undefined: it is to be read again, not remembered as no rule.
 */
export function recordOf(
  card: string,
  realm: string,
  source: RecordSource,
): AgentRecord | null | undefined {
  const lines = card.split("\n");
  const head = HEAD.exec(lines.find((l) => l.trim()) ?? "");
  const open = lines.findIndex((l) => /^⟦+$/.test(l));
  if (!head) return undefined;
  const close = open < 0 ? "" : "⟧".repeat(lines[open].length);
  const end = open < 0 ? -1 : lines.findIndex((l, i) => i > open && l === close);
  if (open >= 0 && end < 0) return undefined;
  // Attributes stand after the body: a line of the body that looks like one is not read.
  const attrs: Record<string, string> = {};
  for (const l of lines.slice(end + 1)) {
    const m = ATTR.exec(l);
    if (m) attrs[m[1]] ??= m[2];
  }
  const verify = attrs.slice === FORMER_VERIFY_SLICE;
  const marked =
    verify || attrs.slice === AGENTS_SLICE || FORMER_AGENTS_SLICES.includes(attrs.slice ?? "");
  // The search named it by its mark: a card without one ended before its attributes. A principle of
  // the standards holon needs no mark, only its body.
  if (attrs.slice === undefined && (source !== "standards" || open < 0)) return undefined;
  if (!marked && attrs.slice !== undefined) return null;
  return {
    realm,
    seq: head[2],
    version: Number(head[4]),
    type: head[3],
    name: head[1],
    body: open < 0 ? "" : lines.slice(open + 1, end).join("\n"),
    stage: verify ? "verify" : stageOf(attrs.stage),
  };
}

/**
 * The records of a stage. The start also takes those without a stage and those of a stage this
 * harness cannot tell; verify is read by the verifier in its own moment, never laid into a turn.
 */
export function pickFor(
  records: readonly AgentRecord[],
  stage: Stage,
  can: ReadonlySet<Stage>,
): AgentRecord[] {
  return records.filter((r) => {
    if (r.stage === "verify") return false;
    if (stage !== "start") return r.stage === stage;
    return r.stage === null || r.stage === "start" || !can.has(r.stage);
  });
}

/**
 * The phenomena a kriya's card says it consumes and produces: by them it lies in a holon. One it
 * only applies gives no breadth — a way of one repository citing a shared rule is not shared (#14630).
 */
export function touchedOf(card: string): string[] {
  const out: string[] = [];
  let side = false;
  for (const line of card.split("\n")) {
    if (/^⟦+$/.test(line)) break;
    // A side of the flow: four spaces and its key; its rows are set deeper, a new section — less.
    if (/^ {4}\S/.test(line)) side = /^ {4}(?:ahara|utpatti):/.test(line);
    else if (/^ {0,3}\S/.test(line)) side = false;
    if (side) for (const m of line.matchAll(/\(#(\d+)\) \[v\d+\]/g)) out.push(m[1]);
  }
  return out;
}
