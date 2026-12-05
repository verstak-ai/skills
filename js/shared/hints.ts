// Missed hints in a seat's wake (graph @nks/nks-dev, nodes #6751, #7131): the server marks a
// hint of an expected move in a tool reply's `_meta`, the bridge keeps the session's open ones
// and, at the moment it hands a wake to its seat's client, renders them as one block on the event
// (bridge/hints.ts, ChannelEvent.hints). The client closes the text it wakes the agent with by
// that block (withHintBlock) — only a wake: a text going into a turn someone else started does
// not carry it. Server-authored text and nodes pass whole; the server bounds its hints.
// Keys of `need` and `done` are opaque: compared as strings, never parsed.
import { HINTS, HINTS_KEY, LANGS } from "../delivery/index.ts";
import type { Frame } from "./channel.ts";
import { words } from "./lang.ts";

export interface Hint {
  id: string;
  /** Opaque: weave, search, address, enact, decompose, thread and kinds to come pass alike. */
  kind: string;
  /** Alternatives: any of them in a later `done` of the session clears the hint. */
  need: string[];
  text: string;
  nodes: string[];
}

const str = (v: unknown): string =>
  typeof v === "string" ? v : typeof v === "number" && Number.isFinite(v) ? String(v) : "";

/** One hint of the known shape; a hint no `done` could clear (no `need`) is not kept. */
function hintOf(v: unknown): Hint | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const h = v as Record<string, unknown>;
  const id = str(h.id);
  const text = str(h.text);
  const list = (x: unknown): string[] => (Array.isArray(x) ? x.map(str).filter(Boolean) : []);
  const need = list(h.need);
  if (!id || !text.trim() || !need.length) return null;
  return {
    id,
    kind: str(h.kind),
    need,
    text,
    nodes: list(h.nodes),
  };
}

/** Hints of the known shape, once per id (the last wins); anything else dropped. */
export function hintsOf(v: unknown): Hint[] {
  const by = new Map<string, Hint>();
  for (const h of Array.isArray(v) ? v : []) {
    const got = hintOf(h);
    if (got) by.set(got.id, got);
  }
  return [...by.values()];
}

/** Keys of a `done`: strings only. */
export const doneOf = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((k): k is string => typeof k === "string" && !!k) : [];

const node = (n: string): string => (/^\d+$/.test(n) ? `#${n}` : n);

const flat = (s: string): string => s.replace(/\s+/g, "");

/**
 * A hint's line under its id; shown again before its ack (a second wake, or the reply after a
 * wake carried it — №6254 [129]) it is said as a repeat: the same hint, not a second debt.
 */
export const hintLine = (h: Hint, repeat = false): string =>
  `[${h.id}] ${repeat ? `${words(HINTS).again()}: ` : ""}${h.text}`;

/** FNV-1a of the block's body, whitespace aside (a watchdog wraps long lines): its seal. */
function seal(body: string): string {
  let h = 0x811c9dc5;
  for (const ch of flat(body)) h = Math.imul(h ^ (ch.codePointAt(0) ?? 0), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}

/**
 * The block of the hints, once per id, in the session's language; "" — none. Its head carries
 * the seal of the lines under it: a reader tells the block from a word that only starts the same
 * way (withoutHintBlock). `stamp` — the wake's own mark, sealed with the lines: two wakes showing
 * the same lines carry different seals, so an ack names one showing (bridge/hints.ts).
 */
export function hintsText(
  hints: readonly Hint[],
  repeats: ReadonlySet<string> = new Set(),
  stamp = "",
): string {
  const by = new Map(hints.map((h) => [h.id, h]));
  if (!by.size) return "";
  const W = words(HINTS);
  const lines: string[] = [];
  for (const h of by.values()) {
    lines.push(`— ${hintLine(h, repeats.has(h.id))}`);
    // The server's text names its nodes itself (#7131 v8): a line only where it names none.
    if (h.nodes.length && !/#\d/.test(h.text)) lines.push(W.nodes(h.nodes.map(node).join(", ")));
  }
  const body = lines.join("\n");
  const mark = /^[0-9a-f]{1,8}$/.test(stamp) ? `${stamp}-` : "";
  return `${W.head()} ⟨${mark}${seal(mark + body)}⟩\n${body}`;
}

const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const SEALED = new RegExp(
  `(?:${LANGS.map((l) => esc(HINTS[l].head())).join("|")})\\s*⟨((?:[0-9a-f]{1,8}-)?)([0-9a-f]{8})⟩`,
  "g",
);

/** The hints block that closes `text`: where it starts and its seal — only one whose seal holds. */
function sealed(text: string): { at: number; seal: string } | null {
  for (const m of [...text.matchAll(SEALED)].reverse())
    if (seal(m[1] + text.slice(m.index + m[0].length)) === m[2])
      return { at: m.index, seal: m[1] + m[2] };
  return null;
}

/** The text without the hints block that closes it — only a block whose seal holds; else as is. */
export function withoutHintBlock(text: string): string {
  const b = sealed(text);
  return b ? text.slice(0, b.at) : text;
}

/** The seal of the hints block that closes `text` — what a reader acks once it showed it. */
export const sealOf = (text: string): string | null => sealed(text)?.seal ?? null;

/**
 * The seal a door client's line `{"shown": seal}` acks (bridge/doorhints.ts): it showed that block
 * in a text that opened a turn; null — not an ack.
 */
export function shownIn(line: string): string | null {
  try {
    const v = JSON.parse(line) as { shown?: unknown };
    return typeof v?.shown === "string" ? v.shown : null;
  } catch {
    return null;
  }
}

/**
 * Whether a line a door client wrote answering the door's ask, `{"takes": ["hints"]}`, says it
 * closes its wakes with the block. A client that never says it (an earlier build, and in this
 * release every shipped door client — only OpenCode reads hints from a wake, case №6254 [147])
 * shows none: the bridge keeps no debt for it and leaves the hint in the tool reply.
 */
export function takesHints(line: string): boolean {
  try {
    const v = JSON.parse(line) as { takes?: unknown };
    return Array.isArray(v?.takes) && v.takes.includes("hints");
  } catch {
    return false;
  }
}

/** The wake's text closed by the block the bridge sent with it, once; none — as is. */
export const withHintBlock = (text: string, block: string | undefined): string =>
  block && text && !text.includes(block) ? `${text}\n${block}` : text;

/**
 * A frame a client holds for a later wake (a pile) keeps the block of the event it came by —
 * on the frame itself: its receipt and marks are kept by its identity (graph-receipt.ts).
 */
export function hinted(frame: Frame, ev: { hints?: string }): Frame {
  frame[HINTS_KEY] = ev.hints ?? "";
  return frame;
}

/** The block a held pile wakes with: its latest frame's that came by an event; none — none. */
export const heldHints = (frames: readonly Frame[]): string | undefined =>
  [...frames]
    .reverse()
    .map((f) => f[HINTS_KEY])
    .find((h): h is string => typeof h === "string");
