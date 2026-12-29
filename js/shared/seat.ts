// A seat's identity for the bridge and the OpenCode plugin (graph @nks/nks-dev, nodes #5154,
// #5838, #5164): graph, role and name — one name in two graphs is two seats.

export interface SeatKey {
  realm: string;
  karta: string;
  name: string;
}

/**
 * A seat its bridge could not revoke, as a revoke by hand names it (graph @nks/nks-dev, #11232):
 * a satellite's name repeats in one session (`.sub-1`), so the hand revokes by the seat's
 * number (`standing=s<N>` in its graph) with its role; id — its address `rN/sN`; null — not known, the name is all there is.
 */
export interface LeftSeat extends SeatKey {
  id: string | null;
}

/**
 * Role as the board prints it (bare digits or a sentinel: agent, me, realm-owner) — one
 * normalization for writing the binding and for comparing (#5154).
 */
export const normKarta = (k: unknown): string =>
  String(k ?? "")
    .trim()
    .replace(/^#/, "");

/**
 * The seat name in an address (#11011): the tail after ":" of `@handle:name`, or the whole
 * bare name of a seat without a handle; "@" stands only before a handle, so a lone
 * `@handle` names no seat. "" — not a seat address.
 */
export function seatName(address: unknown): string {
  const t = typeof address === "string" ? address.trim() : "";
  const colon = t.indexOf(":");
  if (colon >= 0) return t.slice(colon + 1);
  return t.startsWith("@") ? "" : t;
}

/**
 * The same seat: the graphs compared only in the canonical @owner/slug — a graph not in that
 * form matches nothing (#5838), role normalized, name exact.
 */
export function sameSeat(a: SeatKey, b: SeatKey): boolean {
  const realm = String(a.realm ?? "").trim();
  const name = String(a.name ?? "").trim();
  return (
    realm.startsWith("@") &&
    realm === String(b.realm ?? "").trim() &&
    normKarta(a.karta) === normKarta(b.karta) &&
    !!name &&
    name === String(b.name ?? "").trim()
  );
}
