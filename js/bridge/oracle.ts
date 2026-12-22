// Graph oracle engine: enriches client_context, delegates upstream to nks-mcp, or runs Triputi locally
// (graph @nks/nks-dev: #672, #4322, #6075, #12886, #12951–#12956, #12972–#12976, #12983–#12994, #13260).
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
import { authDirFromEnv } from "../shared/standings.ts";
import { callTool } from "./call.ts";
import { hasSecretary } from "./capabilities.ts";
import { CFG } from "./config.ts";
import { handleUpstreamOracleReply, mapOracleModelError, oracleUsage } from "./mediator-quota.ts";
import { markPendingTurnAnswered } from "./memory-turn-ledger.ts";
import {
  buildClientContext,
  buildOracleContext,
  checkMediatorCircuitBreaker,
  extractInternalClientHints,
  type OracleCallOpts,
  saveOracleTurn,
} from "./oracle-context.ts";
import { composeOraclePrompt, decideOraclePlan, policyPlanForBranch } from "./oracle-decision.ts";
import { localOracleReply, oracleEnginePath } from "./oracle-engine.ts";
import { checkOracleCancellation } from "./oracle-engine-cancel.ts";
import { oracleErr } from "./oracle-error.ts";
import {
  epistemicCeilingFromProvenance,
  guardOracleInnerCall,
  hasChecksWarning,
  hasOwnerAuthority,
  isOracleWriteCall,
  type OracleBranch,
  postPlanDelegatedMindRefusal,
  preflightDelegatedOracleMind,
  READ_ORACLE_TOOLS,
  WRITE_ORACLE_TOOLS,
} from "./oracle-guards.ts";
import { inquiryText, withPendulum } from "./oracle-pendulum.ts";
import { completeWithTier, type ModelTier } from "./oracle-router.ts";
import {
  assembleOraclePrefetch,
  buildOracleUserEnvelope,
  callUpstreamMediator,
  clipOraclePrefetchText,
  ensureUpstreamSchemas,
  ESCALATE_TOOL,
  extractRefs,
  narrowReadOnlyToolDef,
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
  opts: OracleCallOpts = {},
): Promise<JsonRpcMessage> {
  const raw = (msg.params?.arguments ?? {}) as Record<string, unknown>;
  const [what, why, provenance] = [raw.what, raw.why, raw.provenance].map((v) =>
    String(v ?? "").trim(),
  );
  const trigger = opts.trigger ?? "tool";
  const effectiveAuthDir = opts.authDir || CFG.authDir || authDirFromEnv();
  if (trigger === "tool" && !why) return oracleErr(msg.id, words(ORACLE_WORDS).emptyWhy());
  const started = Date.now();
  const combinedInquiry = inquiryText(what, why, provenance);
  const searchQuery = [what, why].filter(Boolean).join(" — ").slice(0, 240);
  const hints = extractInternalClientHints(raw.client_context);
  const ctx = buildOracleContext(raw.realm, opts.cwd || hints.cwd, opts.transcriptPath);
  if (!ctx.realm) return oracleErr(msg.id, words(ORACLE_WORDS).noRealm());
  const [realm, showRefs] = [
    ctx.realm,
    resolveShowRefs(raw.show_refs, ctx.realm, `${what} ${why}`),
  ];
  const ledgerSid = opts.sessionId || ctx.harnessSessionId || hints.sessionId;
  const baseContext = buildClientContext(ctx, trigger, raw.client_context, {
    authDir: opts.authDir,
    turnFingerprint: opts.turnFingerprint,
    sessionId: ledgerSid,
  });
  const breaker = checkMediatorCircuitBreaker(baseContext.mediator_chain ?? [], "oracle");
  if (breaker.blocked)
    return oracleErr(msg.id, words(ORACLE_WORDS).refuseMediatorCycle(breaker.chainLabel));
  const preMind = await preflightDelegatedOracleMind(
    baseContext.actor_tier,
    realm,
    baseContext.trigger,
    combinedInquiry,
  );
  if (preMind.refusal) return oracleErr(msg.id, preMind.refusal);
  const baseWhy = why || what; // Delegate upstream when available (#12984, #12993, #13213).
  const noCollab =
    trigger === "tool" &&
    !baseContext.mediator_chain?.length &&
    hasSecretary() &&
    !ORACLE_PATTERNS.wantsOpenRoom.test(what) &&
    ORACLE_PATTERNS.ambientCaseRef.test(`${why}\n${provenance}`)
      ? words(ORACLE_WORDS).graphOnlyNoCollab()
      : "";
  const upWhy = noCollab && !baseWhy.includes(noCollab) ? `${baseWhy}${noCollab}` : baseWhy;
  const upArgs = {
    what,
    why: upWhy,
    provenance,
    realm,
    show_refs: showRefs,
    client_context: baseContext,
  };
  const enginePath = oracleEnginePath();
  checkOracleCancellation(msg.id);
  if (enginePath)
    return localOracleReply(enginePath, { ...upArgs, why: why || what, context: ctx }, msg.id, {
      trigger,
      effectiveAuthDir,
      ledgerSid,
      combinedInquiry,
      mindTarget: preMind.mindTarget,
      turn: opts.turn,
      signal: opts.signal,
    });
  const settledUpstream = await handleUpstreamOracleReply(
    preMind.mindTarget
      ? null
      : await callUpstreamMediator(ORACLE_TOOL_NAME, upArgs, msg.id, raw.idempotency_key),
    msg.id,
    {
      trigger: baseContext.trigger,
      authDir: effectiveAuthDir,
      dir: ctx.dir,
      ledgerSid,
      sessionKey: ctx.sessionKey,
      combinedInquiry,
      provenance,
      showRefs,
      started,
      whatWhy: `${what} ${why}`,
    },
  );
  if (settledUpstream) return settledUpstream;
  const clientContext = { ...baseContext, mediator_chain: breaker.nextChain };
  const allExplicitIds = [...new Set(extractRefs(`${what} ${why} ${provenance}`))];
  const [explicitIds, skippedLookIds] = [allExplicitIds.slice(0, 8), allExplicitIds.slice(8)];
  const nonHolonIds = allExplicitIds.filter(
    (id) => id !== String(ctx.holon ?? "").replace(/^#/, ""),
  );
  const [orientAnchorIds, skippedOrientIds] = [nonHolonIds.slice(0, 3), nonHolonIds.slice(3)];
  const [readSet, writtenSet, failedIds] = [
    new Set<string>(),
    new Set<string>(),
    new Set<string>(skippedLookIds),
  ];
  const cacheKey = `${effectiveAuthDir}:${CFG.serverUrl}:${realm}:${ctx.holon ?? "root"}`;
  const cachedOrient = orientCache.get(cacheKey);
  const orientPromise =
    cachedOrient && Date.now() - cachedOrient.at < 45_000
      ? Promise.resolve({ isError: false, text: cachedOrient.text })
      : callTool(tool("orient"), ctx.holon ? { realm, focus: ctx.holon } : { realm }).then((r) => {
          if (!r.isError) orientCache.set(cacheKey, { at: Date.now(), text: r.text });
          return r;
        });
  const [orientRes, semanticRes, anchorLooks, anchorOrients] = await Promise.all([
    orientPromise,
    searchQuery ? callTool(tool("semantic_search"), { realm, q: searchQuery, limit: 6 }) : null,
    Promise.all(
      explicitIds.map(async (node_id) => ({
        node_id,
        res: await callTool(tool("look"), { realm, node_id }),
      })),
    ),
    Promise.all(
      orientAnchorIds.map(async (node_id) => ({
        node_id,
        res: await callTool(tool("orient"), { realm, focus: `#${node_id}` }),
      })),
    ),
  ]);
  for (const a of anchorLooks) (a.res.isError ? failedIds : readSet).add(a.node_id);
  const prefetched = assembleOraclePrefetch({
    realm,
    ctx,
    orientRes,
    semanticRes,
    anchorLooks,
    anchorOrients,
    skippedLookIds,
    skippedOrientIds,
  });
  let sawTruncatedConnections = prefetched.sawTruncated;
  const prefetchBlocks = prefetched.blocks;
  const decisionSignals = [
    semanticRes && !semanticRes.isError ? semanticRes.text.slice(0, 600) : "",
    ...anchorLooks.filter(({ res }) => !res.isError).map(({ res }) => res.text.slice(0, 900)),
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
    return mapOracleModelError(msg.id, e);
  }
  if (plan.extraSearchPhrase && plan.extraSearchPhrase !== searchQuery) {
    const q = plan.extraSearchPhrase;
    const extra = await callTool(tool("semantic_search"), { realm, q, limit: 5 });
    if (!extra.isError) prefetchBlocks.push(`--- Extra search ---\n${extra.text.slice(0, 1200)}`);
  }
  // Selective slice:reality catalog prefetch (#12976): pull area index so the model inspects 1–2 matching rules.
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
    if (!realityCatalog.isError)
      prefetchBlocks.push(
        `--- Area reality-verification rules (slice:reality index — inspect only the 1–2 matching the carrier) ---\n${realityCatalog.text.slice(0, 2000)}`,
      );
  }
  const branch: OracleBranch = plan.branch;
  const planRefusal = postPlanDelegatedMindRefusal(
    clientContext.actor_tier,
    preMind.mindTarget,
    branch,
  );
  if (planRefusal) return oracleErr(msg.id, planRefusal);
  const canWrite = !preMind.mindTarget && ["record", "design", "reconcile"].includes(branch);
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
    .map((s) => toToolDef(s, !canWrite));
  const userEnvelope = buildOracleUserEnvelope(
    ctx,
    { what, why, provenance, showRefs },
    prefetchBlocks,
  );
  const usedModels: string[] = plan.decisionModel ? [plan.decisionModel] : [];
  let [totalSteps, totalTokens] = [0, 0];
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
        : baseTools
            .filter((t) => (READ_ORACLE_TOOLS as readonly string[]).includes(t.function.name))
            .map(narrowReadOnlyToolDef)),
      ...(allowEscalate ? [ESCALATE_TOOL] : []),
    ];
    const messages: ChatMessage[] = [
      { role: "system", content: sysPrompt },
      { role: "user", content: seedUser },
    ];
    const usageMeta = oracleUsage(clientContext.trigger, canWrite);
    const maxTurns = branch === "orient" ? 3 : canWrite ? 5 : 4;
    for (let step = 0; step < maxTurns; step++) {
      const res = await completeWithTier(tier, messages, {
        tools: loopTools,
        sessionKey: ctx.sessionKey,
        ...usageMeta,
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
        if (tc.function.name === "escalate_to_critique")
          return { text: choice.content ?? "", escalated: String(parsedArgs.reason ?? "conflict") };
        if (!parsedArgs.realm) parsedArgs.realm = realm;
        const guardErr = await guardOracleInnerCall(
          tc.function.name,
          parsedArgs,
          branch,
          provenance,
          witness,
          clientContext.trigger,
          clientContext.actor_tier,
        );
        if (guardErr) {
          messages.push({ role: "tool", tool_call_id: tc.id, content: guardErr });
          continue;
        }
        const mcpAns = await callTool(tc.function.name, parsedArgs);
        const clippedAns = !mcpAns.isError
          ? clipOraclePrefetchText(
              mcpAns.text,
              6000,
              tc.function.name === tool("orient") || tc.function.name === tool("look"),
            )
          : { text: mcpAns.text.slice(0, 6000), truncated: false };
        if (clippedAns.truncated) sawTruncatedConnections = true;
        const isWrite = isOracleWriteCall(tc.function.name, parsedArgs);
        for (const r of extractRefs(JSON.stringify(parsedArgs))) {
          if (!mcpAns.isError) {
            failedIds.delete(r);
            readSet.add(r);
          } else if (!readSet.has(r)) failedIds.add(r);
        }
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
          content: clippedAns.text + warnTail,
        });
      }
    }
    messages.push({ role: "user", content: words(ORACLE_PROMPTS).finalSynthesis() });
    const finalRes = await completeWithTier(tier, messages, {
      sessionKey: ctx.sessionKey,
      tools: [],
      ...usageMeta,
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
        composeOraclePrompt(plan, "architectWeave", canWrite, ceiling, ownerWord, showRefs),
        weaveSeed,
        canWrite,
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
    return mapOracleModelError(msg.id, e);
  }
  for (const r of extractRefs(rawAnswer)) if (!failedIds.has(r)) readSet.add(r);
  const caseSeqs = extractCaseRefs(`${what} ${why} ${provenance} ${rawAnswer}`);
  const allNodeSeqs = [...new Set([...readSet, ...writtenSet])]
    .map(Number)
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
  if (trigger === "tool") markPendingTurnAnswered(effectiveAuthDir, ctx.dir, ledgerSid);
  const nowIso = new Date().toISOString();
  saveOracleTurn(ctx.sessionKey, {
    at: nowIso,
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
    at: nowIso,
    session: ctx.sessionKey,
    trigger: baseContext.trigger,
    slices: plan.slices,
    agentCapsule: plan.agentCapsule,
    decisionSource: plan.decisionSource,
    ...(plan.rationale ? { rationale: plan.rationale } : {}),
    ...telemetry,
  });
  const rpcRes = {
    jsonrpc: "2.0" as const,
    id: msg.id,
    result: {
      content: [{ type: "text", text: finalOut }],
      _meta: { [method("mediator")]: telemetry },
    },
  };
  return withPendulum(rpcRes, `${what} ${why}`, baseContext.trigger ?? "tool", { provenance });
}
