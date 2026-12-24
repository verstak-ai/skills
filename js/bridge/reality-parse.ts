// Body-safe parser for `look` tool replies used by `reality-gate.ts` (graph @nks/nks-dev,
// nodes #12886, #12889). Strips every `⟦...⟧` verbatim body fence (1 or more brackets) so prose
// inside node descriptions or role motivations can never spoof arrow targets or `slice: reality`,
// and extracts only versioned `(#N) [vM]` arrow targets so `(#K)` citations in `sense` prose are ignored.

export interface ParsedLook {
  seq?: string;
  isReality: boolean;
  /** The node's own `slice` and `stage`, as its card prints them. */
  attrs: { slice?: string; stage?: string };
  actors: string[];
  holons: string[];
  phenomena: string[];
  stewards: string[];
}

const BODY_OPEN_RE = /^⟦+\s*$/m;
const HEADER_SEQ_RE = /\(#(\d+),\s*[^,]+,\s*v\d+\)/;
const VERSIONED_TARGET_RE = /\(#(\d+)\)\s*\[v\d+\]/g;

/** Strip all verbatim `⟦...⟧` blocks while keeping header, arrows, and attributes below `⟧`. */
export function withoutBody(text: string): string {
  let cur = text;
  for (let guard = 0; guard < 8; guard++) {
    const open = BODY_OPEN_RE.exec(cur);
    if (!open) break;
    const count = open[0].trim().length;
    const head = cur.slice(0, open.index);
    const afterOpen = cur.slice(open.index + open[0].length);
    const closeRe = new RegExp(`^${"⟧".repeat(count)}\\s*$`, "m");
    const close = closeRe.exec(afterOpen);
    const tail = close ? afterOpen.slice(close.index + close[0].length) : "";
    cur = `${head}\n${tail}`;
  }
  return cur;
}

/** Collect versioned `(#N) [vM]` target seq ids under single-line or multi-line arrow sections. */
function collectSectionIds(lines: string[], headerRe: RegExp): string[] {
  const out = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const m = headerRe.exec(line);
    if (!m) continue;
    const baseIndent = (/^\s*/.exec(line)?.[0] ?? "").length;
    const afterColon = line.slice(m.index + m[0].length);
    for (const hit of afterColon.matchAll(VERSIONED_TARGET_RE)) if (hit[1]) out.add(hit[1]);
    while (i + 1 < lines.length) {
      const next = lines[i + 1] ?? "";
      if (!next.trim()) break;
      const nextIndent = (/^\s*/.exec(next)?.[0] ?? "").length;
      if (nextIndent <= baseIndent) break;
      if (/^\s*(?:[→←]|[a-z_]+\s*:)/.test(next) && !/^\s*[↳▸]/.test(next)) break;
      for (const hit of next.matchAll(VERSIONED_TARGET_RE)) if (hit[1]) out.add(hit[1]);
      i++;
    }
  }
  return [...out];
}

export function parseLookCard(text: string): ParsedLook {
  const safe = withoutBody(text);
  const lines = safe.split(/\r?\n/);
  const seq = HEADER_SEQ_RE.exec(lines[0] ?? "")?.[1];
  // The ways of verification carry `slice: agents` with `stage: verify` (#14574), or the former `slice: reality`.
  const attr = (key: "slice" | "stage"): string | undefined =>
    new RegExp(`^\\s*${key}:\\s*(\\S.*?)\\s*$`, "m").exec(safe)?.[1];
  const attrs = {
    ...(attr("slice") ? { slice: attr("slice") } : {}),
    ...(attr("stage") ? { stage: attr("stage") } : {}),
  };
  const isReality =
    attrs.slice === "reality" || (attrs.slice === "agents" && attrs.stage === "verify");
  const stewards = collectSectionIds(lines, /^\s*→\s*steward\s*:/);
  const actors = collectSectionIds(lines, /^\s*(?:→\s*)?actor\s*:/);
  const contextHolons = collectSectionIds(lines, /^\s*→\s*context\s*:/);
  const phenomena = [
    ...collectSectionIds(lines, /^\s*(?:→\s*)?ahara\s*:/),
    ...collectSectionIds(lines, /^\s*(?:→\s*)?utpatti\s*:/),
    ...collectSectionIds(lines, /^\s*(?:→\s*)?upadhi\s*:/),
  ];
  const holons = new Set<string>(contextHolons);
  for (const line of lines) {
    if (/^\s*Breadcrumb\s*:/.test(line)) {
      for (const hit of line.matchAll(/\(#(\d+)\)/g)) if (hit[1]) holons.add(hit[1]);
    }
  }
  return {
    ...(seq ? { seq } : {}),
    isReality,
    attrs,
    actors,
    holons: [...holons],
    phenomena: [...new Set(phenomena)],
    stewards,
  };
}

export const isCompanionLookCard = (text: string): boolean =>
  /^\s*slice:\s*companion\s*$/im.test(withoutBody(text));
