// (graph @nks/nks-dev, node #15405)
export const positiveSeq = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;
export const publicRealm = (value: unknown): value is string =>
  typeof value === "string" && /^r[1-9]\d*$/.test(value) && positiveSeq(Number(value.slice(1)));
export const standingKey = (realm: unknown, seq: unknown): string =>
  publicRealm(realm) && positiveSeq(seq) ? `${realm}/s${seq}` : "";
export function seatKey(v: unknown): string {
  if (!v || typeof v !== "object") return "";
  const { realm, standing_seq } = v as Record<string, unknown>;
  return standingKey(realm, standing_seq);
}
export function orderKey(v: unknown): string {
  if (!v || typeof v !== "object") return "";
  const { realm, order_seq } = v as Record<string, unknown>;
  return publicRealm(realm) && positiveSeq(order_seq) ? `${realm}-o${order_seq}` : "";
}
export function seatFields(key: string) {
  const [realm, id, ...extra] = key.split("/");
  const standing_seq = Number(id?.slice(1));
  if (extra.length || !key || standingKey(realm, standing_seq) !== key)
    throw new Error("invalid_standing_address");
  return { realm, standing_seq };
}
/** The seat as a tool's arguments name it: its graph and `standing=s<N>` (#15404). */
export function seatArgs(key: string): { realm: string; standing: string } {
  const { realm, standing_seq } = seatFields(key);
  return { realm, standing: `s${standing_seq}` };
}
export function deliveryKey(
  frame?: { realm?: unknown; channel_seq?: unknown; frame_seq?: unknown } | null,
): string {
  if (!frame) return "";
  const { realm, channel_seq, frame_seq } = frame;
  return publicRealm(realm) && positiveSeq(channel_seq) && positiveSeq(frame_seq)
    ? `${realm}/c${channel_seq}/f${frame_seq}`
    : "";
}
export function caseAddress(room: unknown): string {
  if (!room || typeof room !== "object") return "";
  const { realm, seq } = room as Record<string, unknown>;
  return publicRealm(realm) && positiveSeq(seq) ? `${realm}|${seq}` : "";
}
export function heldSeat(v: unknown, channel?: number): boolean {
  if (!seatKey(v)) return false;
  const x = v as Record<string, unknown>;
  return (
    positiveSeq(x.channel_seq) &&
    (!channel || channel === x.channel_seq) &&
    positiveSeq(x.holder_gen) &&
    (x.secretary == null || !!seatKey(x.secretary)) &&
    (x.satellite_of == null || !!seatKey(x.satellite_of)) &&
    typeof x.standing === "string" &&
    !!x.standing &&
    !Object.hasOwn(x, "standing_id") &&
    !Object.hasOwn(x, "seat_id")
  );
}
function legacyAddress(v: unknown): boolean {
  return (
    !!v &&
    typeof v === "object" &&
    [
      "id",
      "room_id",
      "channel_id",
      "frame_id",
      "message_id",
      "standing_id",
      "seat_id",
      "to_standing_id",
      "from_standing_id",
      "realm_id",
      "user_id",
      "karta_node_id",
    ].some((k) => Object.hasOwn(v, k))
  );
}
export function addressed(f: Record<string, unknown>, normalized = false): boolean {
  const room = f.room as Record<string, unknown> | undefined;
  return (
    (normalized || !legacyAddress(f)) &&
    !legacyAddress(room) &&
    !legacyAddress(f.to) &&
    !legacyAddress(f.from) &&
    (f.message_seq == null || positiveSeq(f.message_seq)) &&
    publicRealm(f.realm) &&
    seatKey(f.to).startsWith(`${f.realm}/`) &&
    (room == null ||
      (!!caseAddress(room) &&
        room.realm === f.realm &&
        positiveSeq(room.entry_id) &&
        (f.entry_id === undefined || f.entry_id === room.entry_id)))
  );
}
