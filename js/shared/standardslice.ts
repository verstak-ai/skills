// Shared coding and engineering standards from the working graph's `kind:standards` holon
// (graph @nks/nks-dev, nodes #12880, #12887): read on stand above personal mind rules and
// below the repository's own explicit rules. Silent when the graph holds no standards holon.
import { MIND_ROW, STANDARDS_SLICE, tool } from "../delivery/index.ts";
import { ACTIVE_MODES } from "./holonslice.ts";
import { words } from "./lang.ts";
import type { MindCall } from "./mindslice.ts";
import { scoped } from "./scope.ts";
import { withBodies } from "./slicebodies.ts";

const LIMIT = 50;
const NODE_ROW = /^\s+(?!↳)\S.* \(#\d+, /;
const HOLON_ROW = /\(#(\d+), holon, ([^)]+)\)/;
// Inactive modes: refuted (Bd), past/construct/lost (At/Vk/Ns), deprecated/released (Vi/Vs).
const INACTIVE =
  /\b(?:Bd\/[A-Z][a-z]\/[A-Z][a-z]|[A-Z][a-z]\/(?:At|Vk|Ns)\/[A-Z][a-z]|[A-Z][a-z]\/[A-Z][a-z]\/(?:Vi|Vs))\b/;

/** Whether a search answer carries at least one active standard row (#13152). */
export function hasActiveStandardsRows(text: string): boolean {
  return text.split("\n").some((l) => {
    const [, name, seq, head] = MIND_ROW.exec(l) ?? [];
    return Boolean(name && seq && !INACTIVE.test(head ?? ""));
  });
}

const fragment = (tail: string): string => {
  const t = tail.trimStart();
  if (t.startsWith("\u2014 ")) return t.slice(2);
  const at = t.indexOf(" \u2014 ");
  return at < 0 ? "" : t.slice(at + 3);
};

type Entry = { block: string | null; expires: number };
const C = scoped(() => ({
  byRealm: new Map<string, Entry>(),
  byBridge: new WeakMap<object, Map<string, Entry>>(),
}));

export function forgetStandardsCache(cacheKey?: object): void {
  if (cacheKey) C.byBridge.delete(cacheKey);
  else C.byRealm.clear();
}

export async function standardsSlice(
  call: MindCall,
  realm: string,
  options: { narrow?: boolean; cacheKey?: object } = {},
): Promise<string | null> {
  const target = realm.trim();
  if (!target) return null;
  let store = C.byRealm;
  if (options.cacheKey) {
    let m = C.byBridge.get(options.cacheKey);
    if (!m) {
      m = new Map<string, Entry>();
      C.byBridge.set(options.cacheKey, m);
    }
    store = m;
  }
  const cacheKey = `${target}\n${options.narrow ? "narrow" : "wide"}`;
  const cached = store.get(cacheKey);
  if (cached && Date.now() < cached.expires) return cached.block;
  try {
    const holons = await call(tool("search"), {
      realm: target,
      q: "",
      node_type: "holon",
      attrs_filter: "kind:standards",
      ...ACTIVE_MODES,
      limit: 10,
    });
    if (holons.isError) return null;
    let holonSeq: string | null = null;
    for (const line of holons.text.split("\n")) {
      const m = HOLON_ROW.exec(line);
      if (m?.[1] && !INACTIVE.test(m[2] ?? "")) {
        holonSeq = m[1];
        break;
      }
    }
    if (!holonSeq) {
      store.set(cacheKey, { block: null, expires: Date.now() + 10 * 60_000 });
      return null;
    }
    const rules = await call(tool("search"), {
      realm: target,
      q: "",
      node_type: "phenomenon",
      context_holon: `#${holonSeq}`,
      ...ACTIVE_MODES,
      limit: LIMIT,
      include_description: true,
    });
    if (rules.isError) return null;
    const listed = rules.text.split("\n").filter((l) => NODE_ROW.test(l)).length;
    const rows = rules.text.split("\n").flatMap((l) => {
      const [, name, seq, head, tail] = MIND_ROW.exec(l) ?? [];
      if (!name || !seq || INACTIVE.test(head ?? "")) return [];
      const line = tail ? fragment(tail) : "";
      return [`  ${name} (#${seq})${line ? ` \u2014 ${line}` : ""}`];
    });
    const W = words(STANDARDS_SLICE);
    const whole = !rows.length ? { rows, complete: true } : await withBodies(call, target, rows);
    const block = rows.length
      ? [
          W.head(target, holonSeq, rows.length),
          ...whole.rows,
          W.foot(target, holonSeq, listed >= LIMIT, LIMIT, options.narrow),
        ].join("\n")
      : null;
    // A body refused leaves the block uncached (#13631): the next stand reads it again.
    if (whole.complete) store.set(cacheKey, { block, expires: Date.now() + 10 * 60_000 });
    return block;
  } catch {
    return null;
  }
}
