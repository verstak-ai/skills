// The server's word of a child's end (graph @nks/nks-dev, nodes #11362 point 6, #11359): the parent of
// an ended child gets an ordinary queued platform message (like card_unanswered): provenance.via
// "platform", provenance.notice "child_ended", provenance.notice_data {realm, standing_seq, standing, by,
// reason}, and a body — the server's text in the parent's language. It is the only word of the
// end the parent gets: it goes as any server frame, its body as is (childendride.ts carries one
// past a batch's shown part); the plugin has no end word of its own.
/* eslint-disable @typescript-eslint/no-explicit-any -- a frame without a schema */
import { seatKey } from "../shared/public-address.ts";

export interface ChildEnded {
  standing_id: string | null;
  standing: string | null;
  by: string | null;
  reason: string | null;
}

const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

/** The child_ended notice_data of a platform message, or null. */
export function childEndedOf(frame: unknown): ChildEnded | null {
  const f = (frame ?? {}) as Record<string, any>;
  const p = f.provenance;
  if (f.type !== "message" || p?.via !== "platform" || p.notice !== "child_ended") return null;
  const d = p.notice_data && typeof p.notice_data === "object" ? p.notice_data : {};
  const n = {
    standing_id: seatKey(d) || null,
    standing: str(d.standing),
    by: str(d.by),
    reason: str(d.reason),
  };
  return n.standing_id || n.standing ? n : null;
}

/* eslint-enable @typescript-eslint/no-explicit-any */
