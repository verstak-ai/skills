// The end of an agent's session, reported by one call (graph @nks/nks-dev, nodes #11362, #6593,
// #12759, #12730): the server holds the seat, the bridge only says the fact — POST
// <api>/places/v1/channel/ws/{token}/event. The local session's end goes as the vest {event:
// session_ended, harness_session_id?, reason}: the api ends at once only the seats bound to that
// harness session under reason harness_session_deleted, the others wait for their holder's
// return; its 200 {ended:[ids], waiting:[ids]} is the authority. An api that does not know the
// vest (422 event_unknown — before LAB's 0.218.1-15) gets today's event {event, session_id?} once,
// and that api base keeps it for the process's life. A satellite's end keeps today's event. The
// end of the main seat's hold by the bridge itself (#12779) goes as the vest only. A 404
// ws_token_not_current ends nothing; another 403 or 422 is the api's refusal: logged, no repeat.
import { type ChannelEvent, channelTokenOf, postChannelEvent } from "../shared/api/channel.ts";
import { apiBase } from "../shared/api/door.ts";
import { seatKey } from "../shared/public-address.ts";
import { channelSessionOf } from "./channelnamed.ts";
import { endedOf, ruleOf, type Stop } from "./deadstop.ts";
import { seatsEnded } from "./muxlifecheck.ts";
import { forgetSeat } from "./seatsession.ts";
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

/**
 * The vest's reason for each end of the local session the bridge reports (#12759): the harness's
 * word — deleted, or archived (by whom: `harness_session_archived:<who>`; the api has no field
 * for who, the reason carries it), and the thin bridge's input closed without a word. Only
 * harness_session_deleted ends the seat at once on the api; any other reason is a wait.
 */
const REASON: Partial<Record<EndEvent, string>> = {
  session_deleted: "harness_session_deleted",
  session_closed: "harness_session_archived",
  process_died: "bridge_input_closed",
};

export interface Reported {
  /** refused — the api refused the event itself (403, 422): nothing ended, no repeat. */
  how: Stop | "refused";
  why: string;
  ended: string[];
  /** The seats the api keeps waiting for their holder's return (the vest, a reason not deleted). */
  waiting: string[];
}

export interface EndOptions {
  /** Override the channel's remembered harness session. */
  session?: string;
  /** Today's event, not the vest: a satellite's end. */
  legacy?: boolean;
  /** Who archived the session (the harness's word), carried in the reason. */
  by?: string | null;
  /** No fallback to today's event: under bb it would end a seat that waits (runend.ts). */
  vestOnly?: boolean;
  /** The vest's reason, in place of the event's: the end of the main seat's hold (reportHoldEnd). */
  reason?: string;
}

/** The vest's reason when the session ends by the end of its main seat's hold (#12779). */
export const HOLD_ENDED = "main_seat_hold_ended";

/**
 * The session ends by the end of its main seat's hold (graph @nks/nks-dev, nodes #12779,
 * #12761): the vest goes by the seat's own token before the revoke or the stop's outcome ends
 * the seat — after it the token is dead. `by` says who ended the hold. Vest only: today's event
 * would end the seat itself, ahead of the move that ends it.
 */
export const reportHoldEnd = (socketUrl: string, by: string): Promise<Reported> =>
  reportEnd(socketUrl, "run_ended", { reason: `${HOLD_ENDED}:${by}`, vestOnly: true });

const NOT_CURRENT = "ws_token_not_current";
const UNKNOWN = "event_unknown";
/** The api bases that refused the vest as unknown: today's event for the process's life. */
const legacyBases = new Set<string>();

const idsOf = (body: string, key: "waiting"): string[] => {
  try {
    const v = (JSON.parse(body) as Record<string, unknown>)?.[key];
    return Array.isArray(v) ? v.map(seatKey).filter(Boolean) : [];
  } catch {
    return [];
  }
};

/**
 * The end event by the socket's token, naming the harness session the channel's dispatcher
 * subscription named (channelnamed.ts, case №6388): without it the api takes every seat of the
 * channel, neighbours' too. A harness naming no session has its run named by the bridge
 * (holdrecord.ts channelSession); only a seat on its own per-seat socket goes without it, as
 * before: the precondition is that such a channel carries only the seats this bridge opened.
 */
export async function reportEnd(
  socketUrl: string,
  event: EndEvent,
  opts: EndOptions = {},
): Promise<Reported> {
  const token = channelTokenOf(socketUrl);
  if (!token)
    return { how: "unknown", why: "no token in the socket address", ended: [], waiting: [] };
  const base = apiBase(socketUrl);
  const session = opts.session ?? channelSessionOf(token);
  const reason = opts.legacy ? undefined : (opts.reason ?? REASON[event]);
  const vest = !!reason && !legacyBases.has(base);
  if (!vest && opts.vestOnly)
    return { how: "refused", why: "the api knows no vest", ended: [], waiting: [] };
  const why = opts.by && event === "session_closed" ? `${reason}:${opts.by}` : reason;
  const body: ChannelEvent = vest
    ? { event: "session_ended", ...(session ? { harness_session_id: session } : {}), reason: why }
    : { event, ...(session ? { session_id: session } : {}) };
  const said = vest ? `session_ended ${why}` : event;
  const at = { base, token };
  const r = await post(at, body, said, session);
  if (vest && r.how === "refused" && r.rule === UNKNOWN) {
    legacyBases.add(base);
    log(`the api at ${base} knows no session_ended — today's event (${event}) from now on`);
    if (opts.vestOnly) return r;
    return post(at, { event, ...(session ? { session_id: session } : {}) }, event, session);
  }
  return r;
}

async function post(
  at: { base: string; token: string },
  body: ChannelEvent,
  said: string,
  session: string | null,
): Promise<Reported & { rule?: string | null }> {
  let res: Response;
  try {
    res = await postChannelEvent(at.base, at.token, body, {
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(5000),
    });
  } catch (e) {
    return { how: "unknown", why: (e as Error).message, ended: [], waiting: [] };
  }
  const text = (await res.text().catch(() => "")).trim();
  const why = String(res.status);
  if (res.ok) {
    log(`the end (${said}) reported by the socket's token: ${why}`);
    const ended = endedOf(text);
    const waiting = idsOf(text, "waiting");
    // Waiting for their holder: their session holds them no more (seatsession.ts, #12941).
    for (const id of [...ended, ...waiting]) forgetSeat(id);
    if (!ended.length && !waiting.length && session)
      log(
        `the end (${said}) selected no seat of the harness session — its seats lapse by liveness`,
      );
    seatsEnded(ended); // only these are gone: a seat another live channel carries is spared
    return { how: "stopped", why, ended, waiting };
  }
  const rule = ruleOf(text);
  // Not current: another holder took the token or the seat ended — nothing ended.
  if (res.status === 404 && rule === NOT_CURRENT)
    return { how: "moved", why, ended: [], waiting: [] };
  // human_seat_needs_front, event_unknown, session_id_invalid: the event itself is refused.
  if (res.status === 403 || res.status === 422) {
    log(`the end (${said}) refused by the api (${rule ?? why})`);
    return { how: "refused", why, ended: [], waiting: [], rule };
  }
  return { how: "unknown", why, ended: [], waiting: [] };
}
