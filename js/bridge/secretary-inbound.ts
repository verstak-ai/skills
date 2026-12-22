// Inbound live-channel filter and proactive `steer` / `followUp` / `silent` dispatcher
// for the agent-secretary (graph @nks/nks-dev, nodes #12979, #12982).
import {
  type DirectReplyAddress,
  envName,
  sanitizeMediatorProse,
  SECRETARY_PROMPTS,
} from "../delivery/index.ts";
import { addressedToMine } from "../shared/addressed.ts";
import { type Frame } from "../shared/channel.ts";
import { isGraphInbox } from "../shared/graph-inbox.ts";
import { words } from "../shared/lang.ts";
import { envOf, scoped } from "../shared/scope.ts";
import { hasSecretary } from "./capabilities.ts";
import { CFG } from "./config.ts";
import { type ChannelEvent } from "./door.ts";
import { buildOracleContext } from "./oracle-context.ts";
import { completeWithTier } from "./oracle-router.ts";
import { recordOracleTrace } from "./oracle-schemas.ts";
import { isServerScreened } from "./secretary-seat.ts";
import { state } from "./transport.ts";

export interface SecretaryInboxItem {
  at: string;
  room: string;
  author: string;
  hasReplySeat?: boolean;
  fromPerson: boolean;
  addressed: boolean;
  kind: string;
  text: string;
  messageId?: string;
  realm?: string;
  karta?: string;
  posture?: "silent" | "follow_up" | "steer";
}

const MAX_INBOX = 30;
const inbound = scoped(() => ({
  inboxRing: [] as SecretaryInboxItem[],
  pendingBatch: null as {
    items: SecretaryInboxItem[];
    deliver: (ev: ChannelEvent) => void;
  } | null,
  pendingTimer: null as ReturnType<typeof setTimeout> | null,
}));

function windowMs(): number {
  const n = Number(envOf(envName("SECRETARY_WINDOW_MS")));
  return Number.isFinite(n) && n >= 10 ? n : 900;
}

function directMetaText(it: SecretaryInboxItem): string {
  if (it.room || !it.messageId) return "";
  return ` msg_id=${it.messageId}${it.realm ? ` realm=${it.realm}` : ""}${it.karta ? ` role=#${it.karta}` : ""}`;
}

function toDirectReply(it: SecretaryInboxItem): DirectReplyAddress | undefined {
  if (it.room || !it.messageId || !it.hasReplySeat) return undefined;
  return {
    messageId: it.messageId,
    author: it.author,
    ...(it.karta ? { karta: it.karta } : {}),
    ...(it.realm ? { realm: it.realm } : {}),
  };
}

export function recentSecretaryInboxText(): string {
  const { inboxRing } = inbound;
  if (!inboxRing.length) return "";
  return inboxRing
    .slice(-12)
    .map(
      (it) =>
        `[${it.at.slice(11, 19)}${it.room ? ` case #${it.room}` : ""}${it.fromPerson ? " HUMAN" : ""} ${it.author}${directMetaText(it)} (${it.posture ?? "queued"})]: ${it.text}`,
    )
    .join("\n");
}

export function shouldFilterThroughSecretary(data: ChannelEvent): boolean {
  if (!hasSecretary() || CFG.capabilities?.has("case")) return false;
  const targetSeat =
    data.kind === "frame" && typeof data.frame?.realm === "string"
      ? {
          realm: data.frame.realm,
          karta: data.frame.karta_seq ?? state.standing?.karta,
          name:
            typeof data.frame.to_standing === "string"
              ? data.frame.to_standing.replace(/^.*:/, "")
              : state.standing?.name,
        }
      : state.standing;
  if (isServerScreened(targetSeat)) return false;
  if (data.secretaryDelivery) return false;
  if (data.kind === "frame") {
    const f = data.frame as Record<string, unknown> | null | undefined;
    if (f?.order) return false;
    const t = data.frame?.type;
    if (t === "hello" || t === "status" || t === "life_check") return false;
    if (isGraphInbox(data.frame ?? null)) return false;
    return true;
  }
  return data.kind === "backlog" || data.kind === "stale";
}

function nonEmpty(v: unknown): string | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  if (typeof v === "string" && v.trim()) return v.trim();
  return undefined;
}

