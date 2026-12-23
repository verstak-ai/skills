// The thread a bb launch may have made although its answer was lost (graph @nks/nks-dev, #13826).
// `bb thread list` answers by pages (200 by default, 0.52.0): only the whole list proves there is
// none. Each page starts at the last thread of the page before it; another thread there means the
// list moved between the reads, and one may have been missed — the list is unread then.
import { bbRun } from "./orchestra-bb.ts";
import type { Run } from "./orchestra-runs.ts";
import { sameTreePath } from "./orchestra-tree-path.ts";

const PAGE = 200;
const PAGES = 50;
const UNREAD = { code: "bb_threads_unreadable" };

interface Listed {
  id?: unknown;
  environmentPath?: unknown;
}

/** The launch's thread by its own tree alone — a title is no launch's own (#14523), a caller's
 * thread is never the launch's: its id, null — none, or an unread list's code. */
export async function madeThread(
  bin: string,
  r: Run,
): Promise<{ id: string | null } | { code: string }> {
  const ours = (t: Listed): boolean =>
    typeof t.environmentPath === "string" &&
    sameTreePath(t.environmentPath, r.worktree) &&
    t.id !== r.bb_parent;
  let offset = 0;
  let last: unknown;
  for (let n = 0; n < PAGES; n++) {
    const res = await bbRun(
      bin,
      [
        ...["thread", "list", "--include-hidden", "--include-archived"],
        ...["--limit", String(PAGE), "--offset", String(offset), "--json"],
      ],
      undefined,
      10_000,
    );
    let page: Listed[];
    try {
      const got = res.code === 0 ? (JSON.parse(res.out) as unknown) : null;
      if (!Array.isArray(got)) return UNREAD;
      page = got as Listed[];
    } catch {
      return UNREAD;
    }
    const found = page.find(ours);
    if (found) return typeof found.id === "string" ? { id: found.id } : UNREAD;
    if (n > 0 && page[0]?.id !== last) return UNREAD;
    if (page.length < PAGE) return { id: null };
    last = page[page.length - 1].id;
    if (typeof last !== "string") return UNREAD;
    offset += PAGE - 1;
  }
  return UNREAD;
}
