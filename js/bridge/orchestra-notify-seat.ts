// The daemon's way to say the orchestrator's word to a role (orchestra-notify.ts; graph
// @nks/nks-dev, node #8202): a channel send needs a seat behind it, so the word goes from a seat
// one of the daemon's live sessions stands — one in the role's graph first, else any. No
// seated session — the word is not sent, and the next tact tries again.
import { tool } from "../delivery/index.ts";
import { runIn, type Scope } from "../shared/scope.ts";
import { callTool, short } from "./call.ts";
import type { Notify } from "./orchestra-notify.ts";
import { state } from "./transport.ts";

export function seatNotify(sessions: () => Iterable<{ scope: Scope | null }>): Notify {
  return async (realm, karta, text) => {
    const at = <T>(scope: Scope | null, fn: () => T): T => (scope ? runIn(scope, fn) : fn());
    const seated = [...sessions()].filter((s) => at(s.scope, () => !!state.standing));
    const slug = realm.replace(/^@[^/]+\//, "");
    const here = seated.find((s) =>
      at(s.scope, () => [realm, slug].includes(String(state.standing?.realm ?? ""))),
    );
    const from = here ?? seated[0];
    if (!from) return "no_seat";
    const a = await at(from.scope, () =>
      callTool(tool("channel"), { action: "send", realm, karta, text }),
    );
    return a.isError ? short(a.text, 200) : null;
  };
}
