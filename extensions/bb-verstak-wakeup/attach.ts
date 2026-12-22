import {
  extractThreadIdFromCwd,
  normalizeKarta,
  parseStandingKey,
  type BridgePlace,
} from "./bridge.ts";

export interface Refusal {
  code: string;
  message: string;
  hint: string;
}

/** The name an orchestrator launch's seat gets (`<host>.<repo>.<model>.run-<12 hex>`). */
const LAUNCH_NAME = /\.run-[0-9a-f]{12}$/u;

/**
 * Whether this plugin may hold a seat's door. An orchestrator launch's seat is not its: the
 * bridge's orchestrator wakes that thread itself, and a second watcher would wake it twice.
 * A bridge newer than 4.16.0 says so (`orchestra` in status); an older one says nothing, and
 * then the launch's seat name tells — as it does for a seat status does not list.
 */
export function refuseAttach(standingKey: string, place: BridgePlace | undefined, targetThread?: string): Refusal | null {
  const name = place?.name ?? parseStandingKey(standingKey)?.name ?? "";
  const launch = place?.orchestra ?? LAUNCH_NAME.test(name);
  if (place?.satellite)
    return { code: "satellite", message: "This seat belongs to a subagent.", hint: "Attach the parent seat." };
  if (place && hearsItself(place))
    return { code: "hears_itself", message: "This harness receives its own frames.", hint: "End your turn normally." };
  if (targetThread && place?.bbThread && place.bbThread !== targetThread)
    return { code: "other_thread", message: "This seat belongs to another BB thread.", hint: "Attach from the thread that took the seat." };
  if (!launch) return null;
  return {
    code: "orchestra_run",
    message: `${standingKey} is an orchestrator launch's seat: the bridge's orchestrator wakes its thread`,
    hint: "Nothing to attach: end your turn, the orchestrator wakes this thread on the next word.",
  };
}

/**
 * The bridge's places for an attach. Unreadable, nothing attaches: without them the plugin
 * cannot tell an orchestrator launch's seat, and attaching one would wake its thread twice.
 */
export async function attachPlaces(read: () => Promise<BridgePlace[]>): Promise<BridgePlace[] | Refusal> {
  try {
    return await read();
  } catch (err) {
    return {
      code: "bridge_status_failed",
      message: `verstak-bridge status --json failed: ${err instanceof Error ? err.message : String(err)}`,
      hint: "Run `node ~/.verstak-bridge/verstak-bridge.mjs status` to see why; attach again when it answers.",
    };
  }
}

/** The BB thread a seat's session runs for: by the bridge's word, else by a personal-workspace path. */
export const threadOf = (place: BridgePlace): string | null =>
  place.bbThread ?? extractThreadIdFromCwd(place.cwd);

/** The harness takes its seat's frames itself (the bridge notifies it): a watcher would wake it twice. */
const hearsItself = (place: BridgePlace): boolean => /^(?:opencode|pi)(?:-|$)/u.test(place.harness);

/** What the caller of a keyless attach knows: its thread, the thread's folder, optional filters. */
export interface SeatQuery {
  threadId: string;
  /** The folder of the thread's environment; null — unknown. */
  threadPath: string | null;
  realm?: string;
  karta?: string;
  name?: string;
}

const attachCommands = (places: readonly BridgePlace[]): string =>
  places.map((p) => `\`bb verstak attach ${p.standingKey}\` (${p.realm} #${p.karta})`).join("; ");

/**
 * The seat of this thread for an attach without a key: the one whose session runs for the
 * thread; a bridge that does not say — the one held in the thread's own folder. Another
 * thread's seat is never picked. Not exactly one — a refusal with the ready commands.
 */
export function pickSeat(
  places: readonly BridgePlace[],
  query: SeatQuery,
  boundTo: (standingKey: string) => string | undefined,
): BridgePlace | Refusal {
  const asked = places.filter(
    (p) =>
      !p.satellite &&
      (!query.realm || p.realm === query.realm) &&
      (!query.karta || normalizeKarta(p.karta) === query.karta) &&
      (!query.name || p.name === query.name),
  );
  // Bound to another thread by an explicit attach: its frames go there, only a key moves them.
  const elsewhere = (p: BridgePlace): boolean =>
    (boundTo(p.standingKey) ?? query.threadId) !== query.threadId;
  const mine = asked.filter(
    (p) => p.bbThread === query.threadId || (threadOf(p) === query.threadId && !elsewhere(p)),
  );
  const attachable = mine.filter((p) => !hearsItself(p));
  if (attachable.length === 1) return attachable[0]!;
  if (attachable.length > 1)
    return {
      code: "standing_ambiguous",
      message: `this thread holds ${attachable.length} Verstak standings`,
      hint: `Attach each you want woken: ${attachCommands(attachable)}.`,
    };
  if (mine.length)
    return {
      code: "hears_itself",
      message: `${mine[0]!.standingKey}: its harness (${mine[0]!.harness}) takes the frames itself`,
      hint: "Nothing to attach: just end your turn.",
    };
  const unknown = asked.filter(
    (p) =>
      threadOf(p) === null &&
      !hearsItself(p) &&
      !refuseAttach(p.standingKey, p) &&
      !elsewhere(p),
  );
  // The folder tells only on a bridge that names no threads: a newer one's null is a session
  // outside BB, whose seat in the same folder is not this thread's.
  const here = unknown.filter(
    (p) => p.bbThread === undefined && query.threadPath !== null && p.cwd === query.threadPath,
  );
  if (here.length === 1) return here[0]!;
  const listed = here.length ? here : unknown;
  if (!listed.length)
    return {
      code: "standing_not_found",
      message: "no live Verstak standing of this thread found in verstak-bridge status",
      hint: "Call verstak_stand first, then run `bb verstak places` to inspect live standing keys.",
    };
  return {
    code: "standing_ambiguous",
    message: "the bridge does not say which live standing is this thread's",
    hint: `Attach yours — the seat verstak_stand named in this session, no other: ${attachCommands(listed)}.`,
  };
}

/**
 * Seats to attach on their own: held, nobody listening, not an orchestrator launch nor a
 * subagent's satellite, of a known BB thread, not bound yet and not detached by hand.
 */
export function autoAttachable(
  places: readonly BridgePlace[],
  isBound: (standingKey: string) => boolean,
  detached: ReadonlySet<string>,
): Array<{ place: BridgePlace; threadId: string }> {
  const out: Array<{ place: BridgePlace; threadId: string }> = [];
  for (const place of places) {
    if (place.listening || place.satellite || hearsItself(place)) continue;
    if (refuseAttach(place.standingKey, place)) continue;
    if (detached.has(place.standingKey) || isBound(place.standingKey)) continue;
    const threadId = threadOf(place);
    if (threadId) out.push({ place, threadId });
  }
  return out;
}
