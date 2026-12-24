// Whose machine and adapter a launcher card of mind speaks for, read leniently (graph
// @nks/nks-dev, node #14646): a card the strict reading refuses (orchestra-launchers.ts) is
// still the person's, and the bridge writes no second one beside it.
import { isThisHost } from "../shared/thishost.ts";
import type { Adapter, CardHere } from "./orchestra-launcher-types.ts";

const ADAPTERS: readonly string[] = ["orca", "bridge", "bb"] satisfies Adapter[];

/** The card as this machine's; null — it names another machine. */
export function cardHere(raw: string): CardHere | null {
  let d: Record<string, unknown> = {};
  try {
    d = (JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1)) ?? {}) as typeof d;
  } catch {
    /* unreadable: the adapter stays unknown */
  }
  if (typeof d.host === "string" && d.host.trim() && !isThisHost(d.host)) return null;
  const adapter = typeof d.adapter === "string" && ADAPTERS.includes(d.adapter) ? d.adapter : null;
  const launcher = typeof d.launcher === "string" ? d.launcher.trim() : "";
  return { adapter: adapter as Adapter | null, launcher };
}
