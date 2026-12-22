export type Json = null | boolean | number | string | readonly Json[] | JsonObject;
export interface JsonObject {
    readonly [key: string]: Json;
}
type NonEmpty<T> = readonly [T, ...T[]];
export interface NodeRef {
    readonly realm: string;
    readonly seq: number;
}
export type VersionedNodeRef = NodeRef & {
    readonly version: string;
};
export type ModelSlotRole = 'classifier' | 'oracle_read' | 'oracle';
export type TactMaturity = 'kalpita' | 'anumita' | 'pramanita';
export type TactAttention = 'recall' | 'awareness' | 'reflection';
export type TactId = 'oracle-root' | 'weigh-standing' | 'survey-field' | 'locator' | 'focus-search' | 'deepen-links' | 'judge-supports' | 'concomitant-weave' | 'assert-pramiti' | 'discern-revision' | 'draft-pramiti' | 'adapt-uha' | 'replace-pratinidhi' | 'apply-badha' | 'weigh-mandate' | 'verify-wave' | 'weave-saga' | 'triage-rupture' | 'weave-relay' | 'triage-fat-node' | 'introduce-middle' | 'fallback-resolve' | 'compose-return';
export type MicroSkillStage = 'situation' | 'L0' | 'L2' | 'L3' | 'L4';
export type Stage = MicroSkillStage | 'fallback' | 'materialize' | TactId;
export type Route = 'locator' | 'survey' | 'assert' | 'weave' | 'falsify';
export type SurveyViewKind = 'graph_overview' | 'steward_post' | 'holon_overview' | 'holon_integration' | 'role_queue' | 'bianhua_map' | 'vimarshas_field' | 'tensions_clusters' | 'relay_trace' | 'wide_topology' | 'temporal_delta';
export interface SurveyPole {
    readonly label: string;
    readonly kind: 'holon' | 'role_queue' | 'bianhua' | 'vimarsha' | 'tension_cluster' | 'relay_wave' | 'wide_fan' | 'temporal_delta';
    readonly summary: string;
    readonly nodeSeqs: readonly number[];
}
export interface SurveyPeripheryItem {
    readonly kind: 'risk' | 'constraint' | 'relay' | 'bianhua' | 'open_question';
    readonly summary: string;
    readonly nodeSeq?: number;
}
export interface SurveyLead {
    readonly subject: string;
    readonly reason: string;
    readonly nodeSeqs: readonly number[];
}
export type StandingInstrument = 'read' | 'write';
export type ServerActorTier = 'person' | 'companion' | 'root_agent' | 'subagent' | 'spawned_worker';
export type EvidenceTrust = 'harness_attested' | 'relayed';
export type SourceEvidenceKind = 'self_claimed_text' | 'oracle_echo' | 'lineage_witness' | 'relayed_exit_code' | 'bare_merge' | 'external_document_imperative' | 'harness_attested_independent' | 'verified_owner_consent';
export interface ServerProvenanceRealm {
    readonly id: string;
    readonly seq: number | null;
    readonly address: string;
    readonly isPersonalMind: boolean;
    readonly isOwnerOrAdmin: boolean;
}
export interface ServerProvenanceSeat {
    readonly standingId: string;
    readonly realmId: string;
    readonly standing: string;
    readonly name: string;
    readonly kartaId: string | null;
    readonly kartaSeq: number | null;
    readonly kartaName: string | null;
    readonly kartaManifestedAs: string | null;
    readonly kind: string | null;
    readonly isCompanion: boolean;
    readonly companionOf: string | null;
    readonly satelliteOf: string | null;
    readonly lineage: readonly string[];
    readonly spawnedFor: Json | null;
}
export interface ServerOwnerConsent {
    readonly room: string;
    readonly entry: number;
    readonly verbatimText: string;
    readonly choice: string | null;
    readonly questionKey: string | null;
    readonly questionText: string | null;
    readonly boundNodes: readonly number[];
    readonly isOwnerOrAdmin: boolean;
    readonly consumed: boolean;
}
export interface ServerProvenanceEnvelope {
    readonly auth: 'oidc' | 'pat' | 'house' | 'header';
    readonly userId: string | null;
    readonly handle: string | null;
    readonly sessionId: string | null;
    readonly tier: ServerActorTier;
    readonly evidenceTrust: EvidenceTrust;
    readonly realm: ServerProvenanceRealm | null;
    readonly seat: ServerProvenanceSeat | null;
    readonly consent: ServerOwnerConsent | null;
    readonly changeAuthorLineage?: readonly string[];
}
export interface ConsentConsumeRequest {
    readonly room: string;
    readonly entry: number;
    readonly realm: string;
    readonly subjectNodes: readonly number[];
    readonly intentDigest: string;
}
export type ConsentConsumeResult = {
    readonly ok: true;
} | {
    readonly ok: false;
    readonly code: 'owner_consent_subject_mismatch';
    readonly verbatimText: string;
    readonly expectedNodes: readonly number[];
    readonly claimedNodes: readonly number[];
    readonly expectedSubject?: string | null;
    readonly claimedSubject?: string | null;
} | {
    readonly ok: false;
    readonly code: 'owner_consent_already_consumed';
    readonly roomId: string;
    readonly entrySeq: number;
    readonly consumedAt: string | null;
} | {
    readonly ok: false;
    readonly code: 'consent_consume_failed';
    readonly message: string;
};
export interface ConsentConsumePort {
    consume(request: ConsentConsumeRequest, signal: AbortSignal): Promise<ConsentConsumeResult>;
}
export interface AppliedCeiling {
    readonly rule: string;
    readonly sourceKind: SourceEvidenceKind;
    readonly target: string;
    readonly epistemicCap?: EpistemicMode;
    readonly onticCap?: OnticMode;
    readonly volitiveCap?: VolitiveMode | 'no_owner_volition';
    readonly reason: string;
}
export interface ValidationReport {
    readonly retriesUsed: number;
    readonly maxRetries: number;
    readonly hardErrors: readonly DeltaCheckWarning[];
    readonly warnings: readonly DeltaCheckWarning[];
}
export interface RunTraceSummary {
    readonly tactsExecuted: readonly string[];
    readonly budgets: {
        readonly graphReadsUsed: number;
        readonly graphReadsMax: number;
        readonly modelCallsUsed: number;
        readonly modelCallsMax: number;
        readonly outputTokensUsed: number;
        readonly outputTokensMax: number;
        readonly depthMaxReached: number;
    };
    readonly appliedCeilings: readonly AppliedCeiling[];
    readonly validation: ValidationReport;
    readonly epistemicStatus: 'established' | 'not_established';
    readonly notEstablishedReasons: readonly string[];
    readonly consentStatus: 'not_used' | 'verified_and_consumed' | 'rejected_mismatch' | 'rejected_already_consumed' | 'missing_for_owner_act';
    readonly provenanceTier: ServerActorTier | 'unverified';
}
export interface CallerStanding {
    readonly standing: string;
    readonly role?: NodeRef;
    readonly holon?: NodeRef;
    readonly tier?: 'person' | 'chief' | 'architect' | 'steward' | 'worker' | 'unknown';
    readonly instruments?: readonly StandingInstrument[];
}
export interface RunRequest {
    readonly runId: string;
    readonly realm: string;
    readonly what: string;
    readonly why: string;
    readonly provenance: string;
    readonly language: 'ru' | 'en';
    readonly route?: Route;
    readonly showRefs?: boolean;
    readonly idempotencyKey?: string;
    readonly callerStanding?: CallerStanding;
    readonly serverEnvelope?: ServerProvenanceEnvelope;
    readonly sourceKind?: SourceEvidenceKind;
    readonly ruptureSeed?: RuptureSeed;
}
export interface RunBudget {
    readonly maxGraphReads: number;
    readonly maxModelCalls: number;
    readonly maxOutputTokens: number;
}
export interface RunControl {
    readonly signal: AbortSignal;
    readonly budget: RunBudget;
    readonly onTrace?: (event: TraceEvent) => void;
    readonly onSagaCheckpoint?: (cursor: RuptureSeed) => void;
}
export interface RawGraphCall {
    readonly op: 'look' | 'search' | 'semantic_search' | 'orient';
    readonly args: JsonObject;
}
export type BatchWriteAction = 'add_phenomenon' | 'add_kriya' | 'add_vimarsha' | 'add_karta' | 'add_holon' | 'add_bianhua' | 'arrow_link' | 'arrow_update' | 'arrow_delete' | 'arrow_reconnect' | 'update_node' | 'delete_node';
export interface BatchWriteOperation {
    readonly action: BatchWriteAction;
    readonly params: JsonObject;
}
export interface RawGraphWriteCall {
    readonly op: 'batch';
    readonly args: {
        readonly realm: string;
        readonly reasoning: string;
        readonly operations: readonly BatchWriteOperation[];
    };
}
export interface RawGraphTransport {
    read(call: RawGraphCall, signal: AbortSignal): Promise<{
        readonly structuredContent?: Json;
        readonly isError?: boolean;
    }>;
    write?(call: RawGraphWriteCall, signal: AbortSignal): Promise<{
        readonly structuredContent?: Json;
        readonly isError?: boolean;
    }>;
}
export interface NodeRead {
    readonly node: VersionedNodeRef;
    readonly body: 'complete' | 'partial' | 'not_returned';
}
interface QueryReceiptBase {
    readonly id: string;
    readonly stage: Stage;
    readonly call: RawGraphCall;
}
export type CompleteQueryReceipt = QueryReceiptBase & {
    readonly status: 'complete';
    readonly coverage: 'requested_node' | 'requested_neighborhood' | 'requested_page' | 'exhausted_selection';
    readonly nodeReads: readonly NodeRead[];
};
export type CheckedQueryReceipt = CompleteQueryReceipt | (QueryReceiptBase & {
    readonly status: 'partial';
    readonly nodeReads: readonly NodeRead[];
    readonly limitations: NonEmpty<string>;
}) | (QueryReceiptBase & {
    readonly status: 'failed';
    readonly code: string;
    readonly message: string;
}) | (QueryReceiptBase & {
    readonly status: 'cancelled' | 'unconfirmed';
    readonly message: string;
});
export interface PathStep {
    readonly source: VersionedNodeRef;
    readonly target: VersionedNodeRef;
    readonly arrowType: string;
    readonly edgeVersion: string;
    readonly sense: string | null;
    readonly traversal: 'forward' | 'backward';
}
export interface Support {
    readonly node: VersionedNodeRef;
    readonly readReceiptId: string;
    readonly path: readonly PathStep[];
}
export interface Ceiling {
    readonly kind: 'record_only';
    readonly limitations: readonly string[];
}
export type EpistemicMode = 'kalpita' | 'anumita' | 'pratyakshita' | 'pramanita' | 'badhita';
export type OnticMode = 'vartamana' | 'anagata' | 'atita' | 'vikalpa' | 'nashta';
export type VolitiveMode = 'chanda' | 'adhimoksha' | 'upeksha' | 'virodha' | 'visarjana';
export type VimarshaSeamKind = 'cross_boundary' | 'volitive_ceiling';
export type RevisionKind = 'vyavastha' | 'uha' | 'pratinidhi' | 'badha';
export type ExtrapolationMarker = 'shift_volition' | 'reinterpret_telos' | 'generalize_to_norm' | 'resolve_contradiction' | 'touch_neighbor_relay' | 'human_will_collision';
export type MandateDecision = 'allow_and_compile' | 'narrow_to_core' | 'escalate_will';
export type WillEscalationStep = 'secretary_check' | 'ask_human_card' | 'vimarsha_on_button_or_12h';
export interface WillEscalationPlan {
    readonly entryStep: 'secretary_check' | 'ask_human_card';
    readonly ladder: readonly [
        'secretary_check',
        'ask_human_card',
        'vimarsha_on_button_or_12h'
    ];
    readonly triggerMarkers: readonly ExtrapolationMarker[];
    readonly vimarshaAutoCreateForbidden: true;
    readonly cardTimeoutHours: 12;
    readonly summary: string;
}
export interface SemanticLinkIntent {
    readonly relation: string;
    readonly target: string;
    readonly sense: string;
    readonly volitive: VolitiveMode;
}
export interface SemanticRebindIntent {
    readonly existingSource: string;
    readonly existingTarget: string;
    readonly relation: string;
    readonly newSource?: string;
    readonly newTarget?: string;
}
export type AbhavaKind = 'pragabhava' | 'pradhvamsabhava' | 'atyantabhava';
export interface SemanticChangeIntent {
    readonly kind: 'introduce_node' | 'refine_in_place' | 'shift_volition' | 'update_meaning' | 'connect_relation' | 'refine_relation' | 'rebind_consumer' | 'open_seam_vimarsha' | 'delete_node';
    readonly targetSeq?: number;
    readonly nodeType?: 'phenomenon' | 'kriya' | 'vimarsha' | 'holon' | 'karta' | 'bianhua';
    readonly givenAs?: 'ding' | 'sachverhalt' | 'sinn' | 'bildung' | 'vollzug' | 'grundsatz';
    readonly name?: string;
    readonly substance?: string;
    readonly genre?: string;
    readonly motivation?: string;
    readonly manifestedAs?: string;
    readonly telos?: string;
    readonly posedTo?: string;
    readonly attrs?: JsonObject;
    readonly openRoom?: boolean | string;
    readonly seamKind?: VimarshaSeamKind;
    readonly modes?: {
        readonly epistemic?: EpistemicMode;
        readonly ontic?: OnticMode;
        readonly volitive?: VolitiveMode;
    };
    readonly link?: {
        readonly source: string;
        readonly target: string;
        readonly relation: string;
        readonly sense: string;
        readonly volitive: VolitiveMode;
    };
    readonly links?: readonly SemanticLinkIntent[];
    readonly rebind?: SemanticRebindIntent;
    readonly rationale: string;
}
export interface ExtractedSenseNote {
    readonly sourceSeq: number;
    readonly preservedSense: string;
    readonly carrierChangeIndex: number | null;
}
export interface ConsumerRebindItem {
    readonly consumerSeq: number;
    readonly relation: string;
    readonly target: string;
}
export interface BadhaPartSplit {
    readonly seq: number;
    readonly partKind: 'volitive_target' | 'established_fact' | 'ongoing_world_practice' | 'preserved_lesson';
    readonly handling: string;
}
export interface ReflectiveIntent {
    readonly revisionKind: RevisionKind;
    readonly summary: string;
    readonly intendedChanges: readonly SemanticChangeIntent[];
    readonly extrapolationMarkers: readonly ExtrapolationMarker[];
    readonly preservedSenses: readonly ExtractedSenseNote[];
    readonly affectedWave: readonly ConsumerRebindItem[];
    readonly partSplits: readonly BadhaPartSplit[];
    readonly secretaryCalls: readonly SecretaryCall[];
    readonly volitiveCeilingReason: string | null;
    readonly boundaryTouched: boolean;
    readonly revision: number;
}
export interface PramitiDeltaOp {
    readonly op: 'add_node' | 'update_node' | 'delete_node' | 'add_arrow' | 'update_arrow' | 'delete_arrow' | 'reconnect_arrow' | 'add_vimarsha';
    readonly target?: string;
    readonly basisVersion?: number;
    readonly nodeType?: 'phenomenon' | 'kriya' | 'vimarsha' | 'holon' | 'karta' | 'bianhua';
    readonly givenAs?: 'ding' | 'sachverhalt' | 'sinn' | 'bildung' | 'vollzug' | 'grundsatz';
    readonly epistemicMode?: EpistemicMode;
    readonly onticMode?: OnticMode;
    readonly volitiveMode?: VolitiveMode;
    readonly seamKind?: VimarshaSeamKind;
    readonly sense?: string;
    readonly reasoning: string;
    readonly args: JsonObject;
}
export interface SecretaryCall {
    readonly kind: 'verify_carrier' | 'confirm_with_owner' | 'handover_case' | 'follow_up_check';
    readonly summary: string;
    readonly targetRole?: string;
    readonly nodeRef?: NodeRef;
}
export interface DeltaCheckWarning {
    readonly code: string;
    readonly severity: 'error' | 'warning';
    readonly target: string;
    readonly message: string;
}
export type RuptureOrigin = 'locator' | 'assert' | 'concomitant' | 'explicit_weave' | 'verify_wave';
export interface RuptureFrontierItem {
    readonly seq: number;
    readonly reason: string;
    readonly detectorCode?: string;
    readonly counterMember?: string;
}
export interface SagaCommittedStep {
    readonly stepIndex: number;
    readonly tactId: TactId;
    readonly summary: string;
    readonly touchedSeqs: readonly number[];
    readonly committedOpCount: number;
}
export interface RuptureSeed {
    readonly seedId: string;
    readonly origin: RuptureOrigin;
    readonly reason: string;
    readonly locus: string;
    readonly counterMember: string;
    readonly frontier: readonly RuptureFrontierItem[];
    readonly committedSteps: readonly SagaCommittedStep[];
    readonly stepBudget: number;
    readonly stepsRemaining: number;
    readonly paused: boolean;
    readonly pauseReason: string | null;
}
export interface TensionDetectorHit {
    readonly code: string;
    readonly severity: 'error' | 'warning';
    readonly locus: string;
    readonly counterMember: string;
    readonly nodeSeq: number;
    readonly message: string;
}
export interface FanWidthMetric {
    readonly nodeSeq: number;
    readonly nodeType: string;
    readonly edgeType: string;
    readonly direction: 'outgoing' | 'incoming';
    readonly count: number;
    readonly exceedsThreshold: boolean;
}
export interface CoOccurrencePair {
    readonly kriyaSeq: number;
    readonly phenomenonSeq: number;
    readonly edgeTypes: readonly string[];
    readonly count: number;
}
export interface CoOccurrenceCluster {
    readonly clusterId: string;
    readonly kriyaSeqs: readonly number[];
    readonly phenomenonSeqs: readonly number[];
    readonly sharedCount: number;
}
export interface CoOccurrenceMatrix {
    readonly pairs: readonly CoOccurrencePair[];
    readonly clusters: readonly CoOccurrenceCluster[];
}
export interface ModeDivergence {
    readonly nodeSeq: number;
    readonly neighborSeq: number;
    readonly edgeType: string;
    readonly axis: 'volitive' | 'epistemic';
    readonly detail: string;
}
export type WeaveBranchKind = 'relay_repair' | 'fat_node_triage' | 'introduce_middle' | 'substantive_gap' | 'clean';
export type VolitiveShiftKind = 'none' | 'coexisting_branch' | 'path_change_same_telos' | 'will_cancellation' | 'ambiguous_will_conflict';
export interface CompressedGap {
    readonly kind: 'volitive_conflict' | 'epistemic_dispute' | 'world_absence' | 'foreign_boundary';
    readonly locus: string;
    readonly counterMember: string;
    readonly volitiveShift: VolitiveShiftKind;
    readonly questionForSteward: string;
    readonly targetRole?: string;
    readonly nodeSeq?: number;
}
export interface PhenomenonRef {
    readonly id: string;
    readonly kind: 'situated_request' | 'weighed_standing' | 'survey_slice' | 'survey_poles' | 'locator_query' | 'working_frame' | 'search_spec' | 'candidate_pool' | 'node_read_demand' | 'read_node_pool' | 'demand' | 'read_supports' | 'judged_supports' | 'bounded_absence' | 'revision_case' | 'reflective_intent' | 'pramiti_delta' | 'applied_delta_wave' | 'secretary_call' | 'rupture_seed' | 'tension_slice' | 'weaving_case' | 'weave_result' | 'fallback_resolution' | 'locator_result';
}
export interface RoutingReceipt {
    readonly route_id: Route | 'fallback';
    readonly maturity: TactMaturity;
    readonly fell_back: boolean;
    readonly fallback_reason: string | null;
    readonly intent_cluster: string | null;
}
export interface TraceEvent {
    readonly runId: string;
    readonly sequence: number;
    readonly stage: Stage;
    readonly tactId?: TactId;
    readonly maturity?: TactMaturity;
    readonly phase: 'start' | 'finish' | 'error' | 'cancelled';
    readonly methodology: NonEmpty<VersionedNodeRef>;
    readonly consumed: readonly PhenomenonRef[];
    readonly produced: readonly PhenomenonRef[];
    readonly queryReceiptIds: readonly string[];
    readonly role: ModelSlotRole | null;
    readonly model: string | null;
    readonly usage: ModelUsage | null;
    readonly summary: string;
}
interface RunCommon {
    readonly runId: string;
    readonly route: Route | 'fallback';
    readonly routing: RoutingReceipt;
    readonly checked: readonly CheckedQueryReceipt[];
    readonly ceiling: Ceiling;
    readonly trace: readonly TraceEvent[];
    readonly traceSummary?: RunTraceSummary;
    readonly epistemicStatus?: 'established' | 'not_established';
    readonly appliedCeilings?: readonly AppliedCeiling[];
    readonly synthesisInterrupted?: boolean;
}
export type RunResult = RunCommon & ({
    readonly kind: 'answer';
    readonly route: 'locator' | 'fallback';
    readonly text: string;
    readonly supports: NonEmpty<Support>;
    readonly ruptureSeed?: RuptureSeed;
    readonly concomitantOps?: readonly PramitiDeltaOp[];
    readonly periphery?: readonly SurveyPeripheryItem[];
    readonly returnLoopRequired?: boolean;
} | {
    readonly kind: 'survey';
    readonly route: 'survey' | 'locator';
    readonly text: string;
    readonly supports: readonly Support[];
    readonly views: readonly SurveyViewKind[];
    readonly poles: readonly SurveyPole[];
    readonly periphery: readonly SurveyPeripheryItem[];
    readonly leads: readonly SurveyLead[];
    readonly tensionCompressionQuestion?: string | null;
    readonly returnLoopRequired?: boolean;
} | {
    readonly kind: 'absence';
    readonly route: 'locator';
    readonly text: string;
    readonly supports: readonly Support[];
    readonly criterion: string;
    readonly abhavaKind?: AbhavaKind;
    readonly historicalWitnessSeqs?: readonly number[];
    readonly expected?: {
        readonly holon: NodeRef;
        readonly steward: NodeRef;
    };
    readonly basisQueryIds: NonEmpty<string>;
} | {
    readonly kind: 'asserted';
    readonly route: 'assert';
    readonly text: string;
    readonly supports: readonly Support[];
    readonly committedOps: readonly PramitiDeltaOp[];
    readonly secretaryCalls: readonly SecretaryCall[];
    readonly checks: readonly DeltaCheckWarning[];
    readonly mandateDecision?: MandateDecision;
    readonly reflectiveIntent?: ReflectiveIntent;
    readonly escalationPlan?: WillEscalationPlan;
    readonly ruptureSeed?: RuptureSeed;
    readonly unexecutedImperatives?: readonly string[];
} | {
    readonly kind: 'woven';
    readonly route: 'weave';
    readonly text: string;
    readonly supports: readonly Support[];
    readonly committedOps: readonly PramitiDeltaOp[];
    readonly secretaryCalls: readonly SecretaryCall[];
    readonly checks: readonly DeltaCheckWarning[];
    readonly ruptureSeed: RuptureSeed;
    readonly compressedGaps: readonly CompressedGap[];
    readonly paused: boolean;
} | {
    readonly kind: 'fallback';
    readonly route: 'fallback';
    readonly text: string;
    readonly supports: readonly Support[];
    readonly fallbackReason: string;
    readonly intentCluster: string;
} | {
    readonly kind: 'unsupported';
    readonly code: 'route_not_implemented' | 'outside_record_scope';
    readonly message: string;
} | {
    readonly kind: 'failed';
    readonly code: string;
    readonly message: string;
    readonly ruptureSeed?: RuptureSeed;
    readonly committedOps?: readonly PramitiDeltaOp[];
} | {
    readonly kind: 'cancelled';
    readonly code: 'aborted';
    readonly message: string;
    readonly ruptureSeed?: RuptureSeed;
    readonly committedOps?: readonly PramitiDeltaOp[];
});
export interface ModelUsage {
    readonly inputTokens: number | null;
    readonly outputTokens: number | null;
}
export interface ModelGenerateRequest {
    readonly role: ModelSlotRole;
    readonly system: string;
    readonly input: Json;
    readonly outputSchema: JsonObject;
    readonly maxOutputTokens: number;
}
export interface ModelGenerateResult {
    readonly text: string;
    readonly model: string;
    readonly usage: ModelUsage;
}
export interface ModelPort {
    generate(request: ModelGenerateRequest, signal: AbortSignal): Promise<ModelGenerateResult>;
}
export interface MicroSkill {
    readonly ref: VersionedNodeRef;
    readonly body: string;
}
export type MicroSkillMap = {
    readonly [S in MicroSkillStage]: MicroSkill;
};
export interface TactPromptCatalog {
    readonly locale: 'ru' | 'en';
    readonly tacts: {
        readonly 'weigh-standing': {
            readonly system: string;
        };
        readonly 'survey-field': {
            readonly system: string;
        };
        readonly 'focus-search': {
            readonly system: string;
        };
        readonly 'deepen-links': {
            readonly select: string;
            readonly follow: string;
        };
        readonly 'judge-supports': {
            readonly system: string;
        };
        readonly 'discern-revision': {
            readonly system: string;
        };
        readonly 'concomitant-weave': {
            readonly system: string;
        };
        readonly 'draft-pramiti': {
            readonly system: string;
        };
        readonly 'adapt-uha': {
            readonly system: string;
        };
        readonly 'replace-pratinidhi': {
            readonly system: string;
        };
        readonly 'apply-badha': {
            readonly system: string;
        };
        readonly 'weigh-mandate': {
            readonly system: string;
        };
        readonly 'verify-wave': {
            readonly system: string;
        };
        readonly 'triage-rupture': {
            readonly system: string;
        };
        readonly 'weave-relay': {
            readonly system: string;
        };
        readonly 'triage-fat-node': {
            readonly system: string;
        };
        readonly 'introduce-middle': {
            readonly system: string;
        };
        readonly 'fallback-resolve': {
            readonly system: string;
        };
        readonly 'compose-return': {
            readonly system: string;
        };
    };
    readonly prasnas: {
        readonly route_locator: string;
        readonly route_survey: string;
        readonly route_assert: string;
        readonly route_weave: string;
        readonly route_fallback: string;
        readonly route_unsupported: string;
        readonly survey_ready: string;
        readonly survey_to_locator: string;
        readonly search_ready: string;
        readonly outside_record_scope: string;
        readonly need_more_reads: string;
        readonly reformulate_search: string;
        readonly ready_to_judge: string;
        readonly supports_judged: string;
        readonly need_absence_check: string;
        readonly concomitant_micro_delta: string;
        readonly extrude_rupture: string;
        readonly concomitant_clean: string;
        readonly draft_ready: string;
        readonly revision_vyavastha: string;
        readonly revision_uha: string;
        readonly revision_pratinidhi: string;
        readonly revision_badha: string;
        readonly revision_uha_ready: string;
        readonly revision_pratinidhi_ready: string;
        readonly revision_badha_ready: string;
        readonly mandate_cleared: string;
        readonly mandate_ceiling_hit: string;
        readonly volitive_ceiling_hit: string;
        readonly commit_delta: string;
        readonly revise_delta: string;
        readonly abort_delta: string;
        readonly pramiti_asserted: string;
        readonly triage_relay: string;
        readonly triage_fat_node: string;
        readonly triage_middle: string;
        readonly triage_substantive_gap: string;
        readonly triage_clean: string;
        readonly relay_need_locator: string;
        readonly relay_delta_ready: string;
        readonly fat_node_delta_ready: string;
        readonly fat_node_foreign_boundary: string;
        readonly middle_delta_ready: string;
        readonly middle_falsified: string;
        readonly saga_settled: string;
        readonly saga_paused: string;
        readonly fallback_resolved: string;
        readonly return_composed: string;
    };
    readonly labels: {
        readonly recordedPlan: string;
        readonly refutedRecord: string;
        readonly historicalRecord: string;
        readonly inRecord: string;
        readonly readBackward: string;
        readonly contradiction: string;
        readonly ceilingRecordOnly: string;
        readonly fallbackCeiling: string;
        readonly fallbackCluster: string;
        readonly assertedHeading: string;
        readonly secretaryCallsHeading: string;
        readonly assertCeiling: string;
        readonly wovenHeading: string;
        readonly sagaPausedHeading: string;
        readonly compressedGapsHeading: string;
        readonly ruptureExtrudedHeading: string;
        readonly weaveCeiling: string;
        readonly surveyHeading: string;
        readonly surveyCeiling: string;
        readonly returnLoopHeading: string;
    };
}
export type BilingualPromptCatalog = Readonly<Record<'ru' | 'en', TactPromptCatalog>>;
declare const graphPortBrand: unique symbol;
declare const overlayPortBrand: unique symbol;
export interface GraphPort {
    readonly [graphPortBrand]: 'GraphPort';
}
export interface OverlayGraphPort extends GraphPort {
    readonly [overlayPortBrand]: 'OverlayGraphPort';
}
export type PreparationError = Error & {
    readonly code: 'preparation_error';
    readonly issues: NonEmpty<string>;
};
export interface EngineOptions {
    readonly graph: GraphPort;
    readonly model: ModelPort;
    readonly skills?: Readonly<MicroSkillMap>;
    readonly prompts?: BilingualPromptCatalog;
    readonly consentConsumer?: ConsentConsumePort;
}
export interface OracleEngine {
    readonly routes: readonly Route[];
    run(request: RunRequest, control: RunControl): Promise<RunResult>;
}
export declare const ORACLE_ENGINE_API_VERSION: 1;
export declare const ORACLE_ENGINE_MICRO_SKILLS: Readonly<MicroSkillMap>;
export declare const TACT_PROMPT_CATALOG: BilingualPromptCatalog;
export declare function createGraphPort(raw: RawGraphTransport, options: {
    readonly rawDataVersion: 'v1';
}): GraphPort;
export declare function createOverlayGraphPort(base: GraphPort): OverlayGraphPort;
export declare function createOracleEngine(options: EngineOptions): OracleEngine;
export {};
