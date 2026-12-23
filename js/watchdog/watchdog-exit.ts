// The `watchdog-exit` subcommand: exit on a frame, for harnesses WITHOUT a socket
// observer, where the only thing turned into an interrupt is a process ending. The
// bridge holds the socket; this client collects a short burst and prints it before
// EXITING zero — the exit is the delivery. Service frames go to stderr; a dead token and
// drops while the service is alive are a non-zero exit. The burst state machine is
// shared with the bridge's own BB thread wake (shared/wake.ts); only the delivery differs.
import { writeSync } from "node:fs";

import { envName } from "../delivery/index.ts";
import { noteSeen, seenIds } from "../shared/seen.ts";
import { staleOf } from "../shared/stalebatch.ts";
import { seenFilePathOf } from "../shared/standings.ts";
import { WakeFeed } from "../shared/wake.ts";
import { wakeLine } from "../shared/wakeparts.ts";
import { adoptSeenPath, attach, resolveStanding } from "./client.ts";
import { doer, wd } from "./words.ts";

// Stale frames never arrive here one by one: the bridge gathers a burst into one
// `stale` event (#4881) — noted as seen and waited past, bodies in the log.

/**
 * The reader takes the wake as parts (wakeparts.ts). A variable, not a flag: a bridge older than
 * it ignores the variable and prints text, while an unknown flag would end it.
 */
const PARTS = process.env[envName("WATCHDOG_PARTS")] === "1";

const wake = (s: string): void => {
  writeSync(1, s + "\n"); // to the doer: what wakes them
};
const note = (s: string): void => {
  writeSync(2, s + "\n"); // to the log: what must not wake
};

export function runWatchdogExit(argv: string[]): void {
  const target = resolveStanding(argv);
  if ("error" in target) {
    note(doer(target.error));
    process.exit(2);
  }
  let seenPath = seenFilePathOf(target.authDir, target.key);
  const seen = seenIds(seenPath);
  const feed = new WakeFeed({
    seenPath: () => seenPath,
    seen,
    afterFlush: () => process.exit(0),
    sink: {
      // The exit IS the delivery: print first, then the feed marks what was printed.
      deliver: (lines, _ids, parts) => {
        if (PARTS) wake(wakeLine(parts));
        else for (const s of lines) wake(s);
        return true;
      },
      quiet: (ids) => {
        for (const k of ids) noteSeen(seenPath, k, seen);
      },
      note,
    },
  });
  attach(target.path, {
    onEvent: (ev) => {
      switch (ev.kind) {
        case "frame":
          return feed.frame(ev);
        case "stale": {
          // A stale batch does not wake but is not lost: bodies in the log, its marks noted;
          // judged at write time by the watchdog's memory (shared/stalebatch.ts).
          const b = staleOf(ev, (k) => seen.has(k));
          if (b.text) note(b.text);
          for (const k of b.keys) noteSeen(seenPath, k, seen);
          break;
        }
        case "dead":
        case "alive":
        case "evicted":
          note(ev.text ?? wd().seatLost());
          process.exit(1);
          break;
        case "stopped":
          wake(ev.text ?? wd().seatLost()); // the owner took the seat off (#7439): exit 0
          process.exit(0);
          break;
        case "attached":
          seenPath = adoptSeenPath(ev.seen, seenPath, seen); // the seat's memory on its server
          note(wd().listening(ev.key));
          break;
        case "released":
          note(wd().bridgeReleasedSocket(ev.text ?? ""));
          if (ev.own) {
            feed.flush(); // close/revoke sends its last batch before release (#6638)
            process.exit(0);
          }
          break;
        default:
          if (ev.kind === "note" && ev.batch) feed.markBatchHead(); // a batch head goes by its frames
          note(ev.text ?? ev.kind);
      }
    },
    onGone: (why) => {
      note(doer(why));
      process.exit(1);
    },
  });
}
