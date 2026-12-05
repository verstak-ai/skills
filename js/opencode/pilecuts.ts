// A stale or wake-up batch of counts only goes to the case pile, no turn (graph @nks/nks-dev,
// nodes #6574, #11359). One the bridge cut — the first 20 shown, the rest marked given —
// keeps the server's whole count and the «not included» line (the batch's head): it waits
// with its frames and rides into the next prompt with them, else the rest is lost unsaid.
import { type ChannelEvent } from "../bridge/hold.ts";
import { method } from "../delivery/index.ts";
import { addressedToMine } from "../shared/addressed.ts";
import { type Bridge } from "../shared/bridge-client.ts";
import { type Frame, isDirectWord } from "../shared/channel.ts";
import { batchText, caseKey } from "../shared/frame-text.ts";
import { heldHints, withHintBlock } from "../shared/hints.ts";
import { isLifeCheck, isTact } from "../shared/seen.ts";

/** A pile's cut heads: `held` wait with the held frames, `cuts` ride with the riders. */
export interface Cuts {
  heldCuts?: string[];
  cuts?: string[];
}

/** A batch of case records none of which is to the seat. */
const countsOnly = (frames: readonly Frame[] | null | undefined): boolean =>
  !!frames?.length &&
  frames.every(
    (f) =>
      f?.type === "message" &&
      !!caseKey(f) &&
      !addressedToMine(f) &&
      !isDirectWord(f) &&
      !isTact(f) &&
      !isLifeCheck(f),
  );

/**
 * A batch of counts only: its frames to the case pile (`put`), the head of a cut batch to the
 * pile's held cuts (`own`, after the frames are put); true — taken.
 */
export function pileCounts(
  ev: ChannelEvent,
  put: (f: Frame) => void,
  own: () => Cuts | undefined,
): boolean {
  if (!countsOnly(ev.frames)) return false;
  for (const f of ev.frames ?? []) put(f);
  // A stale batch carries all its frames (the pile counts them whole); a wake-up only the shown.
  const cut = ev.body?.incomplete && ev.body.shown.length >= (ev.frames?.length ?? 0);
  const p = own();
  if (p && cut && ev.body?.head) (p.heldCuts ??= []).push(ev.body.head);
  return true;
}

/** The pile flushed: the held cuts join the riding ones. */
export function settleCuts(p: Cuts): void {
  if (p.heldCuts?.length) (p.cuts ??= []).push(...p.heldCuts.splice(0));
}

/** The cut heads above the text they ride with. */
export const withCut = (cut: readonly string[], text: string): string =>
  [...cut, text].filter(Boolean).join("\n\n");

/** How long a pile's flush waits for its bridge's open hints. */
const HINTS_ASK_MS = 2_000;

/**
 * A flushed pile's prompt — a wake: its cut heads, the counts and its records, closed by the
 * missed hints open at the flush — the session's bridge is asked (method `hints`, no server
 * call); no bridge or no answer — the block its latest frame came with (shared/hints.ts).
 */
export function pileText(
  t: { cut: readonly string[]; kept: Frame[] },
  frames: Frame[],
  bridge: Bridge | null | undefined,
  order: InOrder,
): Promise<string> {
  const text = withCut(t.cut, batchText([...t.kept, ...frames], frames));
  const held = heldHints(frames);
  const ask = (): Promise<string | undefined> =>
    !bridge
      ? Promise.resolve(held)
      : bridge.request(method("hints"), {}, { timeoutMs: HINTS_ASK_MS, service: true }).then(
          (r: { hints?: unknown } | null) => (typeof r?.hints === "string" ? r.hints : held),
          () => held,
        );
  // A pile asked later goes out later: its text waits for the pile before it (review №973).
  const mine = (order.texts ?? Promise.resolve()).then(ask).then((h) => withHintBlock(text, h));
  order.texts = mine.then(
    () => undefined,
    () => undefined,
  );
  return mine;
}

/** A pile's queue of texts: each flush's text is ready only after the previous one's. */
export interface InOrder {
  texts?: Promise<void>;
}
