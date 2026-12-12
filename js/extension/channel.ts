// The "channel" half — standing frames inside a pi session.
//
// The bridge (a child process of this same session) holds the standing socket: it takes the
// address from the connect answer, reopens on a drop, tells a dead token from a rollout and
// publishes the busy line. The extension does what the bridge cannot — puts an arriving frame
// into the running turn and raises a turn for an idle agent: `pi.sendMessage(..., { triggerTurn:
// true })`. Frames come as the standard MCP `notifications/message` with the channel logger;
// the tools half hands them here as they are.
import { randomUUID } from "node:crypto";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { type ChannelEvent } from "../bridge/hold.ts";
import { envName, LOGGERS, PLUGIN, PRODUCT } from "../delivery/index.ts";
import { addressedToMine } from "../shared/addressed.ts";
import { type Frame } from "../shared/channel.ts";
import {
  batchShown,
  batchText,
  caseKey,
  countsWithShown,
  frameToText,
  markFrame,
} from "../shared/frame-text.ts";
import { isGraphInbox } from "../shared/graph-inbox.ts";
import { carryGraphReceipt, receiptGraph } from "../shared/graph-receipt.ts";
import { words } from "../shared/lang.ts";
import { cardFrame } from "../shared/open-cards.ts";
import { byKind, deferredDirect, digestSender, roomKind, stackOf } from "../shared/room-kinds.ts";
import {
  carryGraphMarks,
  deliveryKeys,
  eventIn,
  isTact,
  onlyTacts,
  splitBatch,
  tactAt,
} from "../shared/seen.ts";
import { separateGraphBatch } from "../shared/softbatch.ts";
import { batchBodyText, ridesIn } from "../shared/stalebatch.ts";
import { authDirFromEnv } from "../shared/standings.ts";

/** The fold window of unaddressed case frames; the variable is a probe seam. */
const ASIDE_MS = Number(process.env[envName("PI_ASIDE_MS")]) || 3_000;
/** How often a waiting tact asks whether the turn is free. */
const TACT_POLL_MS = 1_000;

/* eslint-disable @typescript-eslint/no-explicit-any -- the pi context is read here by two fields */

/**
 * The "channel" half: its own handlers, its own state, its own failure.
 * Returns the door by which the tools half hands the bridge's notifications here.
 */
