// How a frame enters an OpenCode session (graph @nks/nks-dev, nodes #14768, #14761): a synthetic
// message — the model reads its text as input, the feed shows its description, the caption. The
// host runs the prompt hooks for a person's prompt only, so what the plugin's own hook does for a
// channel message — remembering it for a stop (stopturn.ts), one-shot words, riding counts — is
// called here with the message's id before it is laid. A message of one frame is named by that
// frame: a repeat after a reload is the same message, not a second one.
/* eslint-disable @typescript-eslint/no-explicit-any -- SDK answers without a schema */
import { createHash, randomUUID } from "node:crypto";

import { PRODUCT } from "../delivery/index.ts";
import { type Frame } from "../shared/channel.ts";
import { captionOf } from "../shared/frame-caption.ts";
import type { Context } from "./plugin.ts";
import { CHANNEL_PROMPT } from "./stopturn.ts";

/** A message about to enter a session, as the host gives it to the prompt hook. */
export interface Opening {
  sessionID: string;
  messageID: string;
  metadata?: Record<string, unknown>;
  prompt: { text: string };
}

export interface Lay {
  sessionID: string;
  text: string;
  delivery: "steer" | "queue";
  /** The frames the text gives; none — the delivery's own word, `own`, the caption's source then. */
  frames: readonly Frame[];
  own: string;
}

const messageId = (session: string, frame: string | undefined): string => {
  const seed = `${session}\n${frame ?? randomUUID()}`;
  return `msg_${PRODUCT}_${createHash("sha256").update(seed).digest("hex").slice(0, 26)}`;
};

const conflict = (e: unknown): boolean =>
  /SyntheticConflict|conflicts with an existing durable record/.test(
    `${(e as { _tag?: unknown })?._tag ?? ""} ${(e as Error)?.name ?? ""} ${(e as Error)?.message ?? ""}`,
  );

/** The inbox item's id; null — the host named none, or the frame is in the session already. */
export async function lay(
  ctx: Context,
  o: Lay,
  opening: (p: Opening) => Promise<void>,
): Promise<string | null> {
  const s: any = ctx.session;
  const { sessionID, text, delivery } = o;
  const metadata = { [CHANNEL_PROMPT]: true };
  let r: any;
  if (typeof s.synthetic !== "function")
    r = await s.prompt({ sessionID, text, delivery, metadata });
  else {
    const only = o.frames.length === 1 ? o.frames[0].id : undefined;
    const id = messageId(sessionID, only);
    const description = captionOf(o.frames, o.own);
    await opening({ sessionID, messageID: id, metadata, prompt: { text } });
    try {
      r = await s.synthetic({ sessionID, id, text, description, metadata, delivery });
    } catch (e) {
      if (!only || !conflict(e)) throw e;
      return null;
    }
  }
  const inbox = r?.id ?? r?.data?.id;
  return typeof inbox === "string" ? inbox : null;
}

/* eslint-enable @typescript-eslint/no-explicit-any */
