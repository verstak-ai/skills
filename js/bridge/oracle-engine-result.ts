// Result validation, written-node extraction, and telemetry for local oracle-engine (#13312, #13332, #13335, #13357 v10, #13499, #13504, #13537).
import type * as OracleBundle from "./oracle-engine-api.d.mts";

export type SuccessRunResult = Extract<
  OracleBundle.RunResult,
  { kind: "answer" | "survey" | "absence" | "asserted" | "woven" | "fallback" }
>;

const ASSERT_TACTS = new Set<string>([
  "assert-pramiti",
  "discern-revision",
  "draft-pramiti",
  "adapt-uha",
  "replace-pratinidhi",
  "apply-badha",
  "weigh-mandate",
  "verify-wave",
]);

const ASSERT_FAIL_REASON_RE =
  /(?:assert|pramiti|write|commit)[\w\s-]{0,24}(?:fail|error|abort|exhaust)|(?:fail|error|abort|exhaust)[\w\s-]{0,24}(?:assert|pramiti|write|commit)/i;

export function isFailedAssertFallback(
  result: OracleBundle.RunResult,
  liveTrace: readonly OracleBundle.TraceEvent[],
): boolean {
  if (result.kind !== "fallback") return false;
  if (
    ASSERT_FAIL_REASON_RE.test(result.fallbackReason || "") ||
    ASSERT_FAIL_REASON_RE.test(result.routing.fallback_reason || "")
  )
    return true;
  return [...liveTrace, ...(result.trace ?? [])].some(
    (e) =>
      e.phase === "error" &&
      (ASSERT_TACTS.has(String(e.tactId ?? "")) || ASSERT_TACTS.has(String(e.stage ?? ""))),
  );
}

export function engineFailureText(
  result: OracleBundle.RunResult,
  liveTrace: readonly OracleBundle.TraceEvent[],
): string | null {
  if (result.kind === "failed" || result.kind === "unsupported" || result.kind === "cancelled") {
    return `${result.code}: ${result.message}`;
  }
  if (isFailedAssertFallback(result, liveTrace) && result.kind === "fallback") {
    return `${result.fallbackReason || "assert_failed"}: ${result.text}`;
  }
  return null;
}

export function supportSeqsOf(result: SuccessRunResult): string[] {
  const supports = "supports" in result && Array.isArray(result.supports) ? result.supports : [];
  return [
    ...new Set(
      supports
        .map((s) => (typeof s?.node?.seq === "number" && s.node.seq > 0 ? String(s.node.seq) : ""))
        .filter(Boolean),
    ),
  ];
}

/** Nodes a survey names outside `supports` — poles, leads, periphery (#13357 v10). */
export function surveySeqsOf(result: SuccessRunResult): string[] {
  if (result.kind !== "survey") return [];
  const seqs = [
    ...(result.poles ?? []).flatMap((p) => p?.nodeSeqs ?? []),
    ...(result.leads ?? []).flatMap((l) => l?.nodeSeqs ?? []),
    ...(result.periphery ?? []).map((p) => p?.nodeSeq),
  ];
  return [
    ...new Set(
      seqs.filter((s): s is number => typeof s === "number" && s > 0).map((s) => String(s)),
    ),
  ];
}

export function isRoutingReceipt(v: unknown): v is OracleBundle.RoutingReceipt {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.route_id === "string" &&
    typeof r.maturity === "string" &&
    typeof r.fell_back === "boolean" &&
    "fallback_reason" in r &&
    "intent_cluster" in r
  );
}

export function assertSuccessResult(result: OracleBundle.RunResult): SuccessRunResult {
  if (result.kind === "asserted") {
    if (
      typeof result.text !== "string" ||
      !Array.isArray(result.committedOps) ||
      !Array.isArray(result.secretaryCalls) ||
      !Array.isArray(result.checks)
    ) {
      throw new Error("invalid asserted oracle-engine result");
    }
    return result;
  }
  if (result.kind === "woven") {
    if (
      typeof result.text !== "string" ||
      !Array.isArray(result.committedOps) ||
      !Array.isArray(result.secretaryCalls) ||
      !Array.isArray(result.checks) ||
      !result.ruptureSeed ||
      typeof result.ruptureSeed !== "object" ||
      Array.isArray(result.ruptureSeed) ||
      !Array.isArray(result.compressedGaps) ||
      typeof result.paused !== "boolean"
    ) {
      throw new Error("invalid woven oracle-engine result");
    }
    return result;
  }
  if (result.kind === "survey") {
    if (
      typeof result.text !== "string" ||
      !Array.isArray(result.views) ||
      !Array.isArray(result.poles) ||
      !Array.isArray(result.periphery) ||
      !Array.isArray(result.leads)
    ) {
      throw new Error("invalid survey oracle-engine result");
    }
    return result;
  }
  if (
    (result.kind !== "answer" && result.kind !== "absence" && result.kind !== "fallback") ||
    typeof result.text !== "string"
  ) {
    throw new Error("invalid oracle-engine result");
  }
  return result;
}

export function writtenNodesOf(result: SuccessRunResult): string[] {
  const ops =
    result.kind === "asserted" || result.kind === "woven"
      ? result.committedOps
      : result.kind === "answer" && Array.isArray(result.concomitantOps)
        ? result.concomitantOps
        : [];
  return [
    ...new Set(
      ops
        .map((op) => (typeof op?.target === "string" ? op.target.trim().replace(/^#/, "") : ""))
        .filter((clean) => /^\d+$/.test(clean)),
    ),
  ];
}

export function usedModelsOf(
  live: readonly OracleBundle.TraceEvent[],
  returned?: readonly OracleBundle.TraceEvent[],
): string[] {
  return [
    ...new Set(
      [...live, ...(returned ?? [])]
        .map((e) => e.model)
        .filter((m): m is string => typeof m === "string" && m.length > 0),
    ),
  ];
}

export function buildEngineTelemetry(
  result: SuccessRunResult,
  usedModels: string[],
  showRefs: boolean,
  traceEvents: number,
  ms: number,
) {
  return {
    kind: "oracle" as const,
    branch: result.kind,
    route: result.route,
    routing: result.routing,
    models: usedModels,
    show_refs: showRefs,
    trace_events: traceEvents,
    ms,
    ...(result.kind === "asserted" || result.kind === "woven"
      ? {
          committed_ops: result.committedOps.length,
          secretary_calls: result.secretaryCalls,
          checks: result.checks,
          ...(result.kind === "asserted"
            ? {
                ...(result.mandateDecision ? { mandate_decision: result.mandateDecision } : {}),
                ...(result.reflectiveIntent
                  ? { revision_kind: result.reflectiveIntent.revisionKind }
                  : {}),
              }
            : {
                paused: result.paused,
                compressed_gaps: result.compressedGaps.length,
              }),
        }
      : {}),
  };
}
