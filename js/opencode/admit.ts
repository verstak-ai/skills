// What stands before a message enters a session's turn (graph @nks/nks-dev, nodes #14768, #9867):
// the prompt hook's work, by the host for a person's prompt and by the channel for a frame it lays
// past the prompt (lay.ts). The launch line with a case (launch.ts) waits for the standing and the
// entry; a root's first prompt waits for its seating, bounded (rootseat.ts), before the model's request.
import { OPENCODE } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import type { ToolsHalf } from "./half.ts";
import type { createHookContext } from "./hook-context.ts";
import type { Opening } from "./lay.ts";
import type { createRites } from "./rites.ts";
import type { createSpawnStarts } from "./spawned-for.ts";
import { admitted, personSaid } from "./stopturn.ts";
import type { Say } from "./tools.ts";
import type { TurnEnds } from "./turnend.ts";

export interface AdmitParts {
  say: Say;
  rootOf: (session: string) => Promise<string>;
  closed: (session: string) => boolean;
  half: () => ToolsHalf;
  /** The word of a «/» command's own prompt (commands.ts). */
  command: (session: string, metadata: Record<string, unknown> | undefined) => string | null;
  hookContext: ReturnType<typeof createHookContext>;
  spawnStarts: ReturnType<typeof createSpawnStarts>;
  turns: TurnEnds;
  rites: ReturnType<typeof createRites>;
  /** The start words of a root's seating. */
  started: (session: string) => Promise<string[]>;
}

export function createAdmit(o: AdmitParts): (p: Opening) => Promise<void> {
  const { spawnStarts, rites, closed } = o;
  return async (p) => {
    const sid = String(p.sessionID);
    const half = o.half();
    // A channel prompt, by its metadata, kept in memory and on disk (stopturn.ts).
    const unkept = admitted(sid, String(p.messageID), p.metadata);
    if (unkept) o.say(words(OPENCODE).haltUnwritten(sid, unkept), "warning");
    const ready = o.hookContext.prepare(sid, String(p.messageID));
    ready.put(o.command(sid, p.metadata));
    const root = (await o.rootOf(sid)) === sid;
    try {
      const launch = await spawnStarts.prompt(sid, p.prompt.text, String(p.messageID));
      o.turns.prompt(sid, p.prompt.text);
      const word = await half.launch(sid, launch);
      ready.put(word);
      const rite = root && !closed(sid) ? await rites.word(sid) : null;
      ready.put(rite);
      const start = root ? await spawnStarts.start(sid, () => o.started(sid)) : [];
      spawnStarts.guard(sid);
      for (const w of start) ready.put(w);
      // Raised for an invite: the case it was taken for, by the delivery, not the brief (#10043).
      ready.put(spawnStarts.taken(sid, half.collabOnly() || rites.collabOnly(sid)));
      spawnStarts.guard(sid);
      if (root) await personSaid(p, launch, closed(sid), half.bridgeOf(sid), ready.ride);
    } catch (e) {
      spawnStarts.failed(sid);
      await spawnStarts.cleanup(sid, () => half.releaseSeat(sid));
      if (root) half.finishSeat(sid);
      throw e;
    }
  };
}
