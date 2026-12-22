// The dsh plugin names its exact session, not a directory or a seat guessed from disk.
import { runIn } from "../shared/scope.ts";
import { harnessName } from "./client.ts";
import { sessionOfBridge } from "./holdrecord.ts";
import { runPersonSaid } from "./person-said.ts";
import type { BridgeSession } from "./session.ts";

export function dshPerson(
  engines: Map<string, BridgeSession>,
  attached: (id: string) => boolean,
  id: string,
  observedAt: string | undefined,
): "taken" | "retry" | "refused" {
  if (
    !observedAt ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(observedAt) ||
    !Number.isFinite(Date.parse(observedAt)) ||
    new Date(observedAt).toISOString() !== observedAt ||
    observedAt > new Date().toISOString()
  )
    return "refused";
  if (!id || id.length > 128) return "refused";
  const found: BridgeSession[] = [];
  for (const [key, engine] of engines) {
    if (!engine.scope || !attached(key)) continue;
    if (runIn(engine.scope, () => harnessName() === "dsh-mcp-client" && sessionOfBridge() === id))
      found.push(engine);
  }
  if (found.length !== 1 || !found[0].scope) return "retry";
  void runIn(found[0].scope, () =>
    runPersonSaid({
      jsonrpc: "2.0",
      method: "",
      params: observedAt ? { observed_at: observedAt } : {},
    }),
  ).catch(() => {});
  return "taken";
}
