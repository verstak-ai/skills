// The tact's boundary in full addresses (graph @nks/nks-dev, nodes #8200, #8202): every name
// not yet @owner/slug resolves by the realm list the api serves beside the channel (GET /realms)
// as the api reads it — rN by its short_id, a bare slug only to the own account's graph of that
// slug (#8200), never to another owner's graph that shares it. A name that does not resolve is
// that graph's failure alone: it is named, and the rest of the boundary is led as usual.
import { ownCanonIn, realmIndexOf } from "./realmindex.ts";

const CANON = /^@[^/\s]+\/[^/\s]+$/;

/** One graph the tact did not read: its name as the boundary carried it and why. */
export interface TactFailure {
  realm: string;
  code: string;
}

const itemsOf = (v: unknown): unknown[] | null => {
  if (Array.isArray(v)) return v;
  const items = (v as { items?: unknown })?.items;
  return Array.isArray(items) ? items : null;
};

/** The boundary's full addresses and the names that did not resolve, each with its code. */
export async function resolveBoundary(
  realms: string[],
  list: () => Promise<unknown>,
  own: () => Promise<string | null>,
): Promise<{ realms: string[]; failed: TactFailure[] }> {
  const named = [...new Set(realms.map((r) => r.trim()).filter(Boolean))];
  const loose = named.filter((r) => !CANON.test(r));
  const out = named.filter((r) => CANON.test(r));
  if (!loose.length) return { realms: out, failed: [] };
  const all = (code: string) => ({ realms: out, failed: loose.map((realm) => ({ realm, code })) });
  let listed: unknown[] | null;
  try {
    listed = itemsOf(await list());
  } catch (e) {
    return all(`realm_list_${(e as Error).message}`);
  }
  if (!listed) return all("realm_list_invalid");
  const index = realmIndexOf(listed);
  const bare = loose.some((r) => !/^r\d+$/i.test(r));
  const handle = bare ? await own() : null;
  const failed: TactFailure[] = [];
  for (const r of loose) {
    const canon = ownCanonIn(index, r, handle);
    if (canon) out.push(canon);
    else
      failed.push({
        realm: r,
        code: /^r\d+$/i.test(r) ? "realm_unknown" : handle ? "no_own_graph" : "own_handle_unknown",
      });
  }
  return { realms: [...new Set(out)], failed };
}
