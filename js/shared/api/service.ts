// The collector's own door: the service build's version (graph @nks/nks-dev, nodes #12838,
// #12640 — collector doors keep their address, no area, no version).
import { type Answer, apiBase, ask, type Init } from "./door.ts";
import { addressVersion } from "./public-version.ts";

/** GET <api>/version beside the channel — a door of the collector, kept at its address. */
export function serviceVersion(
  socketUrl: string,
  init: Init,
): Promise<Answer<{ version?: string; public_addresses?: string }>> {
  return ask(apiBase(socketUrl) + "/version", "GET", init);
}
export async function requirePublicVersion(url: string): Promise<void> {
  const response = await serviceVersion(url, {
    headers: { "cache-control": "no-cache, no-store" },
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  const version = response.ok ? await response.json().catch(() => null) : null;
  if (version?.public_addresses !== addressVersion) throw new Error("public_addresses_required");
}
