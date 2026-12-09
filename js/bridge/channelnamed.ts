// The harness session a channel's dispatcher subscription named (case №6388; nks-api №6388 [24]):
// the platform keeps it on the channel's seats, and an end event naming it ends only those. A
// channel never subscribed with one — a seat on its own per-seat socket — carries only the seats
// this bridge opened itself: its end goes without it.
// Process-wide, by the channel's socket token, as the dispatcher is.
const named = new Map<string, string>();

/** The dispatcher subscribed the channel of `secret` naming `session` (null — none). */
export function noteChannelSession(secret: string, session: string | null): void {
  if (session) named.set(secret, session);
  else named.delete(secret);
}

/** The harness session the channel of this socket token was subscribed under; null — none. */
export const channelSessionOf = (token: string): string | null => named.get(token) ?? null;
