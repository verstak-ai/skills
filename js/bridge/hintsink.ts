// Whether the session's wake reaches a reader that shows the missed-hints block (graph
// @nks/nks-dev, node #6751; review of case №973): a door client of one of its seats that said so
// when asked (doorhints.ts), or a notified harness (now OpenCode only) that declared the local
// key in its initialize (HINTS_WAKE_KEY), over a seat the session holds. Neither — an earlier
// client, no seat, no client: the hint goes into the tool reply at once (hints.ts takeHints).
import { HINTS_WAKE_KEY } from "../delivery/index.ts";
import { asked } from "../shared/fields.ts";
import { notifiedClient } from "./client.ts";
import { doors } from "./hold.ts";
import { state } from "./transport.ts";

export function wakeTakesHints(): boolean {
  const ds = doors();
  if (!ds.length) return false;
  if (notifiedClient() && asked(state.initParams, HINTS_WAKE_KEY)) return true;
  return ds.some((d) => d.hints.clients.size > 0);
}
