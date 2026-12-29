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
/** How long the version may keep a session from opening. */
export const VERSION_MS = 5000;

/** The server answered, and not with the agreed format; its status says a refusal from a server down. */
export class WrongVersion extends Error {
  readonly status: number;
  readonly retryAfter: string | null;
  readonly body: string;
  constructor(status: number, retryAfter: string | null, body: string) {
    super("public_addresses_required");
    this.status = status;
    this.retryAfter = retryAfter;
    this.body = body;
  }
}

export async function requirePublicVersion(url: string): Promise<void> {
  const response = await serviceVersion(url, {
    headers: { "cache-control": "no-cache, no-store" },
    redirect: "error",
    signal: AbortSignal.timeout(VERSION_MS),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new WrongVersion(response.status, response.headers.get("retry-after"), body);
  }
  const version = await response.json().catch(() => null);
  if (version?.public_addresses !== addressVersion)
    throw new WrongVersion(response.status, null, "");
}
