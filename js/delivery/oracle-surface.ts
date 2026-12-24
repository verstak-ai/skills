// Non-dictionary regex patterns and surface sanitizers for narrow mediator mode (#12973, #12983, #12984),
// kept outside js/delivery/words/ so word files remain pure function dictionaries (#6809).
// Opening a child or new case is a write-class move: the local heuristic routes such an
// inquiry to the record branch exactly when it wants an open room — one source, both
// patterns, so they cannot drift apart.
const OPEN_ROOM_INTENT_SOURCE = String.raw`(?:\b(?:open_room|parent_room)\b|\b(?:open|opening|create|creating|start|starting|attach|attaching)\b(?:[\s\S]{0,60}\b(?:child|new)\s+(?:case|room)\b|\s+(?:a\s+|the\s+)?(?:(?:new|child|sub|separate)\s+)*(?:case|room)\b))`;

export const ORACLE_PATTERNS = {
  clauseSplit:
    /(?:[.!?\n;]+|\s+[—–]\s+|,\s*(?:(?:but|yet|however|though)\b|(?=(?:please|ask|run|probe|verify|coordinate)\b)))/i,
  negated: /(?:\bno\b|\bnot\b)/i,
  alreadyDone: /(?:\balready\b|\breturned\s+(?:verdict|result|synthesis)\b)/i,
  directive:
    /(?:\b(?:please|ask|run|probe|check|coordinate|verify)\b|\b(?:must|need(?:s)?\s+to)\b)/i,
  needWitness: /(?:independent (?:witness|verifier)|cold (?:check|verifier))/i,
  needProbe:
    /(?:world probe|probe (?:the )?(?:world|code|carrier)|check (?:the )?(?:code|carrier|world))/i,
  needSeam: /(?:neighbor(?:ing)? (?:seam|role|holon|contour)|coordinate (?:the )?seam)/i,
  needOwner: /(?:owner(?:'s)? (?:choice|will|decision)|ask the owner)/i,
  returnedSynthesis:
    /(?:subagent|oracle-architect|verifier|witness)[\s\S]{0,100}(?:returned|reported|result|synthesis|verdict)/i,
  openAction: /(?:ask|run|need|must|before|launch|delegate)/i,
  settled:
    /(?:weave (?:is )?(?:complete|settled)|synthesis (?:is )?complete|reconciliation (?:is )?complete)/i,
  escalateSubagent:
    /(?:(?:cross[- ]cutting|multi[- ](?:domain|contour|holon))[\s\S]{0,100}(?:design|architect)|(?:design|architect)[\s\S]{0,100}(?:cross[- ]cutting|multi[- ](?:domain|contour|holon))|(?:full|two[- ]way)[\s\S]{0,100}(?:reconcil)[\s\S]{0,100}(?:graph|code|repo))/i,
  orient:
    /(?:\borient\b|\boverview\b|\barea map\b|\bwhat is in (?:the )?(?:area|holon)\b|\brole inbox\b)/i,
  impact:
    /(?:\bwho is affected\b|\bwhat breaks\b|\bimpact\b|\bblast radius\b|\bconsumers\b|\bintegration\b|\btrace\b)/i,
  design:
    /(?:\bdesign\b|\barchitect\b|\barchitecture\b|\bthink it through\b|\blifecycle\b|\bbackward[- ]chain)/i,
  reconcile:
    /(?:\breconcile\b|\breconciliation\b|\balign with reality\b|\bpay graph debts\b|\btidy the graph\b)/i,
  record: new RegExp(
    String.raw`(?:\brecord\b|\bpersist\b|\boverwrite\b|\bwrite to graph\b|\bsave to graph\b|\badd node\b|\bupdate node\b|\bpose question\b|\brecord risk\b|` +
      OPEN_ROOM_INTENT_SOURCE +
      ")",
    "i",
  ),
  mindWriteImperative:
    /(?:(?:^|[.!?;:|\n]\s*|,\s*)(?:remember\s+(?:that|this|my|user|to\b)|(?:record|persist|overwrite|save|add|update|edit|modify|change|delete|remove)\s+(?:in\s+mind|to\s+mind|from\s+mind|(?:the\s+|this\s+|my\s+|user(?:'s)?\s+)?(?:personal\s+)?(?:rule|preference|way|setting|record|memory|note)))\b)/i,
  collabMindWrite:
    /\b(?:open|create|write|reply|answer|ask|say|talk|join|leave|invite|withdraw|line|propose_close|close|settle|object|send)\b/i,
  realityQuery:
    /(?:\breality[- ](?:check|audit|rule|criteria)\b|\bfalsifier\b|\bslice:reality\b|\bhow to verify\b|\bcanonical carrier\b)/i,
  realityRuleWrite:
    /(?:\brecord (?:a |new )?reality rule\b|\bwrite (?:a |new )?reality (?:check|rule)\b|\bnew slice:reality\b)/i,
  conflict:
    /(?:\bcounter-?thesis\b|\bcontradict|\bforeign (?:area|holon|contour)\b|\bconflict with\b|\bbreaks? neighbor)/i,
  truncatedPage: /(?:…\s*\d+\s+more|\+\s*\d+\s+more|\b\d+\s+more matches\b)/i,
  hypothesisProvenance:
    /(?:\bhypothesis\b|\bunverified\b|\bnot yet checked\b|\bguess\b|\blooking up recorded grounds\b|\bdraft\b)/i,
  ownerProvenance:
    /(?:\b(?:owner|human|user)(?:'s)? (?:word|decision)\b|\b(?:human|user|owner) said\b|\bin session(?: chat)?\b|\bin channel\b|\bforwarded\b|\bstanding (?:rule|goal)\b|\brule\s*#\d+|\bgoal\s*#\d+|\bcase\s*(?:№|#)?\s*\d+)/i,
  observedProvenance:
    /(?:\bobserved\b|\bexecuted\b|\bran\s+|\bexit\s*0\b|\btests?\s+pass|\bhttp\s*200\b|\bwitnessed\b|\bcommand output\b|\blive run\b|\blog[:\s])/i,
  coldVerifiedProvenance: /(?:\bcold[-_ ]verifier\b|\bindependent verifier\b)[\s\S]*#\d+/i,
  wantRefs:
    /(?:\bwith (?:numbers|ids|refs)\b|\bshow (?:ids|refs|numbers)\b|\bcite (?:ids|numbers)\b)/i,
  hideRefs:
    /(?:\bwithout (?:numbers|ids|refs)\b|\bhide (?:ids|refs|numbers)\b|\bno (?:ids|numbers|refs)\b)/i,
  quotaRefusal:
    /(?:\b(?:http|status|code|error)\W{0,5}402\b|^\s*402\b|balance_out|usage_quota_exhausted|quota_exhausted|insufficient_balance|payment[\s_-]+required)/i,
  hasByokGuidance: /(?:\/me\/providers|\/me\/companion#byok)/i,
  zeroWriteModelFailure: /not done:\s*the model failed\b[\s\S]*;\s*nothing was written\.?/i,
  byokModelFailure:
    /(?:the model failed\s*\(\s*@[^/\s)]+\/|weekly\/monthly limit exhausted|external\s+(?:subscription|provider|key))/i,
  partialWriteFailure: /\bafter\s+\d+\s+write\(s\)/i,
  wantsOpenRoom: new RegExp(OPEN_ROOM_INTENT_SOURCE, "i"),
  ambientCaseRef:
    /(?:№\s*\d+|\b(?:(?:case|room)\s*(?:#|№|no\.?\s*)?(?:\d+|[0-9a-f]{8}-[0-9a-f-]{27})|assignment(?:\s+card)?)\b)/i,
} as const;

const RAW_MODE_TRIPLE_RE =
  /\s*[([](?:(?:kalpita|anumita|pratyakshita|pramanita|badhita)\s*[·/]\s*)?(?:vartamana|anagata|atita|vikalpa|nashta)\s*[·/]\s*(?:chanda|ic+h*a|adhimoksha|upeksha|virodha|visarjana)[)\]]/gi;

const RAW_ROLE_TAG_RE = /\s*[([](?:adhikarin|svatantra|pratibimba|agantuka)[)\]]/gi;

const PAREN_REFS_RE =
  /\s*\(\s*(?:(?:node|nodes|case|cases)\s+)?(?:(?:#|№)\s*\d+(?:\s*,?\s*v\d+)?[\s,;·/&-]*(?:and\s+)?)+(?:r\d+)?\s*\)/gi;

const INLINE_REF_TOKEN_RE = /(?<=^|[\s(["':,;—–-])(?:#\d+(?:\s+v\d+)?|№\s*\d+|\br\d+\b)/g;

/** Decide whether `#N` and `№N` references should appear on the human/caller surface (#12983, #12984). */
export function resolveShowRefs(
  rawShowRefs: unknown,
  realm: string | null | undefined,
  inquiryText: string,
): boolean {
  if (typeof rawShowRefs === "boolean") return rawShowRefs;
  if (ORACLE_PATTERNS.wantRefs.test(inquiryText)) return true;
  if (ORACLE_PATTERNS.hideRefs.test(inquiryText)) return false;
  const cleanRealm = (realm ?? "").trim().toLowerCase();
  if (cleanRealm === "mind" || cleanRealm.endsWith("/mind")) return false;
  return true;
}

/** Extract unique numeric case sequences (`№6459` -> `6459`) mentioned in text. */
export const extractCaseRefs = (text: string): number[] => [
  ...new Set(
    [...text.matchAll(/№\s*(\d+)/g)]
      .map((m) => Number(m[1]))
      .filter((n) => Number.isInteger(n) && n > 0),
  ),
];

/** Strip `#N`, `№N`, and `rN` surface identifiers when `show_refs=false` (#12983). */
export function stripSurfaceRefs(text: string): string {
  return text
    .replace(PAREN_REFS_RE, "")
    .replace(/\b(nodes?)\s+#\d+(?:\s+v\d+)?/gi, "$1")
    .replace(/\b(cases?)\s+(?:№|#)\s*\d+/gi, "$1")
    .replace(INLINE_REF_TOKEN_RE, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\(\s*\)/g, "")
    .trim();
}

/** Strip leaked bracketed wire mode triples and role codes from mediator prose (#12973). */
export function sanitizeMediatorProse(text: string, showRefs = true): string {
  const cleaned = text.replace(RAW_MODE_TRIPLE_RE, "").replace(RAW_ROLE_TAG_RE, "").trim();
  return showRefs ? cleaned : stripSurfaceRefs(cleaned);
}
