// The permission a machine inherits once (graph @nks/nks-dev, nodes #14853, #14855): its person had
// switched the orchestrator on, and a launcher's card already raised agents without confirmations.
// The card is only a trace of that: whoever holds the account's key can edit it. So it counts as
// it lay before this machine's daemon first knew of the permission (settleAuto's mark) — by the
// time of its last change in the node's history. Changed since, or no time to read — not inherited.
import { tool } from "../delivery/index.ts";
import { mcpSession } from "../shared/mcpsession.ts";
import { readAuto, switchedOnByPerson, writeAuto } from "./orchestra-auto.ts";
import type { Launchers } from "./orchestra-launcher-types.ts";
import { unaskedBefore } from "./orchestra-modes.ts";
import { throughGate } from "./returngate.ts";
import { throughWindow } from "./windowfetch.ts";

/** The server's clock and this machine's may differ by so much: a later change is not vouched for. */
const SKEW_MS = 5 * 60_000;

/** The newest event of the history as the server prints it: «(2026-12-24 11:08:20Z)». */
function lastChange(history: string): number {
  const at = /\((\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)Z\)/.exec(history);
  return at ? Date.parse(`${at[1]}T${at[2]}Z`) : NaN;
}

/** Whether the machine inherits; null — nothing is left to decide. Throws when mind is unread. */
export async function inheritsAuto(
  authDir: string,
  mcpUrl: string,
  token: string,
  ls: Launchers,
): Promise<boolean | null> {
  const word = readAuto(authDir);
  if (!word?.pending) return null;
  const traces = [...ls.own.values()].filter((l) => l.seq && unaskedBefore(l));
  if (!switchedOnByPerson(authDir) || !traces.length) return false;
  const before = Date.parse(word.at) - SKEW_MS;
  const s = mcpSession(mcpUrl, token, "orchestra", throughWindow);
  try {
    await throughGate(mcpUrl, () => s.open(), "open");
    for (const { seq } of traces) {
      const args = { action: "node", realm: "mind", node_id: `#${seq}`, limit: 1 };
      if (lastChange(await s.call(tool("history"), args)) < before) return true;
    }
    return false;
  } finally {
    await s.close();
  }
}

/** Decided once by the first reading; an unread history leaves it for the next, carefully. */
export async function inheritAuto(
  authDir: string,
  mcpUrl: string,
  token: string,
  ls: Launchers,
): Promise<void> {
  const got = await inheritsAuto(authDir, mcpUrl, token, ls).catch(() => null);
  if (got === null) return;
  // The person's own word given meanwhile stands.
  writeAuto(
    authDir,
    got ? { on: true, by: "inherited" } : { on: null },
    () => readAuto(authDir)?.pending === true,
  );
}
