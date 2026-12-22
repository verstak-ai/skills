// The MCP session each seat of this process is bound in (graph @nks/nks-dev, nodes #188, #12941;
// case №6456 [25]): the session id rides to the platform as X-NKS-Session-Id on every call of that
// session, and the platform binds the seat to it at its register — a register, a rebind into a
// new session, the handshake's standing header. A revoke carrying exactly that session is the
// seat's own hand (ended_by self); without it, or with another session, it is a person's. The
// daemon's orchestrator reads it to revoke the seat of a run whose process died. Process-wide, by
// seat id: the daemon's sessions and its orchestrator share it; a restarted daemon knows none.
import { log } from "./streams.ts";

const bound = new Map<string, string>();

/** The main seat's id as the session holds it, handed down at load (standing.ts): this module
 * cannot import the session's state back. */
let mainSeat: () => string | null = () => null;
export const mainSeatIdBy = (read: () => string | null): void => {
  mainSeat = read;
};

/** Who hears that a seat is bound again (dshparkhand.ts): handed down, as mainSeatIdBy. */
const boundHearers: ((seat: string) => void)[] = [];
export const onSeatBound = (hear: (seat: string) => void): void => {
  boundHearers.push(hear);
};

/** The seat is bound in `session` now; `seat` — the main seat by default. */
export function seatBoundIn(session: string | null, seat: string | null = mainSeat()): void {
  if (!session || !seat) return;
  bound.set(seat, session);
  for (const hear of boundHearers) hear(seat);
}

/** The session's standing bound by the server's sign on the handshake's standing header
 * (transport.ts, #11403): the session is the binding now, the seat's session with it, said once. */
export function boundByHeaderSign(s: {
  sessionId: string | null;
  standingSession: string | null;
  standing: { name?: string } | null;
}): void {
  s.standingSession = s.sessionId;
  seatBoundIn(s.sessionId);
  log(
    `standing bound by the handshake header (${s.standing?.name ?? "unnamed"}) — no register replay`,
  );
}

/** The MCP session the seat was last bound in; null — not known to this process. */
export const seatSessionOf = (seat: string): string | null => bound.get(seat) ?? null;

/** The seat is over, or waits for its holder (the end notice's `waiting`, #12730): its binding
 * is forgotten — a revoke with that session would be read as a person's (LAB 10.12, pi U12946). */
export const forgetSeat = (seat: string): void => {
  bound.delete(seat);
};

/** The MCP session closed (sessionclose.ts): no seat is held in it any more. */
export function sessionEnded(session: string): void {
  for (const [seat, s] of bound) if (s === session) bound.delete(seat);
}
