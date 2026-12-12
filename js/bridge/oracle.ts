// Graph oracle execution engine inside the bridge: enriches client_context and delegates upstream
// to nks-mcp when available, falling back seamlessly to the local Triputi engine
// (graph @nks/nks-dev: #672, #4322, #6075, #12886, #12951–#12956, #12972–#12976, #12983–#12994).
import {
  extractCaseRefs,
  method,
  ORACLE_PATTERNS,
  ORACLE_PROMPTS,
  ORACLE_WORDS,
  resolveShowRefs,
  sanitizeMediatorProse,
  tool,
} from "../delivery/index.ts";
import { type ChatMessage } from "../shared/api/models.ts";
import { words } from "../shared/lang.ts";
import { callTool } from "./call.ts";
import {
  buildClientContext,
  buildOracleContext,
  checkMediatorCircuitBreaker,
  type OracleTrigger,
  saveOracleTurn,
} from "./oracle-context.ts";
import { composeOraclePrompt, decideOraclePlan, policyPlanForBranch } from "./oracle-decision.ts";
import {
  epistemicCeilingFromProvenance,
  guardOracleToolCall,
  hasChecksWarning,
  hasOwnerAuthority,
  type OracleBranch,
  READ_ORACLE_TOOLS,
  WRITE_ORACLE_TOOLS,
} from "./oracle-guards.ts";
import { inquiryText, withPendulum } from "./oracle-pendulum.ts";
import { completeWithTier, type ModelTier } from "./oracle-router.ts";
import {
  callUpstreamMediator,
  ensureUpstreamSchemas,
  ESCALATE_TOOL,
  extractRefs,
  recordOracleTrace,
  toToolDef,
} from "./oracle-schemas.ts";
import { isOracleCall, ORACLE_TOOL_NAME } from "./oracle-tool.ts";
import { type CachedToolSchema } from "./toolsync.ts";
import { type JsonRpcMessage } from "./types.ts";
export { isOracleCall };

