// The `watchdog-openclaw` subcommand: long-lived launchd door forwarding standing frames
// to OpenClaw's POST <url>/hooks/agent endpoint (graph @nks/nks-dev, nodes #13507..#13509).
// Supports both standalone seat-holding (--realm + --karta, surviving OpenClaw restarts)
// and attaching to an existing bridge/daemon local standing socket. Marks .seen only after 2xx.
import { type ChannelEvent } from "../bridge/hold.ts";
import { addressedToMine } from "../shared/addressed.ts";
import { type Frame } from "../shared/channel.ts";
import { caseKey } from "../shared/frame-text.ts";
import { openCardsText } from "../shared/open-cards.ts";
import { deliveryKeys, eventIn, noteSeen, seenIds } from "../shared/seen.ts";
import { seenFilePathOf } from "../shared/standings.ts";
import { adoptSeenPath, attach, heldText, resolveStanding, staleOf } from "./client.ts";
import { type OpenClawArgs, parseOpenClawArgs } from "./openclaw-args.ts";
import { enrichStaleForOpenClaw, formatOpenClawFrame } from "./openclaw-format.ts";
import { type HeldOpenClawSeat, holdSeatForOpenClaw } from "./openclaw-hold.ts";
import { OpenClawDeliverer } from "./openclaw-http.ts";
import { outboxPathOf } from "./openclaw-outbox.ts";
import { doer, wd } from "./words.ts";

const FLUSH_WAIT_MS = 5000;
const note = (s: string): void => void process.stderr.write(s + "\n");

export function runWatchdogOpenClaw(argv: string[]): void {
  let args: OpenClawArgs;
  try {
    args = parseOpenClawArgs(argv);
  } catch (e) {
    note(doer(e instanceof Error ? e.message : String(e)));
    process.exit(2);
  }
  void startOpenClaw(args);
}

async function resolveTarget(
  args: OpenClawArgs,
): Promise<{ held: HeldOpenClawSeat | null; key: string; path: string; authDir: string }> {
  if (args.realm && args.karta) {
    try {
      const held = await holdSeatForOpenClaw(args);
      return { held, key: held.key, path: held.path, authDir: held.authDir };
    } catch (e) {
      note(wd().openClawStandFailed(e instanceof Error ? e.message : String(e)));
      process.exit(1);
    }
  }
  const resolved = resolveStanding(["--auth-dir", args.authDir, ...(args.key ? [args.key] : [])]);
  if ("error" in resolved) {
    note(doer(resolved.error));
    process.exit(2);
  }
  return { held: null, ...resolved };
}

