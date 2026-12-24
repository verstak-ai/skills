// The `watchdog-codex` subcommand: a standing frame enters the RUNNING Codex thread
// through the app-server door (graph @nks/nks-dev, node #4286). Codex puts
// CODEX_THREAD_ID and CODEX_HOME only into the environment of commands the agent runs
// (MCP servers do not get them), so the agent starts this watchdog from its shell as a
// background task; each message frame goes into the thread by turn/start — a steer on a
// busy thread, a new turn on an idle one; a deferred one waits out the turn (defer.ts).
// A dead token and drops while the service is alive are a non-zero exit, as with the
// other watchdogs.
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { type ChannelEvent } from "../bridge/hold.ts";
import { CLIENTS, PRODUCT } from "../delivery/index.ts";
import { addressedToMine } from "../shared/addressed.ts";
import { type Door, openDoor } from "../shared/appserver.ts";
import { type Frame } from "../shared/channel.ts";
import { caseKey, frameToText } from "../shared/frame-text.ts";
import { openCardsText } from "../shared/open-cards.ts";
import { deliveryKeys, eventIn, noteSeen, seenIds } from "../shared/seen.ts";
import { seenFilePathOf } from "../shared/standings.ts";
import {
  adoptSeenPath,
  attach,
  heldText,
  parseWatchdogArgs,
  resolveStanding,
  staleOf,
} from "./client.ts";
import { frameTurn, HELLO_WAIT_MS, takesToolOutput } from "./codexturn.ts";
import { afterTurn, type Carrier, DEFER_MS, DeferHold } from "./defer.ts";
import { doer, wd } from "./words.ts";

const FLUSH_WAIT_MS = 5000; // an own release waits for in-flight puts at most this long

const note = (s: string): void => {
  process.stderr.write(s + "\n");
};

export function codexDoorPath(): string {
  const home = process.env.CODEX_HOME?.trim() || join(homedir(), ".codex");
  return join(home, "app-server-control", "app-server-control.sock");
}

