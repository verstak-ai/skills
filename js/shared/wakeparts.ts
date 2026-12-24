// A wake as its parts, so several gathered for one busy thread become one text at the hand-over
// and not a chain of finished ones (graph @nks/nks-dev, #14555). The BB plugin gets the parts from
// the exit watchdog as one JSON line, keeps them and hands them back to `wake-text`
// (watchdog/waketext.ts); the bridge's own BB wake joins them in its queue (bridge/bbtell.ts).
import { type Frame } from "./channel.ts";
import { captionOf } from "./frame-caption.ts";
import { layoutText, WAKE_CHARS } from "./frame-layout.ts";

export interface WakeParts {
  frames: Frame[];
  /** Lines that came with no readable frame, as they are. */
  raw: string[];
}

/** Over this the line goes as text: a reader cuts its input, and half a JSON is nobody's word. */
const LINE_CHARS = 1_000_000;

export function wakePartsText(parts: readonly WakeParts[]): string {
  const frames = parts.flatMap((p) => p.frames);
  const text = layoutText(frames, { maxChars: WAKE_CHARS });
  return [text, ...parts.flatMap((p) => p.raw)].filter(Boolean).join("\n\n");
}

/** The one line of the same wake for a timeline a person reads (#14772). */
export const wakePartsCaption = (parts: readonly WakeParts[]): string =>
  captionOf(
    parts.flatMap((p) => p.frames),
    parts.flatMap((p) => p.raw).join("\n"),
  );

/** The parts with their own text and caption beside: they serve a reader that cannot join them. */
export function wakeLine(parts: WakeParts): string {
  const text = wakePartsText([parts]);
  const caption = wakePartsCaption([parts]);
  const line = JSON.stringify({ wake_parts: 1, text, caption, ...parts });
  return line.length > LINE_CHARS ? text : line;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/** The parts of a wakeLine; null — a text. */
export function readWakeLine(payload: string): WakeParts | null {
  if (!payload.startsWith('{"wake_parts":1,')) return null;
  try {
    const v = JSON.parse(payload) as Record<string, unknown>;
    if (!Array.isArray(v.frames) || !Array.isArray(v.raw)) return null;
    return {
      frames: v.frames.filter(isRecord) as Frame[],
      raw: v.raw.filter((x): x is string => typeof x === "string"),
    };
  } catch {
    return null;
  }
}

/** Kept payloads, oldest first, as one text: parts joined into one layout, texts after it. */
export function joinPayloads(payloads: readonly string[]): string {
  const { parts, texts } = splitPayloads(payloads);
  return [wakePartsText(parts), ...texts].filter(Boolean).join("\n\n");
}

/** The caption of the same payloads: one line for all that goes together. */
export function joinCaption(payloads: readonly string[]): string {
  const { parts, texts } = splitPayloads(payloads);
  return wakePartsCaption([...parts, { frames: [], raw: texts }]);
}

function splitPayloads(payloads: readonly string[]): { parts: WakeParts[]; texts: string[] } {
  const read = payloads.map(readWakeLine);
  return {
    parts: read.filter((p): p is WakeParts => p !== null),
    texts: payloads.filter((_, i) => read[i] === null),
  };
}
