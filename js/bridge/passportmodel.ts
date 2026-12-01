// The seat's model follows the harness (graph @nks/feedback, node #334): the model is fixed by the
// stand call, while the harness's usage tick names the session's model as it is now. A changed
// one goes to the seat by PATCH /standings/{id} {"model": …} — the call modelclear.ts makes with
// null (api 0.123.0) — not by register: under the dispatcher the numbers ride the tact and
// register is not replayed for them. The wanted model is named by every later register at once.
// One PATCH per seat in flight; the next goes after it. A register and a PATCH are not ordered
// at the server, so a register answered with another model than the wanted one — sent before the
// tick, landing after the PATCH — owes one more PATCH, after any in flight (the re-queue variant):
// the bridge's record is what the server last confirmed, never an assumption.
import { apiBase } from "../shared/channel.ts";
import { namedFetch } from "../shared/http.ts";
import { scoped } from "../shared/scope.ts";
import { heldPlaces, standingIdIn } from "./hold.ts";
import { H } from "./holdstate.ts";
import { headers, TIMEOUT_MS } from "./orderack.ts";
import { rememberModel, seatModelOf } from "./placefields.ts";
import { apiRealm, sameRealm } from "./realms.ts";
import { rememberedPlace, standingIdOf } from "./standing.ts";
import { log } from "./streams.ts";
import { state } from "./transport.ts";
import type { JsonRpcMessage } from "./types.ts";

interface Seat {
  want: string;
  /** The model the server last confirmed for the seat (register or PATCH answer). */
  confirmed: string;
  /** A register answered with another model since the last PATCH left: send once more. */
  owed: boolean;
  busy: boolean;
}
const S = scoped(() => new Map<string, Seat>());
const seatOf = (id: string): Seat => {
  let s = S.get(id);
  if (!s) S.set(id, (s = { want: "", confirmed: "", owed: false, busy: false }));
  return s;
};

async function patch(id: string, url: string, realm: string, model: string): Promise<boolean> {
  try {
    const res = await namedFetch(`${apiBase(url)}/standings/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { ...headers(), "x-nks-realm": apiRealm(realm) },
      body: JSON.stringify({ model }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) log(`seat model ${model} not set: ${res.status}`);
    return res.ok;
  } catch (e) {
    log(`seat model ${model} not set: ${(e as Error).message}`);
    return false;
  }
}

async function drain(id: string, realm: string): Promise<void> {
  const s = seatOf(id);
  const url = H.currentUrl;
  if (s.busy || !url) return;
  s.busy = true;
  try {
    while (s.want && (s.owed || s.want !== s.confirmed)) {
      const m = s.want;
      s.owed = false;
      if (!(await patch(id, url, realm, m))) break; // refused or lost: the next tick or register tries
      s.confirmed = m;
    }
  } finally {
    s.busy = false;
  }
}

/** The usage tick's model: wanted at once (later registers name it), patched onto the seat. */
export async function followSeatModel(model: unknown, realm: string): Promise<void> {
  const want = seatModelOf(model);
  const id = standingIdIn(realm);
  if (!want || !id) return;
  const s = seatOf(id);
  if (want === s.want && !s.owed && want === s.confirmed) return;
  s.want = want;
  rememberModel(want);
  await drain(id, realm);
}

/** The seat calls that name the model. */
export const SEAT_CALLS = new Set(["register", "connect", "mint"]);

/**
 * The held seat an accepted seat call was for: by the standing id its answer names, else by graph,
 * role and name as the binding stores them (rememberedPlace). A seat this bridge does not hold —
 * null: standingIdIn alone would give the main seat's id for an unknown graph.
 */
function heldSeatOf(
  args: Record<string, unknown>,
  reply: JsonRpcMessage,
): { id: string; realm: string } | null {
  const held = heldPlaces()
    .map((p) => ({ id: standingIdIn(p.realm), realm: p.realm }))
    .filter((h): h is { id: string; realm: string } => !!h.id);
  const named = standingIdOf(reply);
  if (named) return held.find((h) => h.id === named) ?? null;
  const want = rememberedPlace(args.realm, args.karta, args.name);
  const seat = [state.standing, ...state.places].find(
    (p) =>
      !!p &&
      sameRealm(p.realm, want.realm) &&
      String(p.karta) === want.karta &&
      (p.name ?? "") === (want.name ?? ""),
  );
  return (seat && held.find((h) => h.realm === seat.realm)) ?? null;
}

/** A seat call (register/connect/mint) the server accepted with `model`: confirmed, or owed a PATCH. */
export function seatCallModel(args: Record<string, unknown>, reply: JsonRpcMessage): void {
  const sent = seatModelOf(args.model);
  const seat = sent ? heldSeatOf(args, reply) : null;
  if (!seat) return;
  const { id, realm } = seat;
  const s = seatOf(id);
  s.confirmed = sent;
  if (!s.want || sent === s.want) return;
  s.owed = true;
  void drain(id, realm).catch(() => {});
}
