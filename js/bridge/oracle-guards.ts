// Mechanical methodological guardrails on inner MCP calls made by the local graph oracle
// (graph @nks/nks-dev: #10114, #4613, #12956, #12975; methodology: #477, #492, #831).
import { MIND_FENCE, ORACLE_PATTERNS, ORACLE_WORDS, tool } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import {
  type ActorTier,
  hasCompanionSliceAttr,
  isMindRealm,
  isMindRealmSync,
  targetsExistingCompanionNode,
} from "./mind-fence.ts";

export type OracleBranch = "orient" | "ask" | "impact" | "record" | "design" | "reconcile";

export const READ_ORACLE_TOOLS = [
  tool("orient"),
  tool("look"),
  tool("search"),
  tool("semantic_search"),
  tool("history"),
] as const;

export const WRITE_ORACLE_TOOLS = [
  tool("add_phenomenon"),
  tool("add_kriya"),
  tool("add_vimarsha"),
  tool("add_karta"),
  tool("add_holon"),
  tool("add_bianhua"),
  tool("batch"),
  tool("update"),
  tool("arrow"),
  tool("delete_node"),
] as const;

const WRITE_SET = new Set<string>(WRITE_ORACLE_TOOLS);
const HIST_WRITE_ACTIONS = new Set(["revert", "restore_node", "restore_edge"]);
const READ_BRANCHES = new Set<OracleBranch>(["orient", "ask", "impact"]);

export function isOracleWriteCall(name: string, args?: Record<string, unknown>): boolean {
  if (WRITE_SET.has(name)) return true;
  if (name === tool("history")) {
    return HIST_WRITE_ACTIONS.has(String(args?.action ?? "").trim());
  }
  return false;
}

const EPISTEMIC_RANK: Record<string, number> = {
  badhita: 0,
  kalpita: 1,
  anumita: 2,
  pratyakshita: 3,
  pramanita: 4,
};

export interface TranscriptWitness {
  present: boolean;
  sawExec: boolean;
  hasUserTurn?: boolean;
}

