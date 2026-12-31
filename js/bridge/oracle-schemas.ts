// Upstream call, answer bookkeeping and trace log of the narrow mediators
// (graph @nks/nks-dev, nodes #12953, #12984, #13545).
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

import { ID_PREFIX } from "../delivery/index.ts";
import { requestTimeoutMs } from "./capabilities.ts";
import { CFG } from "./config.ts";
import { UpstreamError } from "./errors.ts";
import {
  checkKeyEcho,
  mediatorKey,
  mediatorKind,
  MediatorNotEstablished,
  notEstablishedOf,
  takesKey,
} from "./mediator-outcome.ts";
import { markPendingTurnAnswered } from "./memory-turn-ledger.ts";
import { annotateToolList } from "./moment.ts";
import { checkOracleCancellation, hasLeft, withUpstreamId } from "./oracle-engine-cancel.ts";
import { withPendulum } from "./oracle-pendulum.ts";
import { OWN_CALL_PREFIX } from "./repeat.ts";
import { ensureStanding } from "./standing.ts";
import { loadServerCache, saveServerCache } from "./store.ts";
import { type CachedToolSchema, noteToolSchemas, upstreamToolSchemas } from "./toolsync.ts";
import { post, state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";

export const extractRefs = (text: string): string[] => [
  ...new Set([...text.matchAll(/#(\d+)/g)].map((m) => m[1])),
];

async function ensureUpstreamSchemas(): Promise<Map<string, CachedToolSchema>> {
  const map = upstreamToolSchemas();
  if (map.size > 0) return map;
  const cached = loadServerCache().tools;
  if (cached) noteToolSchemas(cached);
  if (map.size > 0) return map;
  const id = `${ID_PREFIX}oracle-tools-${++state.reinitCounter}`;
  let got: JsonRpcMessage | null = null;
  await post(
    { jsonrpc: "2.0", id, method: "tools/list", params: {} },
    (m) => {
      if (m.id === id) got = m;
    },
    true,
  );
  const reply = got as JsonRpcMessage | null;
  if (reply?.result) {
    annotateToolList(reply);
    saveServerCache({ tools: reply.result });
  }
  return map;
}

let mediatorSeq = 0;

/**
 * Forward a mediator call to upstream nks-mcp (#12984, #12993). Null — the server does not
 * advertise the tool, and nothing was sent.
 */
export async function callUpstreamMediator(
  name: string,
  args: Record<string, unknown>,
  callerId: string | number | null | undefined,
  clientKey?: unknown,
  planHint?: () => Promise<{ hint: object | null; spent: number }>,
): Promise<JsonRpcMessage | null> {
  const schemas = await ensureUpstreamSchemas();
  checkOracleCancellation(callerId);
  if (!schemas.has(name)) return null;
  await ensureStanding();
  checkOracleCancellation(callerId);
  // Outside client_context, the key and the triple's own account (#15813); no hint — no field.
  const session = state.sessionId;
  const { hint, spent: planSpent } = (await planHint?.()) ?? { hint: null, spent: 0 };
  checkOracleCancellation(callerId);
  if (hint) args = { ...args, plan_hint: hint };
  if (session !== state.sessionId) {
    // The session went while the plan was made: nothing was sent, the caller reopens and resends.
    if (!state.sessionId)
      throw new UpstreamError("session lost", "session", null, UpstreamError.NOT_SENT);
    await ensureStanding();
    checkOracleCancellation(callerId);
  }
  const id = `${OWN_CALL_PREFIX}med-${++mediatorSeq}`;
  const kind = mediatorKind(name);
  // A gateway whose schema does not declare the key is sent none (#13545).
  const key = takesKey(schemas.get(name)) ? mediatorKey(clientKey) : null;
  const sent = key === null ? args : { ...args, idempotency_key: key };
  const controller = new AbortController();
  const request: JsonRpcMessage = {
    jsonrpc: "2.0",
    id,
    method: "tools/call",
    params: { name, arguments: sent },
  };
  // The plan's time is taken from the call's own time, not added to it (#15812).
  let timedOut = false;
  const budget = planSpent > 0 ? Math.max(1, requestTimeoutMs(request) - planSpent) : 0;
  const timer = budget
    ? setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, budget)
    : null;
  let got: JsonRpcMessage | null = null;
  try {
    await withUpstreamId(
      callerId,
      id,
      () =>
        post(
          request,
          (m) => {
            if (m.id === id) got = m;
          },
          false,
          undefined,
          controller.signal,
        ),
      controller,
    );
  } catch (e) {
    // The answer already came — the stream broke after it, or the call was cancelled after it:
    // the real answer wins, never not_established (#13563, #13545).
    if (!got) {
      if (timedOut && hasLeft(controller))
        throw new MediatorNotEstablished(
          kind,
          "timeout",
          key,
          new Error(`no answer within ${budget}ms`),
        );
      if (!controller.signal.aborted || timedOut)
        throw notEstablishedOf(e, kind, key, hasLeft(controller)) ?? e;
      // Cancelled after it left: the gateway answers nothing (#13545), the bridge closes it.
      throw new MediatorNotEstablished(kind, "cancelled", key);
    }
  } finally {
    if (timer) clearTimeout(timer);
  }
  const reply = got as JsonRpcMessage | null;
  // The call left and its answer never came: that is not «the server lacks the tool».
  if (!reply) throw new MediatorNotEstablished(kind, "unreadable", key);
  checkKeyEcho(reply, kind, key);
  if (reply.error) {
    return {
      jsonrpc: "2.0",
      id: callerId ?? null,
      result: {
        isError: true,
        content: [
          { type: "text", text: String(reply.error.message ?? JSON.stringify(reply.error)) },
        ],
      },
    };
  }
  return { jsonrpc: "2.0", id: callerId ?? null, result: reply.result };
}

export function finalizeUpstreamOracleReply(
  upstreamReply: JsonRpcMessage,
  opts: {
    trigger: string | undefined;
    authDir: string;
    dir: string;
    ledgerSid: string | null | undefined;
    sessionKey: string;
    combinedInquiry: string;
    provenance: string;
    showRefs: boolean;
    started: number;
    whatWhy: string;
  },
): JsonRpcMessage {
  if (!upstreamReply.result?.isError) {
    if ((opts.trigger ?? "tool") === "tool") {
      markPendingTurnAnswered(opts.authDir, opts.dir, opts.ledgerSid);
    }
  }
  recordOracleTrace({
    at: new Date().toISOString(),
    session: opts.sessionKey,
    delegated: "nks-mcp",
    trigger: opts.trigger,
    show_refs: opts.showRefs,
    ms: Date.now() - opts.started,
  });
  return withPendulum(upstreamReply, opts.whatWhy, opts.trigger ?? "tool", {
    provenance: opts.provenance,
  });
}

export function recordOracleTrace(row: Record<string, unknown>): void {
  try {
    mkdirSync(CFG.authDir, { recursive: true, mode: 0o700 });
    appendFileSync(join(CFG.authDir, "oracle-traces.jsonl"), JSON.stringify(row) + "\n", {
      mode: 0o600,
    });
  } catch {
    /* non-fatal */
  }
}
