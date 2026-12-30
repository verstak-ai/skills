// The refuse door as the orchestrator calls it (graph @nks/nks-dev, node #12929; the door — word
// of #48): POST /cases/v1/realms/{realm}/invites/refuse {room, invite, reason} under the
// machine's account, no seat. 201 — a new refusal entry, 200 — the same code by the same account
// again; our take is withdrawn, the call is back in the queue. 409 call_not_open, 404
// call_unknown, 422 refusal_reason_invalid, an api without the door, no answer — logged, nothing
// else: the tact never waits on it.
import { refuseInvite } from "../shared/api/cases.ts";
import { positiveSeq, publicRealm } from "../shared/public-address.ts";
import { log } from "./streams.ts";

const TIMEOUT_MS = 5000;

/** Name the refusal in the case: told — the api took it; answered — it refused; unreached. */
export type Post = (
  realm: string,
  room: string,
  invite: number,
  reason: string,
) => Promise<{ fate: "told" | "answered" | "unreached"; entryId?: number }>;

export function refuseCall(base: string, token: string): Post {
  return async (realm, room, invite, reason) => {
    if (
      !publicRealm(realm) ||
      !positiveSeq(Number(room)) ||
      String(Number(room)) !== room ||
      !positiveSeq(invite)
    )
      return { fate: "unreached" };
    const at = `case ${room} invite ${invite}`;
    try {
      const res = await refuseInvite(
        base,
        realm,
        { room: Number(room), invite, reason },
        {
          headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
      );
      if (res.ok) {
        const receipt = (await res.json()) as Record<string, unknown>;
        if (
          receipt.realm !== realm ||
          receipt.room !== Number(room) ||
          !positiveSeq(receipt.entry_id)
        )
          return { fate: "unreached" };
        log(`${at}: the refusal ${reason} named in the case (${res.status})`);
        return { fate: "told", entryId: receipt.entry_id };
      }
      log(`${at}: the refusal ${reason} not served (${res.status})`);
      return {
        fate:
          res.status >= 500 || res.status === 429 || res.status === 408 ? "unreached" : "answered",
      };
    } catch {
      log(`${at}: the refusal ${reason} not confirmed`);
      return { fate: "unreached" };
    }
  };
}
