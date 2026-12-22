// The human's rules into the session's turn (graph @nks/nks-dev, kriya #9817, outcome #9816):
// the delivery reads the slice agents,ways of the account's own graph "mind" — not the model.
// Only the account's fully addressed graph is read; another owner's mind is never a substitute.
// Name and one line per rule, the body by number (#9819); every word carries the mark
// "personal": a rule is cited only in a case it describes, never in briefs, the project's graph
// or commits — the owner's word on #9818; the words themselves live in MIND_SLICE.
import { LANGS, MIND_ROW, MIND_SLICE, STANDARDS_SLICE, tool } from "../delivery/index.ts";
import { words } from "./lang.ts";
import { scoped } from "./scope.ts";
import { withBodies } from "./slicebodies.ts";

/** One tool call on the account's behalf: the answer's text and whether it was a refusal. */
export type MindCall = (
  name: string,
  args: Record<string, unknown>,
) => Promise<{ isError?: boolean; text: string; structured?: unknown }>;

const LIMIT = 100;
/** Any node row of the server's page, a rule or not: the page is full by these, not by parsed rules. */
const NODE_ROW = /^\s+(?!↳)\S.* \(#\d+, /;
const SLICE_ARGS = {
  q: "",
  attrs_filter: "slice:agents,ways",
  limit: LIMIT,
  include_description: true,
};

type Listing = { text: string; structured?: unknown; at?: number };
type Cache = {
  listing: Listing | null;
  handle: string;
  result: boolean | null;
  expires: number;
};
const C = scoped(() => ({
  entries: new WeakMap<object, Cache>(),
  listing: null as Listing | null,
  realms: new Map<string, string>(),
}));

function rememberListedRealms(text: string): void {
  const shorts: [string, string][] = [];
  const slugs = new Map<string, string[]>();
  for (const [, canon, short] of text.matchAll(
    /^\s{4}(@[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\s{2}(r\d+)\s{2}/gm,
  )) {
    shorts.push([short, canon]);
    const slug = canon.replace(/^@[^/]+\//, "");
    slugs.set(slug, [...new Set([...(slugs.get(slug) ?? []), canon])]);
  }
  if (!shorts.length) return;
  C.realms.clear();
  for (const [short, canon] of shorts) C.realms.set(short, canon);
  for (const [slug, cs] of slugs) if (cs.length === 1) C.realms.set(slug, cs[0]);
}

/** Canonical @owner/slug when the personal-slice realm list already named this short id or unique slug. */
export function resolveMindListedRealm(r: string): string {
  const t = r.trim();
  if (!t || t.startsWith("@")) return t;
  return C.realms.get(t) ?? t;
}
const cacheFor = (key: object): Cache => {
  let cache = C.entries.get(key);
  if (!cache) {
    cache = { listing: null, handle: "", result: null, expires: 0 };
    C.entries.set(key, cache);
  }
  return cache;
};

/** Reuse a list already obtained during this stand; never infer ownership from a slug alone. */
export function rememberMindRealmList(text: string, structured?: unknown): void {
  rememberListedRealms(text);
  C.listing = { text, structured, at: Date.now() };
}

/** Extract the account's handle (without "@") from a `whoami` reply, or null if absent. */
export function mindHandle(text: string): string | null {
  return /\bhandle @([A-Za-z0-9_.-]+)/.exec(text)?.[1] ?? null;
}

async function ownMind(
  call: MindCall,
  key: object,
  options: MindSliceOptions,
): Promise<string | null> {
  const cache = cacheFor(key);
  if (!cache.handle && options.handle) cache.handle = options.handle;
  if (!cache.handle) {
    const who = await call(tool("me"), { action: "whoami" });
    if (who.isError) throw new Error(who.text);
    cache.handle = mindHandle(who.text) ?? "";
    if (!cache.handle) throw new Error("account handle unknown");
  }
  const address = `@${cache.handle}/mind`;
  if (cache.result !== null && Date.now() < cache.expires) return cache.result ? address : null;
  cache.listing = C.listing && Date.now() - (C.listing.at ?? 0) < 10_000 ? C.listing : null;
  if (!cache.listing) {
    const listing = options.list
      ? await options.list()
      : await call(tool("realm"), { action: "list" });
    if (!listing) throw new Error("realm list unread");
    if ("isError" in listing && listing.isError) throw new Error(listing.text);
    cache.listing = listing;
  }
  const { text, structured } = cache.listing;
  rememberListedRealms(text);
  C.listing = null;
  cache.listing = null;
  const data = structured as { action?: unknown; realms?: unknown } | undefined;
  let addresses: string[];
  if (data?.action === "list" && Array.isArray(data.realms)) {
    addresses = data.realms.flatMap((r: { ref?: unknown }) =>
      typeof r?.ref === "string" ? [r.ref] : [],
    );
  } else {
    if (!/^\s*[^\n]*\(\d+\).*@owner\/slug/m.test(text)) throw new Error("realm list unknown");
    addresses = [...text.matchAll(/^\s{4}(@[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\s{2}r\d+\s{2}/gm)].map(
      (m) => m[1],
    );
  }
  cache.result = addresses.includes(address);
  cache.expires = Date.now() + (cache.result ? 6 * 60 * 60_000 : 10 * 60_000);
  return cache.result ? address : null;
}

/** The account's own mind graph address, or null when it has none or the check fails (#13150). */
export async function ownMindAddress(call: MindCall): Promise<string | null> {
  try {
    return await ownMind(call, call, {});
  } catch {
    return null;
  }
}

const brief = (s: string): string => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > 120 ? `${t.slice(0, 119)}\u2026` : t || "-";
};

/** A released rule (the volitive mode of the row's head) is no rule, in any wording of its mark. */
const RELEASED = /\b[A-Z][a-z]\/[A-Z][a-z]\/Vs\b/;

/** Whether a search answer carries at least one active personal rule/way row (#13152). */
export function hasActiveMindRows(text: string): boolean {
  return text.split("\n").some((l) => {
    const [, name, , head] = MIND_ROW.exec(l) ?? [];
    return Boolean(name && !RELEASED.test(head ?? ""));
  });
}

/**
 * The description's fragment of a row's tail: the ` · …` segments before it are arrows and marks.
 * A row without them begins its tail with the dash itself — all after it is the description.
 */
const fragment = (tail: string): string => {
  const t = tail.trimStart();
  if (t.startsWith("— ")) return t.slice(2);
  const at = t.indexOf(" — ");
  return at < 0 ? "" : t.slice(at + 3);
};

/** Recovery must retry a failed read; ordinary starts retain the soft diagnostic (#9817). */
export interface MindSliceOptions {
  strict?: boolean;
  cacheKey?: object;
  /** The account's handle known without the settings group (a satellite's seat address). */
  handle?: string;
  /** The graph list without the settings group; null — unread. */
  list?: () => Promise<Listing | null>;
  /** Told when the slice was not read and its refusal is rendered instead. */
  onUnread?: () => void;
  /** A narrow oracle session without raw graph tools: the foot points at the oracle (#13150). */
  narrow?: boolean;
  /** Told how many rules the block lists, when it lists any. */
  onRules?: (n: number) => void;
}

/** The slice as a block of lines; strict recovery propagates failures instead of rendering them. */
export async function mindSlice(call: MindCall, options: MindSliceOptions = {}): Promise<string> {
  const W = words(MIND_SLICE);
  const unread = (text: string): string => {
    if (options.strict) throw new Error(brief(text));
    options.onUnread?.();
    return W.unread(brief(text));
  };
  try {
    const realm = await ownMind(call, options.cacheKey ?? call, options);
    if (!realm) return W.absent();
    const got = await call(tool("search"), { ...SLICE_ARGS, realm });
    if (got.isError) return unread(got.text);
    // A rule's line: its name, number and the description's fragment — the badges stay in the graph.
    // The arrow count and marks of the row's tail are not the fragment; a released rule is skipped.
    const listed = got.text.split("\n").filter((l) => NODE_ROW.test(l)).length;
    const rows = got.text.split("\n").flatMap((l) => {
      const [, name, seq, head, tail] = MIND_ROW.exec(l) ?? [];
      if (!name || RELEASED.test(head)) return [];
      const line = tail ? fragment(tail) : "";
      return [`  ${name} (#${seq})${line ? ` — ${line}` : ""}`];
    });
    const foot = (cut: boolean) => W.foot(cut, LIMIT, options.narrow);
    if (!rows.length) return listed >= LIMIT ? `${W.empty()}\n${foot(true)}` : W.empty();
    options.onRules?.(rows.length);
    // Bodies in the narrow profile too: the delivery reads by its own full-capability calls.
    const whole = (await withBodies(call, realm, rows)).rows;
    return [W.head(rows.length), ...whole, foot(listed >= LIMIT)].join("\n");
  } catch (e) {
    if (options.strict) throw e;
    return unread((e as Error).message);
  }
}

/** The slice block(s) a stand answer carries — from the first slice mark to the end; none — null. */
export function sliceIn(text: string): string | null {
  let best = -1;
  for (const lang of LANGS) {
    for (const mark of [STANDARDS_SLICE[lang].mark(), MIND_SLICE[lang].mark()]) {
      if (text.startsWith(mark)) return text;
      const at = text.indexOf(`\n${mark}`);
      if (at >= 0 && (best < 0 || at < best)) best = at;
    }
  }
  return best >= 0 ? text.slice(best + 1) : null;
}
