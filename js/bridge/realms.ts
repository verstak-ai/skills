// One graph, one name (graph @nks/nks-dev, node #5838). A graph is written as
// @owner/slug, a short id rN or a bare slug; only the canonical @owner/slug is
// compared, and an unresolved name is itself, never "the same graph" (else r5 and a
// foreign slug would merge into one seat). The short id is learnt from hello first
// (standings[].realm is always @owner/slug, places.ts); the graph list is the fallback
// when matching is needed before hello.

import { REALMS } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { scoped } from "../shared/scope.ts";

// Per session (shared/scope.ts): daemon sessions may have different servers and accounts.
const aliases = scoped(() => new Map<string, string>()); // rN or slug → @owner/slug
const shorts = scoped(() => new Map<string, string>()); // @owner/slug → rN
const R = scoped(() => ({ listing: null as Promise<boolean> | null })); // one list read in flight for all waiters

const CANON_RE = /@[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+/;
const CANON_EXACT_RE = /^@[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const SHORT_RE = /^r[1-9]\d*$/;
const trimmed = (r: unknown): string => String(r ?? "").trim();

export const isCanonRealm = (r: unknown): boolean => CANON_EXACT_RE.test(trimmed(r));

/** The wire short id rN when known for this graph; otherwise null. */
export function shortRealm(r: unknown): string | null {
  const t = trimmed(r);
  if (!t) return null;
  if (SHORT_RE.test(t)) return t;
  const c = canonRealm(t);
  return c.startsWith("@") ? (shorts.get(c) ?? null) : null;
}

/** The canonical @owner/slug; an unresolved name stays itself (and equals nothing else). */
export function canonRealm(r: unknown): string {
  const t = trimmed(r);
  if (t.startsWith("@")) return t;
  return aliases.get(t) ?? t;
}

export const resolvedRealm = (r: unknown): boolean => canonRealm(r).startsWith("@");

/**
 * Same spelling — same graph; otherwise only canonical forms are compared, and a
 * name not resolved to @owner/slug gives "unknown": the call refuses aloud (#5838).
 */
export function realmRelation(a: unknown, b: unknown): "same" | "other" | "unknown" {
  const x = trimmed(a);
  const y = trimmed(b);
  if (x && x === y) return "same";
  if (!resolvedRealm(x) || !resolvedRealm(y)) return "unknown";
  return canonRealm(x) === canonRealm(y) ? "same" : "other";
}

export const sameRealm = (a: unknown, b: unknown): boolean => realmRelation(a, b) === "same";

/** Surely another graph: both named and resolved to different @owner/slug. */
export const otherRealm = (a: unknown, b: unknown): boolean =>
  !!trimmed(a) && !!trimmed(b) && realmRelation(a, b) === "other";

/** Unknown whether the same graph: the call refuses, it does not guess. */
export const unknownRealm = (a: unknown, b: unknown): boolean =>
  !!trimmed(a) && !!trimmed(b) && realmRelation(a, b) === "unknown";

/** The refusal on an unresolved graph name; held — the bridge's seats in canonical form. */
export const unresolvedWord = (realm: unknown, held: string[]): string =>
  words(REALMS).unresolved(trimmed(realm), held.join(", "));

/** Remember that this graph name is that @owner/slug (hello, the graph list). */
export function learnRealm(alias: unknown, canonical: string): void {
  const t = trimmed(alias);
  if (t && !t.startsWith("@") && CANON_RE.test(canonical)) {
    aliases.set(t, canonical);
    if (SHORT_RE.test(t)) shorts.set(canonical, t);
  }
}

/**
 * Parse the realm tool's action="list" text; a graph line is
 * `    @owner/slug  rN  name` (four spaces, two between fields, optional ` · date`).
 * A bare slug is a name too when it is alone in the list.
 */
const LIST_LINE_RE = /^ {4}(@[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+) {2}(r[1-9]\d*)(?: {2}|$)/;
export function learnRealmList(text: string): void {
  const slugs = new Map<string, string[]>();
  for (const line of text.split("\n")) {
    const m = LIST_LINE_RE.exec(line);
    if (!m) continue;
    const [, c, short] = m;
    learnRealm(short, c);
    const slug = c.replace(/^@[^/]+\//, "");
    slugs.set(slug, [...new Set([...(slugs.get(slug) ?? []), c])]);
  }
  for (const [slug, cs] of slugs) if (cs.length === 1) learnRealm(slug, cs[0]);
}

/**
 * The graph a direct api call carries — path, query, X-NKS-Realm (case №1571 [82]–[89]): the
 * api reads @owner/slug, a UUID and the numeric short id, not rN. A known rN goes as its
 * @owner/slug, an unknown one as its number; MCP tools are the server's to translate.
 */
export function apiRealm(r: unknown): string {
  const c = canonRealm(r);
  return c.startsWith("@") ? c : (/^r(\d+)$/i.exec(c)?.[1] ?? c);
}

/** The caller's own personal graph: the one bare name that stays bare (#8677). */
export const OWN_REALM = "mind";

/**
 * The graph name a seat goes to the server with (graph @nks/nks-dev, decision #8200,
 * inquiry #8677): a bare name without an owner reaches only the caller's own graph, so rN
 * and a bare slug go as @owner/slug from the graph list. "mind" goes as is; a name the
 * list does not resolve goes as given — the server refuses it aloud, the bridge does not guess.
 */
export async function canonicalRealm(
  r: unknown,
  list: () => Promise<string | null>,
): Promise<string> {
  const t = trimmed(r);
  if (!t || t.startsWith("@") || t === OWN_REALM) return t;
  await resolveRealms([t], list);
  return canonRealm(t);
}

function fetchRealmList(list: () => Promise<string | null>): Promise<boolean> {
  R.listing ??= list()
    .then(
      (text) => {
        if (text) learnRealmList(text);
        return !!text;
      },
      () => false,
    )
    .finally(() => {
      R.listing = null;
    });
  return R.listing;
}

/** Resolve a canonical @owner/slug to its wire rN via the graph list when not yet cached. */
export async function resolveShortRealm(
  r: unknown,
  list: () => Promise<string | null>,
): Promise<string | null> {
  const t = trimmed(r);
  if (!t || t === OWN_REALM) return null;
  const known = shortRealm(t);
  if (known) return known;
  await fetchRealmList(list);
  return shortRealm(t);
}

/**
 * Resolve graph names: any unresolved one re-reads the graph list (the graph may
 * have appeared since), so a negative answer is not kept. `list` calls the realm list.
 * true — nothing to ask, or the list answered: a name still unresolved is not in it;
 * false — the list was refused or did not answer.
 */
export async function resolveRealms(
  names: unknown[],
  list: () => Promise<string | null>,
): Promise<boolean> {
  const open = names.map(trimmed).filter((t) => t && !resolvedRealm(t));
  if (!open.length) return true;
  return fetchRealmList(list);
}