const orientCache = new Map<string, { at: number; text: string }>();
export async function runOracleCall(
  msg: JsonRpcMessage,
  opts: { trigger?: OracleTrigger; transcriptPath?: string; cwd?: string } = {},
): Promise<JsonRpcMessage> {
  const raw = (msg.params?.arguments ?? {}) as Record<string, unknown>;
  const what = String(raw.what ?? "").trim();
  const why = String(raw.why ?? "").trim();
  if ((opts.trigger ?? "tool") === "tool" && !why) {
    return {
      jsonrpc: "2.0",
      id: msg.id,
      result: { isError: true, content: [{ type: "text", text: words(ORACLE_WORDS).emptyWhy() }] },
    };
  }
  const started = Date.now();
  const provenance = String(raw.provenance ?? "").trim();
  const combinedInquiry = inquiryText(what, why, provenance);
  const searchQuery = [what, why].filter(Boolean).join(" — ").slice(0, 240);
  const ctx = buildOracleContext(raw.realm, opts.cwd, opts.transcriptPath);
  if (!ctx.realm) {
    return {
      jsonrpc: "2.0",
      id: msg.id,
      result: { isError: true, content: [{ type: "text", text: words(ORACLE_WORDS).noRealm() }] },
    };
  }
  const realm = ctx.realm;
  const showRefs = resolveShowRefs(raw.show_refs, realm, `${what} ${why}`);
  const baseContext = buildClientContext(ctx, opts.trigger ?? "tool", raw.client_context);
  const breaker = checkMediatorCircuitBreaker(baseContext.mediator_chain ?? [], "oracle");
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
  // Delegate directly to upstream nks-mcp when it advertises the graph oracle (#12984, #12993).
  const upstreamReply = await callUpstreamMediator(
    ORACLE_TOOL_NAME,
    {
      what,
      why: why || what,
      provenance,
      realm,
      show_refs: showRefs,
      client_context: baseContext,
    },
    msg.id,
  );
  if (upstreamReply) {
    const upContent = upstreamReply.result?.content;
    const upText = Array.isArray(upContent)
      ? upContent.map((c: { text?: string }) => String(c?.text ?? "")).join("\n")
      : "";
    if (!upstreamReply.result?.isError && upText) {
      saveOracleTurn(ctx.sessionKey, {
        at: new Date().toISOString(),
        mode: String(upstreamReply.result?._meta?.[method("mediator")]?.branch ?? "upstream"),
        model: "upstream",
        intent: combinedInquiry,
        ...(provenance ? { provenance } : {}),
        readNodes: extractRefs(upText),
        writtenNodes: [],
        answer: upText.slice(0, 1200),
      });
    }
    recordOracleTrace({
      at: new Date().toISOString(),
      session: ctx.sessionKey,
      delegated: "nks-mcp",
      trigger: baseContext.trigger,
      show_refs: showRefs,
      ms: Date.now() - started,
    });
    return withPendulum(upstreamReply, `${what} ${why}`, baseContext.trigger ?? "tool", {
      provenance,
    });
  }

  const clientContext = { ...baseContext, mediator_chain: breaker.nextChain };
  const explicitIds = [...new Set(extractRefs(`${what} ${why} ${provenance}`))].slice(0, 8);

  const readSet = new Set<string>(explicitIds);
  const writtenSet = new Set<string>();
  let sawTruncatedConnections = false;
  const cacheKey = `${realm}:${ctx.holon ?? "root"}`;
  const cachedOrient = orientCache.get(cacheKey);
  const orientPromise =
    cachedOrient && Date.now() - cachedOrient.at < 45_000
      ? Promise.resolve(cachedOrient.text)
      : callTool(tool("orient"), ctx.holon ? { realm, focus: ctx.holon } : { realm }).then((r) => {
          if (!r.isError) orientCache.set(cacheKey, { at: Date.now(), text: r.text });
          return r.text;
        });
  const [orientText, semanticRes, ...anchorLooks] = await Promise.all([
    orientPromise,
    searchQuery ? callTool(tool("semantic_search"), { realm, q: searchQuery, limit: 6 }) : null,
    ...explicitIds.map((node_id) => callTool(tool("look"), { realm, node_id })),
  ]);
  for (const l of anchorLooks) {
    if (!l.isError && ORACLE_PATTERNS.truncatedPage.test(l.text)) sawTruncatedConnections = true;
  }

  const prefetchBlocks = [
    `[Graph=${realm}${ctx.holon ? ` Area=#${ctx.holon}` : ""}${ctx.role ? ` Role=#${ctx.role}` : ""}${ctx.seat ? ` Seat=${ctx.seat}` : ""}]`,
    `--- Orient ---\n${orientText.slice(0, 3200)}`,
    ...(semanticRes && !semanticRes.isError
      ? [`--- Semantic candidates ---\n${semanticRes.text.slice(0, 1800)}`]
      : []),
    ...anchorLooks
      .filter((l) => !l.isError)
      .map((l) => `--- Anchor card ---\n${l.text.slice(0, 2400)}`),
  ];

  const decisionSignals = [
    semanticRes && !semanticRes.isError ? semanticRes.text.slice(0, 600) : "",
    ...anchorLooks.filter((l) => !l.isError).map((l) => l.text.slice(0, 900)),
  ]
    .filter(Boolean)
    .join("\n");
  let plan;
  try {
    plan =
      clientContext.trigger === "user_word" || clientContext.trigger === "session_end"
        ? policyPlanForBranch("record", {
            hasConflict: ORACLE_PATTERNS.conflict.test(`${combinedInquiry}\n${decisionSignals}`),
            hasSeat: Boolean(ctx.seat),
            gitDirty: false,
            wantsRealityRule: ORACLE_PATTERNS.realityRuleWrite.test(combinedInquiry),
          })
        : await decideOraclePlan(combinedInquiry, ctx, decisionSignals);
  } catch (e) {
    return {
      jsonrpc: "2.0",
      id: msg.id,
      result: {
        isError: true,
        content: [{ type: "text", text: words(ORACLE_WORDS).noApi((e as Error).message) }],
      },
    };
  }
  if (plan.extraSearchPhrase && plan.extraSearchPhrase !== searchQuery) {
    const extra = await callTool(tool("semantic_search"), {
      realm,
      q: plan.extraSearchPhrase,
      limit: 5,
    });
    if (!extra.isError) prefetchBlocks.push(`--- Extra search ---\n${extra.text.slice(0, 1200)}`);
  }

  // Two-stage selective reality-rule catalog prefetch (#12976): pull the area's compact
  // slice:reality index so the model selects only the 1–2 rules matching the touched carrier.
  const needsRealityCatalog =
    plan.branch === "reconcile" ||
    plan.slices.includes("reality-check") ||
    plan.slices.includes("reality-rule") ||
    ORACLE_PATTERNS.realityQuery.test(combinedInquiry);
  if (needsRealityCatalog) {
    const realityCatalog = await callTool(tool("search"), {
      realm,
      q: "",
      node_type: "kriya",
      attrs_filter: "slice:reality",
      ...(ctx.holon ? { context_holon: String(ctx.holon) } : {}),
      include_description: true,
      limit: 20,
    });
    if (!realityCatalog.isError) {
      prefetchBlocks.push(
        `--- Area reality-verification rules (slice:reality index — inspect only the 1–2 matching the carrier) ---\n${realityCatalog.text.slice(0, 2000)}`,
      );
    }
  }

  const branch: OracleBranch = plan.branch;
  const canWrite = ["record", "design", "reconcile"].includes(branch);
  const witness = {
    present: ctx.transcriptPresent,
    sawExec: ctx.transcriptSawExec,
    hasUserTurn: ctx.transcriptHasUserTurn,
  };
  const ceiling = epistemicCeilingFromProvenance(provenance, witness);
  const ownerWord = hasOwnerAuthority(provenance, witness, clientContext.trigger);
  const schemas = await ensureUpstreamSchemas();
  const allowedNames: string[] = canWrite
    ? [...READ_ORACLE_TOOLS, ...WRITE_ORACLE_TOOLS]
    : [...READ_ORACLE_TOOLS];
  const baseTools = allowedNames
    .map((n) => schemas.get(n))
    .filter((s): s is CachedToolSchema => Boolean(s))
    .map(toToolDef);

  const historyBlock = ctx.history.length
    ? ctx.history
        .map(
          (h, i) =>
            `#${i + 1} [${h.mode}] caller: ${h.intent}\n   oracle: ${h.answer.slice(0, 360)}`,
        )
        .join("\n")
    : "(first turn in this session)";
  const realityBlock = [
    ctx.gitSummary ? `Git worktree:\n${ctx.gitSummary}` : "",
    ctx.transcriptTail ? `Session dialogue tail:\n${ctx.transcriptTail}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const userEnvelope = [
    `Three-part inquiry (Triputi):`,
    `- Subject (what): ${what}`,
    `- Purpose (why): ${why || "(not specified)"}`,
    `- Provenance (how known / authority): ${provenance || "(not yet verified)"}`,
    `- Show numeric IDs (#N, №N) in prose: ${showRefs ? "yes" : "no (conversational memory surface)"}`,
    `--- Dialogue history with this session ---\n${historyBlock}`,
    realityBlock ? `--- Session reality window ---\n${realityBlock}` : "",
    `--- Graph prefetch ---\n${prefetchBlocks.join("\n\n")}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const usedModels: string[] = plan.decisionModel ? [plan.decisionModel] : [];
  let totalSteps = 0;
  let totalTokens = 0;

  const runLoop = async (
    tier: ModelTier,
    sysPrompt: string,
    seedUser: string,
    allowWriteNow: boolean,
    allowEscalate: boolean,
  ): Promise<{ text: string; escalated?: string }> => {
    const loopTools = [
      ...(allowWriteNow
        ? baseTools
        : baseTools.filter((t) =>
            (READ_ORACLE_TOOLS as readonly string[]).includes(t.function.name),
          )),
      ...(allowEscalate ? [ESCALATE_TOOL] : []),
    ];
    const messages: ChatMessage[] = [
      { role: "system", content: sysPrompt },
      { role: "user", content: seedUser },
    ];
    const maxTurns = branch === "orient" ? 3 : canWrite ? 5 : 4;
    for (let step = 0; step < maxTurns; step++) {
      const res = await completeWithTier(tier, messages, {
        tools: loopTools,
        sessionKey: ctx.sessionKey,
      });
      if (!usedModels.includes(res.model)) usedModels.push(res.model);
      totalTokens += res.completion.usage?.total_tokens ?? 0;
      const choice = res.completion.choices[0]?.message;
      if (!choice) break;
      messages.push(choice);
      if (!choice.tool_calls?.length) return { text: (choice.content ?? "").trim() };
      for (const tc of choice.tool_calls) {
        totalSteps++;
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
        if (tc.function.name === "escalate_to_critique") {
          return { text: choice.content ?? "", escalated: String(parsedArgs.reason ?? "conflict") };
        }
        if (!parsedArgs.realm) parsedArgs.realm = realm;
        const guardErr = guardOracleToolCall(
          tc.function.name,
          parsedArgs,
          branch,
          provenance,
          witness,
          clientContext.trigger,
        );
        if (guardErr) {
          messages.push({ role: "tool", tool_call_id: tc.id, content: guardErr });
          continue;
        }
        const mcpAns = await callTool(tc.function.name, parsedArgs);
        if (!mcpAns.isError && ORACLE_PATTERNS.truncatedPage.test(mcpAns.text)) {
          sawTruncatedConnections = true;
        }
        const isWrite = (WRITE_ORACLE_TOOLS as readonly string[]).includes(tc.function.name);
        for (const r of extractRefs(JSON.stringify(parsedArgs))) readSet.add(r);
        if (isWrite && !mcpAns.isError) {
          orientCache.delete(cacheKey);
          for (const r of extractRefs(mcpAns.text)) writtenSet.add(r);
        }
        const warnTail =
          isWrite && !mcpAns.isError && hasChecksWarning(mcpAns.text)
            ? "\n\n[ORACLE LOOP: CHECKS warning above — inspect and fix before returning final answer.]"
            : "";
        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: mcpAns.text.slice(0, 6000) + warnTail,
        });
      }
    }
    messages.push({ role: "user", content: words(ORACLE_PROMPTS).finalSynthesis() });
    const finalRes = await completeWithTier(tier, messages, {
      sessionKey: ctx.sessionKey,
      tools: [],
    });
    if (!usedModels.includes(finalRes.model)) usedModels.push(finalRes.model);
    totalTokens += finalRes.completion.usage?.total_tokens ?? 0;
    const cleaned = (finalRes.completion.choices[0]?.message.content ?? "")
      .replace(/<[｜|]+DSML[｜|]+[\s\S]*$/g, "")
      .trim();
    return { text: cleaned };
  };

  let rawAnswer: string;
  try {
    if (branch === "design") {
      const arch = await runLoop(
        "architect",
        composeOraclePrompt(plan, "architect", false, ceiling, ownerWord, showRefs),
        userEnvelope,
        false,
        false,
      );
      const weaveSeed = `${userEnvelope}\n\n--- Architect specification ---\n${arch.text}`;
      const woven = await runLoop(
        "craft",
        composeOraclePrompt(plan, "architectWeave", true, ceiling, ownerWord, showRefs),
        weaveSeed,
        true,
        false,
      );
      rawAnswer = woven.text || arch.text;
    } else if (plan.initialTier === "critique") {
      const crit = await runLoop(
        "critique",
        composeOraclePrompt(plan, "critique", canWrite, ceiling, ownerWord, showRefs),
        userEnvelope,
        canWrite,
        false,
      );
      rawAnswer = crit.text;
    } else {
      const first = await runLoop(
        "craft",
        composeOraclePrompt(plan, "craft", canWrite, ceiling, ownerWord, showRefs),
        userEnvelope,
        canWrite,
        true,
      );
      rawAnswer = first.escalated
        ? (
            await runLoop(
              "critique",
              composeOraclePrompt(plan, "critique", canWrite, ceiling, ownerWord, showRefs),
              `${userEnvelope}\n\n--- Escalation reason ---\n${first.escalated}`,
              canWrite,
              false,
            )
          ).text
        : first.text;
    }
  } catch (e) {
    return {
      jsonrpc: "2.0",
      id: msg.id,
      result: {
        isError: true,
        content: [{ type: "text", text: words(ORACLE_WORDS).noApi((e as Error).message) }],
      },
    };
  }

  for (const r of extractRefs(rawAnswer)) readSet.add(r);
  const caseSeqs = extractCaseRefs(`${what} ${why} ${provenance} ${rawAnswer}`);
  const allNodeSeqs = [...new Set([...readSet, ...writtenSet])]
    .map((s) => Number(s))
    .filter((n) => Number.isInteger(n) && n > 0);

  const answerText = sanitizeMediatorProse(rawAnswer, showRefs);
  const completeness = sawTruncatedConnections
    ? `\n\n${words(ORACLE_WORDS).completenessNote(showRefs)}`
    : "";
  const capsuleText =
    plan.agentCapsule !== "none"
      ? `\n\n${words(ORACLE_PROMPTS).agentCapsule(plan.agentCapsule)}`
      : "";
  const finalOut = `${answerText}${completeness}${capsuleText}`.trim();

  saveOracleTurn(ctx.sessionKey, {
    at: new Date().toISOString(),
    mode: branch,
    model: usedModels.join("->"),
    intent: combinedInquiry,
    ...(provenance ? { provenance } : {}),
    readNodes: [...readSet],
    writtenNodes: [...writtenSet],
    answer: answerText.slice(0, 1200),
  });
  const telemetry = {
    kind: "oracle" as const,
    branch,
    show_refs: showRefs,
    nodes: allNodeSeqs.map((seq) => ({ seq, realm })),
    cases: caseSeqs.map((seq) => ({ seq, realm })),
    attention: plan.attention,
    micro_skills: plan.slices,
    agent_capsule: plan.agentCapsule,
    decision_source: plan.decisionSource,
    models: usedModels,
    steps: totalSteps,
    tokens: totalTokens,
    read: [...readSet],
    wrote: [...writtenSet],
    ms: Date.now() - started,
  };
  recordOracleTrace({
    at: new Date().toISOString(),
    session: ctx.sessionKey,
    trigger: baseContext.trigger,
    slices: plan.slices,
    agentCapsule: plan.agentCapsule,
    decisionSource: plan.decisionSource,
    ...(plan.rationale ? { rationale: plan.rationale } : {}),
    ...telemetry,
  });

  return withPendulum(
    {
      jsonrpc: "2.0",
      id: msg.id,
      result: {
        content: [{ type: "text", text: finalOut }],
        _meta: { [method("mediator")]: telemetry },
      },
    },
    `${what} ${why}`,
    baseContext.trigger ?? "tool",
    { provenance },
  );
}
