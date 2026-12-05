// The session's open hints (graph @nks/nks-dev, nodes #6751, #7131; case №6254): the server
// puts hints of an expected move and the moves a call made into a tool reply's `_meta`, only for
// the bridge; the bridge keeps per agent session — its scope, not the MCP session the transport
// rebuilds — the hints no later `done` cleared. One rule for every path (review of №973, round 5;
// №6254 [129]): every wake the bridge hands any door of the session's seats, or the notified
// harness, carries the block of the open hints (`hints`, its seal in the head); a hint stays open
// until a reader acknowledges it showed that block in a text that opened a turn — the ack is
// local, reader → its bridge (a door line, or the method `shown`), never the server. Not acked
// after a wake went out, or no wake within the window — it goes into the session's next tool
// reply, marked as a repeat where a wake already carried it, and is closed there. No reader that
// shows the block (an earlier client, no seat) — into the reply at once, as the server would.
import { randomBytes } from "node:crypto";
import { readFileSync, rmSync, writeFileSync } from "node:fs";

import { DONE_KEY, envName, HINTS_KEY, HINTS_WAKE_KEY, method } from "../delivery/index.ts";
import { withAsked } from "../shared/fields.ts";
import { doneOf, type Hint, hintLine, hintsOf, hintsText, sealOf } from "../shared/hints.ts";
import { scoped } from "../shared/scope.ts";
import { holdFilePathOf } from "../shared/standings.ts";
import type { ChannelEvent } from "./door.ts";
import { holderGenOf } from "./holdstate.ts";
import { type JsonRpcMessage } from "./types.ts";

/** Open hints kept per session; past it the oldest go into the reply (takeHints). */
export const HINTS_KEEP = 50;
/** A hint no wake carried goes into a reply after this; the variable is a probe seam. */
const WAIT_MS = Number(process.env[envName("BRIDGE_HINTS_WAIT_MS")]) || 300_000;
const SEALS_KEEP = 200;

interface Open {
  hint: Hint;
  /** wakes that carried it so far: a later showing is a repeat */
  sent: number;
  at: number;
  /** This occurrence of the hint: given anew after a `done` cleared it, it is another one. */
  occ: number;
}

const S = scoped(() => ({
  open: new Map<string, Open>(),
  seals: new Map<string, [string, number][]>(), // a block's seal → the occurrences it showed
  files: new Set<string>(), // beside the seat's hold record: the debt outlives the bridge
}));

let occs = 0;
const opened = (hint: Hint, sent = 0): Open => ({ hint, sent, at: Date.now(), occ: ++occs });

/**
 * The session holds its seat at `url` (hold.ts): the debt an earlier bridge of the same holding —
 * restarted, or the daemon before a handover, back on the same socket address — wrote beside the
 * seat's hold record is the session's again, and the session's debt is kept there from now on.
 * The file is the holding's (its holder generation, holdstate.ts): another session that takes the
 * seat anew holds another address and gets none of it.
 */
export function restoreHints(authDir: string, key: string, url: string): void {
  const gen = holderGenOf(url);
  if (!gen) return;
  const path = `${holdFilePathOf(authDir, key)}.${gen}.hints`;
  S.files.add(path);
  let kept: { hint: unknown; sent?: unknown }[] = [];
  try {
    kept = JSON.parse(readFileSync(path, "utf8")) as typeof kept;
  } catch {
    // none kept, or unreadable: nothing to restore
  }
  for (const k of Array.isArray(kept) ? kept : []) {
    const [hint] = hintsOf([k?.hint]);
    if (hint && !S.open.has(hint.id)) S.open.set(hint.id, opened(hint, Number(k.sent) || 0));
  }
  keep();
}

/** The session's debt beside its seat's hold record; none — the files go. */
function keep(): void {
  const open = [...S.open.values()].map(({ hint, sent }) => ({ hint, sent }));
  for (const p of S.files)
    try {
      if (open.length) writeFileSync(p, JSON.stringify(open), { mode: 0o600 });
      else rmSync(p, { force: true });
    } catch {
      // the debt stays in memory; the next change writes again
    }
}

/**
 * Initialize params that declare the bridge takes hints: the server then prints no nudge. The
 * server key is the bridge's alone: a client's bridge-local key (HINTS_WAKE_KEY) stays here.
 */
export function withHintsAsked(initParams: unknown): Record<string, unknown> {
  const p = withAsked(initParams, HINTS_KEY);
  const caps = p.capabilities as Record<string, unknown>;
  const { [HINTS_WAKE_KEY]: _local, ...experimental } = caps.experimental as Record<
    string,
    unknown
  >;
  return { ...p, capabilities: { ...caps, experimental } };
}

/** A hint's text in a reply: as the server prints it, or a repeat where a wake already carried it. */
const inReply = (o: Open): string => (o.sent > 0 ? hintLine(o.hint, true) : o.hint.text);

/**
 * A tool reply's hint fields into the session's account, the reply without them. A `done`
 * clears the hints given before it whose `need` holds any of its keys — compared as strings;
 * the reply's own hints come after its `done`. `woken` — a reader that shows the block reads the
 * session's wake (hintsink.ts); else the hints go into this reply at once. The open debt not
 * acked after a wake carried it, or carried by no wake within WAIT_MS, goes into this reply and
 * is closed: never nowhere (case №6254 [115]).
 */
