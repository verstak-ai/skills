// The server's child_ended on its way into the parent's prompt (graph @nks/nks-dev, node #11362
// point 6; review №5823 round 2): the notice is the parent's only word of a child's end, so its body
// must reach a prompt as is. One past the shown part of a stale or wake-up batch (its count only),
// or piled, is not in the turn: it stays pending for its session and rides the next prompt into it.
import { type Frame } from "../shared/channel.ts";
import { childEndedOf } from "./childended.ts";

/** Notices kept per session at most; the oldest goes first. */
const KEPT = 50;

/** By the session the notice came for ("" — no session named: the freshest root takes it). */
const pending = new Map<string, string[]>();

const keys = (id: string): string[] => [id, ""];

/** A channel event — a frame, or a wake-up/stale batch of frames: each child_ended body in it waits to be laid. */
export function noteEnds(
  session: string | null,
  ev: { frame?: Frame | null; frames?: Frame[] | null },
): void {
  const frames = ev.frames?.length ? ev.frames : ev.frame ? [ev.frame] : [];
  for (const f of frames) {
    const body = childEndedOf(f) && typeof f.body === "string" ? f.body.trim() : "";
    if (!body) continue;
    const list = pending.get(session ?? "") ?? [];
    list.push(body);
    pending.set(session ?? "", list.slice(-KEPT));
  }
}

/** The prompt into session `id` with the pending notices its text does not carry yet, as is. */
export function rideEnds(id: string, text: string): string {
  const riding = keys(id)
    .flatMap((k) => pending.get(k) ?? [])
    .filter((body) => !text.includes(body));
  return riding.length ? `${text}\n\n${riding.join("\n\n")}` : text;
}

/** The prompt went into session `id`: the notices whose body it carries are laid. Its text. */
export function laidEnds(id: string, text: string): string {
  for (const k of keys(id)) {
    const list = pending.get(k);
    if (!list) continue;
    const left = list.filter((body) => !text.includes(body));
    if (left.length) pending.set(k, left);
    else pending.delete(k);
  }
  return text;
}
