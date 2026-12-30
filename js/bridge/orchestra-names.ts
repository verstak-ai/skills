// One graph, one name inside the orchestrator (graph @nks/nks-dev, nodes #15405, #15492): the
// boundary, the flag and the person's cards write @owner/slug, while calls, the raised tape,
// orders and the registry's rows name the graph rN. A name is translated once, where it comes in;
// inside only rN is compared, and the full name stays for the person and as the cursor's key on
// disk. A name that was not translated is a named failure of its graph, never an empty queue: its
// launches may lie in the registry under an rN nobody can tell, so such rows are `doubtful` —
// held as they lie, not led under a guess.
import { type Answer, type Init } from "../shared/api/door.ts";
import { listRealms, type Realm, type RealmsPage } from "../shared/api/graph.ts";
import { publicRealm } from "../shared/public-address.ts";
import type { Launchers } from "./orchestra-launcher-types.ts";
import { resolveBoundary, type TactFailure } from "./orchestra-scope.ts";
import { canonIn, type RealmIndex, realmIndexOf, shortIn } from "./realmindex.ts";

const LIMIT = 200;

/** rN of a graph's name in any spelling; null — not known. */
export type ShortName = (name: string) => Promise<string | null>;

export interface BoundaryNames {
  /** The graphs of the boundary as rN. */
  realms: string[];
  /** The names not translated, as the boundary carries them. */
  failed: TactFailure[];
  /** The graph list answered; false — no name could be judged at all. */
  listed: boolean;
  /** @owner/slug of a boundary's rN, for the person and the cursor; another name — itself. */
  full: (realm: string) => string;
  short: ShortName;
  /** A row of this graph may belong to a name that was not translated. */
  doubtful: (realm: string) => boolean;
}

/** Every page of the graph list: a graph past the first page is no unknown one. */
export async function allRealms(
  base: string,
  get: (door: (init: Init) => Promise<Answer<RealmsPage | null>>) => Promise<RealmsPage | null>,
): Promise<RealmsPage | null> {
  const items: Realm[] = [];
  const seen = new Set<string>();
  for (let cursor: string | null = null; ;) {
    const at: string | null = cursor;
    const page = await get((i) => listRealms(base, { limit: LIMIT, cursor: at }, i));
    if (!page) return null;
    items.push(...page.items);
    if (!page.cursor) return { items, cursor: null };
    if (seen.has(page.cursor)) throw new Error("pagination_stalled");
    seen.add(page.cursor);
    cursor = page.cursor;
  }
}

/** As shortIn; also a bare slug one graph alone carries. */
const shortOf = (index: RealmIndex, name: string): string | null =>
  shortIn(index, name) ?? shortIn(index, canonIn(index, name) ?? "");

/** One translator of names over a list read once, on the first need; a list not read translates
 * nothing. */
export function shortNames(list: () => Promise<RealmsPage | null>): ShortName {
  let index: Promise<RealmIndex | null> | undefined;
  return async (name) => {
    index ??= list().then(
      (page) => (page ? realmIndexOf(page.items) : null),
      () => null,
    );
    const got = await index;
    return got && shortOf(got, name);
  };
}

/** The boundary under public addresses, by one reading of the graph list. */
export async function boundaryNames(
  realms: string[],
  list: () => Promise<RealmsPage | null>,
  own: () => Promise<string | null>,
): Promise<BoundaryNames> {
  let page: Promise<RealmsPage | null> | undefined;
  const once = (): Promise<RealmsPage | null> => (page ??= list());
  const scope = await resolveBoundary(realms, once, own);
  let index: RealmIndex | null = null;
  let why = "realm_list_invalid";
  if (scope.realms.length || scope.failed.length)
    try {
      const got = await once();
      if (got) index = realmIndexOf(got.items);
    } catch (e) {
      why = `realm_list_${(e as Error).message}`;
    }
  const failed = [...scope.failed];
  const names = new Map<string, string>();
  for (const name of scope.realms) {
    const short = index && shortIn(index, name);
    if (short) names.set(short, name);
    else failed.push({ realm: name, code: index ? "realm_unknown" : why });
  }
  const lost = new Set(failed.map((f) => f.realm));
  // A bare name not told to be the own account's graph may be any graph of that slug.
  const bare = [...lost].filter((n) => !n.startsWith("@") && !/^r\d+$/i.test(n));
  return {
    realms: [...names.keys()],
    failed,
    listed: !!index || !failed.length,
    full: (realm) => names.get(realm) ?? realm,
    short: async (name) => index && shortOf(index, name),
    doubtful: (realm) => {
      if (!lost.size || names.has(realm)) return false;
      if (!index || lost.has(realm)) return true;
      if (!publicRealm(realm)) return false;
      const canon = canonIn(index, realm);
      return !canon || bare.some((slug) => canon.endsWith(`/${slug}`));
    },
  };
}

/** The homes of the person's descriptions, written `@owner/slug#role`, under rN as the calls and
 * the rows ask for them (homeOf). A home of a graph the list does not name stays as written and
 * answers no call, as before. */
export async function publicHomes(ls: Launchers, short: ShortName): Promise<Launchers> {
  for (const own of ls.own.values()) {
    if (!own.homes) continue;
    const homes: Record<string, string> = {};
    for (const [role, path] of Object.entries(own.homes)) {
      const at = role.lastIndexOf("#");
      const realm = await short(role.slice(0, at));
      homes[realm ? `${realm}${role.slice(at)}` : role] = path;
    }
    own.homes = homes;
  }
  return ls;
}