export function takeHints(reply: JsonRpcMessage, woken = true): JsonRpcMessage {
  if (!reply.result || typeof reply.result !== "object") return reply; // an error: the debt waits
  const meta: unknown = reply.result._meta;
  const m = meta && typeof meta === "object" && !Array.isArray(meta) ? (meta as Obj) : {};
  const fields = HINTS_KEY in m || DONE_KEY in m;
  const done = new Set(doneOf(m[DONE_KEY]));
  for (const [id, o] of S.open) if (o.hint.need.some((k) => done.has(k))) S.open.delete(id);
  const due = [...S.open.values()].filter(
    (o) => !woken || o.sent > 0 || Date.now() - o.at >= WAIT_MS,
  );
  for (const o of due) S.open.delete(o.hint.id);
  const given = hintsOf(m[HINTS_KEY]).map((h) => opened(h));
  for (const o of woken ? given : []) {
    S.open.delete(o.hint.id); // given again: the newest (a shown one went into this reply above)
    S.open.set(o.hint.id, o);
  }
  // Past the cap the oldest open are not dropped: this reply carries them, and they close here.
  const over = [...S.open.values()].slice(0, Math.max(0, S.open.size - HINTS_KEEP));
  for (const o of over) S.open.delete(o.hint.id);
  const inText = [...due, ...over, ...(woken ? [] : given)];
  if (!fields && !inText.length) return reply;
  keep();
  const { [HINTS_KEY]: _h, [DONE_KEY]: _d, ...rest } = m;
  const { _meta: _m, ...result } = reply.result as Obj;
  const text = [...new Map(inText.map((o) => [o.hint.id, inReply(o)])).values()].join("\n");
  if (text)
    result.content = [
      ...(Array.isArray(result.content) ? result.content : []),
      { type: "text", text },
    ];
  return { ...reply, result: Object.keys(rest).length ? { ...result, _meta: rest } : result };
}

type Obj = Record<string, unknown>;

/**
 * The open block now, its showings counted; stamped as this showing's own (review of №973,
 * round 6), its seal remembered with the occurrences it shows for the reader's ack.
 */
function blockNow(): string {
  const open = [...S.open.values()];
  if (!open.length) return "";
  const block = hintsText(
    open.map((o) => o.hint),
    new Set(open.filter((o) => o.sent > 0).map((o) => o.hint.id)),
    randomBytes(3).toString("hex"),
  );
  for (const o of open) o.sent++;
  const seal = sealOf(block);
  if (seal)
    S.seals.set(
      seal,
      open.map((o) => [o.hint.id, o.occ]),
    );
  for (const k of S.seals.keys()) if (S.seals.size > SEALS_KEEP) S.seals.delete(k);
  keep();
  return block;
}

/**
 * A reader showed the block of `seal` in a text that opened a turn (a door line or the method
 * `shown`, local only): the occurrences that showing carried are closed — later wakes and replies
 * do not carry them. A hint cleared by `done` and given anew since is another occurrence: a late
 * ack of the earlier showing leaves it open.
 */
export function ackHints(seal: string): void {
  const shown = S.seals.get(seal);
  if (!shown) return;
  S.seals.delete(seal);
  for (const [id, occ] of shown) if (S.open.get(id)?.occ === occ) S.open.delete(id);
  keep();
}

/** The plugins' local methods: `hints` — the open block now (a pile's flush), `shown` — an ack. */
export function localHints(msg: JsonRpcMessage): Promise<JsonRpcMessage> | null {
  const answer = (result: unknown): Promise<JsonRpcMessage> =>
    Promise.resolve({ jsonrpc: "2.0", id: msg.id, result });
  if (msg?.method === method("shown")) {
    const seal: unknown = (msg.params as { seal?: unknown } | undefined)?.seal;
    if (typeof seal === "string") ackHints(seal);
    return answer({ ok: true });
  }
  if (msg?.method !== method("hints")) return null;
  return answer({ hints: blockNow() });
}

/** A wake: a message frame or a batch — what the client opens or enters a turn with. */
const isWake = (ev: ChannelEvent): boolean =>
  (ev.kind === "frame" && ev.frame?.type === "message") ||
  ev.kind === "backlog" ||
  ev.kind === "stale";

// One wake, one block: the same event goes to every door client and the notified harness (a seat
// beside — as a copy with its key), and is stamped once — by its frame or its batch.
const stamped = new WeakMap<object, string>();

/**
 * A wake event as it leaves for any reader: with the block of the hints still open now — a block
 * it carried from an earlier send goes; any other event as is.
 */
export function stampHints(ev: ChannelEvent): ChannelEvent {
  if (!isWake(ev)) return ev;
  const of: object = ev.frame ?? ev.frames ?? ev;
  const block = stamped.get(of) ?? blockNow();
  stamped.set(of, block);
  const { hints: _, ...rest } = ev;
  return block ? { ...rest, hints: block } : "hints" in ev ? rest : ev;
}
