// A channel message in pi's feed (graph @nks/nks-dev, nodes #14769, #14762): the model gets the
// whole text as `content`; the person sees one line, the caption, and opens the text by the key
// that expands tools. The renderer is the terminal's: an RPC client draws the message its own way.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { LOGGERS, PI } from "../delivery/index.ts";
import { type Frame } from "../shared/channel.ts";
import { captionOf } from "../shared/frame-caption.ts";
import { markFrame } from "../shared/frame-text.ts";
import { words } from "../shared/lang.ts";

type Details = Record<string, unknown>;

/** The message of a text the channel gives: its frames name the caption, else its first line. */
export const feedMessage = (text: string, frames: readonly Frame[], details: Details = {}) => ({
  customType: LOGGERS.channel,
  content: markFrame(text),
  display: true,
  details: { ...details, caption: captionOf(frames, text) },
});

/** Columns of a character, never fewer than the terminal takes: pi refuses a line too wide. */
const columns = (ch: string): number => ((ch.codePointAt(0) ?? 0) >= 0x1100 ? 2 : 1);

/** Text as lines of at most `width` columns; control characters never reach the terminal. */
export function fold(text: string, width: number): string[] {
  const out: string[] = [];
  for (const raw of text.split("\n")) {
    let line = "";
    let taken = 0;
    // eslint-disable-next-line no-control-regex -- escapes in a frame's text must not draw
    for (const ch of raw.replace(/\t/g, "  ").replace(/[\u0000-\u001f\u007f-\u009f]/g, "")) {
      if (taken + columns(ch) > width) {
        out.push(line);
        line = "";
        taken = 0;
      }
      line += ch;
      taken += columns(ch);
    }
    out.push(line);
  }
  return out;
}

const textOf = (content: unknown): string =>
  typeof content === "string"
    ? content
    : Array.isArray(content)
      ? content.map((p: { text?: unknown }) => (typeof p?.text === "string" ? p.text : "")).join("")
      : "";

export function setupFeed(pi: ExtensionAPI): void {
  // An older pi draws the message its own way: the channel must not go down with the look.
  if (typeof pi.registerMessageRenderer !== "function") return;
  pi.registerMessageRenderer(LOGGERS.channel, (message, options, theme) => {
    const text = textOf(message.content);
    const told = (message.details as Details | undefined)?.caption;
    const caption = typeof told === "string" && told ? told : captionOf([], text);
    const hint = (options as { keyHint?: (id: string, what: string) => string }).keyHint;
    return {
      invalidate() {},
      render(width: number): string[] {
        const pad = " ".repeat(Math.min(options.outputPad ?? 0, Math.max(0, width - 1)));
        const room = Math.max(1, width - pad.length);
        if (options.expanded) return fold(text, room).map((l) => pad + theme.fg("muted", l));
        const [line = "", ...rest] = fold(caption, room);
        const more = hint?.("app.tools.expand", words(PI).expand()) ?? "";
        // The hint carries its own colours: it is shown only where it surely fits.
        const fits = !rest.length && fold(`${line} (${more})`, room).length === 1;
        return [pad + theme.fg("muted", line) + (more && fits ? ` (${more})` : "")];
      },
    };
  });
}
