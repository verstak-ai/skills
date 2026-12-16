// LLM-simulated Decision Model and two-plane methodological slice projector at the bridge seam
// (graph @nks/nks-dev: #12951, #12953, #12955; methodology: #176, #331, #474, #661).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  envName,
  ORACLE_AGENT_CAPSULES,
  ORACLE_ATTENTIONS,
  ORACLE_PATTERNS,
  ORACLE_PROMPTS,
  ORACLE_SKILL_SLICES,
  type OracleAgentCapsule,
  type OracleAttention,
  type OracleSkillSlice,
} from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { envOf } from "../shared/scope.ts";
import { type OracleSessionContext } from "./oracle-context.ts";
import { type OracleBranch } from "./oracle-guards.ts";
import { completeWithTier, QuotaExhaustedError } from "./oracle-router.ts";

export type WorkerTier = "craft" | "critique" | "architect";

export interface OracleDecisionPlan {
  branch: OracleBranch;
  attention: OracleAttention;
  slices: OracleSkillSlice[];
  initialTier: WorkerTier;
  agentCapsule: OracleAgentCapsule;
  decisionSource: "policy" | "llm";
  decisionModel?: string;
  extraSearchPhrase?: string;
  rationale?: string;
}

const VALID_BRANCHES: readonly OracleBranch[] = [
  "orient",
  "ask",
  "impact",
  "record",
  "design",
  "reconcile",
];
const VALID_TIERS: readonly WorkerTier[] = ["craft", "critique", "architect"];

function inferHeuristicBranch(intent: string): OracleBranch {
  if (ORACLE_PATTERNS.design.test(intent)) return "design";
  if (ORACLE_PATTERNS.impact.test(intent)) return "impact";
  if (ORACLE_PATTERNS.reconcile.test(intent)) return "reconcile";
  if (ORACLE_PATTERNS.record.test(intent)) return "record";
  if (ORACLE_PATTERNS.orient.test(intent) && intent.length < 120) return "orient";
  return "ask";
}

export function policyPlanForBranch(
  branch: OracleBranch,
  opts: {
    hasConflict: boolean;
    hasSeat: boolean;
    gitDirty: boolean;
    wantsRealityCheck?: boolean;
    wantsRealityRule?: boolean;
  },
): OracleDecisionPlan {
  const table: Record<
    OracleBranch,
    { attention: OracleAttention; slices: OracleSkillSlice[]; tier: WorkerTier }
  > = {
    orient: { attention: "awareness", slices: ["entry"], tier: "craft" },
    ask: {
      attention: "recall",
      slices: opts.wantsRealityCheck ? ["recall", "reality-check"] : ["recall"],
      tier: opts.hasConflict ? "critique" : "craft",
    },
    impact: { attention: "reflection", slices: ["integrity", "recall"], tier: "critique" },
    record: {
      attention: "awareness",
      slices: opts.wantsRealityRule
        ? ["reality-rule", "writing", "weaving"]
        : ["writing", "weaving"],
      tier: opts.hasConflict ? "critique" : "craft",
    },
    design: {
      attention: "awareness",
      slices: ["design", "writing", "weaving"],
      tier: "architect",
    },
    reconcile: {
      attention: "reflection",
      slices: ["reconcile", "reality-check", "inquiry", "writing"],
      tier: opts.hasConflict ? "critique" : "craft",
    },
  };
  const row = table[branch];
  const writes = ["record", "design", "reconcile"].includes(branch);
  const agentCapsule: OracleAgentCapsule =
    writes && !opts.hasSeat
      ? "standing"
      : branch === "reconcile" && opts.gitDirty
        ? "reality-audit"
        : "none";
  return {
    branch,
    attention: row.attention,
    slices: [...row.slices],
    initialTier: row.tier,
    agentCapsule,
    decisionSource: "policy",
  };
}