export function runWatchdogCodex(argv: string[]): void {
  parseWatchdogArgs(argv); // the language from the bridge, before the first word to the doer
  const threadId = process.env.CODEX_THREAD_ID?.trim();
  if (!threadId) {
    note(wd().noThread());
    process.exit(2);
  }
  const socketPath = codexDoorPath();
  if (!existsSync(socketPath)) {
    note(wd().noDoor(socketPath));
    process.exit(2);
  }
  const target = resolveStanding(argv);
  if ("error" in target) {
    note(doer(target.error));
    process.exit(2);
  }
  let seenPath = seenFilePathOf(target.authDir, target.key);
  const seen = seenIds(seenPath);
  const waiting = new Map<number, string[]>(); // turn/start request id → frame ids awaiting acceptance

  let door: Door | null = null;
  let ready: Promise<Door> | null = null;
  let nextId = 1;
  let hello: { id: number; done: (toolOutput: boolean) => void } | null = null;
  let toolOutput = false; // the daemon takes a frame as a tool's output, not as a person's input
  const turnOf = (text: string): object => frameTurn(threadId, text, toolOutput);
  let forgotten = false; // another took this seat beside off (#7504): nothing more goes into the thread

  function open(): Promise<Door> {
    if (ready) return ready;
    ready = openDoor(
      socketPath,
      (m) => {
        // A frame is delivered when the thread ACCEPTED turn/start, not when it was sent (#5428).
        // A daemon's own request (has a method) is not a reply, even with a matching id.
        if (!m?.method && hello && m?.id === hello.id) return hello.done(takesToolOutput(m));
        const ids = !m?.method && typeof m?.id === "number" ? waiting.get(m.id) : undefined;
        if (!ids) return;
        waiting.delete(m.id);
        settle(m.id, !m.error);
        if (m.error) return note(wd().threadRefused(m.error.message ?? wd().refusal()));
        note(wd().framePut(threadId));
        for (const id of ids) noteSeen(seenPath, id, seen);
      },
      (why) => {
        // Close the door for everyone first, then return: what comes back does not go into it.
        door = null;
        ready = null;
        const lost = [...waiting.values()].flat();
        const gone = [...waiting.keys()];
        waiting.clear();
        for (const r of gone) settle(r, false);
        note(wd().doorClosed(why, lost.join(", ")));
      },
    ).then(async (d) => {
      const id = nextId++;
      const told = new Promise<boolean>((done) => {
        hello = { id, done };
        setTimeout(() => done(false), HELLO_WAIT_MS); // a silent daemon gets the frame as input
      });
      d.send({
        method: "initialize",
        id,
        params: { clientInfo: { name: CLIENTS.watchdog, title: PRODUCT, version: "1" } },
      });
      d.send({ method: "initialized" });
      toolOutput = await told;
      if (!ready) throw new Error(wd().refusal()); // the door closed before it answered
      door = d;
      const back = again.splice(0);
      if (back.length && !forgotten) putStale(back);
      return d;
    });
    ready.catch((e: Error) => {
      note(wd().doorNotOpened(e.message));
      ready = null;
    });
    return ready;
  }

  // In-flight puts: an own release waits for them before exiting (#6638).
  const inFlight = new Set<Promise<void>>();
  function deliver(text: string, ids: string[] = []): Promise<void> {
    if (forgotten) return Promise.resolve();
    // In the thread from the moment it is queued, not from the door opening: batches judged
    // before that see its marks in waiting (seen.ts eventIn); a door failure removes them.
    const reqId = nextId++;
    waiting.set(reqId, ids);
    const p = put(reqId, text).finally(() => inFlight.delete(p));
    inFlight.add(p);
    return p;
  }
  async function put(reqId: number, text: string): Promise<void> {
    try {
      const d = door ?? (await open());
      // Taken off beside while the door opened: the put waiting for it is cancelled, unsent.
      if (forgotten) return void waiting.delete(reqId);
      d.send({
        method: "turn/start",
        id: reqId,
        params: turnOf(text),
      });
      note(wd().frameSent(threadId));
    } catch (e) {
      if (waiting.delete(reqId)) settle(reqId, false); // the door did not open: not in the thread
      note(wd().frameNotPut((e as Error).message));
    }
  }

  // Copies whose event rides only on a turn still awaiting the thread are not counted but
  // not lost: they wait with it. Accepted — their marks are written; refused or the door
  // closed — the count returns to pending and a stale batch is judged again: at once with
  // an open door, else when the next one opens (again; seen.ts eventIn).
  type Held = { frame: Frame; ids: string[]; stale: boolean };
  const heldBy = new Map<number, Held[]>();
  const again: Frame[] = [];
  function holdOut(items: Held[]): Held[] {
    return items.filter((h) => {
      if (eventIn(h.frame, (k) => seen.has(k))) return true;
      const r = [...waiting].find(([, ids]) => eventIn(h.frame, (k) => ids.includes(k)))?.[0];
      if (r === undefined) return true;
      heldBy.set(r, [...(heldBy.get(r) ?? []), h]);
      return false;
    });
  }
  function settle(reqId: number, ok: boolean): void {
    const held = heldBy.get(reqId) ?? [];
    heldBy.delete(reqId);
    if (ok) return held.forEach((h) => h.ids.forEach((k) => noteSeen(seenPath, k, seen)));
    pend.unshift(...held.filter((h) => !h.stale).map(({ frame, ids }) => ({ frame, ids })));
    const stale = held.filter((h) => h.stale).map((h) => h.frame);
    if (!stale.length) return;
    if (door) putStale(stale);
    else again.push(...stale);
  }
  /**
   * A stale batch is one turn, judged at put time (shared/stalebatch.ts); marks on acceptance.
   * The pending count rides in it when a case of the batch is among it: the case once (#9654).
   */
  function putStale(frames: Frame[], ev?: ChannelEvent): void {
    // An older bridge's batch goes as its text, nothing to judge it by (client.ts staleOf).
    const rest = ev?.unshown
      ? frames
      : holdOut(frames.map((f) => ({ frame: f, ids: deliveryKeys(f), stale: true }))).map(
          (h) => h.frame,
        );
    const cases = new Set(rest.map(caseKey).filter(Boolean));
    const rides = !ev?.unshown && pend.some((p) => cases.has(caseKey(p.frame)));
    const got = rides ? holdOut(pend.splice(0).map((p) => ({ ...p, stale: false }))) : [];
    const riding = got.map((g) => g.frame);
    const b = staleOf({ ...(ev ?? { kind: "stale" }), frames: rest }, (k) => seen.has(k), riding);
    if (b.text) return void deliver(b.text, [...b.keys, ...got.flatMap((g) => g.ids)]);
    for (const k of b.keys) noteSeen(seenPath, k, seen);
    if (got.length) pend.unshift(...got.map(({ frame, ids }) => ({ frame, ids }))); // keep waiting
  }

  // The ring replays only what nobody delivered (#5428): frames that came between
  // armings, put in as live ones. A ring frame without an id cannot be marked and would
  // come on every arming, so it is skipped.
  let replay = 0;
  // Case records not addressed to the seat (#6574) pile up and start no turn: they ride
  // as a per-case count head with the next frame; their text does not go into the thread.
  let pend: { frame: NonNullable<ChannelEvent["frame"]>; ids: string[] }[] = [];
  /**
   * The pending count as a head before the carriers' text, built at put time by the watchdog's
   * memory; copies of an event on a turn awaiting the thread wait with it (holdOut, client.ts
   * heldText); each carrier stands under its case's count (#9654). One turn for all of them.
   */
  const withPend = (carriers: Carrier[] = []): void => {
    const got = holdOut(pend.map((p) => ({ ...p, stale: false })));
    pend = [];
    const shown = carriers.map(({ frame, raw }) => ({
      frame,
      text: (w: boolean) => frameToText(frame, raw, w),
    }));
    const ids = carriers.flatMap((c) => [...(c.supersededKeys ?? []), ...deliveryKeys(c.frame)]);
    const keys = [...got.flatMap((g) => g.ids), ...ids];
    const lines = heldText([got.map((g) => g.frame)], (k) => seen.has(k), shown).filter(Boolean);
    // Nothing to put, what waited is already in a turn: marks are written, no empty turn.
    if (!lines.length) return void keys.forEach((k) => noteSeen(seenPath, k, seen));
    void deliver(lines.join("\n"), keys);
  };
  const later = new DeferHold((held) => withPend(held));
  attach(target.path, {
    onEvent: (ev) => {
      switch (ev.kind) {
        case "frame": {
          const fromRing = replay > 0;
          if (fromRing) replay--;
          const type = ev.frame?.type;
          if (type !== "message") {
            if (type === "hello" && ev.frame) note(openCardsText(ev.frame));
            return note(wd().notWakeup(type));
          }
          if (fromRing && typeof ev.frame?.id !== "string") return note(wd().noIdFromRing());
          // A repeat of an already put frame (same id), the second line behind the bridge (#5831).
          if (typeof ev.frame?.id === "string" && seen.has(ev.frame.id))
            return note(wd().alreadyPut(ev.frame.id));
          // Not addressed to the seat: counted, piled up, no line put (#6574).
          if (ev.batch && ev.frame && !addressedToMine(ev.frame)) {
            pend.push({ frame: ev.frame, ids: deliveryKeys(ev.frame) });
            pend.splice(0, Math.max(0, pend.length - 500)); // the oldest go: the count is bounded
            return;
          }
          const frame = ev.frame;
          if (!frame) break;
          const carrier = { frame, raw: ev.raw ?? "" };
          // A deferred word or a question to the seat waits out the running turn (defer.ts); a
          // bridge's batch has already waited its window.
          if (!ev.batch && afterTurn(frame)) {
            if (later.hold(carrier)) note(wd().deferred(String(frame.id ?? "?"), DEFER_MS / 1000));
            break;
          }
          // The piled-up count as a head in front; what waited and the frame as text, one turn,
          // marks on acceptance.
          withPend([...later.take(), carrier]);
          break;
        }
        case "stale":
          putStale(ev.frames ?? [], ev);
          break;
        case "dead":
        case "evicted":
          note(ev.text ?? wd().seatLost());
          void deliver(ev.text ?? wd().codexLost()).then(() => process.exit(1));
          break;
        case "stopped":
          note(ev.text ?? wd().seatLost()); // the owner took the seat off (#7439): no turn/start
          process.exit(0);
          break;
        case "alive":
          note(ev.text ?? wd().aliveNote());
          void deliver(ev.text ?? wd().codexAlive()); // holding goes on, the watchdog keeps listening
          break;
        case "attached":
          replay = ev.buffered ?? 0;
          seenPath = adoptSeenPath(ev.seen, seenPath, seen); // the seat's memory on its server
          note(wd().listeningCodex(ev.key, threadId));
          break;
        case "released":
          note(wd().bridgeReleasedSocket(ev.text ?? ""));
          if (ev.beside && !ev.own) {
            forgotten = true;
            pend = [];
            later.take();
            again.length = 0;
            break;
          }
          // An own close/revoke/leave: last frames, what waited out the turn and the pending
          // count into the thread, then exit (#6638).
          if (!ev.own) break;
          if (pend.length || later.size) withPend(later.take());
          if (again.length) putStale(again.splice(0)); // a batch that waited for the door opens it
          // A door that never answers the upgrade would hold the watchdog forever: a limit and a loud exit.
          setTimeout(() => {
            note(wd().flushNotPut(FLUSH_WAIT_MS / 1000));
            process.exit(1);
          }, FLUSH_WAIT_MS);
          void Promise.allSettled([...inFlight]).then(() => process.exit(0));
          break;
        default:
          note(ev.text ?? ev.kind);
      }
    },
    onGone: (why) => {
      note(doer(why));
      process.exit(1);
    },
  });
}
