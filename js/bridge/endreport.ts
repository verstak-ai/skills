// The end of an agent's session, reported by one call (graph @nks/nks-dev, nodes #11362, #6593):
// the server holds the seat, the bridge only says the fact — POST <api>/channel/ws/{token}/event
// {event, session_id?}; the api ends that session's seats (all the channel's without session_id)
// and answers 200 {ended:[ids]}: ended[] is the authority. There is no other path: any other
// answer ends nothing here (api 0.212.0 carries the route on every battle). A 404
// ws_token_not_current ends nothing; a 403 or 422 is the api's refusal of the event: logged, no
// repeat.
import { apiBase } from "../shared/channel.ts";
import { namedFetch } from "../shared/http.ts";
import { endedOf, ruleOf, type Stop } from "./deadstop.ts";
import { seatsEnded } from "./muxlifecheck.ts";
import { log } from "./streams.ts";

/** How the agent's session ended, as the harness or the daemon saw it. */
export type EndEvent =
  "session_closed" | "session_deleted" | "process_died" | "run_ended" | "subagent_ended";

export const END_EVENTS: readonly EndEvent[] = [
  "session_closed",
  "session_deleted",
  "process_died",
  "run_ended",
  "subagent_ended",
];

export interface Reported {
  /** refused — the api refused the event itself (403, 422): nothing ended, no repeat. */
  how: Stop | "refused";
  why: string;
  ended: string[];
}

const NOT_CURRENT = "ws_token_not_current";

/** The end event by the socket's token. */
export async function reportEnd(
  socketUrl: string,
  event: EndEvent,
  session: string | null = null,
): Promise<Reported> {
  const token = new URL(socketUrl).pathname.split("/channel/ws/")[1];
  if (!token) return { how: "unknown", why: "no token in the socket address", ended: [] };
  let res: Response;
  try {
    res = await namedFetch(`${apiBase(socketUrl)}/channel/ws/${token}/event`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ event, ...(session ? { session_id: session } : {}) }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (e) {
    return { how: "unknown", why: (e as Error).message, ended: [] };
  }
  const body = (await res.text().catch(() => "")).trim();
  const why = `${res.status} ${body.slice(0, 120)}`;
  if (res.ok) {
    log(`the end (${event}) reported by the socket's token: ${why}`);
    const ended = endedOf(body);
    seatsEnded(ended); // only these are gone: a seat another live channel carries is spared
    return { how: "stopped", why, ended };
  }
  const rule = ruleOf(body);
  // Not current: another holder took the token or the seat ended — nothing ended.
  if (res.status === 404 && rule === NOT_CURRENT) return { how: "moved", why, ended: [] };
  // human_seat_needs_front, event_unknown, session_id_invalid: the event itself is refused.
  if (res.status === 403 || res.status === 422) {
    log(`the end (${event}) refused by the api (${rule ?? why}) — no repeat`);
    return { how: "refused", why, ended: [] };
  }
  return { how: "unknown", why, ended: [] };
}
