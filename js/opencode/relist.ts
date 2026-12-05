// The shared tool catalog's relisting and publication (graph @nks/nks-dev, #12111, #5406).
//
// Which bridge relists: a root's, which sees every group. A child's list_changed (a satellite:
// graph,case) is neither narrowing nor lost — it relists by its root's bridge, found in any
// instance of the process (twins.ts `heldInProcess`, the lookup the moved child's reads use), else
// a root of this instance or the spare; the child's own bridge rereads its list too, the answer
// dropped, so its next change is heard as well. No full bridge at hand — the change stays pending
// in this instance; its next call retries by the same lookup (through a child's call too: its
// root's bridge in any instance), and a list any instance of the same grant fetched later than the
// change settles it. Fetches go one at a time.
//
// Publication is each instance's own choke point: every list that lands in an instance's catalog
// — its first list, its relists, a list fetched by another instance (through a bridge this one
// owns, or while this one was pending) — goes through this instance's one serialized queue and
// `applyList` (the asked_at rule, the commit only after reload). A publish that fails leaves THIS
// instance pending.
/* eslint-disable @typescript-eslint/no-explicit-any -- globalThis registry */
import { GLOBAL_PREFIX, OPENCODE, PLUGIN } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { applyList, authDir, type Catalog, listTools } from "./bridge-io.ts";
import type { Slot } from "./slot.ts";
import { heldInProcess, slotOwners } from "./twins.ts";

/** One list into an instance's catalog, with the moment it was asked. */
export type Publish = (list: unknown[], askedAt: number) => Promise<boolean>;

/** An instance's catalog door in the process registry. */
interface Door {
  slots: object;
  grant: string;
  live: () => boolean;
  /** A list asked at `askedAt`: settles a change pending since no later and lands; `always` — lands anyway. */
  settle: (list: unknown[], askedAt: number, always?: boolean) => void;
}
const doors = (): Set<Door> => ((globalThis as any)[`${GLOBAL_PREFIX}CatalogDoors`] ??= new Set());

/** A full bridge for `s`'s catalog: its own if full, else its root's in any instance, a root here, the spare. */
function fullSlot(
  s: Slot,
  root: string | null,
  slots: ReadonlyMap<string, Slot>,
  spare: Slot | null,
): Slot | null {
  if (!s.child && !s.bridge.failure) return s;
  const held = root ? heldInProcess(root) : null;
  if (held && !held.bridge.failure) return held;
  for (const x of slots.values()) if (!x.child && !x.bridge.failure) return x;
  return spare && !spare.bridge.failure ? spare : null;
}

/** The slot whose bridge relists on a list_changed heard by `heard`; none — null. */
export async function catalogSlot(
  heard: Slot,
  slots: ReadonlyMap<string, Slot>,
  spare: Slot | null,
  rootOf: (session: string) => Promise<string>,
): Promise<Slot | null> {
  if (!heard.child) return heard;
  void heard.bridge.request("tools/list", {}).catch(() => {});
  const root = heard.session ? await rootOf(heard.session).catch(() => null) : null;
  return fullSlot(heard, root, slots, spare);
}

export interface RelistDoors {
  slots: ReadonlyMap<string, Slot>;
  spare: () => Slot | null;
  rootOf: (session: string) => Promise<string>;
  state: Catalog;
  reload: () => Promise<void>;
  say: (text: string, level: "info" | "warning") => void;
  /** The plugin is not stopped: after a stop — no replacement, no word. */
  live: () => boolean;
}

export function createRelist(d: RelistDoors) {
  let pendingAt = 0; // when the change kept pending was last marked; 0 — none
  const mark = (): void => void (pendingAt = Date.now());
  let queue: Promise<unknown> = Promise.resolve();
  /** This instance's one publish queue; false — not published (the caller may retry itself). */
  const publish: Publish = (list, askedAt) => {
    const step = queue.then(async () => {
      if (!d.live()) return true;
      try {
        if ((await applyList(d.state, list, askedAt, d.reload)) === "changed")
          d.say(words(OPENCODE).serverChanged(list.length), "info");
        return true;
      } catch (e) {
        mark(); // not published: this instance's next call relists
        if (d.live()) d.say(words(PLUGIN).relistFailed((e as Error).message), "warning");
        return false;
      }
    });
    queue = step;
    return step;
  };
  const self: Door = {
    slots: d.slots,
    grant: authDir(),
    live: d.live,
    settle(list, askedAt, always = false) {
      const settled = pendingAt > 0 && pendingAt <= askedAt;
      if (settled) pendingAt = 0;
      if (settled || always) void publish(list, askedAt);
    },
  };
  doors().add(self);

  /**
   * The one landing of every full list this instance fetched — its first list and each relist:
   * the bridge's owner instance (if another) and every instance of the same grant pending since
   * before the list was asked get it too; then this instance publishes it. `via` — the fetching slot.
   */
  const landed = (list: unknown[], askedAt: number, via?: Slot): Promise<boolean> => {
    const owner = via ? slotOwners().get(via) : undefined;
    for (const o of doors()) {
      if (o === self) continue;
      if (!o.live()) doors().delete(o);
      // The bridge's own instance had its server mark cleared by this list: it publishes it too.
      else if (owner && o.slots === owner) o.settle(list, askedAt, true);
      // An instance of the same grant pending since before this list: it lands there as well.
      else if (o.grant === self.grant) o.settle(list, askedAt);
    }
    return publish(list, askedAt);
  };

  let fetching = false;
  let next: Slot | null = null;
  const run = async (s: Slot): Promise<void> => {
    if (fetching) return void (next = s);
    fetching = true;
    try {
      const askedAt = Date.now();
      await landed(await listTools(s.bridge), askedAt, s);
    } catch (e) {
      mark(); // refused: the next call retries
      if (d.live()) d.say(words(PLUGIN).relistFailed((e as Error).message), "warning");
    } finally {
      fetching = false;
    }
    const again = next;
    next = null;
    if (again) await run(again);
  };
  return {
    landed,
    relist(s: Slot): void {
      void catalogSlot(s, d.slots, d.spare(), d.rootOf).then((b) => (b ? run(b) : mark()));
    },
    /**
     * After a call through `s`: a change kept pending relists by a full bridge for it — its own,
     * or a child's root's in any instance (the same lookup as at the change).
     */
    afterCall(s: Slot): void {
      if (!pendingAt) return;
      const since = pendingAt;
      pendingAt = 0;
      void (async () => {
        const root = s.child && s.session ? await d.rootOf(s.session).catch(() => null) : null;
        const b = fullSlot(s, root, d.slots, d.spare());
        if (b) return run(b);
        if (!pendingAt) pendingAt = since; // still no full bridge: keep it pending
      })();
    },
  };
}
