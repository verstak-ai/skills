// The channel doors of the places area (graph @nks/nks-dev, nodes #12838, #12640): the seat's
// socket address is issued by the service; the doors beside it are derived from it here.
import { type Answer, apiBase, ask, type Init } from "./door.ts";

const WS = "/channel/ws/";

/** The socket's token: the tail of its issued address; "" when the address carries none. */
export function channelTokenOf(socketUrl: string): string {
  return new URL(socketUrl).pathname.split(WS)[1] ?? "";
}

/**
 * The status address is derived, not stored as a second secret. A fallback: a string
 * issued beside the socket is always right.
 */
export function statusUrl(socketUrl: string): string {
  return socketUrl
    .replace(/^wss:/, "https:")
    .replace(/^ws:/, "http:")
    .replace(WS, "/channel/status/");
}

/** The secret of a seat address: the last segment of /channel/ws/<secret> or /channel/status/<secret>. */
export function secretOf(url: string): string | null {
  try {
    const m = /\/channel\/(?:ws|status)\/([^/?#]+)$/.exec(new URL(url).pathname);
    return m ? decodeURIComponent(m[1]) : null;
  } catch {
    return null;
  }
}

/** An issued status address in a tool's answer text. */
export const STATUS_RE = /https?:\/\/[^\s"'`<>)\]]+\/channel\/status\/[^\s"'`<>)\]]+/;

/** The dispatcher address beside the channel: <apiBase>/channel/mux, ws scheme. */
export const muxUrlOf = (socketUrl: string): string =>
  `${apiBase(socketUrl).replace(/^http/, "ws")}/channel/mux`;

/** The end of a session said by the socket's token: the vest, or today's event. */
export type ChannelEvent =
  | { event: "session_ended"; harness_session_id?: string; reason?: string }
  | { event: string; session_id?: string };

/** POST /channel/ws/{token}/event — 200 {ended, waiting}; the body is read as text by the caller. */
export function postChannelEvent(
  base: string,
  token: string,
  body: ChannelEvent,
  init: Init,
): Promise<Answer<{ ended?: unknown; waiting?: unknown }>> {
  return ask(`${base}${WS}${token}/event`, "POST", init, body);
}
