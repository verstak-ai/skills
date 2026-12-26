// What this machine can raise agents by (graph @nks/nks-dev, node #14646): bb alone where it
// stands — its threads cover the harnesses, in sight of the person; else the harnesses the bridge
// raises itself, and Orca, when it answers and OpenCode is there to raise. Only what the table of
// defaults offers counts — nothing through Orca now (orchestra-defaults.ts). An adapter already settled on this machine is not looked at again.
import { BB_PROVIDER, bbBin, bbRun, isBbHarness } from "./orchestra-bb.ts";
import { binOf } from "./orchestra-bin.ts";
import { LAUNCHER_DEFAULTS } from "./orchestra-defaults.ts";
import { dshReady } from "./orchestra-dsh.ts";
import { harnessRefusal } from "./orchestra-harnesses.ts";
import { headlessReady, isHeadless } from "./orchestra-headless.ts";
import { type Adapter, HARNESS_ADAPTER } from "./orchestra-launcher-types.ts";
import { orcaReady } from "./orchestra-orca.ts";

export interface Capability {
  adapter: Adapter;
  /** The harnesses of the defaults found here; none — the adapter stands, its harnesses do not. */
  harnesses: string[];
}

/** The machine as it is looked at. */
export interface Look {
  bb: () => string | null;
  /** The providers bb can start here; null — bb did not say. */
  providers: (bin: string) => Promise<string[] | null>;
  orca: () => Promise<boolean>;
  bridged: (harness: string) => boolean;
}

async function availableProviders(bin: string, strict = false): Promise<string[] | null> {
  const res = await bbRun(bin, ["provider", "list", "--json"], undefined, 10_000);
  try {
    const list = JSON.parse(res.out) as { id?: unknown; available?: unknown }[];
    if (res.code !== 0 || !Array.isArray(list)) return null;
    if (
      strict &&
      list.some(
        (p) => typeof p?.id !== "string" || !p.id.trim() || typeof p.available !== "boolean",
      )
    )
      return null;
    return list.filter((p) => p.available === true).map((p) => String(p.id));
  } catch {
    return null;
  }
}

const MACHINE: Look = {
  bb: () => bbBin(),
  providers: availableProviders,
  orca: async () =>
    !!(binOf(null, "orca") ?? binOf(null, "orca-ide")) &&
    !!binOf(null, "opencode") &&
    (await orcaReady()) === null,
  bridged: (harness) =>
    isHeadless(harness)
      ? "bin" in headlessReady({ harness, bin: null })
      : "bin" in dshReady({ bin: null, patch: null }),
};

const offered = (adapter: Adapter): string[] => Object.keys(LAUNCHER_DEFAULTS.offers[adapter]);

/** Local readiness includes explicit offers (pi too), independently of automatic registration.
 * No call to a model or a remote Orca to fill a pulse (#15101). */
export async function readyHarnesses() {
  const bb = MACHINE.bb();
  const providers = bb ? await availableProviders(bb, true) : null;
  if (bb && !providers) throw new Error("bb_providers_unreadable");
  const names = Object.keys(HARNESS_ADAPTER);
  return [
    ...names
      .filter((h) => isBbHarness(h) && providers?.includes(BB_PROVIDER[h]))
      .map((harness) => ({ adapter: "bb", harness })),
    ...names
      .filter((h) => HARNESS_ADAPTER[h] === "bridge" && MACHINE.bridged(h))
      .map((harness) => ({ adapter: "bridge", harness })),
  ];
}

/** The harnesses found here that the adapter raises only without confirmations: the table of the
 * defaults offers none of them (orchestra-defaults.ts). */
export async function unaskedFound(adapter: Adapter, look: Look = MACHINE): Promise<string[]> {
  const rest = Object.keys(HARNESS_ADAPTER).filter(
    (h) => harnessRefusal(adapter, h) === null && !offered(adapter).includes(h),
  );
  if (adapter === "bridge") return rest.filter(look.bridged);
  const bb = adapter === "bb" ? look.bb() : null;
  const there = (bb && (await look.providers(bb))) || [];
  return rest.filter((h) => isBbHarness(h) && there.includes(BB_PROVIDER[h]));
}

export async function capabilities(
  settled: (adapter: Adapter) => boolean = () => false,
  look: Look = MACHINE,
): Promise<Capability[]> {
  const bb = look.bb();
  if (bb) {
    if (settled("bb")) return [];
    const there = (await look.providers(bb)) ?? [];
    const harnesses = offered("bb").filter((h) => isBbHarness(h) && there.includes(BB_PROVIDER[h]));
    return [{ adapter: "bb", harnesses }];
  }
  const out: Capability[] = [];
  const orca = offered("orca");
  if (orca.length && !settled("orca") && (await look.orca()))
    out.push({ adapter: "orca", harnesses: orca });
  const bridged = settled("bridge") ? [] : offered("bridge").filter(look.bridged);
  if (bridged.length) out.push({ adapter: "bridge", harnesses: bridged });
  return out;
}
