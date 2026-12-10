// The identity against which register is checked comes from our connect/held, not its claim.
import { scoped } from "../shared/scope.ts";
import { normKarta } from "../shared/seat.ts";
import { type SpawnIdentity, type SpawnReceipt } from "../shared/spawned-for.ts";
import { seatField } from "./fields.ts";
import { holdsStanding, standingIdIn } from "./hold.ts";
import { keyOf } from "./holdrecord.ts";
import { canonRealm } from "./realms.ts";
import { state } from "./transport.ts";

type Asked = { realm?: unknown; karta?: unknown; name?: unknown };
const key = (a: Asked): string =>
  keyOf(canonRealm(a.realm), normKarta(a.karta), String(a.name ?? ""));
const S = scoped(() => ({
  identities: new Map<string, SpawnIdentity>(),
  receipts: new Map<string, SpawnReceipt>(),
  /** The seats behind the receipts, as asked. */
  claimed: new Map<string, Asked>(),
}));

export function noteClaimSeat(a: Asked, structured: unknown): void {
  const seat = seatField(structured, "connect");
  if (!seat) return;
  S.identities.set(key(a), {
    ...(seat.seat_id ? { seat_id: seat.seat_id } : {}),
    ...(seat.standing ? { standing: seat.standing } : {}),
    name: String(a.name ?? ""),
  });
}

export function claimIdentity(a: Asked): SpawnIdentity {
  const known = S.identities.get(key(a));
  if (known?.seat_id || known?.standing) return known;
  const id = holdsStanding(canonRealm(a.realm), normKarta(a.karta), String(a.name ?? ""))
    ? standingIdIn(canonRealm(a.realm))
    : null;
  return id ? { seat_id: id, name: String(a.name ?? "") } : {};
}

export const noteClaimReceipt = (a: Asked, receipt: SpawnReceipt): void => {
  S.receipts.set(key(a), receipt);
  S.claimed.set(key(a), a);
};
export const claimReceipt = (a: Asked): SpawnReceipt | undefined => S.receipts.get(key(a));

/**
 * The session holds a seat its launch claim confirmed, bound in its present server session
 * (#12942, #12935): a later refused register is that one call's error — the launch is admitted,
 * its seat stays bound, nothing more is shut. A binding the server session lost and the replay
 * could not restore is no seat held: that refusal stays lasting (#9959).
 */
export const launchSeatHeld = (): boolean =>
  !!state.sessionId &&
  state.standingSession === state.sessionId &&
  [...S.claimed.values()].some((a) =>
    holdsStanding(canonRealm(a.realm), normKarta(a.karta), String(a.name ?? "")),
  );