export function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function decideOraclePlan(
  intent: string,
  ctx: OracleSessionContext,
  anchorSignalText: string,
): Promise<OracleDecisionPlan> {
  const hasConflict = ORACLE_PATTERNS.conflict.test(`${intent}\n${anchorSignalText}`);
  const wantsRealityRule = ORACLE_PATTERNS.realityRuleWrite.test(intent);
  const wantsRealityCheck = ORACLE_PATTERNS.realityQuery.test(intent);
  const hasSeat = Boolean(ctx.seat);
  const gitDirty = Boolean(ctx.gitSummary && ctx.gitSummary.split("\n").length > 1);
  const policyOpts = { hasConflict, hasSeat, gitDirty, wantsRealityCheck, wantsRealityRule };
  const skipLlm = envOf(envName("ORACLE_DECISION_MODE"))?.trim() === "heuristic";

  const fallbackBranch = inferHeuristicBranch(intent);
  const fallback = policyPlanForBranch(fallbackBranch, policyOpts);
  if (skipLlm) return fallback;

  const featureSnapshot = [
    `Intent: ${intent}`,
    `Session seat held: ${hasSeat ? ctx.seat : "no"}`,
    `Prior oracle turns in session: ${ctx.history.length}`,
    ctx.history.length
      ? `Last turn: [${ctx.history.at(-1)?.mode}] ${ctx.history.at(-1)?.intent.slice(0, 180)}`
      : "",
    ctx.gitSummary ? `Git worktree:\n${ctx.gitSummary.slice(0, 450)}` : "",
    ctx.transcriptTail ? `Harness transcript tail:\n${ctx.transcriptTail.slice(-700)}` : "",
    anchorSignalText ? `Anchor signals:\n${anchorSignalText.slice(0, 750)}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const cls = await completeWithTier(
      "decision",
      [
        { role: "system", content: words(ORACLE_PROMPTS).decisionModel() },
        { role: "user", content: featureSnapshot },
      ],
      {
        sessionKey: ctx.sessionKey,
        maxTokens: 1024,
        temperature: 0,
        usageSource: "oracle.classify",
      },
    );
    const parsed = extractJsonObject(cls.completion.choices[0]?.message.content ?? "");
    if (!parsed) return fallback;

    const branch: OracleBranch = VALID_BRANCHES.includes(parsed.branch as OracleBranch)
      ? (parsed.branch as OracleBranch)
      : fallback.branch;
    const base = policyPlanForBranch(branch, policyOpts);

    const attention: OracleAttention = ORACLE_ATTENTIONS.includes(
      parsed.attention as OracleAttention,
    )
      ? (parsed.attention as OracleAttention)
      : base.attention;

    const rawSlices = Array.isArray(parsed.slices)
      ? parsed.slices.filter((s): s is OracleSkillSlice =>
          ORACLE_SKILL_SLICES.includes(s as OracleSkillSlice),
        )
      : [];
    const primarySlice = base.slices[0];
    const tailMandatory: OracleSkillSlice[] = [
      ...(["record", "design", "reconcile"].includes(branch) ? (["writing"] as const) : []),
      ...(branch === "ask" && wantsRealityCheck ? (["reality-check"] as const) : []),
    ];
    const headCandidates = [
      ...new Set([...(primarySlice ? [primarySlice] : []), ...rawSlices, ...base.slices]),
    ];
    const allowedNonMandatory = new Set(
      headCandidates
        .filter((s) => !tailMandatory.includes(s))
        .slice(0, Math.max(0, 4 - tailMandatory.length)),
    );
    const mergedSlices = [
      ...new Set([
        ...headCandidates.filter((s) => tailMandatory.includes(s) || allowedNonMandatory.has(s)),
        ...tailMandatory,
      ]),
    ].slice(0, 4);
    const slices = mergedSlices.length ? mergedSlices : base.slices;

    const parsedTier = VALID_TIERS.includes(parsed.tier as WorkerTier)
      ? (parsed.tier as WorkerTier)
      : base.initialTier;
    const initialTier: WorkerTier =
      branch === "design"
        ? "architect"
        : hasConflict && parsedTier === "craft"
          ? "critique"
          : parsedTier;

    const agentCapsule: OracleAgentCapsule = ORACLE_AGENT_CAPSULES.includes(
      parsed.agent_capsule as OracleAgentCapsule,
    )
      ? (parsed.agent_capsule as OracleAgentCapsule)
      : base.agentCapsule;

    const searchPhrase =
      typeof parsed.search_phrase === "string" ? parsed.search_phrase.trim() : "";
    const rationale =
      typeof parsed.rationale === "string" ? parsed.rationale.trim().slice(0, 240) : "";

    return {
      branch,
      attention,
      slices,
      initialTier,
      agentCapsule,
      decisionSource: "llm",
      decisionModel: cls.model,
      ...(searchPhrase ? { extraSearchPhrase: searchPhrase } : {}),
      ...(rationale ? { rationale } : {}),
    };
  } catch (e) {
    if (e instanceof QuotaExhaustedError) throw e;
    return fallback;
  }
}

function readOptionalSkillHeadings(slice: OracleSkillSlice): string {
  const dir = envOf(envName("ORACLE_SKILLS_DIR"))?.trim();
  if (!dir) return "";
  const file = join(dir, slice, "SKILL.md");
  if (!existsSync(file)) return "";
  try {
    const headings = readFileSync(file, "utf8")
      .split(/\r?\n/)
      .filter((line) => /^#{1,3}\s+/.test(line))
      .slice(0, 8)
      .join(" · ");
    return headings ? `(${headings})` : "";
  } catch {
    return "";
  }
}

export function composeOraclePrompt(
  plan: OracleDecisionPlan,
  tierRole: "craft" | "critique" | "architect" | "architectWeave",
  canWrite: boolean,
  ceiling: string,
  ownerWord: boolean,
  showRefs = true,
): string {
  const P = words(ORACLE_PROMPTS);
  const activeSlices: OracleSkillSlice[] =
    tierRole === "architectWeave"
      ? ["writing", "weaving"]
      : plan.slices.length
        ? plan.slices
        : ["entry"];
  const sliceBlocks = activeSlices.map((s) => {
    const extra = readOptionalSkillHeadings(s);
    return extra ? `${P.skillSlice(s)}\n${extra}` : P.skillSlice(s);
  });
  return [
    P.baseCanon(plan.attention, plan.branch),
    !showRefs ? P.noRefsDirective() : "",
    ...sliceBlocks,
    canWrite ? P.writeGuardFooter(ceiling, ownerWord) : "",
    P.tierDirective(tierRole, canWrite),
  ]
    .filter(Boolean)
    .join("\n\n");
}
