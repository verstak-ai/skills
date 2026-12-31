// Whether this MCP session's gateway takes a plan hint beside an oracle call (graph @nks/nks-dev,
// node #15819). The initialize answer alone says it; a missing key, a value of another form or a
// session opened anew without it mean no support. The tool list is no sign.
import { ORACLE_PLAN_CAPABILITY } from "../delivery/index.ts";
import { withAsked } from "../shared/fields.ts";
import { scoped } from "../shared/scope.ts";
import { type JsonRpcMessage } from "./types.ts";

/** The hint's version this bridge writes. */
export const PLAN_VERSION = 1;

export interface PlanLimits {
  maxBytes: number;
  maxDepth: number;
}

const S = scoped(() => ({ session: null as string | null, limits: null as PlanLimits | null }));

/** Initialize params that name the plan key. */
export const withPlanAsked = (initParams: unknown): Record<string, unknown> =>
  withAsked(initParams, ORACLE_PLAN_CAPABILITY);

const positive = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;

function limitsOf(answer: JsonRpcMessage): PlanLimits | null {
  const experimental: unknown = answer.result?.capabilities?.experimental;
  const sign = (experimental as Record<string, unknown> | null | undefined)?.[
    ORACLE_PLAN_CAPABILITY
  ] as { versions?: unknown; maxBytes?: unknown; maxDepth?: unknown } | null | undefined;
  if (!Array.isArray(sign?.versions) || !sign.versions.includes(PLAN_VERSION)) return null;
  const { maxBytes, maxDepth } = sign;
  return positive(maxBytes) && positive(maxDepth) ? { maxBytes, maxDepth } : null;
}

/** Reads the initialize answer that opened `session`. */
export function notePlanSupport(answer: JsonRpcMessage, session: string | null): void {
  S.session = session;
  S.limits = limitsOf(answer);
}

/** The gateway's limits while `session` is the one that announced them; otherwise null. */
export const planSupport = (session: string | null): PlanLimits | null =>
  session !== null && session === S.session ? S.limits : null;
