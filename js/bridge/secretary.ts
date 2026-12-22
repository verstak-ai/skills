// Agent-secretary execution engine inside the bridge (wire name: `<prefix>collab`):
// delegates upstream to nks-mcp when available and enforces the 10-rule anti-mistake case guards
// locally otherwise (graph @nks/nks-dev: #4322, #6075, #12978–#12987, #12993).
import {
  extractCaseRefs,
  method,
  MIND_FENCE,
  ORACLE_PATTERNS,
  ORACLE_WORDS,
  resolveShowRefs,
  sanitizeMediatorProse,
  SECRETARY_PROMPTS,
  SECRETARY_WORDS,
  tool,
} from "../delivery/index.ts";
import { type ChatMessage } from "../shared/api/models.ts";
import { words } from "../shared/lang.ts";
import { callTool } from "./call.ts";
import {
  handleUpstreamQuotaReply,
  isZeroWriteUpstreamModelFailure,
  quotaExhaustedReply,
} from "./mediator-quota.ts";
import { isMindRealm } from "./mind-realm.ts";
import {
  buildClientContext,
  buildOracleContext,
  checkMediatorCircuitBreaker,
  saveOracleTurn,
} from "./oracle-context.ts";
import {
  completeWithTier,
  ModelFallbackExhaustedError,
  QuotaExhaustedError,
} from "./oracle-router.ts";
import {
  callUpstreamMediator,
  ensureUpstreamSchemas,
  extractRefs,
  recordOracleTrace,
  toToolDef,
} from "./oracle-schemas.ts";
import { createSecretaryOwnHandleResolver, guardSecretaryInnerCall } from "./secretary-guard.ts";
import { recentSecretaryInboxText } from "./secretary-inbound.ts";
import { COLLAB_TOOL_NAME, isSecretaryCall } from "./secretary-tool.ts";
import { type CachedToolSchema } from "./toolsync.ts";
import { state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";

export { guardSecretaryInnerCall, isSecretaryCall };

const SECRETARY_UPSTREAM_TOOLS = [
  tool("case"),
  tool("channel"),
  tool("orient"),
  tool("look"),
  tool("search"),
  tool("update"),
] as const;

export async function runSecretaryCall(msg: JsonRpcMessage): Promise<JsonRpcMessage> {
  const started = Date.now();
  const raw = (msg.params?.arguments ?? {}) as Record<string, unknown>;
  const what = String(raw.what ?? "").trim();
  const why = typeof raw.why === "string" && raw.why.trim() ? raw.why.trim() : undefined;
  const room = typeof raw.room === "string" && raw.room.trim() ? raw.room.trim() : undefined;
  const provenance =
    typeof raw.provenance === "string" && raw.provenance.trim() ? raw.provenance.trim() : undefined;

  const ctx = buildOracleContext(raw.realm, undefined);
  const W = words(SECRETARY_WORDS);
  if (!ctx.realm) {
    return {
      jsonrpc: "2.0",
      id: msg.id,
      result: { isError: true, content: [{ type: "text", text: W.noRealm() }] },
    };
  }
  const realm = ctx.realm;
  const showRefs = resolveShowRefs(raw.show_refs, realm, `${what} ${why ?? ""}`);
  const baseContext = buildClientContext(ctx, "tool", raw.client_context);
  const absorbed = recentSecretaryInboxText();
  if (absorbed) {
    const inboxSection = `--- Live channel events ---\n${absorbed.slice(-1500)}`;
    const prevTail = baseContext.transcript_tail ?? "";
    const keepPrev = Math.max(0, 2400 - inboxSection.length - 1);
    const combined =
      prevTail && keepPrev > 0 ? `${prevTail.slice(-keepPrev)}\n${inboxSection}` : inboxSection;
    baseContext.transcript_tail = combined.slice(-2400);
  }
  const breaker = checkMediatorCircuitBreaker(baseContext.mediator_chain ?? [], "collab");
  if (breaker.blocked) {
    return {
      jsonrpc: "2.0",
      id: msg.id,
      result: {
        isError: true,
        content: [
          { type: "text", text: words(ORACLE_WORDS).refuseMediatorCycle(breaker.chainLabel) },
        ],
      },
    };
  }
  const tier = baseContext.actor_tier;
  const wantsCollabWrite = ORACLE_PATTERNS.collabMindWrite.test(`${what} ${why ?? ""}`);
  const delegatedMind = tier !== "root" && (await isMindRealm(realm));
  if (tier !== "root" && delegatedMind && wantsCollabWrite) {
    return {
      jsonrpc: "2.0",
      id: msg.id,
      result: {
        isError: true,
        content: [
          {
            type: "text",
            text: words(MIND_FENCE).refuseWrite(COLLAB_TOOL_NAME, tier),
          },
        ],
      },
    };
  }
  const upstreamReply = delegatedMind
    ? null
    : await callUpstreamMediator(
        COLLAB_TOOL_NAME,
        {
          what,
          ...(why ? { why } : {}),
          ...(provenance ? { provenance } : {}),
          realm,
          ...(room ? { room } : {}),
          show_refs: showRefs,
          client_context: baseContext,
        },
        msg.id,
        raw.idempotency_key,
      );
  if (upstreamReply && !isZeroWriteUpstreamModelFailure(upstreamReply)) {
    recordOracleTrace({
      at: new Date().toISOString(),
      session: ctx.sessionKey,
      delegated: "nks-mcp",
      branch: "collab",
      show_refs: showRefs,
      ms: Date.now() - started,
    });
    const quotaReply = await handleUpstreamQuotaReply(upstreamReply, msg.id, "secretary");
    if (quotaReply) return quotaReply;
    return upstreamReply;
  }

  const hasSeat = Boolean(state.standing);
  const canMutate = hasSeat && !delegatedMind;
  const resolveOwnHandle = createSecretaryOwnHandleResolver();
  const nodeRefs = [...new Set(extractRefs(`${what} ${why ?? ""}`))].slice(0, 4);
  const [mineRes, boardRes, roomRes, ...atResults] = await Promise.all([
    callTool(tool("case"), { realm, action: "mine" }),
    ctx.role
      ? callTool(tool("orient"), { realm, lens: "board", focus: ctx.role, scope: "role" })
      : null,
    room ? callTool(tool("case"), { realm, action: "read", room }) : null,
    ...(!room
      ? nodeRefs
          .slice(0, 2)
          .map((n) => callTool(tool("case"), { realm, action: "at", node: `#${n}` }))
      : []),
  ]);

  const prefetch = [
    `[Graph=${realm}${ctx.holon ? ` Area=#${ctx.holon}` : ""}${ctx.role ? ` Role=#${ctx.role}` : ""}${ctx.seat ? ` Seat=${ctx.seat}` : " Seat=none"}]`,
    absorbed ? `--- Absorbed live channel events ---\n${absorbed}` : "",
    !mineRes.isError ? `--- My active cases (mine) ---\n${mineRes.text.slice(0, 2400)}` : "",
    boardRes && !boardRes.isError ? `--- Role board ---\n${boardRes.text.slice(0, 2400)}` : "",
    roomRes && !roomRes.isError ? `--- Case ${room} ---\n${roomRes.text.slice(0, 2600)}` : "",
    ...atResults
      .filter((r) => !r.isError)
      .map((r) => `--- Cases at subject node ---\n${r.text.slice(0, 1400)}`),
  ]
    .filter(Boolean)
    .join("\n\n");

  const schemas = await ensureUpstreamSchemas();
  const allowedTools = SECRETARY_UPSTREAM_TOOLS.filter((n) =>
    canMutate ? true : n !== tool("update") && (!delegatedMind || n !== tool("channel")),
  )
    .map((n) => schemas.get(n))
    .filter((s): s is CachedToolSchema => Boolean(s))
    .map((s) => toToolDef(s, !canMutate));

  const userEnvelope = [
    `Request (what): ${what}`,
    why ? `Context (why): ${why}` : "",
    room ? `Target case: ${room}` : "",
    provenance ? `Provenance / recommendation context: ${provenance}` : "",
    `- Show numeric IDs (#N, №N) in prose: ${showRefs ? "yes" : "no"}`,
    ctx.transcriptTail ? `--- Session dialogue tail ---\n${ctx.transcriptTail}` : "",
    `--- Case & board prefetch ---\n${prefetch}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const P = words(SECRETARY_PROMPTS);
  const messages: ChatMessage[] = [
    { role: "system", content: P.system(canMutate, showRefs) },
    { role: "user", content: userEnvelope },
  ];
  const usedModels: string[] = [];
  let steps = 0;
  let tokens = 0;
  let rawAnswer = "";
  const touchedCases = new Set<number>();
  if (room) {
    const cleanRoom = Number(room.replace(/^№\s*/, ""));
    if (Number.isInteger(cleanRoom) && cleanRoom > 0) touchedCases.add(cleanRoom);
  }

  try {
    const maxTurns = hasSeat ? 5 : 3;
    let finished = false;
    for (let step = 0; step < maxTurns; step++) {
      const res = await completeWithTier("craft", messages, {
        tools: allowedTools,
        sessionKey: ctx.sessionKey,
        usageSource: "secretary.case_op",
      });
      if (!usedModels.includes(res.model)) usedModels.push(res.model);
      tokens += res.completion.usage?.total_tokens ?? 0;
      const choice = res.completion.choices[0]?.message;
      if (!choice) break;
      messages.push(choice);
      if (!choice.tool_calls?.length) {
        rawAnswer = (choice.content ?? "").trim();
        finished = true;
        break;
      }
      for (const tc of choice.tool_calls) {
        steps++;
        let parsedArgs: Record<string, unknown>;
        try {
          parsedArgs = JSON.parse(tc.function.arguments || "{}") as Record<string, unknown>;
        } catch {
          messages.push({
            role: "tool",
            tool_call_id: tc.id,
            content: "Invalid JSON in tool arguments; retry with valid JSON.",
          });
          continue;
        }
        if (!parsedArgs.realm && tc.function.name !== tool("case")) parsedArgs.realm = realm;
        if (tc.function.name === tool("case") && parsedArgs.action !== "?" && !parsedArgs.realm) {
          parsedArgs.realm = realm;
        }
        const innerMind =
          baseContext.actor_tier !== "root"
            ? delegatedMind || (await isMindRealm(parsedArgs.realm ?? realm))
            : false;
        const guardErr = await guardSecretaryInnerCall(
          tc.function.name,
          parsedArgs,
          canMutate,
          resolveOwnHandle,
          { actorTier: baseContext.actor_tier, mindTarget: innerMind },
        );
        if (guardErr) {
          messages.push({ role: "tool", tool_call_id: tc.id, content: guardErr });
          continue;
        }
        const ans = await callTool(tc.function.name, parsedArgs);
        for (const c of extractCaseRefs(`${String(parsedArgs.room ?? "")} ${ans.text}`)) {
          touchedCases.add(c);
        }
        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: ans.text.slice(0, 5000),
        });
      }
    }
    if (!finished) {
      messages.push({ role: "user", content: P.finalSynthesis(showRefs) });
      const finalRes = await completeWithTier("craft", messages, {
        sessionKey: ctx.sessionKey,
        tools: [],
        usageSource: "secretary.case_op",
      });
      if (!usedModels.includes(finalRes.model)) usedModels.push(finalRes.model);
      tokens += finalRes.completion.usage?.total_tokens ?? 0;
      rawAnswer = (finalRes.completion.choices[0]?.message.content ?? "")
        .replace(/<[｜|]+DSML[｜|]+[\s\S]*$/g, "")
        .trim();
    }
  } catch (e) {
    if (e instanceof QuotaExhaustedError) {
      return quotaExhaustedReply(msg.id, "secretary", undefined, e.byokErrors);
    }
    const errText =
      e instanceof ModelFallbackExhaustedError
        ? W.modelFallbackExhausted(e.tierEnvVar, e.failures)
        : W.noApi((e as Error).message);
    return {
      jsonrpc: "2.0",
      id: msg.id,
      result: { isError: true, content: [{ type: "text", text: errText }] },
    };
  }

  for (const c of extractCaseRefs(rawAnswer)) touchedCases.add(c);
  const allNodes = [...new Set([...nodeRefs, ...extractRefs(rawAnswer)])]
    .map((s) => Number(s))
    .filter((n) => Number.isInteger(n) && n > 0);
  const answerText = sanitizeMediatorProse(rawAnswer, showRefs);
  const telemetry = {
    kind: "collab" as const,
    branch: steps > 0 && hasSeat ? "act" : "digest",
    show_refs: showRefs,
    nodes: allNodes.map((seq) => ({ seq, realm })),
    cases: [...touchedCases].map((seq) => ({ seq, realm })),
    models: usedModels,
    steps,
    tokens,
    ms: Date.now() - started,
  };

  saveOracleTurn(ctx.sessionKey, {
    at: new Date().toISOString(),
    mode: "collab",
    model: usedModels.join("->"),
    intent: what,
    ...(provenance ? { provenance } : {}),
    readNodes: nodeRefs,
    writtenNodes: [],
    answer: answerText.slice(0, 1200),
  });
  recordOracleTrace({
    at: new Date().toISOString(),
    session: ctx.sessionKey,
    branch: "collab",
    show_refs: showRefs,
    models: usedModels,
    steps,
    tokens,
    ms: telemetry.ms,
  });

  return {
    jsonrpc: "2.0",
    id: msg.id,
    result: {
      content: [{ type: "text", text: answerText }],
      _meta: { [method("mediator")]: telemetry },
    },
  };
}
