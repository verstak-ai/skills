// The collector's own door: the service build's version (graph @nks/nks-dev, nodes #12838,
// #12640 — collector doors keep their address, no area, no version).
import { type Answer, apiBase, ask, type Init } from "./door.ts";

/** GET <api>/version beside the channel — a door of the collector, kept at its address. */
export function serviceVersion(
  socketUrl: string,
  init: Init,
): Promise<Answer<{ version?: string }>> {
  return ask(apiBase(socketUrl) + "/version", "GET", init);
}
