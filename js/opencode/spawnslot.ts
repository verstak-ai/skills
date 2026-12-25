// The slot factory of the "tools" half (tools.ts): one bridge child with its hearing wired —
// the notifications it hears (a catalog change, a channel frame, a stop's outcome) and the
// word when a holding bridge dies against the plugin's will (#5140). Everything it needs
// comes by doors: the bridge's path, the host's version, and the halves' moves.
/* eslint-disable @typescript-eslint/no-explicit-any -- channel frames come without a schema */
import {
  envName,
  LOGGERS,
  OPENCODE,
  PLUGIN,
  SHARED_SERVER_ENV,
  SPAWNED_FOR_ENV,
} from "../delivery/index.ts";
import { Bridge } from "../shared/bridge-client.ts";
import { words } from "../shared/lang.ts";
import { answerHalt, type CutOutcome } from "./cuts.ts";
import { sharedServer } from "./shared-server.ts";
import type { Slot } from "./slot.ts";

export interface SpawnDoors {
  /** The bridge file every slot runs (bridge-io.ts findBridge). */
  path: string;
  /** OpenCode's version and the set's root, into the bridge's environment (host.ts). */
  hostEnv: Record<string, string | undefined>;
  say: (text: string, level: "info" | "warning" | "error") => void;
  shake: (slot: Slot) => void;
  /** The plugin is stopped: a bridge's death is not a loss of hearing. */
  stopped: () => boolean;
  /** A catalog change the bridge heard (relist.ts relist, #5406, #12111). */
  relist: (slot: Slot) => void;
  /** models.seen — the kind of a channel frame, with the model of the seat it names (#7591). */
  seen: (slot: Slot, data: any) => any;
  /** seats.observe — a seat event the frame carries; true makes the frame automatic (rootseat-tools.ts). */
  observe: (slot: Slot, kind: any, data: any) => boolean;
  /** keeper.forget — a stopped session holds nothing (keep.ts). */
  forget: (session: string) => void;
  /** keeper.seatLost — a holding bridge died with no marker naming the loss (keep.ts). */
  seatLost: (session: string) => void;
  /** leads.heard — a lead subagent's end heard in its frame (leaddoors.ts). */
  heard: (session: string, kind: any, place: any) => boolean;
  /** The channel word into the session (moves.ts relay). */
  relay: (session: string | null, params: any, child?: boolean) => void;
  /** The order's stop waits for the interrupt's outcome (plugin.ts, cuts.ts). */
  halted: (session: string | null, signal: AbortSignal) => Promise<CutOutcome>;
}

/** One bridge's slot with its hearing wired — the `spawn` of tools.ts. */
export function createSpawnSlot(d: SpawnDoors): (args?: string[]) => Slot {
  const P = words(PLUGIN);
  const W = words(OPENCODE);
  // The thread in a shared server's environment is not its sessions' (shared-server.ts, #14886).
  const shared = sharedServer();
  return function spawn(args: string[] = []): Slot {
    const slot: Slot = {
      bridge: null as unknown as Bridge,
      ready: Promise.resolve(),
      session: null,
      holding: false,
      stood: false,
      dir: null,
      key: null,
      resume: null,
      lastCall: Date.now(),
      busy: 0,
      ownStop: false,
    };
    slot.bridge = new Bridge(
      d.path,
      (line) => d.say(P.bridgeLine(line), "info"),
      (method, params) => {
        if (method === "notifications/tools/list_changed") return d.relist(slot); // #5406, #12111
        if (method !== "notifications/message" || params?.logger !== LOGGERS.channel) return;
        if (slot.ownStop) return; // cleanup's revoke is not a new owner stop or a word to a deleted session
        const kind = d.seen(slot, params?.data); // the graphs of its seats too (#7591)
        if (d.observe(slot, kind, params?.data))
          params = { ...params, data: { ...params.data, automatic: true } };
        // Taken off by its owner (#7439): the hearing watchdog no longer raises this session's seat.
        if (kind === "stopped" && slot.session) d.forget(slot.session);
        // Only a satellite child is a lead (#6550 item 4); a child on a plain bridge is one run (children.ts).
        const lead = !!slot.child && !!slot.satelliteOf && !!slot.session;
        const session = slot.session as string;
        if (kind === "stopped") {
          // An ended lead gets no channel words — but a stop still interrupts its turn (channel.ts).
          d.relay(slot.session, params, !!slot.child);
          // A stop by an order: the bridge answers the order once the interrupt ended (cuts.ts),
          // and only then may a lead's end take its bridge down — the answer goes by that bridge.
          const answered = answerHalt(slot.bridge, params?.data, (signal) =>
            d.halted(slot.session, signal),
          );
          if (lead) void answered.then(() => d.heard(session, kind, slot.place));
          return;
        }
        const over = lead && d.heard(session, kind, slot.place);
        if (!over) d.relay(slot.session, params, !!slot.child);
      },
      (e) => {
        // A holding bridge exited against our will — a word into the session, not a log line (#5140).
        if (slot.ownStop || d.stopped() || !slot.holding) return;
        slot.holding = false;
        if (slot.session && !slot.child) d.seatLost(slot.session); // no marker names this loss
        const text = W.hearingLost(new Date().toTimeString().slice(0, 5), e.message);
        d.say(text, "warning");
      },
      args,
    );
    // A satellite ignores the environment's capability pins (#13267): it opens graph,case
    // whatever the harness's environment carries — the catalogue listing and a child's own
    // bridge alike. Only its own --capabilities argument may narrow it (an oracle child).
    const env: Record<string, string | undefined> = {
      ...d.hostEnv,
      [SPAWNED_FOR_ENV]: undefined,
      [SHARED_SERVER_ENV]: shared ? "1" : undefined, // an inherited name is erased
    };
    if (args.includes("--satellite"))
      for (const k of [envName("BRIDGE_CAPABILITIES"), envName("DEV_ORACLE")]) env[k] = undefined;
    slot.bridge.start(env);
    d.shake(slot);
    return slot;
  };
}

/* eslint-enable @typescript-eslint/no-explicit-any */
