// The human's own graph "mind" and the words that carry its rules (graph @nks/nks-dev, kriya #9817,
// outcome #9816): only the account's fully addressed graph is read; another owner's mind is never a
// substitute. The records themselves are read by agentstore.ts and laid by agentfeed.ts (#14597).
import { AGENT_RECORDS, LANGS, tool } from "../delivery/index.ts";
import { scoped } from "./scope.ts";

/** One tool call on the account's behalf: the answer's text and whether it was a refusal. */
export type MindCall = (
  name: string,
  args: Record<string, unknown>,
) => Promise<{ isError?: boolean; text: string; structured?: unknown }>;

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
export interface OwnMindOptions {
  cacheKey?: object;
  /** The account's handle known without the settings group (a satellite's seat address). */
  handle?: string;
  /** The graph list without the settings group; null — unread. */
  list?: () => Promise<Listing | null>;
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

/** The account's own mind address; it has none — null; not established — throws. */
export async function findOwnMind(
  call: MindCall,
  options: OwnMindOptions = {},
): Promise<string | null> {
  const cache = cacheFor(options.cacheKey ?? call);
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
    return await findOwnMind(call);
  } catch {
    return null;
  }
}

/** The rules block a stand answer closes with — from its first mark to the end; none — null. */
export function sliceIn(text: string): string | null {
  let best = -1;
  for (const lang of LANGS) {
    const mark = AGENT_RECORDS[lang].mark();
    if (text.startsWith(mark)) return text;
    const at = text.indexOf(`\n${mark}`);
    if (at >= 0 && (best < 0 || at < best)) best = at;
  }
  return best >= 0 ? text.slice(best + 1) : null;
}
