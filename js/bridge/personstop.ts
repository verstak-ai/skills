// A session archived by a person is that person's «stop» (graph @nks/nks-dev, node #12759): its
// seats end by the account's hand — DELETE /places/v1/standings/{id} with the account's key and no
// X-NKS-Session-Id, the removal the api reads as a person's (the stop trace on the case–role
// pair is the api's, #12745). No vest goes: the vest's archive kind stays for an archive not by a
// person. The answer — the seat ids the api ended (2xx, or 410: already gone).
import { apiBase } from "../shared/api/door.ts";
import { revokeStanding } from "../shared/api/places.ts";
import { seatKeyOf } from "./deadseat.ts";
import { headers, TIMEOUT_MS } from "./orderack.ts";
import { apiRealm } from "./realms.ts";
import { log } from "./streams.ts";
import { type Standing } from "./transport.ts";

export async function endByPerson(
  places: Standing[],
  socket: string,
  ids: Map<string, string | null>,
): Promise<string[]> {
  const ended: string[] = [];
  const base = apiBase(socket);
  // The seats beside first: the platform keeps a channel's main seat while others stand on it.
  for (const s of [...places.slice(1), ...places.slice(0, 1)]) {
    const id = ids.get(seatKeyOf(s));
    if (!id) {
      log(`${seatKeyOf(s)}: archived by a person, but its seat id is not known — not removed`);
      continue;
    }
    try {
      const res = await revokeStanding(base, id, {
        headers: { ...headers(), "x-nks-realm": apiRealm(s.realm) },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok || res.status === 410) ended.push(id);
      else
        log(
          `${seatKeyOf(s)}: archived by a person — its removal refused: ${res.status} ${(await res.text().catch(() => "")).slice(0, 120)}`,
        );
    } catch (e) {
      log(`${seatKeyOf(s)}: archived by a person — its removal failed: ${(e as Error).message}`);
    }
  }
  return ended;
}
