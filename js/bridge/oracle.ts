// The graph oracle's call (wire name: `<prefix>oracle`) as a thin proxy to nks-mcp: the bridge packs
// client_context and returns the server's answer or refusal as it came. No model, no graph work and
// no reserve run here — the Oracle lives on the backend (graph @nks/nks-dev: #672, #12978, #14859).
// Only the direct tools open on a platform 402 (mediator-quota.ts, #13192). The developer's own
// engine bundle runs instead of the server, never after it, where its path is set (#13312).
import { MIND_FENCE, ORACLE_PATTERNS, ORACLE_WORDS, resolveShowRefs } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { hasSecretary } from "./capabilities.ts";
import { CFG } from "./config.ts";
import { reportEntry } from "./journey.ts";
import { handleUpstreamOracleReply, handleUpstreamQuotaReply } from "./mediator-quota.ts";
import { isMindRealmSync } from "./mind-realm.ts";
import {
  buildClientContext,
  buildOracleContext,
  checkMediatorCircuitBreaker,
  extractInternalClientHints,
  type OracleCallOpts,
} from "./oracle-context.ts";
import { localOracleReply, oracleEnginePath } from "./oracle-engine.ts";
import { checkOracleCancellation } from "./oracle-engine-cancel.ts";
import { oracleErr } from "./oracle-error.ts";
import { confirmedDelegateTarget, preflightDelegatedOracleMind } from "./oracle-guards.ts";
import { inquiryText } from "./oracle-pendulum.ts";
import { callUpstreamMediator } from "./oracle-schemas.ts";
import { evidenceFor } from "./oracle-source.ts";
import { isOracleCall, ORACLE_TOOL_NAME } from "./oracle-tool.ts";
import { type JsonRpcMessage } from "./types.ts";

export { isOracleCall };

export async function runOracleCall(
  msg: JsonRpcMessage,
  opts: OracleCallOpts = {},
): Promise<JsonRpcMessage> {
  const started = Date.now();
  const raw = (msg.params?.arguments ?? {}) as Record<string, unknown>;
  const [what, why, provenance] = [raw.what, raw.why, raw.provenance].map((v) =>
    String(v ?? "").trim(),
  );
  const trigger = opts.trigger ?? "tool";
  if (trigger === "tool" && !why) return oracleErr(msg.id, words(ORACLE_WORDS).emptyWhy());
  const effectiveAuthDir = opts.authDir || CFG.authDir || authDirFromEnv();
  const combinedInquiry = inquiryText(what, why, provenance);
  const hints = extractInternalClientHints(raw.client_context);
  const ctx = buildOracleContext(raw.realm, opts.cwd || hints.cwd);
  const { realm } = ctx;
  if (!realm) {
    if (trigger === "tool") reportEntry("no_realm");
    return oracleErr(msg.id, words(ORACLE_WORDS).noRealm());
  }
  const showRefs = resolveShowRefs(raw.show_refs, realm, `${what} ${why}`);
  const ledgerSid = opts.sessionId || ctx.harnessSessionId || hints.sessionId;
  const clientContext = buildClientContext(ctx, trigger, raw.client_context, {
    authDir: opts.authDir,
    turnFingerprint: opts.turnFingerprint,
    sessionId: ledgerSid,
  });
  const breaker = checkMediatorCircuitBreaker(clientContext.mediator_chain ?? [], "oracle");
  if (breaker.blocked)
    return oracleErr(msg.id, words(ORACLE_WORDS).refuseMediatorCycle(breaker.chainLabel));
  const tier = clientContext.actor_tier;
  const enginePath = oracleEnginePath();
  const mind = await preflightDelegatedOracleMind(tier, realm, trigger, combinedInquiry);
  // Only the remote Oracle can submit a checked delta (#15098).
  let target = realm;
  if (!enginePath && mind.mindTarget && tier !== "root") {
    const own = trigger === "tool" ? await confirmedDelegateTarget(realm) : null;
    if (!own) return oracleErr(msg.id, words(MIND_FENCE).refuseMediator(ORACLE_TOOL_NAME, tier));
    target = own;
    clientContext.graph = own;
  } else if (mind.refusal) return oracleErr(msg.id, mind.refusal);
  const baseWhy = why || what;
  const args = {
    what,
    provenance,
    realm: target,
    show_refs: showRefs,
    client_context: clientContext,
  };
  checkOracleCancellation(msg.id);
  if (enginePath)
    return localOracleReply(
      enginePath,
      {
        ...args,
        why: baseWhy,
        ...(typeof raw.idempotency_key === "string" && raw.idempotency_key.trim()
          ? { idempotency_key: raw.idempotency_key.trim() }
          : {}),
        context: ctx,
      },
      msg.id,
      {
        trigger,
        effectiveAuthDir,
        ledgerSid,
        combinedInquiry,
        mindTarget: mind.mindTarget,
        turn: opts.turn,
        signal: opts.signal,
      },
    );
  const evidence = evidenceFor(opts, msg.params?._meta);
  if (evidence)
    Object.assign(clientContext, {
      session_id: evidence.session,
      turn_id: evidence.turn,
      evidence_v1: evidence,
      saw_exec: evidence.events.some(
        (e) => e.kind === "exec" && (e.status === "failed" || e.status === "succeeded"),
      ),
    });
  const personal = isMindRealmSync(target);
  if (personal) delete clientContext.git_status;
  const noCollab =
    !personal &&
    trigger === "tool" &&
    !clientContext.mediator_chain?.length &&
    hasSecretary() &&
    !ORACLE_PATTERNS.wantsOpenRoom.test(what) &&
    ORACLE_PATTERNS.ambientCaseRef.test(`${why}\n${provenance}`)
      ? words(ORACLE_WORDS).graphOnlyNoCollab()
      : "";
  const upWhy = noCollab && !baseWhy.includes(noCollab) ? `${baseWhy}${noCollab}` : baseWhy;
  const reply = await callUpstreamMediator(
    ORACLE_TOOL_NAME,
    { ...args, why: upWhy },
    msg.id,
    raw.idempotency_key,
  );
  if (!reply) return oracleErr(msg.id, words(ORACLE_WORDS).noServer());
  if (personal) return (await handleUpstreamQuotaReply(reply, msg.id, "oracle")) ?? reply;
  return handleUpstreamOracleReply(reply, msg.id, {
    trigger,
    authDir: effectiveAuthDir,
    dir: ctx.dir,
    ledgerSid,
    sessionKey: ctx.sessionKey,
    combinedInquiry,
    provenance,
    showRefs,
    started,
    whatWhy: `${what} ${why}`,
  });
}
