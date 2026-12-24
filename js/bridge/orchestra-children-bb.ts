// The bb threads raised out of a lead's thread past a role's call (graph @nks/nks-dev, #14774): no
// run row speaks of them, bb's own tree does (parentThreadId). bb keeps no word of who opened a
// thread, a person or an agent, and nothing else proves it (#14896): the bridge only names them.
import { bbRun } from "./orchestra-bb.ts";

/** One child thread as `bb thread list` gives it. */
export interface BbChild {
  id: string;
  parent: string;
  title: string;
  status: string;
  /** Since when its status stands. */
  since: string;
}

const PAGE = 200;
const PAGES = 10;
const time = (v: unknown): number =>
  typeof v === "number" ? v : typeof v === "string" ? Date.parse(v) : NaN;

function childOf(t: Record<string, unknown>): BbChild | null {
  if (typeof t.id !== "string" || typeof t.parentThreadId !== "string") return null;
  if (t.archivedAt || t.deletedAt) return null;
  const activity = (t.activity ?? {}) as Record<string, unknown>;
  const works = Object.values(activity).some((n) => typeof n === "number" && n > 0);
  const since = [t.statusChangedAt, t.updatedAt, t.createdAt].map(time).find(Number.isFinite);
  return {
    id: t.id,
    parent: t.parentThreadId,
    title: typeof t.title === "string" ? t.title : "",
    // Work beside the ended turn: the thread is not at rest.
    status: works ? "active" : String(t.status ?? ""),
    since: new Date(since ?? 0).toISOString(),
  };
}

/** Its turn is over: with or without an error. */
export const atRest = (c: BbChild): boolean => c.status === "idle" || c.status === "error";

/** The living threads under these ones; null — the list was not read whole. One list for all of
 * them: a thread missed as the list moved between two pages is seen the next tact. */
export async function childThreads(
  bin: string,
  parents: ReadonlySet<string>,
): Promise<BbChild[] | null> {
  const out = new Map<string, BbChild>();
  for (let n = 0; n < PAGES; n++) {
    const res = await bbRun(
      bin,
      [
        ...["thread", "list", "--include-hidden"],
        ...["--limit", String(PAGE), "--offset", String(n * PAGE), "--json"],
      ],
      undefined,
      10_000,
    );
    let page: Record<string, unknown>[];
    try {
      const got = res.code === 0 ? (JSON.parse(res.out) as unknown) : null;
      if (!Array.isArray(got)) return null;
      page = got as Record<string, unknown>[];
    } catch {
      return null;
    }
    for (const t of page) {
      const c = childOf(t);
      if (c && parents.has(c.parent)) out.set(c.id, c);
    }
    if (page.length < PAGE) return [...out.values()];
  }
  return null;
}