const RECORDED_AUTHORITY_REF_RE = /(?:^|[\s([,;])(?:#\d+|\u2116\s*\d+|case\s+#?\d+|node\s+#?\d+)/i;

export function hasOwnerAuthority(
  provenance: string | undefined,
  witness?: TranscriptWitness,
  trigger?: string,
): boolean {
  if (trigger === "user_word" || trigger === "session_end") return true;
  const p = (provenance ?? "").trim();
  if (!p || !ORACLE_PATTERNS.ownerProvenance.test(p)) return false;
  if (RECORDED_AUTHORITY_REF_RE.test(p)) return true;
  if (witness?.present && witness.hasUserTurn === false) return false;
  return true;
}

export function epistemicCeilingFromProvenance(
  provenance: string | undefined,
  witness?: TranscriptWitness,
): string {
  const p = (provenance ?? "").trim();
  if (!p || ORACLE_PATTERNS.hypothesisProvenance.test(p)) return "kalpita";
  if (ORACLE_PATTERNS.coldVerifiedProvenance.test(p)) {
    if (witness?.present && !witness.sawExec) return "anumita";
    return "pramanita";
  }
  if (ORACLE_PATTERNS.ownerProvenance.test(p)) return "pratyakshita";
  if (ORACLE_PATTERNS.observedProvenance.test(p)) {
    if (witness?.present && !witness.sawExec) return "anumita";
    return "pratyakshita";
  }
  return "anumita";
}

const GIT_OR_LOANWORD_RE =
  /\b(?:PR\s*#\d+|(?:feat|fix|chore|refactor)\/[A-Za-z0-9._-]+|commit\s+[0-9a-f]{7,40}|ticket|sprint|backlog|epic|blocker)\b/i;

function checkSingleRecordPayload(
  actionOrTool: string,
  params: Record<string, unknown>,
  ceiling: string,
  provenanceSummary: string,
  ownerWord: boolean,
): string | null {
  const w = words(ORACLE_WORDS);
  const ep = typeof params.epistemic_mode === "string" ? params.epistemic_mode : null;
  if (ep && (EPISTEMIC_RANK[ep] ?? 0) > (EPISTEMIC_RANK[ceiling] ?? 2)) {
    return w.guardEpistemic(ep, ceiling, provenanceSummary);
  }
  const vol = typeof params.volitive_mode === "string" ? params.volitive_mode : null;
  const isBianhua = actionOrTool === tool("add_bianhua") || actionOrTool === "add_bianhua";
  const isGrundsatz = params.given_as === "grundsatz";
  const isRisk = params.genre === "risk";
  if (!ownerWord) {
    if (isBianhua && (vol === "adhimoksha" || vol === "visarjana")) {
      return w.guardOwnerAct(`bianhua volitive_mode="${vol}"`);
    }
    if (isGrundsatz && vol === "adhimoksha") {
      return w.guardOwnerAct(`grundsatz volitive_mode="adhimoksha"`);
    }
    if (isRisk && vol === "upeksha") {
      return w.guardOwnerAct(`risk volitive_mode="upeksha"`);
    }
  }
  for (const field of ["name", "description", "essence", "telos", "motivation"] as const) {
    const val = params[field];
    if (typeof val === "string") {
      const hit = GIT_OR_LOANWORD_RE.exec(val);
      if (hit) return w.guardTimeless(`${field}: "${hit[0]}"`);
    }
  }
  return null;
}

/** Preflight delegated mind fence before upstream or local oracle execution (#13173, #13174). */
export async function preflightDelegatedOracleMind(
  tier: ActorTier,
  realm: string,
  trigger: string | undefined,
  inquiry: string,
): Promise<{ mindTarget: boolean; refusal: string | null }> {
  if (tier === "root") return { mindTarget: false, refusal: null };
  const wantsWrite = Boolean(
    (trigger && trigger !== "tool") ||
    ORACLE_PATTERNS.mindWriteImperative.test(inquiry) ||
    ORACLE_PATTERNS.record.test(inquiry),
  );
  if (!(await isMindRealm(realm))) {
    return { mindTarget: false, refusal: null };
  }
  return {
    mindTarget: true,
    refusal: wantsWrite ? words(MIND_FENCE).refuseOracleWrite(tier) : null,
  };
}

/** Secondary delegated mind check once the local Decision Model chooses `branch` (#13173). */
export function postPlanDelegatedMindRefusal(
  tier: ActorTier,
  mindTarget: boolean,
  branch: OracleBranch,
): string | null {
  return tier !== "root" && mindTarget && branch === "record"
    ? words(MIND_FENCE).refuseOracleWrite(tier)
    : null;
}

/**
 * Validate an inner MCP tool call requested by the oracle model before it hits upstream MCP.
 * Returns null when legal, or an actionable error message fed back to the oracle model.
 */
export function guardOracleToolCall(
  name: string,
  args: Record<string, unknown>,
  branch: OracleBranch,
  provenance: string | undefined,
  witness?: TranscriptWitness,
  trigger?: string,
  opts?: { actorTier?: ActorTier; mindTarget?: boolean },
): string | null {
  if (!isOracleWriteCall(name, args)) return null;
  const isMind = Boolean(opts?.mindTarget || isMindRealmSync(args.realm));
  const tier = opts?.actorTier;
  if (tier && tier !== "root" && isMind) {
    return words(MIND_FENCE).guardOracle(name, tier);
  }
  if (isMind && hasCompanionSliceAttr(args)) {
    return words(MIND_FENCE).refuseCompanionPromptWrite(name);
  }
  if (READ_BRANCHES.has(branch)) {
    return words(ORACLE_WORDS).guardReadOnly(name, branch);
  }
  const ceiling = epistemicCeilingFromProvenance(provenance, witness);
  const provLabel = (provenance ?? "").trim().slice(0, 120) || "unverified";
  const ownerWord = hasOwnerAuthority(provenance, witness, trigger);

  if (name === tool("batch") && Array.isArray(args.operations)) {
    for (const op of args.operations) {
      const row = op as { action?: unknown; params?: unknown };
      if (row && typeof row.action === "string" && row.params && typeof row.params === "object") {
        const err = checkSingleRecordPayload(
          row.action,
          row.params as Record<string, unknown>,
          ceiling,
          provLabel,
          ownerWord,
        );
        if (err) return err;
      }
    }
    return null;
  }
  return checkSingleRecordPayload(name, args, ceiling, provLabel, ownerWord);
}

export async function guardOracleInnerCall(
  name: string,
  args: Record<string, unknown>,
  branch: OracleBranch,
  provenance: string | undefined,
  witness: TranscriptWitness | undefined,
  trigger: string | undefined,
  actorTier: ActorTier,
): Promise<string | null> {
  const isWrite = isOracleWriteCall(name, args);
  const realmStr = String(args.realm ?? "").trim();
  const mindTarget = isWrite && realmStr ? await isMindRealm(realmStr) : false;
  if (
    actorTier === "root" &&
    mindTarget &&
    (hasCompanionSliceAttr(args) || (await targetsExistingCompanionNode(realmStr, name, args)))
  ) {
    return words(MIND_FENCE).refuseCompanionPromptWrite(name);
  }
  return guardOracleToolCall(name, args, branch, provenance, witness, trigger, {
    actorTier,
    mindTarget,
  });
}

const CHECKS_RE = /(?:⚠️|CHECKS:|\[name_is_long\]|\[application_without_steps\]|\bnot_orphan\b)/;

/** Detect upstream integrity warnings so the inner oracle loop repairs them in the same turn. */
export const hasChecksWarning = (replyText: string): boolean => CHECKS_RE.test(replyText);
