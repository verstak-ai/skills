// Frame text and JSON envelope formatting for OpenClaw POST /hooks/agent
// (graph @nks/nks-dev, nodes #13507, #13508, #13509).
import { addressedToMine } from "../shared/addressed.ts";
import { type Frame } from "../shared/channel.ts";
import { frameToText } from "../shared/frame-text.ts";
import { obj, type Rec, str } from "../shared/room-fields.ts";

export interface OpenClawEnvelope {
  message: string;
  agentId: string;
  sessionKey: string;
  sessionMode: "persistent";
  deliver: false;
}

export function buildOpenClawEnvelope(
  message: string,
  agentId: string,
  sessionKey: string,
): OpenClawEnvelope {
  return {
    message,
    agentId,
    sessionKey,
    sessionMode: "persistent",
    deliver: false,
  };
}

function askFieldsOf(frame: Frame): Rec | null {
  const f = frame as Rec;
  const line = obj(f.line);
  const isAsk = f.event_kind === "room.ask" || str(line.kind) === "ask";
  if (!isAsk) return null;
  const fields = obj(line.fields);
  const payload = obj(fields.payload);
  return Object.keys(payload).length ? { ...fields, ...payload } : fields;
}

function formatOption(item: unknown): string {
  const o = obj(item);
  const id = str(o.id);
  const label = str(o.label);
  const ctx = str(o.context);
  const head = [id, label ? JSON.stringify(label) : ""].filter(Boolean).join("=");
  if (!head) return "";
  return ctx ? `${head} (${ctx})` : head;
}

/** Explicit ask-card detail line so form, options and recommendation are never lost. */
export function formatAskDetails(frame: Frame): string {
  const fields = askFieldsOf(frame);
  if (!fields) return "";
  const parts: string[] = [];
  const form = str(fields.form);
  if (form) parts.push(`form=${form}`);
  if (Array.isArray(fields.options) && fields.options.length) {
    const opts = fields.options.map(formatOption).filter(Boolean);
    if (opts.length) parts.push(`options=${opts.join(", ")}`);
  }
  const rec = obj(fields.recommendation);
  const recOpt = str(rec.option);
  const recWhy = str(rec.why);
  if (recOpt || recWhy) {
    parts.push(`recommendation=${recOpt || "-"}${recWhy ? ` (${recWhy})` : ""}`);
  }
  return parts.length ? `ask: ${parts.join("; ")}` : "";
}

/**
 * Full standing frame text for OpenClaw: canonical frameToText (case, record no.,
 * author, body, open cards, reply hint) plus lossless ask details (form, options,
 * recommendation) and any distinct raw body text.
 */
export function formatOpenClawFrame(frame: Frame, raw: string, withCase: boolean): string {
  const base = frameToText(frame, raw, withCase);
  const details = formatAskDetails(frame);
  const body = typeof frame.body === "string" ? frame.body.trim() : "";
  const extraBody = body && !base.includes(body) && askFieldsOf(frame) ? body : "";
  return [base, extraBody, details].filter(Boolean).join("\n");
}

/** Append missing ask metadata for any addressed ask frames carried inside a stale batch. */
export function enrichStaleForOpenClaw(text: string, frames: readonly Frame[]): string {
  if (!text) return "";
  const extras = frames
    .filter((f) => addressedToMine(f))
    .map((f) => formatAskDetails(f))
    .filter((d) => d && !text.includes(d));
  return extras.length ? `${text}\n${extras.join("\n")}` : text;
}