async function startOpenClaw(args: OpenClawArgs): Promise<void> {
  const { held, key, path, authDir } = await resolveTarget(args);
  let seenPath = seenFilePathOf(authDir, key);
  const seen = seenIds(seenPath);
  const deliverer = new OpenClawDeliverer({
    hookUrl: args.hookUrl,
    token: args.token,
    agentId: args.agentId,
    sessionKey: args.sessionKey,
    retryMs: args.retryMs,
    maxRetryMs: args.maxRetryMs,
    timeoutMs: args.timeoutMs,
    outboxPath: outboxPathOf(seenPath),
    note,
  });

  let replay = 0;
  let forgotten = false;
  let shuttingDown = false;
  let detach: (() => void) | null = null;
  let pend: { frame: Frame; ids: string[] }[] = [];
  const hasMark = (k: string): boolean => seen.has(k) || deliverer.hasKey(k);
  const markKeys = (keys: readonly string[]): void => {
    for (const k of keys) noteSeen(seenPath, k, seen);
  };

  const deliverFrame = (frame: Frame, raw: string): void => {
    if (forgotten) return;
    const riding = pend.splice(0);
    const shown = [{ frame, text: (w: boolean) => formatOpenClawFrame(frame, raw, w) }];
    const keys = [...riding.flatMap((p) => p.ids), ...deliveryKeys(frame)];
    const lines = heldText([riding.map((p) => p.frame)], hasMark, shown).filter(Boolean);
    if (!lines.length) return markKeys(keys);
    deliverer.enqueue(lines.join("\n"), keys, () => markKeys(keys));
  };

  const deliverStale = (frames: Frame[], ev: ChannelEvent): void => {
    if (forgotten) return;
    const cases = new Set(frames.map(caseKey).filter(Boolean));
    const got = !ev.unshown && pend.some((p) => cases.has(caseKey(p.frame))) ? pend.splice(0) : [];
    const b = staleOf(
      ev,
      hasMark,
      got.map((g) => g.frame),
    );
    const text = enrichStaleForOpenClaw(b.text, frames);
    const keys = [...b.keys, ...got.flatMap((g) => g.ids)];
    if (!text) {
      markKeys(b.keys);
      if (got.length) pend.unshift(...got);
      return;
    }
    deliverer.enqueue(text, keys, () => markKeys(keys));
  };

  const shutdown = (sig: string, code: number, discardOutbox = false): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    detach?.();
    deliverer.stop(discardOutbox);
    if (held) void held.leave(sig).finally(() => process.exit(code));
    else process.exit(code);
  };
  process.on("SIGTERM", () => shutdown("SIGTERM", 0));
  process.on("SIGINT", () => shutdown("SIGINT", 0));

  detach = attach(path, {
    onEvent: (ev) => {
      switch (ev.kind) {
        case "attached":
          replay = ev.buffered ?? 0;
          seenPath = adoptSeenPath(ev.seen, seenPath, seen);
          deliverer.adoptOutbox(outboxPathOf(seenPath), (k) => seen.has(k), markKeys);
          note(wd().listeningOpenClaw(ev.key, args.hookUrl, args.sessionKey));
          break;
        case "frame": {
          const fromRing = replay > 0;
          if (fromRing) replay--;
          const frame = ev.frame;
          if (frame?.type !== "message") {
            if (frame?.type === "hello") note(openCardsText(frame));
            return note(wd().notWakeup(frame?.type));
          }
          if (fromRing && typeof frame.id !== "string") return note(wd().noIdFromRing());
          const keys = deliveryKeys(frame);
          if (
            (typeof frame.id === "string" && seen.has(frame.id)) ||
            eventIn(frame, hasMark) ||
            deliverer.hasQueued(keys)
          )
            return note(wd().alreadyPut(String(frame.id ?? "?")));
          if (ev.batch && !addressedToMine(frame)) {
            pend.push({ frame, ids: keys });
            pend.splice(0, Math.max(0, pend.length - 500));
            return;
          }
          deliverFrame(frame, ev.raw ?? "");
          break;
        }
        case "stale":
          deliverStale(ev.frames ?? [], ev);
          break;
        case "dead":
        case "evicted":
          note(ev.text ?? wd().seatLost());
          deliverer.enqueue(ev.text ?? wd().codexLost(), [], () => {});
          void deliverer.flush(FLUSH_WAIT_MS).then(() => shutdown(ev.kind, 1));
          break;
        case "stopped":
          note(ev.text ?? wd().seatLost());
          shutdown("stopped", 0, true);
          break;
        case "alive":
          note(ev.text ?? wd().aliveNote());
          deliverer.enqueue(ev.text ?? wd().codexAlive(), [], () => {});
          break;
        case "released":
          note(wd().bridgeReleasedSocket(ev.text ?? ""));
          if (ev.beside && !ev.own) {
            forgotten = true;
            pend = [];
          } else if (ev.own) {
            void deliverer.flush(FLUSH_WAIT_MS).then((ok) => {
              if (!ok) note(wd().flushNotPut(FLUSH_WAIT_MS / 1000));
              shutdown("released", ok ? 0 : 1);
            });
          }
          break;
        default:
          note(ev.text ?? ev.kind);
      }
    },
    onGone: (why) => {
      note(doer(why));
      shutdown("gone", 1);
    },
  });
}
