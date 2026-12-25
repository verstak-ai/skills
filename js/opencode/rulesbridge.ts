// Which bridge gives a session its rules (graph @nks/nks-dev, nodes #14689, #14819): the giving goes
// by the folder, not by the seat. A session holding a seat is served by its own bridge; one without —
// a child by the bridge of its root, under the child's own count, a root by its bridge, raised here if
// nothing has called it yet. A folder without a binding has no rules of a project: nothing is raised.
import { COVER, method } from "../delivery/index.ts";
import { findBindingUpward } from "../shared/binding.ts";
import type { Bridge } from "../shared/bridge-client.ts";
import { authDir } from "./bridge-io.ts";
import { bridgeOf } from "./holder.ts";
import type { Slot } from "./slot.ts";

export interface RulesBridge {
  bridge: Bridge;
  /** The session is a child spoken for by its root's bridge; null — the bridge is its own. */
  child: string | null;
}
export type RulesDoor = (session: string) => Promise<RulesBridge | null>;

/** A request to the model waits for a bridge to come up no longer than this. */
const RAISE_MS = 12_000;
const AGAIN_MS = 60_000;
const CARRY_MS = 2_000;

export function createRulesBridge(d: {
  slots: Map<string, Slot>;
  slotFor: (session: string) => Promise<Slot>;
  awaitReady: (slot: Slot) => Promise<void>;
  rootOf: (session: string) => Promise<string>;
  directoryOf: (session: string) => Promise<string | null>;
  closed: (session: string) => boolean;
}) {
  /** Children the root's bridge has spoken for: only of them does it hold a count to hand over. */
  const spoken = new Set<string>();
  /** Sessions whose bridge did not come up in time, and when it is waited for again. */
  const hung = new Map<string, number>();

  async function raised(session: string): Promise<RulesBridge> {
    const slot = await d.slotFor(session);
    await d.awaitReady(slot);
    if (slot.session === session) return { bridge: slot.bridge, child: null };
    spoken.add(session);
    return { bridge: slot.bridge, child: session };
  }

  const door: RulesDoor = async (session) => {
    if (d.closed(session)) return null;
    const own = bridgeOf(session, d.slots);
    if (own) return { bridge: own, child: null };
    const dir = await d.directoryOf(session).catch(() => null);
    if (!dir || !findBindingUpward(dir, { ...COVER, noMigrate: true }, authDir())) return null;
    if (Date.now() < (hung.get(session) ?? 0)) return null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((r) => {
      timer = setTimeout(() => {
        hung.set(session, Date.now() + AGAIN_MS);
        r(null);
      }, RAISE_MS);
    });
    const got = await Promise.race([raised(session).catch(() => null), late]);
    clearTimeout(timer);
    return got;
  };

  /**
   * A child got a bridge of its own: what the root's gave it goes along, before the first call — its
   * stand does not lay the same rules a second time.
   */
  async function carry(slot: Slot, session: string): Promise<void> {
    if (!slot.child || slot.session !== session || !spoken.delete(session)) return;
    const from = d.slots.get(await d.rootOf(session));
    if (!from || from === slot || from.bridge.failure) return;
    const ask = (b: Bridge, params: object): Promise<unknown> =>
      b.request(method("stage"), params, { timeoutMs: CARRY_MS, service: true });
    const got = (await ask(from.bridge, { phase: "hand", child: session }).catch(() => null)) as {
      given?: unknown[];
      started?: boolean;
    } | null;
    if (!got?.started && !got?.given?.length) return;
    const { given, started } = got;
    await ask(slot.bridge, { phase: "take", given, started }).catch(() => {});
  }

  return { door, carry };
}
