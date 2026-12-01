// A seat a session released by its own act through one of its bridges, heard ended by another
// bridge of the same harness session (graph @nks/nks-dev, node #11496): after a self-update with
// the previous plugin instance still loaded, the session has two thin bridges in the machine's
// daemon; the new one takes the seat back and then replaces it (a provisional seat released for
// the explicit stand), and the old one's socket of it hears 4001 or standing_ended. That is the
// session's own release, never an owner's stop (#7439): the seat goes quietly.
// The note names the exact seat life released — its platform standing id: a re-take of the same
// name is a new seat with a new id the note never matches. It quiets only the end the server
// signs as a revoke by a session of the seat's own account (revoked:self); the owner's
// revoked:person, revoked:silent, any other or none — a stop, note or not. The note lives only
// while the own revoke is in flight (the 4001 may beat its answer) or accepted: a refusal, a
// transport error or an unknown outcome drops it at once — the seat lives on. Accepted, it is
// spent on its first match or after a short while; the daemon's sessions share it (process-wide).
import { log } from "./streams.ts";

const WINDOW_MS = 30_000;
/** The close reason of a revoke by a session of the seat's own account (stophold.ts). */
const OWN = "revoked:self";
const notes = new Map<string, number>();

/** This bridge revokes the seat life `id` as its harness session's own act. */
export function noteOwnRelease(id: string | null): void {
  if (!id) return;
  const now = Date.now();
  for (const [k, at] of notes) if (now - at > WINDOW_MS) notes.delete(k);
  notes.set(id, now);
}

/** The own revoke of seat life `id` was not accepted (refused, failed, unknown): the seat lives — no note. */
export function dropOwnRelease(id: string | null): void {
  if (id) notes.delete(id);
}

/** The end (`what`, `reason`) of seat life `id` is the session's own release by another of its bridges. */
export function releasedBySibling(id: string | null, reason: string, what: string): boolean {
  if (!id || reason !== OWN) return false;
  const at = notes.get(id);
  if (at === undefined || Date.now() - at > WINDOW_MS) return false;
  notes.delete(id);
  log(`seat ${id}: ${what} — released by another bridge of this session, not a stop (#11496)`);
  return true;
}
