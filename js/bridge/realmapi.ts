// The graph list read from the api beside the channel (graph @nks/nks-dev, nodes #12111, #12113):
// GET <api>/realms with the session's grant, the read the orchestrator already makes
// (orchestra-tact.ts), so a graph name resolves whatever tool groups the MCP session has. The api
// lies beside the channel, never at the MCP address: this session's socket, else the caller's
// inbox a satellite read, else the last api kept beside the grant for this server, else the
// freshest hold record of the grant's directory written under this server. The list comes back in the realm tool's line form, so one
// parser (realms.ts learnRealmList) learns both sources.
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { envName } from "../delivery/index.ts";
import { apiBase } from "../shared/channel.ts";
import { namedFetch } from "../shared/http.ts";
import { scoped } from "../shared/scope.ts";
import { CFG } from "./config.ts";
import { writeOwned } from "./doorfiles.ts";
import { holdRecordsWhere } from "./holdrecord.ts";
import { H } from "./holdstate.ts";
import { realmIndexOf } from "./realmindex.ts";
import { bearer } from "./transport.ts";

const LIMIT = 200;
const TIMEOUT_MS = 10_000;
const MAX_PAGES = 50;
/** The whole paged list's deadline, ms; the variable is a probe seam. */
const LIST_MS = Number(process.env[envName("BRIDGE_REALMS_MS")]) || 15_000;

// A channel address seen before this session holds a socket: the caller's inbox on the board a
// satellite reads before its own connect (satellite.ts) — the inbox lies under the same api.
const seen = scoped(() => ({ url: null as string | null }));
export const noteChannelAddress = (url: string | null | undefined): void => {
  if (url) seen.url = url;
};

// The last api found for this server, beside the grant: a session that comes up with no socket
// and no board read yet (a satellite after a daemon change) finds it there.
const keptFile = (): string => join(CFG.authDir, "api-base.json");
const kept = scoped(() => ({ api: null as string | null }));

function keep(api: string): string {
  if (kept.api === api) return api;
  kept.api = api;
  try {
    writeOwned(keptFile(), JSON.stringify({ server: CFG.serverUrl, api }) + "\n");
  } catch {
    /* the next session finds it by its own socket or board */
  }
  return api;
}

function keptApi(): string | null {
  try {
    const k = JSON.parse(readFileSync(keptFile(), "utf8")) as { server?: unknown; api?: unknown };
    return sameServer(k.server) && typeof k.api === "string" ? k.api : null;
  } catch {
    return null;
  }
}

/** The MCP server's address in one form: scheme, host, port and path — two deployments on one origin differ by path. */
const serverOf = (url: unknown): string | null => {
  try {
    if (typeof url !== "string") return null;
    const u = new URL(url);
    return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, "")}`;
  } catch {
    return null;
  }
};
const sameServer = (server: unknown): boolean =>
  serverOf(server) !== null && serverOf(server) === serverOf(CFG.serverUrl);

/**
 * The api addresses to try, in order: this session's socket, the caller's inbox a satellite read,
 * the address saved for this server, the freshest hold record of this server. A source that fails
 * does not win: the next one is tried before the list counts as unread.
 */
function apisOf(): string[] {
  const out: string[] = [];
  if (H.currentUrl) out.push(apiBase(H.currentUrl));
  if (seen.url) out.push(apiBase(seen.url));
  const known = keptApi();
  if (known) out.push(known);
  // Only records written under this MCP server: the bearer never goes to another server's api.
  const records = holdRecordsWhere((r) => !!r.url && sameServer(r.server));
  const freshest = records.reduce<(typeof records)[number] | null>(
    (best, r) => (!best || (r.at ?? 0) > (best.at ?? 0) ? r : best),
    null,
  );
  if (freshest) out.push(apiBase(freshest.url));
  return [...new Set(out)];
}

/** The realm tool's list line: `    @owner/slug  rN  name · ` (realms.ts LIST_LINE_RE). */
const line = (canon: string, short: number, name: string): string =>
  `    ${canon}  r${short}  ${name} · `;

/** The page's mark of more: `next_cursor` or `cursor`; none — the list ends here. */
const moreOf = (body: unknown): string | null => {
  const b = body as { next_cursor?: unknown; cursor?: unknown } | null;
  const c = b?.next_cursor ?? b?.cursor;
  return typeof c === "string" && c ? c : null;
};

/**
 * Every page of the list: a page that says there is more is followed by its cursor until none
 * says so; a failed page after one that promised more leaves the whole list unread. The paging
 * form is not observed on the live api (its 0.130 answer was one `{items}` page): `next_cursor`
 * or `cursor` in the answer, `cursor` in the next query.
 */
async function allItems(
  base: string,
  token: string,
  deadline: AbortSignal,
): Promise<unknown[] | string> {
  const items: unknown[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const q = cursor ? `&cursor=${encodeURIComponent(cursor)}` : "";
    if (deadline.aborted) return `the list took longer than ${LIST_MS} ms`;
    const res = await namedFetch(`${base}/realms?limit=${LIMIT}${q}`, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.any([deadline, AbortSignal.timeout(TIMEOUT_MS)]),
    }).catch((e: unknown) => {
      if (deadline.aborted) return null;
      throw e;
    });
    if (!res) return `the list took longer than ${LIST_MS} ms`;
    if (!res.ok) return `HTTP ${res.status}${cursor ? ` on a later page` : ""}`;
    const body = (await res.json()) as unknown;
    const got = Array.isArray(body) ? body : (body as { items?: unknown })?.items;
    if (!Array.isArray(got)) return "the answer is not a list";
    items.push(...got);
    cursor = Array.isArray(body) || !got.length ? null : moreOf(body);
    if (!cursor) return items;
  }
  return `more than ${MAX_PAGES} pages`;
}

/** The graph list as list lines and @owner/slug refs, or why it was not read. */
export async function apiRealmList(): Promise<{ text: string; refs: string[] } | { why: string }> {
  const bases = apisOf();
  if (!bases.length) return { why: "no channel address to find the api by" };
  const token = bearer();
  if (!token) return { why: "no key to the server" };
  const whys: string[] = [];
  // One deadline for the whole resolution — every source and every page under it (#12113).
  const deadline = AbortSignal.timeout(LIST_MS);
  for (const base of bases) {
    if (deadline.aborted) break;
    const items = await allItems(base, token, deadline).catch((e: unknown) => (e as Error).message);
    if (typeof items === "string") {
      whys.push(items);
      continue;
    }
    keep(base); // the address that answered is the one kept for this server
    const index = realmIndexOf(items);
    const lines: string[] = [];
    for (const [short, canon] of index.byShort) {
      lines.push(line(canon, short, canon.replace(/^@[^/]+\//, "")));
    }
    return { text: lines.join("\n"), refs: [...index.bySlug.values()].flat() };
  }
  if (deadline.aborted && !whys.some((w) => w.includes("took longer")))
    whys.push(`the list took longer than ${LIST_MS} ms`);
  return { why: whys.join("; ") };
}
