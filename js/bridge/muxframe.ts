// Which subscription a dispatcher frame is about (graph @nks/nks-dev, nodes #8620, #8616): an
// answer to a subscribe names its ref, every other frame its channel_id. A frame that is not
// JSON, has no channel or names a channel no session holds goes to the journal and no further.
import { type Frame } from "../shared/channel.ts";
import { positiveSeq } from "../shared/public-address.ts";
import { type Sub } from "./muxsub.ts";
import { log } from "./streams.ts";

export interface FrameRoutes {
  byRef: Map<string, Sub>;
  byChannel: Map<string, Sub>;
  hello(s: Sub, f: Frame): void;
  refused(s: Sub, code: string): void;
  closed(s: Sub, code: number, reason: string): void;
  frame(s: Sub, f: Frame, channel: string): void;
  /** A tact line of the channel refused (error with channel_id, no ref). */
  rowRefused(channel: string, f: Frame): void;
  /** A life check of a channel no live subscription holds: the dispatcher answers it itself. */
  life(channel: string, f: Frame): void;
}

export function routeFrame(raw: string, r: FrameRoutes): void {
  let f: Frame | null = null;
  try {
    f = JSON.parse(raw) as Frame;
  } catch {
    /* not JSON — below */
  }
  if (!f || typeof f !== "object") return log("dispatcher: a frame that is not JSON — dropped");
  const ref = positiveSeq(f.ref) ? String(f.ref) : typeof f.ref === "string" && f.ref ? f.ref : "";
  if (ref && (f.type === "hello" || f.type === "error")) {
    const asked = r.byRef.get(ref);
    r.byRef.delete(ref);
    if (!asked) return log(`dispatcher: ${f.type} for an unknown ref ${ref}`);
    return f.type === "hello" ? r.hello(asked, f) : r.refused(asked, String(f.code ?? ""));
  }
  const channel = positiveSeq(f.channel_seq) ? String(f.channel_seq) : "";
  if (!channel) return log(`dispatcher: a ${String(f.type)} frame without a channel — dropped`);
  // A refused line is about the sub it went under, a former one too, and may name none
  // (not_subscribed): its marks are found by that sub (muxmarks.ts), never lost as stale.
  if (f.type === "error") {
    log(`dispatcher: ${channel} refused a frame: ${String(f.code)}`);
    return r.rowRefused(channel, f);
  }
  const current = r.byChannel.get(channel);
  if (current && (!positiveSeq(f.sub) || String(f.sub) !== current.sub))
    return log("dispatcher: stale subscription");
  // The answer to a tact's busy line (#2287) has no author and no body: the bridge's, never the
  // agent's turn (#9320) — the tool reply already names the trimming (statuspost.ts).
  const s = r.byChannel.get(channel);
  if (f.type === "status_trimmed" || f.type === "status_rejected") {
    log(`dispatcher: ${channel} ${f.type}: ${String(f.code ?? f.reason ?? "")}`);
    // Into the holding session's next tool reply, never its turn (#289).
    return s && !s.closed ? s.heard(f) : undefined;
  }
  if (f.type === "channel_closed")
    return s ? r.closed(s, Number(f.code), String(f.reason ?? "")) : undefined;
  if ((!s || s.closed) && f.type === "life_check") return r.life(channel, f);
  if (!s || s.closed) return log(`dispatcher: a frame of ${channel} held by no session`);
  r.frame(s, f, channel);
}
