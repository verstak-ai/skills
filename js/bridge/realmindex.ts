// The graph list the api serves beside the channel (GET /graph/v1/realms; the form of nks-api 0.130,
// orchestra-tact.ts): rN by short_id and a bare slug by slug, both to @owner_handle/slug.
// A direct api call outside MCP resolves the graph names it carries by it.

/** short_id → @owner/slug, slug → every @owner/slug of that slug. */
export interface RealmIndex {
  byShort: Map<number, string>;
  bySlug: Map<string, string[]>;
}

/** The index of the list's items; an item that is no object or lacks slug or owner_handle is skipped. */
export function realmIndexOf(listed: unknown[]): RealmIndex {
  const byShort = new Map<number, string>();
  const bySlug = new Map<string, string[]>();
  for (const it of listed) {
    // A malformed item (null, a string) is skipped like an incomplete one, never thrown on.
    if (!it || typeof it !== "object") continue;
    const x = it as { short_id?: unknown; slug?: unknown; owner_handle?: unknown };
    if (typeof x.slug !== "string" || typeof x.owner_handle !== "string") continue;
    const canon = `@${x.owner_handle}/${x.slug}`;
    if (typeof x.short_id === "number") byShort.set(x.short_id, canon);
    bySlug.set(x.slug, [...(bySlug.get(x.slug) ?? []), canon]);
  }
  return { byShort, bySlug };
}

/** rN by its short_id, a bare slug when one graph alone carries it; otherwise null. */
export function canonIn(index: RealmIndex, name: string): string | null {
  const t = name.trim();
  const n = /^r(\d+)$/i.exec(t);
  if (n) return index.byShort.get(Number(n[1])) ?? null;
  const hits = index.bySlug.get(t) ?? [];
  return hits.length === 1 ? hits[0] : null;
}

/** rN of a graph the list names, by rN or @owner/slug; the letters' case decides only between two
 * graphs that differ by it alone. A bare slug is no name here: whose it is, the caller knows. */
export function shortIn(index: RealmIndex, name: string): string | null {
  const t = name.trim();
  const n = /^r([1-9]\d*)$/i.exec(t);
  if (n) return index.byShort.has(Number(n[1])) ? `r${n[1]}` : null;
  const known = [...index.byShort].filter(([seq]) => Number.isSafeInteger(seq) && seq > 0);
  const alike = known.filter(([, canon]) => canon.toLowerCase() === t.toLowerCase());
  const hit = alike.find(([, canon]) => canon === t) ?? (alike.length === 1 ? alike[0] : null);
  return hit ? `r${hit[0]}` : null;
}

/** As the api reads a name: @owner/slug as is, rN by its short_id, a bare slug — only the own
 * account's graph of that slug (own: the handle without "@"); none, or no own handle — null. */
export function ownCanonIn(index: RealmIndex, name: string, own: string | null): string | null {
  const t = name.trim();
  if (/^@[^/\s]+\/[^/\s]+$/.test(t)) return t;
  if (/^r\d+$/i.test(t)) return canonIn(index, t);
  if (!own) return null;
  const mine = `@${own.replace(/^@/, "")}/${t}`.toLowerCase();
  return (index.bySlug.get(t) ?? []).find((c) => c.toLowerCase() === mine) ?? null;
}
