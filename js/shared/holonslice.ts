// The repository holon's own rules and acceptance into the session (graph @nks/nks-dev,
// nodes #13631, #12886, #14505): the holon of the folder's binding says its working rules
// (grundsatz phenomena marked slice:agents; its product principles and ADRs stay out) and its
// active slice:reality kriyas — the ways its work is accepted.
// The holon with its sub-holons: a repository's rules and checks often live in its parts.
import { HOLON_SLICE, MIND_ROW, tool } from "../delivery/index.ts";
import { words } from "./lang.ts";
import type { MindCall } from "./mindslice.ts";
import { scoped } from "./scope.ts";
import { withBodies } from "./slicebodies.ts";

const LIMIT = 50;
const NODE_ROW = /^\s+(?!↳)\S.* \(#\d+, /;
// Inactive modes: refuted (Bd), past/construct/lost (At/Vk/Ns), deprecated/released (Vi/Vs).
const INACTIVE =
  /\b(?:Bd\/[A-Z][a-z]\/[A-Z][a-z]|[A-Z][a-z]\/(?:At|Vk|Ns)\/[A-Z][a-z]|[A-Z][a-z]\/[A-Z][a-z]\/(?:Vi|Vs))\b/;

const fragment = (tail: string): string => {
  const t = tail.trimStart();
  if (t.startsWith("\u2014 ")) return t.slice(2);
  const at = t.indexOf(" \u2014 ");
  return at < 0 ? "" : t.slice(at + 3);
};

/** The other modes of each axis: the server drops the inactive before it cuts the page (#14515). */
export const ACTIVE_MODES = {
  epistemic_mode: "pratyakshita,anumita,pramanita,kalpita",
  ontic_mode: "vartamana,anagata",
  volitive_mode: "chanda,adhimoksha,upeksha",
};

type Rows = { rows: string[]; cut: boolean };

/** Active rows of a search answer as `  name (#N) — fragment`; a refusal — null. */
async function activeRows(call: MindCall, args: Record<string, unknown>): Promise<Rows | null> {
  const got = await call(tool("search"), {
    q: "",
    limit: LIMIT,
    include_description: true,
    ...ACTIVE_MODES,
    ...args,
  });
  if (got.isError) return null;
  const lines = got.text.split("\n");
  const rows = lines.flatMap((l) => {
    const [, name, seq, head, tail] = MIND_ROW.exec(l) ?? [];
    if (!name || !seq || INACTIVE.test(head ?? "")) return [];
    const line = tail ? fragment(tail) : "";
    return [`  ${name} (#${seq})${line ? ` \u2014 ${line}` : ""}`];
  });
  return { rows, cut: lines.filter((l) => NODE_ROW.test(l)).length >= LIMIT };
}

const C = scoped(() => ({ byKey: new Map<string, { block: string | null; expires: number }>() }));

export function forgetHolonSliceCache(): void {
  C.byKey.clear();
}

const keyOf = (o: { realm: string; holon: string; narrow?: boolean }): string =>
  `${o.realm.trim()}#${o.holon.trim().replace(/^#/, "")}\n${o.narrow ? "narrow" : "wide"}`;

/** The last read of this slice was whole: a half-read one is said again by the next stand. */
export const holonSliceWhole = (o: { realm: string; holon: string; narrow?: boolean }): boolean =>
  C.byKey.has(keyOf(o));

/** The holon's rules and acceptance as one block; nothing active or unread — null. */
export async function holonSlice(
  call: MindCall,
  o: { realm: string; holon: string; narrow?: boolean },
): Promise<string | null> {
  const realm = o.realm.trim();
  const holon = o.holon.trim().replace(/^#/, "");
  if (!realm || !holon) return null;
  const key = keyOf(o);
  const cached = C.byKey.get(key);
  if (cached && Date.now() < cached.expires) return cached.block;
  try {
    const scope = { realm, context_holon: `#${holon}` };
    const principles = { ...scope, node_type: "phenomenon", given_as: "grundsatz" };
    const [rules, checks] = await Promise.all([
      activeRows(call, { ...principles, attrs_filter: "slice:agents" }),
      activeRows(call, { ...scope, node_type: "kriya", attrs_filter: "slice:reality" }),
    ]);
    if (!rules && !checks) return null;
    // No marked rule while principles stand there: said aloud, never replaced by all of them.
    // A thrown read is a refused one here: it must not take the acceptance already read with it.
    const unmarked =
      rules && !rules.rows.length
        ? await activeRows(call, principles).catch(() => null)
        : undefined;
    const W = words(HOLON_SLICE);
    let bodiesRead = unmarked !== null;
    const whole = async (rows: string[]) => {
      const got = await withBodies(call, realm, rows);
      bodiesRead &&= got.complete;
      return got.rows;
    };
    const parts: string[] = [];
    if (rules?.rows.length)
      parts.push(W.rules(realm, holon, rules.rows.length), ...(await whole(rules.rows)));
    if (unmarked?.rows.length) parts.push(W.unmarked(realm, holon));
    if (checks?.rows.length)
      parts.push(W.checks(realm, holon, checks.rows.length), ...(await whole(checks.rows)));
    if (rules?.rows.length || checks?.rows.length)
      parts.push(W.foot(realm, holon, Boolean(rules?.cut || checks?.cut), o.narrow));
    const block = parts.length ? parts.join("\n") : null;
    // A half-read slice (a search half or a body refused) is not cached: the next stand reads again.
    // An expired whole one goes too: it must not vouch for this read (holonSliceWhole).
    if (rules && checks && bodiesRead)
      C.byKey.set(key, { block, expires: Date.now() + 10 * 60_000 });
    else C.byKey.delete(key);
    return block;
  } catch {
    return null;
  }
}
