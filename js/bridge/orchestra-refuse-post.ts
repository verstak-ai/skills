// The refuse door as the orchestrator calls it (graph @nks/nks-dev, node #12929; the door — word
// of #48): POST /cases/v1/realms/{realm}/invites/refuse {room, invite, reason} under the
// machine's account, no seat. 201 — a new refusal entry, 200 — the same code by the same account
// again; our take is withdrawn, the call is back in the queue. 409 call_not_open, 404
// call_unknown, 422 refusal_reason_invalid, an api without the door, no answer — logged, nothing
// else: the tact never waits on it.
import { refuseInvite } from "../shared/api/cases.ts";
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
    const at = `case ${room} invite ${invite}`;
    try {
      const res = await refuseInvite(
        base,
        realm,
        { room, invite, reason },
        {
          headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
      );
      const text = await res.text().catch(() => "");
      if (res.ok) {
        log(`${at}: the refusal ${reason} named in the case (${res.status})`);
        let entryId: number | undefined;
        try {
          const value: unknown = JSON.parse(text);
          if (value && typeof value === "object" && "entry_id" in value) {
            const id = value.entry_id;
            if (typeof id === "number" && Number.isSafeInteger(id) && id > 0) entryId = id;
          }
        } catch {
          // A successful answer without a readable entry still confirms the code.
        }
        return { fate: "told", entryId };
      }
      log(`${at}: the refusal ${reason} not served (${res.status} ${text.slice(0, 160)})`);
      return {
        fate:
          res.status >= 500 || res.status === 429 || res.status === 408 ? "unreached" : "answered",
      };
    } catch (e) {
      log(`${at}: the refusal ${reason} did not reach the api (${(e as Error).message})`);
      return { fate: "unreached" };
    }
  };
}
