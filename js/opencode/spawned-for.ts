// The stdio bridge cannot see prompts. Only the initial user prompt supplies this fallback.
// Session-local, never the server process's environment (graph @nks/nks-dev, #9959).
import { SPAWNED_FOR, tool } from "../delivery/index.ts";
import { isStrictEmptyStatusSeating, unset } from "../shared/busyargs.ts";
import { words } from "../shared/lang.ts";
import { publicRealm } from "../shared/public-address.ts";
import {
  isEmptySpawnPlaceholder,
  mergeSpawn,
  parseSpawn,
  sameSpawn,
  spawnReceipt,
  wirePair,
} from "../shared/spawned-for.ts";
import { spawnAdmission, type SpawnStart } from "./spawn-admission.ts";
import { createSpawnRetries } from "./spawn-retries.ts";

const targetOf = (args: Record<string, unknown>): string =>
  `${String(args.realm)}#${String(args.karta).replace(/^#/, "")}`;

/** A call that takes a seat. */
const takes = (name: string, args: Record<string, unknown>): boolean =>
  name === tool("stand") ||
  (name === tool("channel") && ["connect", "register", "mint"].includes(String(args.action)));

// A stand that does more than register: it must reach the bridge even on a held seat.
const STAND_ACTS = ["status", "room", "room_karta", "take", "mute_siblings", "repeat_knock"];

const takenWord = (e: SpawnStart | undefined, useCollab = false): string | null =>
  e?.pair && e.claimed && e.realm && !e.told
    ? words(SPAWNED_FOR).taken(e.realm, `№${e.pair.room}`, e.pair.invite, useCollab)
    : null;

export function createSpawnStarts(
  readContext: (session: string) => Promise<unknown>,
  loud: (word: string) => void = () => {},
) {
  const starts = new Map<string, SpawnStart>();
  const retries = createSpawnRetries(loud);
  return {
    /** The prompt hook failed: a seating this session ran without the confirmed pair counts once. */
    failed(session: string) {
      const e = starts.get(session);
      if (!e?.pair || e.claimed || !e.start || e.counted) return;
      e.counted = true;
      retries.failed(e.pair);
    },
    has(session: string) {
      return !!starts.get(session)?.pair;
    },
    /** The role the launch named for its home (#10598); none — the cover's. */
    karta(session: string): string | undefined {
      const k = starts.get(session)?.karta;
      return k === undefined ? undefined : String(k);
    },
    async cleanup(session: string, release: () => Promise<void>) {
      const entry = starts.get(session);
      if (!entry?.conflict) return;
      await (entry.cleanup ??= Promise.resolve(entry.start)
        .catch(() => {})
        .then(release));
    },
    start(session: string, run: () => Promise<string[]>) {
      const entry = starts.get(session);
      if (!entry?.pair || entry.claimed) return run();
      return (entry.start ??= Promise.resolve().then(run));
    },
    guard(session: string) {
      const e = starts.get(session);
      if (e?.error) throw e.error;
      if (e?.pair && !e.claimed) throw new Error(words(SPAWNED_FOR).echo());
    },
    verify(session: string, args: Record<string, unknown>, result: unknown) {
      if (args.spawned_for == null || isEmptySpawnPlaceholder(args.spawned_for)) return;
      const r = result as {
        isError?: boolean;
        structuredContent?: { place?: { name?: string } };
      } | null;
      const entry = starts.get(session);
      const name =
        r?.structuredContent?.place?.name ??
        (typeof args.name === "string" ? args.name : undefined);
      const receipt = r?.isError
        ? null
        : spawnReceipt(r?.structuredContent, parseSpawn(args.spawned_for, args.realm), { name });
      if (!receipt) {
        const error = new Error(words(SPAWNED_FOR).echo());
        // After the confirmed claim a failed registration again refuses this call only (№4050 [55]).
        if (entry && !entry.claimed) entry.error = error;
        throw error;
      }
      if (entry && !entry.claimed) {
        if (entry.pair) retries.confirmed(entry.pair);
        entry.claimed = true;
        entry.place = receipt.standing;
        entry.target ??= targetOf(args);
        // No graph named — no word, never one naming «undefined».
        entry.realm = typeof args.realm === "string" && args.realm ? args.realm : undefined;
      }
    },
    /** After the confirmed claim, until delivered: the case the seat was taken for — join it before work. */
    taken(session: string, useCollab = false): string | null {
      return takenWord(starts.get(session), useCollab);
    },
    /** The word went into a model request: told, not before — a lost request leaves it for the next. */
    delivered(session: string, sent: readonly string[]) {
      const e = starts.get(session);
      if (
        e &&
        [takenWord(e, false), takenWord(e, true)].some((word) => !!word && sent.includes(word))
      ) {
        e.told = true;
      }
    },
    prompt: spawnAdmission(starts, readContext, (pair) => retries.before(pair)),
    /**
     * A cover and the model name the graph @owner/slug, the pair rN: a taking call with a pair
     * goes under the rN its bridge gives (`short`), so the two are compared, never guessed.
     */
    async named(
      session: string,
      name: string,
      args: Record<string, unknown>,
      short: (realm: string) => Promise<string>,
    ): Promise<void> {
      const { realm, spawned_for: own } = args;
      const paired = own != null && !isEmptySpawnPlaceholder(own);
      if (!takes(name, args) || !(paired || starts.get(session)?.pair)) return;
      if (typeof realm === "string" && realm && !publicRealm(realm))
        args.realm = await short(realm);
    },
    /**
     * The pair onto a taking call; a word instead of the call when this session's seat already
     * holds that pair (`holding` — its bridge still holds a seat): no second registration.
     */
    apply(
      session: string,
      name: string,
      args: Record<string, unknown>,
      holding = true,
      useCollab = false,
    ): string | undefined {
      const entry = starts.get(session);
      if (entry?.error) throw entry.error;
      if (!takes(name, args)) return;
      if (entry?.pending) throw new Error(words(SPAWNED_FOR).initial());
      if (args.spawned_for === null || isEmptySpawnPlaceholder(args.spawned_for)) {
        delete args.spawned_for;
      }
      const target = targetOf(args);
      const explicit = Object.hasOwn(args, "spawned_for")
        ? parseSpawn(args.spawned_for, args.realm)
        : undefined;
      const pair = mergeSpawn(
        explicit,
        !entry?.target || entry.target === target ? entry?.pair : undefined,
      );
      if (!pair) return;
      if (holding && entry?.claimed && entry.place && entry.pair && sameSpawn(pair, entry.pair)) {
        const hasAct = STAND_ACTS.some((k) =>
          k === "status"
            ? typeof args.status === "string" && !isStrictEmptyStatusSeating(args)
            : !unset(args[k]),
        );
        // A busy line or a model on the held seat registers nothing: no pair goes, no receipt is
        // asked of its answer (#13942 — the repeated pair demanded a register's receipt).
        if (name === tool("stand") && hasAct) {
          delete args.spawned_for;
          return;
        }
        return words(SPAWNED_FOR).held(
          entry.place,
          entry.realm ?? String(args.realm),
          `№${pair.room}`,
          pair.invite,
          useCollab,
        );
      }
      if (entry && !entry.target) entry.target = target;
      if (args.realm !== pair.realm) throw new Error(words(SPAWNED_FOR).invalid());
      args.spawned_for = wirePair(pair);
    },
    forget(session: string) {
      starts.delete(session);
    },
  };
}
