// The orchestrator's own account and a call's author (graph @nks/nks-dev, #11011, #5042): the
// account is identified by public user_seq or handle.
import { tool } from "../delivery/index.ts";
import { apiBase, apiHostBeside } from "../shared/api/door.ts";
import { whoami } from "../shared/api/people.ts";
import type { McpSession } from "../shared/mcpsession.ts";
import { positiveSeq } from "../shared/public-address.ts";

export interface Account {
  /** Decimal public user_seq, or "" when the account has only a handle. */
  id: string;
  /** The account's handle without "@", lower case; "" — none. */
  handle: string;
}

export const userNumber = (v: string) => positiveSeq(Number(v)) && String(Number(v)) === v;

/** The account of a seat address @handle or @handle:name, lower case; anything else — null. */
export function accountOf(address: unknown): string | null {
  if (typeof address !== "string") return null;
  const m = /^@([^\s:@/]+)(?::\S*)?$/.exec(address.trim());
  return m ? m[1].toLowerCase() : null;
}

export async function readAccount(s: McpSession): Promise<Account> {
  const me = await s.call(tool("me"), { action: "whoami" });
  return accountOfWhoami(me);
}

const identity = new Map<string, Promise<string>>();
const retryAfter = new Map<string, number>();

/** Cache only a confirmed public number for this server and token. */
export function accountId(serverUrl: string, token: string): Promise<string> {
  const key = `${serverUrl}\n${token}`;
  const existing = identity.get(key);
  if (existing) return existing;
  if ((retryAfter.get(key) ?? 0) > Date.now()) return Promise.resolve("");
  const request = (async () => {
    try {
      const ask = (url: string): ReturnType<typeof whoami> =>
        whoami(apiBase(url), {
          headers: { authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(5000),
        });
      let answer = await ask(serverUrl);
      const beside = answer.status === 404 ? apiHostBeside(serverUrl) : null;
      if (beside) answer = await ask(beside);
      const id = answer.ok ? await answer.json() : null;
      return id && userNumber(id) ? id : "";
    } catch {
      return "";
    }
  })();
  identity.set(key, request);
  void request.then((id) => {
    if (!id && identity.get(key) === request) {
      retryAfter.set(key, Date.now() + 10 * 60_000);
      identity.delete(key);
    }
  });
  return request;
}

/** The account a whoami text names; neither id nor handle — throws account_unknown. */
export function accountOfWhoami(me: string): Account {
  const seq = /\buser_seq[:= ]+\s*([1-9]\d*)(?=$|[\s·)])/m.exec(me)?.[1];
  const id = seq && userNumber(seq) ? seq : "";
  const handle = /\bhandle @([^\s:@/()·]+)/.exec(me)?.[1]?.toLowerCase() ?? "";
  if (!id && !handle) throw new Error("account_unknown");
  return { id: id ?? "", handle };
}

/** A call's author: its account id and the handle of its seat address, either may be missing. */
export function authorOf(source: Record<string, unknown>): Account | null {
  const id = positiveSeq(source.author_user_seq) ? String(source.author_user_seq) : "";
  const handle = accountOf(source.author) ?? "";
  return id || handle ? { id, handle } : null;
}

/** The author is the account itself: by id when both carry one, else by handle; unknown — null. */
export function sameAccount(a: Account, b: Account): boolean | null {
  if ((a.id && !userNumber(a.id)) || (b.id && !userNumber(b.id))) return null;
  if (a.id && b.id) return a.id === b.id;
  if (a.handle && b.handle) return a.handle === b.handle;
  return null;
}

/** A description's callers name the author: by id or by handle. */
export const listed = (callers: string[], a: Account): boolean =>
  (!!a.id && callers.includes(a.id)) || (!!a.handle && callers.includes(a.handle));
