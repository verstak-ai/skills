// The agent-secretary's call (wire name: `<prefix>collab`) as a thin proxy to nks-mcp: the bridge
// packs client_context and returns the server's answer or refusal as it came. No model, no case
// work and no reserve run here — the Secretary lives on the backend (graph @nks/nks-dev: #12978,
// #14805). Only the direct tools open on a platform 402 (mediator-quota.ts, #13192).
import { MIND_FENCE, ORACLE_WORDS, resolveShowRefs, SECRETARY_WORDS } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { reportEntry } from "./journey.ts";
import { handleUpstreamQuotaReply } from "./mediator-quota.ts";
import { isMindRealm } from "./mind-realm.ts";
import {
  buildClientContext,
  buildOracleContext,
  checkMediatorCircuitBreaker,
} from "./oracle-context.ts";
import { oracleErr } from "./oracle-error.ts";
import { callUpstreamMediator, recordOracleTrace } from "./oracle-schemas.ts";
import { COLLAB_TOOL_NAME, isSecretaryCall } from "./secretary-tool.ts";
import { type JsonRpcMessage } from "./types.ts";

export { isSecretaryCall };

const trimmed = (v: unknown): string | undefined =>
  (typeof v === "string" && v.trim()) || undefined;

export async function runSecretaryCall(msg: JsonRpcMessage): Promise<JsonRpcMessage> {
  const started = Date.now();
  const raw = (msg.params?.arguments ?? {}) as Record<string, unknown>;
  const what = String(raw.what ?? "").trim();
  const why = trimmed(raw.why);
  const room = typeof raw.room === "number" ? String(raw.room) : trimmed(raw.room);
  const provenance = trimmed(raw.provenance);

  const ctx = buildOracleContext(raw.realm, undefined);
  const { realm } = ctx;
  if (!realm) {
    reportEntry("no_realm");
    return oracleErr(msg.id, words(SECRETARY_WORDS).noRealm());
  }
  const showRefs = resolveShowRefs(raw.show_refs, realm, `${what} ${why ?? ""}`);
  const clientContext = buildClientContext(ctx, "tool", raw.client_context);
  const breaker = checkMediatorCircuitBreaker(clientContext.mediator_chain ?? [], "collab");
  if (breaker.blocked)
    return oracleErr(msg.id, words(ORACLE_WORDS).refuseMediatorCycle(breaker.chainLabel));
  // A delegated session's word on the personal graph never leaves the bridge (#13173, #13174).
  const tier = clientContext.actor_tier;
  if (tier !== "root" && (await isMindRealm(realm)))
    return oracleErr(msg.id, words(MIND_FENCE).refuseMediator(COLLAB_TOOL_NAME, tier));

  const reply = await callUpstreamMediator(
    COLLAB_TOOL_NAME,
    {
      what,
      ...(why ? { why } : {}),
      ...(provenance ? { provenance } : {}),
      realm,
      ...(room ? { room } : {}),
      show_refs: showRefs,
      client_context: clientContext,
    },
    msg.id,
    raw.idempotency_key,
  );
  if (!reply) return oracleErr(msg.id, words(SECRETARY_WORDS).noServer());
  recordOracleTrace({
    at: new Date().toISOString(),
    session: ctx.sessionKey,
    delegated: "nks-mcp",
    branch: "collab",
    show_refs: showRefs,
    is_error: Boolean(reply.result?.isError),
    ms: Date.now() - started,
  });
  return (await handleUpstreamQuotaReply(reply, msg.id, "secretary")) ?? reply;
}