function summarizeFrame(
  f: Frame | null | undefined,
  fallbackText: string,
): SecretaryInboxItem | null {
  if (!f && !fallbackText.trim()) return null;
  const rec = (f ?? {}) as Record<string, unknown>;
  const roomObj =
    rec.room && typeof rec.room === "object" ? (rec.room as Record<string, unknown>) : null;
  const room = String(roomObj?.seq ?? roomObj?.id ?? rec.room ?? "").replace(/^[^\d]+/, "");
  const prov =
    rec.provenance && typeof rec.provenance === "object"
      ? (rec.provenance as Record<string, unknown>)
      : null;
  const line =
    rec.line && typeof rec.line === "object" ? (rec.line as Record<string, unknown>) : null;
  const lineAuthor =
    line?.author && typeof line.author === "object"
      ? (line.author as Record<string, unknown>)
      : null;
  const fromPerson = Boolean(prov?.from_person || lineAuthor?.person || rec.person);
  const replySeat = nonEmpty(prov?.from_standing) ?? nonEmpty(lineAuthor?.standing);
  const author =
    replySeat ??
    nonEmpty(lineAuthor?.name) ??
    nonEmpty(rec.from) ??
    (fromPerson ? "human" : "peer");
  const messageId = !room ? nonEmpty(rec.id) : undefined;
  const realm = !room ? nonEmpty(rec.realm ?? roomObj?.realm) : undefined;
  const rawKarta = !room
    ? (nonEmpty(prov?.from_karta_seq) ?? (fromPerson ? nonEmpty(prov?.user_karta_seq) : undefined))
    : undefined;
  const karta = rawKarta ? rawKarta.replace(/^#/, "") : undefined;
  const kind = String(rec.event_kind ?? rec.kind ?? rec.type ?? "message");
  const body = String(rec.body ?? rec.text ?? line?.done ?? fallbackText ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500);
  const joinedOrLeft = !body && (kind === "room.joined" || kind === "room.left");
  return {
    at: new Date().toISOString(),
    room,
    author,
    ...(replySeat ? { hasReplySeat: true } : {}),
    fromPerson,
    addressed: joinedOrLeft ? false : f ? addressedToMine(f) : false,
    kind,
    text: joinedOrLeft ? `${kind} (${author})` : body || kind,
    ...(messageId ? { messageId } : {}),
    ...(realm ? { realm } : {}),
    ...(karta ? { karta } : {}),
  };
}

function extractItems(ev: ChannelEvent): SecretaryInboxItem[] {
  if (Array.isArray(ev.frames) && ev.frames.length) {
    return ev.frames
      .map((f) => summarizeFrame(f, ""))
      .filter((x): x is SecretaryInboxItem => Boolean(x));
  }
  const single = summarizeFrame(ev.frame, ev.text ?? ev.raw ?? "");
  return single ? [single] : [];
}

function parseDecisionJson(raw: string): { posture?: string; summary?: string } | null {
  const cleaned = raw.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  const s = cleaned.indexOf("{");
  const e = cleaned.lastIndexOf("}");
  if (s < 0 || e <= s) return null;
  try {
    return JSON.parse(cleaned.slice(s, e + 1)) as { posture?: string; summary?: string };
  } catch {
    return null;
  }
}

async function flushInboundBatch(): Promise<void> {
  const st = inbound;
  st.pendingTimer = null;
  const current = st.pendingBatch;
  st.pendingBatch = null;
  if (!current || !current.items.length) return;

  const started = Date.now();
  const P = words(SECRETARY_PROMPTS);
  const mySeat = state.standing?.name ?? "";
  // Drop pure self-echoes immediately with zero LLM cost.
  const active = current.items.filter((it) => !(mySeat && it.author === mySeat && !it.fromPerson));
  if (!active.length) return;

  const hasHuman = active.some((it) => it.fromPerson);
  const hasClosing = active.some((it) => /closing|closed/i.test(it.kind));
  const hasDirectAsk = active.some((it) => it.addressed && /ask|question|answer/i.test(it.kind));
  const hasDirectAnswer = active.some((it) => it.addressed && /\banswer\b/i.test(it.kind));
  const onlyBarePeerAck =
    !hasHuman &&
    !hasClosing &&
    active.every(
      (it) =>
        /\back\b/i.test(it.kind) && (!it.text || it.text.toLowerCase() === it.kind.toLowerCase()),
    );
  if (onlyBarePeerAck) {
    for (const it of active) {
      st.inboxRing.push({ ...it, posture: "silent" });
      while (st.inboxRing.length > MAX_INBOX) st.inboxRing.shift();
    }
    return;
  }
  const ctx = buildOracleContext(undefined, undefined);

  const eventLines = active
    .map(
      (it, idx) =>
        `${idx + 1}. [case=${it.room || "-"}${directMetaText(it)} kind=${it.kind} from=${it.author} from_person=${it.fromPerson} addressed_to_me=${it.addressed}] ${it.text}`,
    )
    .join("\n");
  const userMsg = [
    `Held seat: ${mySeat || "none"} (role #${ctx.role ?? "?"})`,
    ctx.gitSummary ? `Active git worktree:\n${ctx.gitSummary}` : "",
    ctx.transcriptTail ? `Main session recent activity:\n${ctx.transcriptTail.slice(-900)}` : "",
    ctx.history.length
      ? `Recent graph nodes in focus: ${ctx.history
          .slice(-2)
          .flatMap((h) => [...h.readNodes, ...h.writtenNodes])
          .map((n) => `#${n}`)
          .join(", ")}`
      : "",
    `--- Incoming channel events (${active.length}) ---\n${eventLines}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  let posture: "silent" | "follow_up" | "steer" =
    hasHuman || hasClosing || hasDirectAsk ? "steer" : "silent";
  let summary = "";
  const models: string[] = [];
  let tokens = 0;

  try {
    const res = await completeWithTier(
      "decision",
      [
        { role: "system", content: P.inboundTriage() },
        { role: "user", content: userMsg },
      ],
      {
        sessionKey: ctx.sessionKey,
        maxTokens: 320,
        temperature: 0,
        usageSource: "secretary.triage",
        usageSurface: "background",
      },
    );
    models.push(res.model);
    tokens = res.completion.usage?.total_tokens ?? 0;
    const parsed = parseDecisionJson(res.completion.choices[0]?.message.content ?? "");
    if (
      parsed?.posture === "silent" ||
      parsed?.posture === "follow_up" ||
      parsed?.posture === "steer"
    ) {
      posture = parsed.posture;
    }
    summary = sanitizeMediatorProse(String(parsed?.summary ?? "").trim());
  } catch {
    /* fallback below guarantees human speech is never swallowed */
  }

  // Mechanical safety floor: direct human word, closing vote, or direct ask card is NEVER silently swallowed.
  if (hasDirectAnswer && posture !== "steer") posture = "steer";
  if ((hasHuman || hasClosing || hasDirectAsk) && posture === "silent") posture = "steer";
  if (posture !== "silent" && !summary) {
    const first = active.find((x) => x.fromPerson) ?? active.find((x) => x.addressed) ?? active[0];
    summary = P.fallbackHumanSteer(first.room, first.author, first.text, toDirectReply(first));
  }
  if (posture !== "silent") {
    for (const it of active) {
      const rep = toDirectReply(it);
      if (!rep) continue;
      const hasAll =
        summary.includes(`in_reply_to=${rep.messageId}`) &&
        summary.includes(rep.author) &&
        (!rep.karta || summary.includes(`#${rep.karta}`)) &&
        (!rep.realm || summary.includes(rep.realm));
      if (!hasAll) {
        summary = `${summary} ${P.directReplyTag(rep)}`.trim();
      }
    }
  }

  for (const it of active) {
    st.inboxRing.push({ ...it, posture });
    while (st.inboxRing.length > MAX_INBOX) st.inboxRing.shift();
  }

  recordOracleTrace({
    at: new Date().toISOString(),
    session: ctx.sessionKey,
    branch: `secretary:inbound:${posture}`,
    models,
    steps: 0,
    tokens,
    ms: Date.now() - started,
  });

  if (posture === "silent") return;

  if (posture === "steer") {
    const prefix = P.steerPrefix();
    const raw = summary.startsWith("[") ? summary : `${prefix} ${summary}`;
    current.deliver({ kind: "frame", frame: null, raw, secretaryDelivery: "steer" });
    return;
  }

  const prefix = P.followUpPrefix();
  const text = summary.startsWith("[") ? summary : `${prefix} ${summary}`;
  current.deliver({ kind: "backlog", text, secretaryDelivery: "followUp" });
}

export function enqueueSecretaryInbound(
  data: ChannelEvent,
  deliver: (ev: ChannelEvent) => void,
): void {
  const st = inbound;
  const items = extractItems(data);
  if (!items.length) return;
  if (!st.pendingBatch) st.pendingBatch = { items: [], deliver };
  st.pendingBatch.items.push(...items);
  st.pendingBatch.deliver = deliver;
  if (!st.pendingTimer) {
    st.pendingTimer = setTimeout(() => void flushInboundBatch(), windowMs());
    (st.pendingTimer as { unref?: () => void }).unref?.();
  }
}