export function setupChannel(pi: ExtensionAPI): (params: any) => void {
  const P = words(PLUGIN);
  let ctxRef: any = null;
  let ended = true;

  pi.on("session_start", async (_event, ctx) => {
    ended = false;
    ctxRef = ctx;
  });
  pi.on("session_shutdown", async () => {
    ended = true;
    ctxRef = null;
    dropTact();
    dropDigests();
    if (asideTimer) clearTimeout(asideTimer);
    asideTimer = null;
    aside.splice(0);
    graphHandoff = null;
  });

  // fatal — the holding ended (a dead token); without it — a word into the turn, the holding goes on.
  function loud(text: string, fatal = true) {
    if (ctxRef?.hasUI) ctxRef.ui.notify(text, fatal ? "error" : "warning");
    pi.sendMessage(
      { customType: LOGGERS.channel, content: markFrame(text), display: true, details: { fatal } },
      { triggerTurn: true, deliverAs: "steer" },
    );
  }

  // Case records not addressed to the seat (#6574) gather in a short window and leave as one
  // entry for the next turn (nextTurn: no interrupt, no raise): counts per case with addressed lines.
  const aside: Frame[] = [];
  const contextOnly = (f: Frame): boolean => isGraphInbox(f) || f.type === "hello";
  let graphHandoff: { token: string; unit: Frame[]; kept: Frame[]; keys: string[] } | null = null;
  let asideTimer: ReturnType<typeof setTimeout> | null = null;
  /** Marks of what entered the turn as text (seen.ts deliveryKeys): the fold's count skips them. */
  const marks = new Set<string>();
  const digests = new Map<string, { frame: Frame; raw: string }>();
  let digestPoll: ReturnType<typeof setInterval> | null = null;
  function dropDigests(): void {
    if (digestPoll) clearInterval(digestPoll);
    digestPoll = null;
    digests.clear();
  }
  function flushDigests(): void {
    if (digestPoll) clearInterval(digestPoll);
    digestPoll = null;
    const held = [...digests.values()];
    digests.clear();
    for (const { frame, raw } of held) {
      noteText(deliveryKeys(frame));
      pi.sendMessage(
        {
          customType: LOGGERS.channel,
          content: markFrame(frameToText(frame, raw)),
          display: true,
          details: frame,
        },
        { triggerTurn: true, deliverAs: "followUp" },
      );
    }
  }
  function noteText(keys: string[] | undefined): void {
    for (const k of keys ?? []) marks.add(k);
    for (const old of marks) if (marks.size > 500) marks.delete(old);
  }
  /** The gathered case records, taken out of the fold; graph updates stay in it. */
  function takeAsides(): Frame[] {
    if (asideTimer) clearTimeout(asideTimer);
    asideTimer = null;
    const unit = aside.splice(0);
    const out = splitBatch(unit, Infinity, (k) => marks.has(k));
    aside.push(...unit.filter(contextOnly));
    return out.kept.filter((f) => !contextOnly(f));
  }
  function flushAsides(): void {
    const got = takeAsides();
    if (!got.length) return;
    pi.sendMessage(
      {
        customType: LOGGERS.channel,
        content: markFrame(batchText(got)),
        display: true,
        details: { count: got.map((f) => f.id ?? null) },
      },
      { triggerTurn: false, deliverAs: "nextTurn" },
    );
  }

  // The harness admits a new turn here: graph updates stay foldable until this boundary.
  pi.on("before_agent_start", async () => {
    if (ended || halted || !aside.some(contextOnly)) return;
    if (asideTimer) clearTimeout(asideTimer);
    asideTimer = null;
    const unit = [...aside];
    const out = splitBatch(unit, Infinity, (k) => marks.has(k));
    if (!out.kept.length) return;
    const token = randomUUID();
    graphHandoff = { token, unit, kept: out.kept, keys: out.keys };
    return {
      message: {
        customType: LOGGERS.channel,
        content: markFrame(batchText(out.kept)),
        display: true,
        details: { graphInbox: true, receipt: token },
      },
    };
  });

  pi.on("context", async (event) => {
    const h = graphHandoff;
    if (halted || !h || !event.messages.some((m: any) => m.details?.receipt === h.token)) return;
    try {
      receiptGraph(h.kept);
    } catch (e) {
      ctxRef?.ui?.notify?.(`graph receipt failed: ${(e as Error).message}`, "error");
      throw e;
    }
    noteText(h.keys);
    for (let i = aside.length - 1; i >= 0; i--) if (h.unit.includes(aside[i])) aside.splice(i, 1);
    graphHandoff = null;
  });

  // One batch — one word into the turn: stale frames or a wake-up with the backlog. Gathered
  // of a case the batch shows rides in it, counted in that case, so the case is named once (#9654).
  function sendBatch(ev: ChannelEvent): void {
    const frames = ev.frames ?? [];
    const gathered = aside.filter((f) => !isGraphInbox(f));
    const got = ev.body && ridesIn(gathered, frames, ev.body) ? takeAsides() : [];
    pi.sendMessage(
      {
        customType: LOGGERS.channel,
        content: markFrame(
          Array.isArray(ev.frames) && ev.body
            ? batchBodyText(frames, ev.body, got)
            : (ev.text ?? ""),
        ),
        display: true,
        details: ev.kind === "stale" ? { stale: true } : { backlog: true },
      },
      { triggerTurn: true, deliverAs: "steer" },
    );
  }

  // An attention tact waiting for a busy turn's end (#6569): once free, the agent sees the last.
  // The turn's end is agent_end; a tact that came while its handlers run is caught by polling.
  let tact: ChannelEvent | null = null;
  let tactPoll: ReturnType<typeof setInterval> | null = null;
  function dropTact(): void {
    if (tactPoll) clearInterval(tactPoll);
    tactPoll = null;
    tact = null;
  }
  function releaseTact(): void {
    if (tactPoll) clearInterval(tactPoll);
    tactPoll = null;
    const t = tact;
    tact = null;
    if (t && !ended) sendBatch(t);
  }
  /** The batch's tact was taken by the platform before the waiting one — a stale batch comes after a live one. */
  function olderTact(ev: ChannelEvent): boolean {
    const at = tactAt(ev.frames);
    const was = tact ? tactAt(tact.frames) : "";
    return !!at && !!was && at < was;
  }
  function holdTact(ev: ChannelEvent): void {
    if (olderTact(ev)) return; // the waiting one is newer — this one is folded
    tact = ev;
    tactPoll ??= setInterval(() => {
      if (ctxRef?.isIdle?.() !== false) releaseTact();
    }, TACT_POLL_MS);
    (tactPoll as { unref?: () => void }).unref?.();
  }
  pi.on("agent_end", async () => {
    releaseTact();
    flushDigests();
  });

  // The owner took the seat off (#7439): the running turn is aborted, what waited is dropped,
  // and the stop word goes to the human and into the history — without raising a turn. Nothing
  // else of the channel reaches the session until a new "held", which after a stop only an
  // explicit call of the stand tool brings (bridge stophold.ts).
  let halted = false;
  function stopped(text: string): void {
    halted = true;
    dropDigests();
    graphHandoff = null;
    if (tactPoll) clearInterval(tactPoll);
    tactPoll = null;
    tact = null;
    if (asideTimer) clearTimeout(asideTimer);
    asideTimer = null;
    aside.splice(0);
    if (ctxRef?.isIdle?.() === false) ctxRef.abort?.();
    if (ctxRef?.hasUI) ctxRef.ui.notify(text, "error");
    pi.sendMessage(
      {
        customType: LOGGERS.channel,
        content: markFrame(text),
        display: true,
        details: { stopped: true },
      },
      { triggerTurn: false, deliverAs: "nextTurn" },
    );
  }

  return (params: any) => {
    if (ended) return;
    let ev = params?.data as ChannelEvent | undefined;
    if (!ev || typeof ev !== "object") return;
    if (ev.kind === "held") halted = false;
    if (halted && ev.kind !== "stopped") return;
    switch (ev.kind) {
      case "frame": {
        const frame = cardFrame(ev.frame ?? null);
        carryGraphMarks(frame, ev.marks);
        carryGraphReceipt(frame, ev.seen, authDirFromEnv());
        const raw = ev.raw ?? "";
        // Service frames wake nothing: hello proves the socket is held, and only that.
        if (frame?.type === "hello") {
          for (let i = aside.length - 1; i >= 0; i--)
            if (aside[i].type === "hello") aside.splice(i, 1);
          aside.push(frame); // context only: the server snapshot never raises a turn
          // setStatus is a (key, text) pair; one argument leaves the line without text, invisible.
          if (ctxRef?.hasUI) ctxRef.ui.setStatus?.(PRODUCT, P.listening());
          return;
        }
        if (frame?.type === "status") return;
        if (frame && eventIn(frame, (k) => marks.has(k))) return;
        if (frame && deferredDirect(frame)) {
          const sender = digestSender(frame);
          const old = digests.get(sender);
          if (old) noteText(deliveryKeys(old.frame));
          digests.set(sender, { frame, raw });
          if (ctxRef?.isIdle?.() !== false) flushDigests();
          else {
            digestPoll ??= setInterval(() => {
              if (ctxRef?.isIdle?.() !== false) flushDigests();
            }, TACT_POLL_MS);
            (digestPoll as { unref?: () => void }).unref?.();
          }
          return;
        }
        if (frame?.type === "message")
          for (let i = aside.length - 1; i >= 0; i--)
            if (aside[i].type === "hello") aside.splice(i, 1);
        if (isGraphInbox(frame)) {
          aside.push(frame as Frame);
          return;
        }
        // The point of it all: the frame enters the running turn and raises an idle agent.
        // A case record not addressed to the seat (#6574) goes to the fold as a count, no text.
        if (frame && (byKind(frame) || roomKind(frame)?.aside) && !addressedToMine(frame)) {
          aside.push(frame);
          asideTimer ??= setTimeout(flushAsides, ASIDE_MS);
          (asideTimer as { unref?: () => void }).unref?.();
          return;
        }
        noteText(deliveryKeys(frame)); // the frame enters as text — the fold skips its event
        // What gathered goes before the frame: the order holds. Gathered of the frame's own case
        // rides in its message, the counts above it, so the case is named once (#9654).
        const own = frame && caseKey(frame);
        const ride = !!own && aside.some((f) => !isGraphInbox(f) && caseKey(f) === own);
        if (!ride) flushAsides();
        const got = ride ? takeAsides() : [];
        const text = frame
          ? countsWithShown(got, [
              ...batchShown(got),
              { frame, text: (w: boolean) => frameToText(frame, raw, w) },
            ]).join("\n")
          : raw;
        // A room frame of a "pile" kind (#5851) waits for the turn's end; one without event_kind steers.
        const later = byKind(frame) && stackOf(frame) === "batch";
        pi.sendMessage(
          {
            customType: LOGGERS.channel,
            content: markFrame(text),
            display: true,
            details: frame ?? { raw },
          },
          { triggerTurn: true, deliverAs: later ? "followUp" : "steer" },
        );
        return;
      }
      case "dead":
        // There is no process to exit here: loud means the doer sees it in the turn, not in a log.
        loud(P.dead(String(ev.code)));
        return;
      case "stale":
      case "backlog":
        if (ev.secretaryDelivery === "followUp" && ev.text) {
          pi.sendMessage(
            {
              customType: LOGGERS.channel,
              content: markFrame(ev.text),
              display: true,
              details: { secretaryDelivery: "followUp" },
            },
            { triggerTurn: true, deliverAs: "followUp" },
          );
          return;
        }
        {
          const parts = separateGraphBatch(ev);
          aside.push(...parts.graph.filter((f) => !eventIn(f, (k) => marks.has(k))));
          ev = parts.rest;
        }
        noteText(ev.marks); // the batch's marks — what it brought into the turn
        if (!ev.text) return;
        // An attention tact does not enter a busy turn: it waits, a new one replaces it (seen.ts foldedTacts).
        if (onlyTacts(ev.frames) && ctxRef?.isIdle?.() === false) return holdTact(ev);
        if (ev.frames?.some(isTact) && !olderTact(ev)) tact = null;
        sendBatch(ev);
        return;
      case "stopped":
        stopped(P.stopped(ev.text ?? ""));
        return;
      case "evicted":
        loud(P.evicted(String(ev.code)));
        return;
      case "alive":
        loud(P.alive(ev.version ?? ""), false);
        return;
      case "note":
        if (ctxRef?.hasUI && ev.text) ctxRef.ui.notify(P.note(ev.text), "warning");
        return;
      case "released":
        // The agent's session ended (the end gate, #11362): a tact held for the turn's end goes to no one.
        if (ev.ended) dropTact();
        return;
      case "attached":
      case "held":
      case "lost":
      case "resumed":
        return;
    }
  };
}

/* eslint-enable @typescript-eslint/no-explicit-any */
