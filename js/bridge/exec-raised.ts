// Owned lifecycle only (#7513, #9256): OFF never reads invitations or raises agents.
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { realmRaised } from "../shared/api/orchestra.ts";
import { publicRealm } from "../shared/public-address.ts";
import { seamRunDir } from "../shared/seam-entrance.ts";
import { writeOwned } from "./doorfiles.ts";
import { foldTape } from "./orchestra-quench.ts";
import { LIVE, readRuns, type Run, writeRuns } from "./orchestra-runs.ts";
import { wholeSeats } from "./orchestra-seat-whole.ts";
import { ORCHESTRA_SESSION_HEADER, ORCHESTRA_SESSION_ID } from "./orchestra-session.ts";
import { realmList, tactBoundary } from "./orchestra-tact.ts";
import { realmIndexOf, shortIn } from "./realmindex.ts";

type Cursors = Record<string, string | null>;

/** The graphs to read as rN, each with the key its cursor lies under. A row or a cursor of an
 * earlier build names the graph in full (#15492): the list is read only for such a name, and one
 * it does not name refuses the pass by that name — nothing is read past it, no cursor moves. */
async function publicReads(
  base: string,
  token: string,
  realms: string[],
  cursors: Cursors,
): Promise<Map<string, string>> {
  const old = Object.keys(cursors).some((k) => !publicRealm(k));
  const plain = realms.every((r) => publicRealm(r) && (!old || Object.hasOwn(cursors, r)));
  if (plain) return new Map(realms.map((r) => [r, r]));
  const page = await realmList(base, token)();
  if (!page) throw new Error("exec_realm_list_invalid");
  const index = realmIndexOf(page.items);
  const out = new Map<string, string>();
  for (const name of realms) {
    const realm = publicRealm(name) ? name : shortIn(index, name);
    if (!realm) throw new Error(`exec_realm_unknown ${name}`);
    const was = index.byShort.get(Number(realm.slice(1)));
    const key = !Object.hasOwn(cursors, realm) && was && Object.hasOwn(cursors, was) ? was : realm;
    out.set(realm, key);
  }
  return out;
}

export async function bindExecRaised(
  authDir: string,
  base: string,
  token: string,
  realms: string[],
): Promise<void> {
  const path = join(seamRunDir(authDir), "exec-raised-cursors.json");
  let cursors: Cursors = {};
  try {
    const value: unknown = JSON.parse(readFileSync(path, "utf8"));
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      Object.values(value).some((v) => v !== null && (typeof v !== "string" || !v))
    )
      throw new Error("exec_cursor_invalid");
    cursors = value as Cursors;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
  const keys = await publicReads(base, token, realms, cursors);
  const reads = await Promise.all(
    [...keys].map(async ([realm, key]) => {
      const res = await realmRaised(
        base,
        realm,
        { limit: 200, since: cursors[key] },
        {
          headers: {
            authorization: `Bearer ${token}`,
            [ORCHESTRA_SESSION_HEADER]: ORCHESTRA_SESSION_ID,
          },
          redirect: "error",
          signal: AbortSignal.timeout(10_000),
        },
      );
      if (!res.ok) throw new Error("exec_raised_unreadable");
      const page = await res.json();
      if (!page) throw new Error("exec_raised_invalid");
      return { realm, key, items: page.items, cursor: page.cursor };
    }),
  );
  const runs = readRuns(authDir);
  const owned = Object.fromEntries(Object.entries(runs).filter(([, run]) => run.exec || run.tree));
  // Registry fsync precedes cursor advancement; a failed write replays the page safely.
  for (const read of reads) {
    const items = await wholeSeats(base, token, read.realm, read.items, owned);
    foldTape(read.realm, items, owned);
  }
  writeRuns(authDir, runs);
  for (const { realm, key, cursor } of reads) {
    const at = cursor || (cursors[key] ?? null);
    if (key !== realm) delete cursors[key];
    cursors[realm] = at;
  }
  mkdirSync(seamRunDir(authDir), { recursive: true, mode: 0o700 });
  writeOwned(path, JSON.stringify(cursors) + "\n");
}

const exiting = (r: Run): boolean =>
  LIVE.includes(r.state) && !!(r.exec?.exit || r.tree?.exit || r.dsh?.exit || r.bb?.exit);

/** The boundary as the rows name their graphs, for the judgment of an exit's sleep: a row outside
 * it ends for good and its tree goes, so a graph whose name was not translated is not outside —
 * its row stays in, and a list not read refuses the pass. Read only when an exit asks. */
export async function exitBoundary(
  base: string,
  token: string,
  boundary: string[],
  runs: Record<string, Run>,
): Promise<string[]> {
  const asked = new Set(
    Object.values(runs)
      .filter(exiting)
      .map((r) => r.realm)
      .filter((realm) => !boundary.includes(realm)),
  );
  if (!asked.size) return boundary;
  const names = await tactBoundary(base, token, boundary);
  if (!names.listed) throw new Error("exec_realm_list_unread");
  return [...boundary, ...names.realms, ...[...asked].filter(names.doubtful)];
}
