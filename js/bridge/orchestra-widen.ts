// The person let the raised agents work without confirmations (graph @nks/nks-dev, node #14853): the
// card the bridge wrote itself gets the harnesses found here that have no careful mode, so that a
// call can name them. A card of the person's own is never touched, and a harness they erased from
// ours does not come back. Rides on a reading of the descriptions (orchestra-autoreg.ts).
import { ORCHESTRA_AUTO, tool } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import type { mcpSession } from "../shared/mcpsession.ts";
import { fencedBody } from "./node-body.ts";
import { unaskedFound } from "./orchestra-capabilities.ts";
import { DEFAULT_MODEL } from "./orchestra-defaults.ts";
import type { Adapter, Launcher, Launchers } from "./orchestra-launcher-types.ts";
import { parseLauncher } from "./orchestra-launchers.ts";
import { type OrchestraMemory, writeMemory } from "./orchestra-memory.ts";

type Session = ReturnType<typeof mcpSession>;
export interface Widening {
  own: Launcher;
  adapter: Adapter;
  harnesses: string[];
}

/** The bridge's own cards of this machine and what each lacks. */
export async function widenings(ls: Launchers, memory: OrchestraMemory): Promise<Widening[]> {
  const out: Widening[] = [];
  for (const own of ls.own.values()) {
    const settled = memory.settled[own.adapter];
    if (!own.auto || !own.seq || settled?.launcher !== own.launcher) continue;
    const harnesses = (await unaskedFound(own.adapter)).filter(
      (h) => !own.harnesses[h] && !settled.widened?.includes(h),
    );
    if (harnesses.length) out.push({ own, adapter: own.adapter, harnesses });
  }
  return out;
}

/** Adds them over the card as it lies this moment; the line of the tact. */
export async function widen(
  s: Session,
  authDir: string,
  ls: Launchers,
  memory: OrchestraMemory,
  { own, adapter, harnesses }: Widening,
): Promise<string> {
  const node = `#${own.seq}`;
  const text = await s.call(tool("look"), { realm: "mind", node_id: node });
  const version = /\(#\d+, [^)]*?\bv(\d+)\)/.exec(text)?.[1];
  const body = fencedBody(text);
  if (!version || body === null) throw new Error("card_unread");
  const [from, to] = [body.indexOf("{"), body.lastIndexOf("}") + 1];
  const card = JSON.parse(body.slice(from, to)) as { harnesses: Record<string, unknown> };
  for (const h of harnesses) card.harnesses[h] ??= { models: [DEFAULT_MODEL] };
  const description = body.slice(0, from) + JSON.stringify(card) + body.slice(to);
  await s.call(tool("update"), {
    realm: "mind",
    node_id: node,
    description,
    basis_version: Number(version),
    reasoning: words(ORCHESTRA_AUTO).widenReason(),
  });
  const settled = memory.settled[adapter];
  if (settled) settled.widened = [...(settled.widened ?? []), ...harnesses];
  writeMemory(authDir, memory);
  const now = parseLauncher(description);
  if (!("code" in now)) ls.own.set(own.launcher, { ...now, seq: own.seq });
  return words(ORCHESTRA_AUTO).widened(own.launcher, node, harnesses.join(", "));
}
