// The key's own handle for a bare graph name (graph @nks/nks-dev, nodes #8200, #8202): the api
// reads a name without an owner as the calling account's own graph of that slug, never another
// owner's graph of the same slug; the tact resolves it the same way, by the "me" tool's whoami.
import { mcpSession } from "../shared/mcpsession.ts";
import { readAccount } from "./orchestra-account.ts";
import { throughGate } from "./returngate.ts";
import { throughWindow } from "./windowfetch.ts";

const known = new Map<string, string>();

/** The account's handle without "@", read once per call; none or unread — null. `remembered` — the
 * one this key already answered with will do: the timer's tact asks no session for it (#14681). */
export async function ownHandle(
  serverUrl: string,
  token: string,
  remembered = false,
): Promise<string | null> {
  if (!serverUrl) return null;
  const key = `${serverUrl}\n${token}`;
  const before = known.get(key);
  if (remembered && before) return before;
  const s = mcpSession(serverUrl, token, "orchestra", throughWindow);
  try {
    await throughGate(serverUrl, () => s.open(), "open");
    const { handle } = await readAccount(s);
    if (handle) known.set(key, handle);
    return handle || null;
  } catch {
    return null;
  } finally {
    await s.close();
  }
}
