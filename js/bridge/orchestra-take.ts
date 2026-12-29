// The orchestrator takes the call before launch (graph @nks/nks-dev, nodes #12742, #12746; the
// door — word of #48 in case №6432): POST /cases/v1/realms/{realm}/invites/take {room, invite}
// under the machine's account, no seat. 201 — taken (a repeat by the same account too), the
// launch goes. 409 call_not_open (another account took it, it was withdrawn, someone joined, the
// case closed) and 404 call_unknown — no launch, the row stays refused with that code. An api
// without the door (404/405 with no such code), no answer or any other status — the take is not
// confirmed and nothing is launched (#15405: the taking precedes the launch); the same account's
// repeat is safe, so later tacts ask again within the bound of orchestra-relaunch.ts. A taken call
// without a raised seat returns to the queue by itself.
import { type TakeAnswer, takeInvite } from "../shared/api/cases.ts";
import { positiveSeq, publicRealm } from "../shared/public-address.ts";
import { log } from "./streams.ts";

/** The api said neither yes nor no: nothing is launched now, the take is asked again, bounded. */
export const TAKE_UNCONFIRMED = "take_unconfirmed";
const TIMEOUT_MS = 5000;
/** The refusals that hold the launch, each by its status. */
const HOLDS: Readonly<Record<string, number>> = { call_not_open: 409, call_unknown: 404 };

/** Take the call; null — launch, a code — the call is not ours to raise. Never throws. */
export type Take = (realm: string, room: string, invite: number) => Promise<string | null>;

const codesOf = (b: TakeAnswer): unknown[] => [
  b.code,
  ...(Array.isArray(b.errors)
    ? b.errors.flatMap((e) => [e?.rule, (e as { code?: unknown })?.code])
    : []),
];

export function takeCall(base: string, token: string): Take {
  return async (realm, room, invite) => {
    if (
      !publicRealm(realm) ||
      !positiveSeq(Number(room)) ||
      String(Number(room)) !== room ||
      !positiveSeq(invite)
    )
      return "invalid_launch_address";
    const at = `case ${room} invite ${invite}`;
    try {
      const res = await takeInvite(
        base,
        realm,
        { room: Number(room), invite },
        {
          headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
      );
      if (res.ok) {
        const receipt = await res.json();
        if (
          receipt.realm !== realm ||
          receipt.room !== Number(room) ||
          !positiveSeq(receipt.entry_id)
        )
          return "take_receipt_mismatch";
        log(`${at}: taken before the launch`);
        return null;
      }
      const text = await res.text().catch(() => "");
      let body: TakeAnswer = {};
      try {
        body = JSON.parse(text) as TakeAnswer;
      } catch {
        // not JSON: a route's own refusal
      }
      const held = codesOf(body).find(
        (c): c is string => typeof c === "string" && HOLDS[c] === res.status,
      );
      if (held) {
        log(`${at}: the take refused (${res.status} ${held}) — not launched`);
        return held;
      }
      log(`${at}: the take not served (${res.status})`);
    } catch {
      log(`${at}: take not confirmed`);
    }
    return TAKE_UNCONFIRMED;
  };
}
