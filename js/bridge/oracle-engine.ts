// Bundle v1 entry (graph @nks/nks-dev: #13312, #13345, #13357, #13469, #13470, #13536, #13537).
import { randomUUID } from "node:crypto";

import { envName, method, sanitizeMediatorProse } from "../delivery/index.ts";
import { lang } from "../shared/lang.ts";
import { quotaExhaustedReply } from "./mediator-quota.ts";
import { markPendingTurnAnswered, type PendingTurnWatermark } from "./memory-turn-ledger.ts";
import { isMindRealm } from "./mind-fence.ts";
import {
  type OracleClientContext,
  type OracleSessionContext,
  type OracleTrigger,
  saveOracleTurn,
} from "./oracle-context.ts";
import type { TraceEvent } from "./oracle-engine-api.d.mts";
import { withOracleCancellation } from "./oracle-engine-cancel.ts";
import { engineGraphTransport } from "./oracle-engine-graph.ts";
import { buildCallerStanding, loadOracleBundle, oracleEnginePath } from "./oracle-engine-load.ts";
import { engineModelPort } from "./oracle-engine-model.ts";
import {
  assertSuccessResult,
  buildEngineTelemetry,
  engineFailureText,
  isRoutingReceipt,
  supportSeqsOf,
  surveySeqsOf,
  usedModelsOf,
  writtenNodesOf,
} from "./oracle-engine-result.ts";
import { engineSurfaceStructured } from "./oracle-engine-surface.ts";
import { QuotaExhaustedError } from "./oracle-router.ts";
import { extractRefs, recordOracleTrace } from "./oracle-schemas.ts";
import { livePersonAttested, turnPersonAttested } from "./turn-person.ts";
import { type JsonRpcMessage } from "./types.ts";

const BUDGET = { maxGraphReads: 32, maxModelCalls: 24, maxOutputTokens: 24576 };

export { oracleEnginePath };

export function localOracleReply(
  ...[path, input, id, opts]: Parameters<typeof localOracleReplyInner>
): Promise<JsonRpcMessage> {
  return withOracleCancellation(id, (signal) =>
    localOracleReplyInner(path, input, id, {
      ...opts,
      signal: opts.signal ? AbortSignal.any([opts.signal, signal]) : signal,
    }),
  );
}

async function localOracleReplyInner(
  path: string,
  input: {
    what: string;
    why: string;
    provenance: string;
    realm: string;
    show_refs: boolean;
    client_context: OracleClientContext;
    context: OracleSessionContext;
  },
  id: JsonRpcMessage["id"],
  opts: {
    trigger: OracleTrigger;
    effectiveAuthDir: string;
    ledgerSid: string | null | undefined;
    combinedInquiry: string;
    mindTarget?: boolean;
    /** the recorded turn a memory flush writes; absent on a live tool call */
    turn?: PendingTurnWatermark;
    signal?: AbortSignal;
  },
): Promise<JsonRpcMessage> {
  const started = Date.now();
  try {
    const bundle = await loadOracleBundle(path, input.context.dir);
    opts.signal?.throwIfAborted();
    const graph = bundle.createGraphPort(
      engineGraphTransport({
        allowWrite: !opts.mindTarget,
        actorTier: input.client_context.actor_tier,
      }),
      { rawDataVersion: "v1" },
    );
    const engine = bundle.createOracleEngine({
      graph,
      model: engineModelPort(input.context.sessionKey, opts.trigger),
      skills: bundle.ORACLE_ENGINE_MICRO_SKILLS,
      prompts: bundle.TACT_PROMPT_CATALOG,
    });
    const confirmedMind =
      input.client_context.actor_tier === "root" &&
      (await isMindRealm(input.realm, { failClosedShort: false }));
    const { provenance } = input;
    const trace: TraceEvent[] = [];
    const result = await engine.run(
      {
        runId: randomUUID(),
        realm: input.realm,
        what: input.what,
        why: input.why,
        provenance,
        language: lang(),
        showRefs: input.show_refs,
        callerStanding: buildCallerStanding(input, {
          allowWrite: !opts.mindTarget,
          isMind: confirmedMind,
          personAttested: opts.turn
            ? turnPersonAttested(opts.effectiveAuthDir, opts.ledgerSid, opts.turn)
            : opts.trigger === "tool" &&
              livePersonAttested(opts.effectiveAuthDir, input.context.dir, opts.ledgerSid),
        }),
      },
      {
        signal: opts.signal ?? new AbortController().signal,
        budget: { ...BUDGET },
        onTrace: (event) => trace.push(event),
      },
    );
    if (!isRoutingReceipt(result.routing)) throw new Error("missing RoutingReceipt in result");
    const errText = engineFailureText(result, trace);
    if (errText !== null) {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{ type: "text", text: sanitizeMediatorProse(errText, input.show_refs) }],
          structuredContent: engineSurfaceStructured(result, input.show_refs),
        },
      };
    }
    const ok = assertSuccessResult(result);
    const displayText = sanitizeMediatorProse(ok.text, input.show_refs);
    const out = engineSurfaceStructured(
      displayText === ok.text ? ok : { ...ok, text: displayText },
      input.show_refs,
    );
    const usedModels = usedModelsOf(trace, ok.trace);
    if (opts.trigger === "tool")
      markPendingTurnAnswered(opts.effectiveAuthDir, input.context.dir, opts.ledgerSid);
    const nowIso = new Date().toISOString();
    if (displayText)
      saveOracleTurn(input.context.sessionKey, {
        at: nowIso,
        mode: ok.kind,
        model: usedModels.join("->") || `engine; route=${ok.routing.route_id}`,
        intent: opts.combinedInquiry,
        ...(provenance ? { provenance } : {}),
        readNodes: [
          ...new Set([...extractRefs(ok.text), ...supportSeqsOf(ok), ...surveySeqsOf(ok)]),
        ],
        writtenNodes: writtenNodesOf(ok),
        answer: displayText.slice(0, 1200),
      });
    const telemetry = buildEngineTelemetry(
      ok,
      usedModels,
      input.show_refs,
      trace.length,
      Date.now() - started,
    );
    recordOracleTrace({
      at: nowIso,
      session: input.context.sessionKey,
      trigger: opts.trigger,
      ...telemetry,
    });
    return {
      jsonrpc: "2.0",
      id,
      result: {
        content: [{ type: "text", text: displayText }],
        structuredContent: out,
        _meta: { [method("mediator")]: engineSurfaceStructured(telemetry, input.show_refs) },
      },
    };
  } catch (e) {
    if (e instanceof QuotaExhaustedError)
      return quotaExhaustedReply(id, "oracle", undefined, e.byokErrors);
    const text = sanitizeMediatorProse(
      `${envName("ORACLE_ENGINE_PATH")}=${path}: ${String(e)}`,
      input.show_refs,
    );
    return { jsonrpc: "2.0", id, result: { isError: true, content: [{ type: "text", text }] } };
  }
}
