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
// A narrow mediator root's landing (#13267) publishes the root's own narrow list at once —
// carrying the grant's last known satellite set (narrow-catalog.ts), so a warm relist does
// not take the merged reads off — the cold window (#8742) never waits on the catalogue
// bridge. The satellite listing then merges under the root's own entries and republishes
// under the same asked_at: a list a newer landing has already superseded drops the merge;
// `asked_at` equal applies it. The first phase lands into a pending neighbour of the grant
// without settling it — the merge of the same asked_at still owes that instance; only the
// merged phase (or a newer list) settles it. Only the fetching instance lists; the
// instances its lists settle get them as they landed.
//
// Publication is each instance's own choke point: every list that lands in an instance's catalog
// — its first list, its relists, a list fetched by another instance (through a bridge this one
// owns, or while this one was pending) — goes through this instance's one serialized queue and
// `applyList` (the asked_at rule, the commit only after reload). A publish that fails leaves THIS
// instance pending.
/* eslint-disable @typescript-eslint/no-explicit-any -- globalThis registry */
import { GLOBAL_PREFIX, OPENCODE, PLUGIN } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { latchSessionCapabilities } from "../shared/session-caps.ts";
import { applyList, authDir, type Catalog, listReplaces, listTools } from "./bridge-io.ts";
import {
  knownSatellite,
  narrowLanding,
  profileFromListed,
  rememberSatellite,
  satellitePhase,
  underRoot,
} from "./narrow-catalog.ts";
import type { Slot } from "./slot.ts";
import { heldInProcess, slotOwners } from "./twins.ts";

/** How long a refusal waits for the bridge's fresh list: a stuck answer leaves the refusal as judged. */
const REPROFILE_MS = 5_000;

/** The promise's value, or null when it failed or took longer. */
function within<T>(work: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cap = new Promise<null>((r) => {
    timer = setTimeout(() => r(null), ms);
    timer.unref?.();
  });
  return Promise.race([work.catch(() => null), cap]).finally(() => clearTimeout(timer));
}

/** One list into an instance's catalog, with the moment it was asked. */
export type Publish = (list: unknown[], askedAt: number) => Promise<boolean>;

/** An instance's catalog door in the process registry. */
interface Door {
  slots: object;
  grant: string;
  live: () => boolean;
  /**
   * A list asked at `askedAt`: settles a change pending since no later and lands; `always` —
   * lands anyway; `hold` — lands into a pending instance without settling it: the merged
   * phase of the same asked_at still owes that instance (#13267).
   */
  settle: (list: unknown[], askedAt: number, always?: boolean, hold?: boolean) => void;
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
  /** One satellite listing for a narrow landing (#13267); null — none, the list lands as it is. */
  satellite: () => Promise<readonly unknown[] | null>;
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
    settle(list, askedAt, always = false, hold = false) {
      const pending = pendingAt > 0 && listReplaces(askedAt, pendingAt);
      const settled = pending && !hold;
      if (settled) pendingAt = 0;
      if (settled || always || (hold && pending)) void publish(list, askedAt);
    },
  };
  doors().add(self);
  // The grant's last known satellite set starts from the cached catalog (#13267): a warm
  // restart's first narrow landing does not take the merged reads off before the merge. The
  // state's asked_at — 0 for a fresh catalog — keeps the seed below any live listing.
  if (d.state.listed.length) rememberSatellite(self.grant, d.state.listed, d.state.askedAt);

  /**
   * The one landing of every full list this instance fetched — its first list and each relist:
   * the bridge's owner instance (if another) and every instance of the same grant pending since
   * before the list was asked get it too; then this instance publishes it. `via` — the fetching slot.
   *
   * A narrow mediator root's list (#13267) lands AT ONCE — the cold window (#8742) never waits
   * on the catalogue bridge — carrying the grant's last known satellite set, so a warm relist
   * keeps the merged reads while the fresh listing answers. That listing merges under the root's
   * own entries in the background and lands as its own republish under the same asked_at: a list
   * a newer landing has already superseded drops the merge, and a pending recipient of the first
   * phase settles only with the merged phase of that asked_at.
   */
  const landed = (list: unknown[], askedAt: number, via?: Slot): Promise<boolean> => {
    if (via && !via.child) {
      const profile = profileFromListed(list);
      via.listedProfile = profile;
      if (via.session) latchSessionCapabilities(via.session, profile, self.grant);
    }
    const settle = (l: unknown[], hold = false): void => {
      const owner = via ? slotOwners().get(via) : undefined;
      for (const o of doors()) {
        if (o === self) continue;
        if (!o.live()) doors().delete(o);
        // The bridge's own instance had its server mark cleared by this list: it publishes it too.
        else if (owner && o.slots === owner) o.settle(l, askedAt, true);
        // An instance of the same grant pending since before this list: it lands there as well —
        // the narrow first phase holds its pending: the merge of this asked_at still owes it.
        else if (o.grant === self.grant) o.settle(l, askedAt, false, hold);
      }
    };
    const land = (l: unknown[], hold = false): Promise<boolean> => {
      settle(l, hold);
      return publish(l, askedAt);
    };
    if (!narrowLanding(list)) return land(list);
    const published = land(underRoot(list, knownSatellite(self.grant)), true);
    void satellitePhase(list, d.satellite)
      .then((phase) => {
        if (!phase) return; // no listing — the narrow list stays as it landed
        // The known set takes only a listing asked strictly later than the one it carries:
        // a late answer of an older asked_at must not roll it back (#13267).
        rememberSatellite(self.grant, phase.listing, askedAt);
        settle(phase.full);
        void publish(phase.full, askedAt);
      })
      .catch(() => {});
    return published;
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
    /**
     * Before a refusal by the slot's last list: ask its bridge once more — a 402 answer opens
     * tools a moment before the relist it starts lands (#14618).
     */
    async reprofiled(s: Slot | undefined): Promise<void> {
      if (!s?.listedProfile || s.bridge.failure) return;
      const askedAt = Date.now();
      const list = await within(listTools(s.bridge), REPROFILE_MS);
      if (list && profileFromListed(list) !== s.listedProfile) void landed(list, askedAt, s);
    },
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
