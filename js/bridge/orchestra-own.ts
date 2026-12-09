// The key's own handle for a bare graph name (graph @nks/nks-dev, nodes #8200, #8202): the api
// reads a name without an owner as the calling account's own graph of that slug, never another
// owner's graph of the same slug; the tact resolves it the same way, by the "me" tool's whoami.
import { mcpSession } from "../shared/mcpsession.ts";
import { readAccount } from "./orchestra-account.ts";
import { throughGate } from "./returngate.ts";
import { throughWindow } from "./windowfetch.ts";

/** The account's handle without "@", read once per call; none or unread — null. */
export async function ownHandle(serverUrl: string, token: string): Promise<string | null> {
  if (!serverUrl) return null;
  const s = mcpSession(serverUrl, token, "orchestra", throughWindow);
  try {
    await throughGate(serverUrl, () => s.open(), "open");
    return (await readAccount(s)).handle || null;
  } catch {
    return null;
  } finally {
    await s.close();
  }
}
