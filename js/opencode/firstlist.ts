// The plugin's first tool list (tools.ts): its first bridge lists the server's tools in the
// background, with no ceiling — a new handshake or bridge while the plugin lives — and setup
// waits for that list, capped, when there is no cached one (graph @nks/nks-dev, node #8742).
/* eslint-disable @typescript-eslint/no-explicit-any -- bridge answers come without a schema */
import { OPENCODE, TOOL_PREFIX } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { type Catalog, listTools, retryPause, sleep } from "./bridge-io.ts";
import type { Listed } from "./half.ts";
import { STAND_TOOL } from "./satellite.ts";
import { type Slot } from "./slot.ts";

type Say = (text: string, level: "info" | "warning" | "error") => void;

/**
 * What the first list says of the path to the graph (#11646): graph tools — at least one of the
 * delivery's prefix besides the stand tool the bridge adds itself; a list without them is
 * toolless; no list at all — none.
 */
export function listedKind(seen: boolean, list: any[]): Listed {
  if (!seen) return "none";
  const graph = list.some((t) => {
    const name = String(t?.name ?? "");
    return name.startsWith(TOOL_PREFIX) && name !== STAND_TOOL;
  });
  return graph ? "graph" : "toolless";
}

/** How long setup waits for the server's first tool list when there is no cached one. */
export const COLD_LIST_MS = 10_000;

export interface FirstListOptions {
  spawn: () => Slot;
  shake: (slot: Slot) => void;
  spare: { get: () => Slot | null; set: (slot: Slot | null) => void };
  stopped: () => boolean;
  state: Catalog & { serverSeen: boolean };
  /** A fetched full list's one landing (relist.ts): pending neighbours, then this instance's queue. */
  landed: (list: unknown[], askedAt: number, via?: Slot) => Promise<boolean>;
  say: Say;
  /** The first list failed — the bridge died or the server refused; the retries go on. */
  missed: () => void;
}

/** Lists the server's tools on the plugin's first bridge; resolves on the first list or the stop. */
export async function listInBackground(o: FirstListOptions): Promise<void> {
  const W = words(OPENCODE);
  let first = o.spawn();
  o.spare.set(first);
  let [misses, deaths, unpublished] = [0, 0, 0]; // in a row: the pause grows, no spawn storm
  for (;;) {
    if (o.stopped()) return;
    try {
      await first.ready;
      const askedAt = Date.now();
      const list = await listTools(first.bridge);
      o.state.serverSeen = true;
      // The same landing as every relist: pending instances of the grant get it, then this
      // instance's one publish queue — a relist asked later keeps its list (#12111).
      // Not published — this loop retries on its own: an empty catalog has no call to retry by.
      if (!(await o.landed(list, askedAt, first))) {
        if (o.stopped()) return;
        await sleep(retryPause(unpublished++));
        continue;
      }
      o.say(W.raised(list.length), "info");
      return;
    } catch (e) {
      if (o.stopped()) return;
      o.missed();
      if (first.bridge.failure) {
        // The list's bridge died, or was handed to a session and released by it (then silently).
        if (first.session === null) o.say(W.died((e as Error).message), "warning");
        if (o.spare.get() === first) o.spare.set(null);
        first = o.spare.get() ?? o.spawn();
        o.spare.set(first);
        await sleep(retryPause(deaths++));
      } else {
        await sleep(retryPause(misses++)); // a pause before the retry
        o.shake(first);
      }
    }
  }
}

/**
 * Waits for `listed`, capped: OpenCode builds the first prompt's catalog right after setup and
 * the server's list comes about half a second later. `enough` ends the wait at once — a sign-in
 * the human must do or a failed first list (the status tool names why; the tools come after it).
 * No server and no failure from the bridge — the cap is the price: the first prompt waits for it.
 */
export async function waitListed(
  listed: Promise<void>,
  enough: () => boolean,
  cap = COLD_LIST_MS,
): Promise<void> {
  let done = false;
  void listed.then(() => (done = true));
  const until = Date.now() + cap;
  while (!done && !enough() && Date.now() < until) await sleep(50);
}
