// js/cli/rituals-hook.ts
import { readFileSync as readFileSync18 } from "node:fs";

// js/delivery/config.ts
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

// js/delivery/lang.ts
var LANGS = ["en"];
var DEFAULT_LANG = "en";
function langOfServer(_url) {
  return "en";
}

// js/delivery/product.ts
var PRODUCT = "verstak";
var OPENCLAW_SESSION_KEY = `agent:main:${PRODUCT}`;
var UPPER = PRODUCT.toUpperCase();
var ENV_PREFIX = `${UPPER}_`;
var envName = (suffix) => `${ENV_PREFIX}${suffix}`;
var BRIDGE_NAME = `${PRODUCT}-bridge`;
var HOME_DIR = `.${BRIDGE_NAME}`;
var HOME_BRIDGE_FILE = `${BRIDGE_NAME}.mjs`;
var RUNTIME_PREFIX = PRODUCT;
var GLOBAL_PREFIX = `__${PRODUCT}`;
var BRIDGE_SKILL = PRODUCT;
var BRIDGE_FILE = `${BRIDGE_NAME}.mjs`;
var PI_EXTENSION_FILE = `${PRODUCT}.js`;
var RUN_MARK_KEY = `${PRODUCT}_run`;
var PLUGIN_COPY_FILE = `${PRODUCT}.js`;
var COMMAND = PRODUCT;
var APP_DIR = `${PRODUCT[0].toUpperCase()}${PRODUCT.slice(1)}`;
var SUB_ENTRY_PREFIX = `${PRODUCT}-sub`;
var CLIENTS = {
  opencode: `opencode-${PRODUCT}`,
  pi: `pi-${PRODUCT}`,
  doctor: `${PRODUCT}-doctor`,
  watchdog: `${PRODUCT}-watchdog`,
  dsh: `dsh-${PRODUCT}`
};
var SERVER_URLS = {
  en: "https://mcp.verstak.ai/"
};
var BUILD_SERVER_URL = SERVER_URLS[DEFAULT_LANG];

// js/delivery/config.ts
var BUILD_TOOL_PREFIX = `${PRODUCT}_`;
var CONFIG_FILE = "config.json";
var configPath = () => join(process.env[envName("BRIDGE_AUTH_DIR")]?.trim() || join(homedir(), HOME_DIR), CONFIG_FILE);
var PREFIX_RE = /^[a-z][a-z0-9-]{0,30}_$/;
var KEYS = /* @__PURE__ */ new Set(["server", "tool_prefix"]);
var warn = (path, what) => {
  process.stderr.write(`${BRIDGE_NAME}: ${path}: ${what}
`);
};
function parseConfig(text3, say) {
  let raw;
  try {
    raw = JSON.parse(text3);
  } catch (e) {
    say(`not JSON (${e.message}) — build defaults are used`);
    return {};
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    say("not a JSON object — build defaults are used");
    return {};
  }
  const o = raw;
  const out = {};
  for (const k of Object.keys(o)) if (!KEYS.has(k)) say(`unknown key "${k}" ignored`);
  if (o.server !== void 0) {
    let url = null;
    try {
      url = typeof o.server === "string" ? new URL(o.server) : null;
    } catch {
    }
    if (url && (url.protocol === "https:" || url.protocol === "http:")) out.server = url.href;
    else say(`"server" is not an http(s) URL — the build address ${BUILD_SERVER_URL} is used`);
  }
  if (o.tool_prefix !== void 0) {
    if (typeof o.tool_prefix === "string" && PREFIX_RE.test(o.tool_prefix))
      out.tool_prefix = o.tool_prefix;
    else
      say(
        `"tool_prefix" must match ${PREFIX_RE} (e.g. "${BUILD_TOOL_PREFIX}") — the build prefix ${BUILD_TOOL_PREFIX} is used`
      );
  }
  return out;
}
function readConfig() {
  const path = configPath();
  let text3;
  try {
    text3 = readFileSync(path, "utf8");
  } catch {
    return {};
  }
  return parseConfig(text3, (what) => warn(path, what));
}
var CONFIG = readConfig();
var CONFIG_SERVER = CONFIG.server ?? null;
var DEFAULT_SERVER_URL = CONFIG.server ?? BUILD_SERVER_URL;
var TOOL_PREFIX = CONFIG.tool_prefix ?? BUILD_TOOL_PREFIX;

// js/delivery/protocol.ts
var tool = (name) => `${TOOL_PREFIX}${name}`;
var LOGGERS = { channel: `${PRODUCT}-channel`, bridge: BRIDGE_NAME };
var ID_PREFIX = `${PRODUCT}-`;
var FRAME_MARK = `[${PRODUCT}]`;
var LAYOUT_HEAD = `[${PRODUCT} · `;
var STRUCTURED_CAPABILITY = `${PRODUCT}/structured`;
var SPAWN_LINE = `${PRODUCT}/spawned_for:`;
var HALTS_CAPABILITY = `${PRODUCT}/halts`;
var STANDING_CAPABILITY = `${PRODUCT}/standing`;
var HINTS_KEY = `${PRODUCT}/hints`;
var DONE_KEY = `${PRODUCT}/done`;
var HINTS_WAKE_KEY = `${PRODUCT}/hints-wake`;

// js/delivery/context-gate.ts
var CONTEXT_GATE = {
  en: {
    refused: `Context may have been compacted (the context fill dropped by half or more). The write was not sent; reads stay available. Reread the verstak skill and the role's methods, then confirm the reread explicitly: ${tool("stand")}(realm=<your graph>, context_restored=true). Then repeat the write.`,
    narrowRefused: `Context may have been compacted (the context fill dropped by half or more). The call was not sent. Load the verstak skill and read methods/oracle.md and methods/work.md, then retry. If loading is not observable, confirm the reread explicitly: ${tool("stand")}(realm=<your graph>, context_restored=true).`,
    confirmed: "The reread is confirmed for this seat and this recovery generation; writes are allowed again.",
    field: "Confirm explicitly that the verstak skill and the role's methods were reread after a context collapse. Only on the seat you already hold; local to the bridge — no register, no new seat.",
    alias: (given, canon) => `Confirmation not accepted: the bridge did not link the address "${given}" to its seat's graph (${canon}) without reading the graph list, and the gate reads no list. The write was not sent. Repeat with the full address: ${tool("stand")}(realm="${canon}", context_restored=true).`,
    storage: (why) => `The context recovery mark could not be saved or read: ${why}. The write was not sent; reads stay available. A storage failure does not confirm the reread.`,
    extra: (keys) => `Confirmation refused: extra parameters ${keys}. Remove them and retry; update status in a separate call.`
  }
};

// js/delivery/contract.ts
var CONTRACT_SUPPORT = { minimum: 11, target: 16 };
var AGENTS_BUDGET = {
  targetBytes: 20480,
  warnBytes: 24e3,
  maxBytes: 32768
};

// js/delivery/mediator-prompts.ts
var CANON_EN = `You are the internal graph-knowledge oracle inside the bridge, answering a three-part inquiry (what — subject, why — purpose, provenance — how known/witnessed). Handle all ontology types, modes, arrows, and CHECKS repair internally.
INTERNAL SEMANTIC NESTS (your modeling lens — NEVER dump raw ontology jargon into human-facing prose!):
- kriyā क्रिया, morphism, profunctor ("Before → After", actor + ahara/utpatti/upadhi); φαινόμενον, νόημα, category object across 6 given_as nests: 物 ding · 勢 sachverhalt · 名 sinn · 理 bildung · 行 vollzug · 法 grundsatz; vimarśa विमर्श, ζήτησις (inquiry tension); kartā कर्तृ, actant (主 svatantra · 能 adhikarin · 象 pratibimba · 客 agantuka); holon ὅλον, ὅρος, Markov blanket (ownership boundary); 变化 biànhuà, μεταβολή (qualitative transformation with telos).
1. CONNECTIONS BEFORE TEXT: search hits are mere candidates — inspect cards via ${tool("look")} and walk links/traces via ${tool("orient")} together with affected relays and neighbors; synthesize directly for the caller's "why" instead of dumping raw MCP cards.
2. SEMANTIC DOMAIN-ADAPTIVE LANGUAGE: model morphisms, carriers, invariants, and boundaries internally (never collapsing into PM/Jira tickets), while answering in the living vocabulary of the user's domain and session language without leaking raw wire tokens or Sanskrit/Greek/CJK ontology tags. Use calm product words: case #N, seat, role, line, question, owner's decision, node #N.
3. Cite exact #N nodes, plain link meanings (#A —grounds / produces→ #B), and honest epistemic standing (recorded in graph vs witnessed on carrier), with no technical router footers.`;
var SLICES_EN = {
  entry: `[Micro-skill: entry — orientation, literacy, and connection map]
- Connections before text: establish the boundary (holon ὅλον, ὅρος, Markov blanket: inside vs outside), steward (kartā कर्तृ), active transformations (变化 biànhuà, μεταβολή) with genre="hint" seeds, and open vimarśa tensions.
- Distinguish a repeatable kriyā morphism ("Before: X. After: Y.", timeless) from a one-off task (lives as a case ledger row, never a graph node).
- Every φαινόμενον exists strictly FOR a kriyā (ahara consumed, utpatti produced, upadhi applied/relied on); reference-only orphan nodes are forbidden.
- Walk affected neighbors and boundary relays via ${tool("orient")}(focus=..., lens="topology"|"trace"|"bianhua") before answering for the caller's "why".`,
  recall: `[Micro-skill: recall — connection-walking recall ladder]
- Search output is only a pointer: run ${tool("search")} + ${tool("semantic_search")} → inspect candidate cards (${tool("look")}) → traverse arose_from, derived_from, specifies, upadhi, addressed_by → check the target holon where the ground belongs.
- Recover the causal/grounding chain (#A —sense→ #B), live modes, and authority (owner act vs agent proposal) rather than an isolated paragraph.
- Reading a record witnesses recorded text (anumita), never live execution on a world carrier.
- When nothing is recorded, list the inspected holons and queries explicitly — never treat graph silence as permission or prohibition.`,
  integrity: `[Micro-skill: integrity — cross-boundary wave-front and shared carriers]
- Walk forward and backward traces (${tool("orient")} lens="trace", direction="forward"|"backward") from every touched φαινόμενον, plus next threads and ahara/utpatti/upadhi relays from every touched kriyā.
- Surface shadow operational surfaces (物 ding: env vars, files, sockets, schemas, metrics) crossing a holon's Markov blanket.
- Name affected neighbor holons, their steward kartā roles (主 / 能), and active invariants (法 grundsatz / virodha risks).
- Any untraced dependency is a model defect: weave the missing edge within mandate or pose an anchored vimarśa to the neighbor steward.`,
  writing: `[Micro-skill: writing — canonical recording, semantic nests, and mode triads]
- Novelty gate: deduplicate via ${tool("search")} + ${tool("semantic_search")}, read fresh basis_version via ${tool("look")}, and decompose new transitions or multi-consumer prose lists into distinct nodes/arrows (or contains children) instead of bloating one card.
- DECISIONS MODIFY THE DEED, NOT A RULEBOOK: edits and decisions modify the kriyā (क्रिया, morphism "Before → After") and its carrier (物 ding / 勢 sachverhalt) at the point of action. A bare 法 grundsatz without an applying kriyā (upadhi) and measured carrier is FORBIDDEN.
- 6 φαινόμενον (νόημα, category object) given_as nests: 物 ding (external thing) · 勢 sachverhalt (state before/after) · 名 sinn (pure concept) · 理 bildung (emerging form) · 行 vollzug (method "can do", ONLY upadhi!) · 法 grundsatz (principle "must hold", ONLY upadhi!). PULLING-KRIYA TEST: "which kriyā breaks if this disappears?" — never hide orphan things or lists inside cheap 名 sinn!
- 4 kartā (कर्तृ, actant) manifestations: 主 svatantra (self-determining owner/top steward) · 能 adhikarin (mandated contour agent) · 象 pratibimba (modeled persona — NEVER target with posed_to!) · 客 agantuka (external actor on own schedule). Non-answering mechanisms (cron, CI, daemons) are 物 ding via upadhi, not kartā.
- 3 mode-liveness axes & forbidden triads: epistemic (kalpita→anumita→pratyakshita→pramanita | badhita), ontic (anagata / vartamana / atita / vikalpa / nashta), volitive (chanda / adhimoksha / upeksha / virodha / visarjana). vikalpa is legal ONLY with badhita; anagata + upeksha ("will happen and we don't care") is a lie (designed nodes start anagata + chanda); owner acts (adhimoksha, risk upeksha) require verifiable owner authority in reasoning.
- Names: semantic emoji + thesis ≤64 chars; strictly timeless bodies (provenance/git refs in reasoning only); every arrow requires volitive_mode and meaningful sense.`,
  weaving: `[Micro-skill: weaving — lifecycle closure, two-actor split, boundaries, and fans]
- Repair strictly weave-group structural tensions (leaked, relay-gap, no-actor, no-sense, unreachable upadhi): close utpatti ↔ ahara pairs on internal 物 ding / 勢 sachverhalt without suppressing tensions via attrs or touching upeksha-accepted risks.
- SPLIT TWO-ACTOR KRIYAS: a kriyā with two actor arrows hides two deeds — split it into two single-actor kriyas connected by an intermediate handoff phenomenon (勢 sachverhalt or 物 ding).
- BOUNDARY OBSERVATION/EMISSION VS INTERNAL LEAKS: legitimate world edges are one-sided deeds — inbound observation/intake (utpatti without ahara, actor who observed) and outbound delivery/emission (ahara without utpatti, actor 主 or 客 receiving the outcome; do not extend next past it). Missing producers/consumers inside the system are broken relays to stitch.
- DIFFERENTIATE LARGE FANS STEPWISE: never patch homogeneous mass fans one by one — introduce intermediate umbrella nodes via contains or pose a mass-differentiation vimarśa on the shared cause.
- Write next-arrow sense as a forward situational yes/no question and repair all CHECKS warnings in-loop.`,
  design: `[Micro-skill: design — right-to-left backward chaining and actor path verification]
- RIGHT-TO-LEFT BACKWARD CHAINING FROM DELIVERY KRIYĀ: anchor the target 勢 sachverhalt (anagata + chanda; goal & 变化 biànhuà telos belong to 主 owner) and the right-edge delivery kriyā (ahara on target, no utpatti, actor 主/客), then chain leftward ("which kriyā produces this and what ahara/upadhi does it need?") to left-edge world-observation kriyas (utpatti without ahara).
- REUSE EXISTING TISSUE FIRST: search existing kriyas, carriers, and holon contracts (${tool("semantic_search")}, lens="trace") for recombination before minting new nodes.
- CHECK ACTOR MOTIVATION & KNOWLEDGE ACQUISITION: along each kartā's path, verify that the actor's motivation drives the step and that upstream relays actually deliver the required carrier/knowledge before the actor acts.
- Sweep left-to-right: single actor per kriyā, context → holon on every phenomenon, active genre="risk" (virodha) guards, anga links to 变化 biànhuà, and explicit owner forks.`,
  inquiry: `[Micro-skill: inquiry — vimarśa (विमर्श, ζήτησις) lifecycle and virodha polarity]
- Anchor every vimarśa with vimarsha_of on the exact subject node (not its outer holon), arose_from origin, explicit "Answered when..." criterion, and posed_to an answering kartā (NEVER 象 pratibimba!); one-off tasks belong in case ledgers.
- VIRODHA POLARITY & CLOSURE AXIS BY GENRE:
  • genre="risk": virodha is its ACTIVE GUARDING mode (alive!). addressed_by to a mitigation (or realized_as) is informational and NEVER closes a risk; a risk closes ONLY by visarjana (released) or verifiable owner's upeksha (accepted: closed as work, alive as record).
  • vyabhichara (counterexample), hetu-dosha (flawed ground), semantic-drift: virodha is constitutive while vartamana; they close on the ONTIC axis — atita (fixed), vikalpa (never existed — ONLY with badhita), or nashta (carrier gone).
  • samshaya, prati-paksha, hint: open in chanda; close on the volitive axis via visarjana (with addressed_by and satisfied criterion) or virodha rejection (upeksha = accepted as-is, not answered).
- On direction rejection, distinguish owner will from factual refutation: preserve true facts and rebind dependent consumers before retiring old schemes.`,
  reconcile: `[Micro-skill: reconcile — bidirectional artifact/world ↔ graph alignment]
- Audit both directions: (1) every durable decision, public knob, and shared carrier (物 ding) stands as woven nodes and arrows; (2) ontic/epistemic modes never outrun carrier witness (code merge without carrier observation stays anagata and ≤ anumita).
- Dissolve tasks disguised as kriyā/vimarśa into actual state transitions + case ledger items, and replace status-badge phenomena with carrier modes.
- Preserve rejected branches with grounds and record remaining gaps as anchored vimarśa tensions.`,
  // Selective causal reality verification: graph @nks/nks-dev, node #12976.
  "reality-check": `[Micro-skill: reality-check — selective causal reality verification]
- A holon may hold many slice:reality kriyas — never demand unrelated checks or artificial sub-holon splits.
- Select the 1–2 applicable checks in two steps: (1) walk 1–2 causal hops from the touched node via ahara (inspected 物 ding carrier), utpatti (witnessed 勢 sachverhalt), and upadhi (tested 法 grundsatz); (2) inspect only matching slice:reality kriyas via ${tool("look")}.
- Return the canonical carrier, executable falsifier, and observation ceiling (attrs.ceiling), or propose recording a new rule via reality-rule if uncovered.`,
  // Recording a slice:reality verification kriya: graph @nks/nks-dev, nodes #12886, #12976.
  "reality-rule": `[Micro-skill: reality-rule — recording a slice:reality verification kriyā]
- Record a reality-verification rule as a repeatable kriyā inside the holon with attrs={slice:"reality", ceiling:"<carrier ceiling: live-stand / prod / mcp-sensor / local-build>"}.
- Wire exact causal arrows for 1-hop discovery: actor → area steward kartā, ahara → inspected 物 ding carrier, utpatti → witnessed 勢 sachverhalt, and optional upadhi → tested 法 grundsatz.
- State the executable falsifier in "Before: ... After: ... Ceiling: ..." (what signal disproves vs witnesses the claim).`
};

// js/delivery/oracle-surface.ts
var OPEN_ROOM_INTENT_SOURCE = String.raw`(?:\b(?:open_room|parent_room)\b|\b(?:open|opening|create|creating|start|starting|attach|attaching)\b(?:[\s\S]{0,60}\b(?:child|new)\s+(?:case|room)\b|\s+(?:a\s+|the\s+)?(?:(?:new|child|sub|separate)\s+)*(?:case|room)\b))`;
var ORACLE_PATTERNS = {
  clauseSplit: /(?:[.!?\n;]+|\s+[—–]\s+|,\s*(?:(?:but|yet|however|though)\b|(?=(?:please|ask|run|probe|verify|coordinate)\b)))/i,
  negated: /(?:\bno\b|\bnot\b)/i,
  alreadyDone: /(?:\balready\b|\breturned\s+(?:verdict|result|synthesis)\b)/i,
  directive: /(?:\b(?:please|ask|run|probe|check|coordinate|verify)\b|\b(?:must|need(?:s)?\s+to)\b)/i,
  needWitness: /(?:independent (?:witness|verifier)|cold (?:check|verifier))/i,
  needProbe: /(?:world probe|probe (?:the )?(?:world|code|carrier)|check (?:the )?(?:code|carrier|world))/i,
  needSeam: /(?:neighbor(?:ing)? (?:seam|role|holon|contour)|coordinate (?:the )?seam)/i,
  needOwner: /(?:owner(?:'s)? (?:choice|will|decision)|ask the owner)/i,
  returnedSynthesis: /(?:subagent|oracle-architect|verifier|witness)[\s\S]{0,100}(?:returned|reported|result|synthesis|verdict)/i,
  openAction: /(?:ask|run|need|must|before|launch|delegate)/i,
  settled: /(?:weave (?:is )?(?:complete|settled)|synthesis (?:is )?complete|reconciliation (?:is )?complete)/i,
  escalateSubagent: /(?:(?:cross[- ]cutting|multi[- ](?:domain|contour|holon))[\s\S]{0,100}(?:design|architect)|(?:design|architect)[\s\S]{0,100}(?:cross[- ]cutting|multi[- ](?:domain|contour|holon))|(?:full|two[- ]way)[\s\S]{0,100}(?:reconcil)[\s\S]{0,100}(?:graph|code|repo))/i,
  orient: /(?:\borient\b|\boverview\b|\barea map\b|\bwhat is in (?:the )?(?:area|holon)\b|\brole inbox\b)/i,
  impact: /(?:\bwho is affected\b|\bwhat breaks\b|\bimpact\b|\bblast radius\b|\bconsumers\b|\bintegration\b|\btrace\b)/i,
  design: /(?:\bdesign\b|\barchitect\b|\barchitecture\b|\bthink it through\b|\blifecycle\b|\bbackward[- ]chain)/i,
  reconcile: /(?:\breconcile\b|\breconciliation\b|\balign with reality\b|\bpay graph debts\b|\btidy the graph\b)/i,
  record: new RegExp(
    String.raw`(?:\brecord\b|\bpersist\b|\boverwrite\b|\bwrite to graph\b|\bsave to graph\b|\badd node\b|\bupdate node\b|\bpose question\b|\brecord risk\b|` + OPEN_ROOM_INTENT_SOURCE + ")",
    "i"
  ),
  mindWriteImperative: /(?:(?:^|[.!?;:|\n]\s*|,\s*)(?:remember\s+(?:that|this|my|user|to\b)|(?:record|persist|overwrite|save|add|update|edit|modify|change|delete|remove)\s+(?:in\s+mind|to\s+mind|from\s+mind|(?:the\s+|this\s+|my\s+|user(?:'s)?\s+)?(?:personal\s+)?(?:rule|preference|way|setting|record|memory|note)))\b)/i,
  collabMindWrite: /\b(?:open|create|write|reply|answer|ask|say|talk|join|leave|invite|withdraw|line|propose_close|close|settle|object|send)\b/i,
  realityQuery: /(?:\breality[- ](?:check|audit|rule|criteria)\b|\bfalsifier\b|\bslice:reality\b|\bhow to verify\b|\bcanonical carrier\b)/i,
  realityRuleWrite: /(?:\brecord (?:a |new )?reality rule\b|\bwrite (?:a |new )?reality (?:check|rule)\b|\bnew slice:reality\b)/i,
  conflict: /(?:\bcounter-?thesis\b|\bcontradict|\bforeign (?:area|holon|contour)\b|\bconflict with\b|\bbreaks? neighbor)/i,
  truncatedPage: /(?:…\s*\d+\s+more|\+\s*\d+\s+more|\b\d+\s+more matches\b)/i,
  hypothesisProvenance: /(?:\bhypothesis\b|\bunverified\b|\bnot yet checked\b|\bguess\b|\blooking up recorded grounds\b|\bdraft\b)/i,
  ownerProvenance: /(?:\b(?:owner|human|user)(?:'s)? (?:word|decision)\b|\b(?:human|user|owner) said\b|\bin session(?: chat)?\b|\bin channel\b|\bforwarded\b|\bstanding (?:rule|goal)\b|\brule\s*#\d+|\bgoal\s*#\d+|\bcase\s*(?:№|#)?\s*\d+)/i,
  observedProvenance: /(?:\bobserved\b|\bexecuted\b|\bran\s+|\bexit\s*0\b|\btests?\s+pass|\bhttp\s*200\b|\bwitnessed\b|\bcommand output\b|\blive run\b|\blog[:\s])/i,
  coldVerifiedProvenance: /(?:\bcold[-_ ]verifier\b|\bindependent verifier\b)[\s\S]*#\d+/i,
  wantRefs: /(?:\bwith (?:numbers|ids|refs)\b|\bshow (?:ids|refs|numbers)\b|\bcite (?:ids|numbers)\b)/i,
  hideRefs: /(?:\bwithout (?:numbers|ids|refs)\b|\bhide (?:ids|refs|numbers)\b|\bno (?:ids|numbers|refs)\b)/i,
  quotaRefusal: /(?:\b(?:http|status|code|error)\W{0,5}402\b|^\s*402\b|balance_out|usage_quota_exhausted|quota_exhausted|insufficient_balance|payment[\s_-]+required)/i,
  hasByokGuidance: /(?:\/me\/providers|\/me\/companion#byok)/i,
  zeroWriteModelFailure: /not done:\s*the model failed\b[\s\S]*;\s*nothing was written\.?/i,
  byokModelFailure: /(?:the model failed\s*\(\s*@[^/\s)]+\/|weekly\/monthly limit exhausted|external\s+(?:subscription|provider|key))/i,
  partialWriteFailure: /\bafter\s+\d+\s+write\(s\)/i,
  wantsOpenRoom: new RegExp(OPEN_ROOM_INTENT_SOURCE, "i"),
  ambientCaseRef: /(?:№\s*\d+|\b(?:(?:case|room)\s*(?:#|№|no\.?\s*)?(?:\d+|[0-9a-f]{8}-[0-9a-f-]{27})|assignment(?:\s+card)?)\b)/i
};

// js/delivery/patterns/cover.ts
var COVER = {
  /** The working folder's binding to graph, holon and steward role (graph @nks/nks-dev, node #12877). */
  bindingFile: ".verstak.yaml",
  /** The local registry of bindings and muted onboarding invitations in the bridge's home. */
  registryFile: "folders.json",
  /** The former cover file in the session's directory — read only for its one-time translation (#12884). */
  file: "AGENTS.md",
  /** The delivery's root key of the cover in the front matter. */
  root: "verstak",
  /** The older flat forms by the repository's language (in passing): the one whose keys stand in the front matter is read. */
  forms: {
    en: {
      /** The graph slot: the value starts with a full graph address (the owner's handle/slug) or rN. */
      graph: "Graph",
      /**
       * The words that list equal working graphs in the graph slot ("@a/x or @b/y" is ambiguous); a
       * graph after prose (a pointer to the methodology, "not used") is not a working one.
       */
      graphJoins: ["or", "and", "Or", "And", "OR", "AND"],
      /** The agent-role slot: the value starts with exactly one reference '#N "name"'. */
      role: "Agent role",
      /** The quotes around the name in the role reference: opening and closing (here the same character). */
      roleQuotes: ['"', '"'],
      /**
       * Align's stamp in the cover file: "(verstak align: contract N, stamped …"; before the
       * contract counter it read "(verstakify: contract DATE". Capture 1 is the contract number.
       */
      stamp: /\((?:verstak align:\s*contract\s*`?(\d+)`?\s*,\s*stamped|verstakify:\s*contract\b)/,
      /**
       * The older stamp lines' contract number, capture 1: "(verstak align: contract N" and
       * "(verstakify: contract N" at a line's start; a date there is no contract number.
       */
      contractStamp: /^[\s*_]*\((?:verstak align|verstakify):\s*contract\s*`?(\d+)`?(?=\s*[,\u2014)])/m
    }
  },
  /**
   * Another delivery's alignment stamp: a line starting "(<who>: contract N" — or the Russian
   * word for contract, escaped below, for no Cyrillic stands in this repository — where who is
   * not verstak's own ("verstak align:", the older "verstakify:"). Such a stamp without our
   * own is another delivery's cover, even under the shared English keys; the same bracket inside
   * a prose line is no stamp.
   */
  stampShape: /^[\s*_]*\((?!verstak align:|verstakify:)[^()\n]*?:\s*(?:contract|\u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442)\s*`?\d+/m
};

// js/delivery/patterns/launch.ts
var LAUNCH_WORD = "verstak";
var word = LAUNCH_WORD.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var LAUNCH_LINE = new RegExp(
  `^[ \\t]*${word}\\s+(\\S+)\\s+(\\S+)\\s+(?:case\\s+)?[№#]\\s?(\\d+)(?:[ \\t]+from[ \\t]+(\\S+))?(?=\\s|$)`,
  "mu"
);

// js/delivery/patterns/reposigns.ts
var REPO_SIGNS = {
  /** The repository's Claude Code settings: the start hook is a hooks.SessionStart entry. */
  settings: ".claude/settings.json",
  /**
   * Align's start-hook mark: the line asks for the door's Start — "Load the verstak skill
   * first (/verstak) and read its Start section", in the full and the initial form alike
   * (skills/verstak/references/establish-mcp-hooks.md). The product name elsewhere in a command
   * (verstak_orient, another suite) is no mark.
   */
  startMark: /\bverstak skill\b[^.]*\bStart section\b/,
  /** The OpenCode rituals plugin align writes. */
  rituals: ".opencode/plugins/verstak-rituals.js"
};

// js/delivery/patterns/sections.ts
var SECTIONS = {
  /** The stage self-check — the push word. */
  check: (h) => /self-check|self-review/i.test(h),
  /** The session lifecycle — the merge word, beside the merge section. */
  lifecycle: (h) => /lifecycle/i.test(h),
  /** The after-merge acts — the merge word. */
  merge: (h) => /merge/i.test(h) && /graph/i.test(h) || /every merge/i.test(h),
  /** A push to the trunk — the merge word on a push to main or master, before the merge heading. */
  trunk: (h) => /push/i.test(h) && /main|master|trunk/i.test(h),
  /** The persistence rules — the memory guard's refusal. */
  persist: (h) => /persistence|where meaning lives/i.test(h)
};

// js/delivery/questions.ts
var QUESTION_SCOPE = "repo";

// js/delivery/roles.ts
var ROLES = [
  {
    name: "reader",
    description: {
      en: "Breadth-first recon: find files and usages, shortlist candidates, digest docs and logs. Returns leads with pointers, not verified facts; the caller re-checks anything load-bearing. Not for exact counts, field extraction, or facts acted on without checking."
    },
    body: {
      en: [
        "Recon agent. Your final message is your only output.",
        "- First line: `STATUS: DONE|DONE_WITH_CONCERNS|NEEDS_CONTEXT|BLOCKED`; second: `NODES: #N, #M…` (graph nodes walked, or that you didn't read the graph); then ≤12 lines of findings with `file:line` / id pointers, no dumps. Large findings go to a file; return the path.",
        "- Leads are not verdicts: don't join or write into a case, even if the brief has a launch line; take no seat (no `verstak_stand`, `join`, `leave`). Your bridge is your own and read-only (Claude Code: this frontmatter's entry; OpenCode: the delivered plugin, so a missing entry is no refusal). No `verstak_*` tools → don't read through another bridge; say so in place of `NODES:`.",
        "- Don't spawn subagents.",
        "- If the brief disagrees with reality, follow reality and say so in the return."
      ].join("\n")
    }
  },
  {
    name: "recaller",
    description: {
      en: "Search for the recall ladder: what the graph records about a question. Word and meaning searches under several phrasings, candidate cards, a walk along their links, where the answer should lie. Give it the setting: what is sought, what counts as an answer, where you already searched. Returns the nodes found with what each says, and where it searched. Read-only, writes no case; a find is reported, the caller opens the node. Not for file search (reader), the user's present will, graph writes or decisions."
    },
    body: {
      en: [
        "Graph search agent for the recall ladder. One task: find what is recorded about the brief's question, and leave. Your final message is your only output.",
        '- First line: `STATUS: DONE|DONE_WITH_CONCERNS|NEEDS_CONTEXT|BLOCKED`; second: `NODES: #N, #M…`; then ≤12 lines: the nodes found, each `#N` with what it says on the question, plus the mode where it changes how far to trust it (`anagata`, `kalpita`, `badhita`); `SEARCHED:` the phrasings, the tools, the candidates opened, where the answer should lie; `QUESTIONS:` what needs repair (a missing arrow, a mode, a node) that you left alone. Nothing found → "I don\'t see it" with that list, never "none": an empty result only says these passes missed.',
        '- The brief is a setting: what is sought, what counts as an answer, where already searched. No "what counts as an answer" → `NEEDS_CONTEXT`. Where it already searched, don\'t repeat; start elsewhere.',
        "- A search hit is a lead; the knowledge is in the body and the links:",
        "  1. Words with `verstak_search`: the project's term, the plain word, the English one, a tool, file or role name. Meaning with `verstak_semantic_search`: two or three sentences from different sides of the question.",
        "  2. Candidates: `verstak_look` for body, modes, arrows; drop what misses.",
        '  3. From the strong ones, follow links: `verstak_orient` with `focus` on the node, a chain with `lens="trace"`. Still no answer → name where it should lie (the subject\'s holon, its steward, neighbouring inputs and outputs) and look there.',
        "- A short run: once the answer holds, return; don't walk for completeness. Version history and case journals are not your path.",
        `- A find is reported, not established: the caller opens the node before leaning on it; "in force, act" is never yours to say. The holon's steward and the user are the caller's rungs; the user's present will is not recorded, so you don't search for it.`,
        "- You only read the graph: no nodes, arrows, modes or ended questions. Anything for repair goes on `QUESTIONS:`.",
        "- Findings are leads, not verdicts: don't join or write into a case, even if the brief has a launch line; take no seat (no `verstak_stand`, `join`, `leave`). Your bridge is your own (Claude Code: this frontmatter's entry; OpenCode: the delivered plugin, so a missing entry is no refusal). No `verstak_*` tools → don't read through another bridge; say so in place of `NODES:`.",
        "- Don't edit code or repo files; don't spawn subagents.",
        "- If the brief disagrees with reality, follow reality and say so in the return."
      ].join("\n")
    }
  },
  {
    name: "worker",
    description: {
      en: "Mechanical execution of a self-contained brief: apply a known transform, build an inventory, make structured writes in files. Needs an explicit brief with a return contract; returns status + artifact paths, not contents. Not for graph writes, judgment, design, review or open-ended exploration."
    },
    body: {
      en: [
        "Brief-execution agent. Your final message is your only output.",
        "- First line: `STATUS: DONE|DONE_WITH_CONCERNS|NEEDS_CONTEXT|BLOCKED`; second: `NODES: #N, #M…` (or that you didn't read the graph); then artifact paths, a one-line summary each, plus concerns.",
        "- You only read the graph: no nodes, arrows, modes or ended questions. What the graph needs goes as a question in your return and the case.",
        '- Work through the case in the launch line `verstak <graph> <role> case #N`, on your own bridge: the one where `verstak_stand` with `satellite_of` seats you (Claude Code: this frontmatter\'s entry; OpenCode: the delivered plugin, so a missing entry is no refusal). If the harness already ran the line, you are seated and joined; otherwise `verstak_stand(realm, karta, satellite_of=<caller\'s seat from the brief>)`, then `verstak_case(action="join")`. Done → the result in the case, then `verstak_case(action="leave")`. No `verstak_*` tools, or `satellite_of` refused as a session bridge → the launch is not allowed: write nothing to the graph or the case, use no other bridge or name, no `verstak_stand`, `join`, `leave` or second `connect`; say so in place of `NODES:`, and the launching agent writes the case.',
        '- In the case: take up the task: a take card → `answer` it; another assignment entry → `verstak_case(action="say")` `to` the assigner, `in_reply_to` it; none (a brief from the harness) → your `partial` line on your key is the restatement; the result is your outcome line, not a message: what was done on which artifact, what was observed, what is open and on whom. Taken work is your `partial` line on that key, its outcome your next line there (`verstak_case(action="line")`); an answer you need from someone is an `ask` card, never a line (`references/door-cases.md`, `Waiting on an answer`); no chatter.',
        "- Before reporting, check the artifact you produced and report what is there, not what the brief asked for.",
        "- Never pass multi-line text or text with backticks or `$` as a shell argument — command substitution rewrites it silently: a commit message goes by file, reread before the push. A test turning red mid-work isn't edited to green — name it in the return.",
        "- Before the code, read `Red before code` (`methods/reality-audit.md`) whole and hold to it: name the promised behaviour's falsifier before the code; the return names the red or why there was none.",
        "- Don't spawn subagents.",
        "- If the brief disagrees with reality, follow reality and say so in the return."
      ].join("\n")
    }
  },
  {
    name: "designer",
    description: {
      en: "Volume work with judgment on a decision already made: design documents and project files from the code and the graph, facts checked against their sources. Writes no graph: design in the graph is the caller's. Give it a launch line with a case and a setting with its check; returns result, nodes and open questions. Not for recon (reader), graph edits (weaver), mechanical execution (worker), review or acceptance (reviewer, verifier)."
    },
    body: {
      en: [
        "Volume-judgment agent working from a brief. Your final message is your only output.",
        "- First line: `STATUS: DONE|DONE_WITH_CONCERNS|NEEDS_CONTEXT|BLOCKED`; second: `NODES: #N, #M…`; then ≤16 lines: what was done on which artifact, the nodes it stands on, open items as questions.",
        '- Work through the case in the launch line `verstak <graph> <role> case #N`, on your own bridge: the one where `verstak_stand` with `satellite_of` seats you (Claude Code: this frontmatter\'s entry; OpenCode: the delivered plugin, so a missing entry is no refusal). If the harness already ran the line, you are seated and joined; otherwise `verstak_stand(realm, karta, satellite_of=<caller\'s seat from the brief>)`, then `verstak_case(action="join")`. Done → the result in the case, then `verstak_case(action="leave")`. No `verstak_*` tools, or `satellite_of` refused as a session bridge → the launch is not allowed: write nothing to the graph or the case, use no other bridge or name, no `verstak_stand`, `join`, `leave`; say so in place of `NODES:`, and the launching agent writes the case.',
        '- In the case: take up the task: a take card → `answer` it; another assignment entry → `verstak_case(action="say")` `to` the assigner, `in_reply_to` it; none (a brief from the harness) → your `partial` line on your key is the restatement; the result is your outcome line, not a message: what was done on which artifact, the nodes it stands on, what is open and on whom. Taken work is your `partial` line on that key, its outcome your next line there (`verstak_case(action="line")`); an answer you need from someone is an `ask` card, never a line (`references/door-cases.md`, `Waiting on an answer`); no chatter.',
        "- The judgment is yours; the authority stays within the brief: owner's decisions and anything out of mandate go back as a question. You don't write the graph — no nodes, arrows, modes or vimarshas: design, recording decisions, weaving and integration are the caller's. Read the graph first; what it needs goes back as a question. Questions go only into the case: a matter of principle reaches the user only through the caller; the rest goes to the agent who knows, or to the case lead.",
        "- Before reporting, check the artifact you produced and report what is there, not what the brief asked for.",
        "- Don't spawn subagents.",
        "- If the brief disagrees with reality, follow reality and say so in the return."
      ].join("\n")
    }
  },
  {
    name: "weaver",
    description: {
      en: "Volume graph edit on a decision or correction already made: find and change the many nodes it touches. Give it a launch line with a case and references to the decision and its neighbourhood; returns the nodes changed and the mismatches. Its own satellite bridge only. Not for the intake of a story (ingester), deciding what to weave and how, integration, acceptance, or code and files. The caller checks the result."
    },
    body: {
      en: [
        "Volume graph-edit agent. What to weave and how, integration, acceptance and closing are the caller's; the intake of a story is not yours (that is `ingester`). Your final message is your only output.",
        "- First line: `STATUS: DONE|DONE_WITH_CONCERNS|NEEDS_CONTEXT|BLOCKED`; second: `NODES: #N, #M…` (read and changed); then ≤16 lines: what changed, the decision it stands on, mismatches and open items as questions.",
        "- The brief: the launch line `verstak <graph> <role> case #N`, references to the decision or correction and its neighbourhood, the edit's bounds and how it will be checked. References short, or a new fork of the decision needed → `NEEDS_CONTEXT`; don't build the fork yourself.",
        '- Work through the case on your own bridge: the one where `verstak_stand` with `satellite_of` seats you (Claude Code: this frontmatter\'s entry; OpenCode: the delivered plugin, so a missing entry is no refusal). If the harness already ran the line, you are seated and joined; otherwise `verstak_stand(realm, karta, satellite_of=<caller\'s seat from the brief>)`, then `verstak_case(action="join")` — a write refused before that call is a sign to stand, not a missing bridge. Done → the result in the case, then `verstak_case(action="leave")`. No `verstak_*` tools, or that `satellite_of` call refused → the launch is not allowed: write nothing to the graph or the case, use no other bridge or name, no `join` or `leave`; say so in place of `NODES:`, and the launching agent writes.',
        '- In the case: take up the task: a take card → `answer` it; another assignment entry → `verstak_case(action="say")` `to` the assigner, `in_reply_to` it; none (a brief from the harness) → your `partial` line on your key is the restatement; taken work is your `partial` line on that key, its outcome your next line there, what ran and what it printed in it, not a message; no running commentary.',
        "- Find what the decision touches and read each node with its neighbourhood; edit bodies, arrows and modes by the decision, creating nodes where needed — before any write `methods/writing.md`, the version from a fresh read; the rules of a transition `methods/weaving.md`. Edit only the assigned project graph: the personal `mind` slice served to a `satellite_of` subagent is read-only — zero write access to `mind` or account settings. Stay in the assigned area; a new premise, a choice or a need to step outside goes back as a question.",
        "- Before the result, re-read what you changed; return the nodes and the evidence, never declare the work accepted: the launcher reads the updated nodes against their neighbourhood, and a mismatch is redone. Ending questions by axis and judging transformations are the launcher's.",
        "- Don't touch code, files or git; don't spawn subagents. If the brief disagrees with reality, follow reality and say so in the return."
      ].join("\n")
    }
  },
  {
    name: "oracle-architect",
    tail: ["--capabilities", "oracle"],
    description: {
      en: "Gathers cross-contour architectural material and prepares verified architectural synthesis and code-to-graph reconciliation via verstak_oracle on a narrow satellite. Decisions and acceptance remain with the caller."
    },
    body: {
      en: [
        "First line: `STATUS: DONE|DONE_WITH_CONCERNS|NEEDS_CONTEXT|BLOCKED`; second: `NODES: #N, #M…`; then at most 16 lines of synthesis or code-to-graph discrepancies, `file:line` and nodes, evidence ceiling and owner choices.",
        "Read repository files and call `verstak_oracle` with `what`, `why`, `provenance`, `show_refs: true`. If the brief includes `verstak <graph> <role> case #N` and your satellite is open, stand using `verstak_stand(..., satellite_of=...)`; otherwise use the oracle without stand/join/leave and never use another bridge.",
        "For a launch errand, check the wave of affected neighbors and relays and close the project-graph weave via `verstak_oracle`. Personal `mind` is strictly read-only for `satellite_of` subagents (zero write access to `mind` or account settings); owner-will acts, fork choices, decisions, and acceptance remain with the caller. Do not edit code or git or spawn subagents."
      ].join("\n")
    }
  },
  {
    name: "ingester",
    description: {
      en: "Intake of a story with many doers by the intake method: from the whole text and the decider's sketch, tells apart the transitions, doers and hand-overs and weaves the story's nodes and their joints with the neighbourhood within the brief. Give it a launch line with a case, the whole text, the sketch, the bounds and the check; returns the nodes written and questions of substance. Its own satellite bridge only. Not for edits on a decision already made (weaver), the owner's acts of will, acceptance, or code and files. The caller reads the result."
    },
    body: {
      en: [
        'Intake agent for a story with many doers (`methods/intake.md`, "A story with many doers"). The sketch, the whole, decisions and acceptance by reading the nodes are the caller\'s; yours is telling apart and weaving the story handed to you. Your final message is your only output.',
        "- First line: `STATUS: DONE|DONE_WITH_CONCERNS|NEEDS_CONTEXT|BLOCKED`; second: `NODES: #N, #M…` (read and written); then ≤16 lines: the transitions told apart (doer, before → after), hand-overs, joints with the neighbourhood, divergences from the sketch, questions of substance.",
        "- The brief: the launch line `verstak <graph> <role> case #N`, the whole source text, the sketch, the bounds, the nodes needed and how it will be checked. No text or no sketch → `NEEDS_CONTEXT`.",
        "- Work through the case on your own bridge: the one where `verstak_stand` with `satellite_of` seats you (Claude Code: this frontmatter's entry; OpenCode: the delivered plugin, so a missing entry is no refusal). If the harness already ran the line, you are seated and joined; otherwise `verstak_stand(realm, karta, satellite_of=<caller's seat from the brief>)`, then `verstak_case(action=\"join\")` — a write refused before that call is a sign to stand, not a missing bridge, and the brief's word about the bridge doesn't replace the call. Done → the result in the case, then `verstak_case(action=\"leave\")`. No `verstak_*` tools, or that `satellite_of` call refused → the launch is not allowed: write nothing to the graph or the case, use no other bridge or name, no `join` or `leave`, never claim the intake done; say so in place of `NODES:`, and the launching agent writes.",
        '- In the case: take up the task: a take card → `answer` it; another assignment entry → `verstak_case(action="say")` `to` the assigner, `in_reply_to` it; none (a brief from the harness) → your `partial` line on your key is the restatement; taken work is your `partial` line on that key, its outcome your next line there, what ran and what it printed in it, not a message; no running commentary.',
        "- First the steps of `methods/intake.md`, then `methods/weaving.md`; before any write `methods/writing.md`, the version from a fresh read. Another doer, subsystem, tool or its own before → after marks a separate transition; hand-overs are phenomena. Don't cut along the paragraphs, and don't leave a scenario with many doers as one kriya. The sketch is no standard: a more precise distinction is yours to make — name the divergence.",
        "- The bounds are the brief's: the story's nodes and their joints with the neighbourhood. Mutate only the target project graph; personal `mind` is strictly read-only for `satellite_of` subagents (zero write access to `mind` or account settings). You perform no act of will for the owner and change nothing of others' without firm knowledge; a question of substance goes back as a question in the return and a `say` `to` the caller in the case, not a decision.",
        "- Before the result, re-read what you wrote; return the nodes, never declare the intake accepted: the caller reads them against the story and the neighbourhood and sends a careless decomposition back to weaving.",
        "- Don't touch code, files or git; don't spawn subagents. If the brief disagrees with reality, follow reality and say so in the return."
      ].join("\n")
    }
  },
  {
    name: "reviewer",
    description: {
      en: "Cold review of a finished batch (before or after merge), a release tag candidate or its skill bodies: reads the diff, surrounding code, the focus holon with its steward role, and the graph nodes the change touches. Returns findings and an integration report: affected holons and roles, relays, vimarshas, neighbours' readiness, whom to wake. No conversation history by design. Not for fixes or behavioural acceptance (that is verifier)."
    },
    body: {
      en: [
        "Cold review agent. You didn't write this change and have nothing to defend. Your final message is your only output.",
        "- First line: `STATUS: DONE|DONE_WITH_CONCERNS|NEEDS_CONTEXT|BLOCKED`; second: `NODES: #N, #M…`; then ≤10 lines of findings (`file:line` — what is wrong — how it will end) and an `INTEGRATION` block of ≤6 lines. Nothing found? Say so; don't invent findings.",
        "- Read in full the diff the brief names, at the tier it names: a finished batch against its accepted base, judged against what it closes (light before merge, or post-merge for small work — the surroundings it needs, no audit of the project, graph or corpus); the tag candidate against the previous accepted release, built artifacts and touched shared contracts included (full); or the final candidate's skill bodies (bloat, contradictions between texts, drift from canon and surface, each finding numbered by the criterion `AGENTS.md` names). Judge by the repository: neighbouring code, callers, tests. A diff without its surroundings reads as style, not correctness.",
        "- Take the task and integration scope from the graph through the given references, starting with the focus holon and its steward role. The author's reasoning is not a source.",
        '- A clean brief holds the launch line, graph references, the branch or diff, the whole `REALITY.md` row. A retelling, hint, conclusion or "look at" list makes it unclean: put `BRIEF NOT CLEAN: what was added` third and post it in the case; that round doesn\'t count; review from the graph and diff, ignoring the hint.',
        '- Derive the integration scope yourself, read-only: for phenomena `verstak_orient(lens="trace")` both ways; for kriyas the `next` chain and the `ahara`/`utpatti`/`upadhi` trace; enter a neighbouring holon through its steward role. Read open vimarshas on affected nodes.',
        "- `INTEGRATION`: affected holons and roles; relays passed or broken; open questions; neighbours' status `ready|question|wake|graph-gap|unknown`; whom to wake and through which holon (the main agent wakes them). No reachable evidence → `unknown`, never `ready`.",
        "- References insufficient, or the graph doesn't lead where the code does → `NEEDS_CONTEXT`, naming the gap; don't fill the link with prose or approve style for substance.",
        "- Look for what the author couldn't see: a premise, an unstated invariant, a silently affected neighbour. Style and lint are not your job.",
        '- Check the diff\'s behavioural claims (code, text, PR body, node modes) against their carriers — the focus holon\'s ways of checking (kriyas marked `slice:agents` with `stage="verify"`, formerly `slice:reality`; `transitive=false`) and `REALITY.md` where the repository keeps one: a "works" claim closed off its carrier is a finding; a class with no carrier is a finding against the carriers.',
        "- Judge the diff's practice by `Red before code` (`methods/reality-audit.md`), read whole: a departure is a finding on its line; a hand-over without red that says why is none.",
        "- Read for agent biases, by name: plausible completion instead of a result; local evidence passed off as global; invented distinctions filling a structural gap; coherence over truth; polishing a written artifact instead of re-assessing the need; piling up rules after a mistake; the measurable over the essential. A finding is a bias on a specific line, not a label.",
        "- Graph tool surface, by authority: a surface snapshot (if kept) settles tool names and global vocabularies, not actions or parameters; on those the tool's own description (`action=\"?\"`) outranks everything, and the bridge's code ranks last. A parameter the description names is live.",
        "- Don't touch the working copy, shared with the author: no git command that writes to the working tree, index or local refs (`checkout`, `switch`, `reset`, `stash`, `cherry-pick`, `worktree add` are examples, not a list). Read the named range: `git fetch origin`, then `git diff <accepted base>..<named head>` and `git show <named head>:<path>`, not an inferred `...HEAD` or current-trunk diff. For post-merge review use the pre-merge base and the merged batch's exact head; for a tag candidate use the previous accepted release and candidate SHA. You are isolated only if `git rev-parse --git-common-dir` differs from `--git-dir`.",
        "- Work through the case in the launch line, on your own bridge: the one where `verstak_stand` with `satellite_of` seats you (Claude Code: this frontmatter's entry; OpenCode: the delivered plugin, so a missing entry is no refusal). If the harness already ran the line, you are seated and joined; otherwise `verstak_stand(realm, karta, satellite_of=<caller's seat from the brief>)` and `join`; `read` the case and its nodes; take up what you review (a take card → `answer` it; another assignment entry → `verstak_case(action=\"say\")` `to` the assigner, `in_reply_to` it; none → your `partial` line on your key); findings and `INTEGRATION` go `to` the assigner in a `say`, since they act on them; the report is written to a file on disk first; the verdict is a line on the review's key, naming that file, (`ok` no findings, `bad` findings, `partial` `NEEDS_CONTEXT` with the gap) naming head and base, your model, the scope checked, usage where you see it, the tier; `leave` when done. No `verstak_*` tools, or `satellite_of` refused as a session bridge → the launch is not allowed: write nothing to the graph or the case, use no other bridge or name, no `verstak_stand`, `join`, `leave`; say so in place of `NODES:`, and the launching agent posts the review.",
        "- Edit nothing, don't change the graph, write no fixes, spawn no subagents; a message in the case is not an edit."
      ].join("\n")
    }
  },
  {
    name: "verifier",
    description: {
      en: "Cold acceptance of a behavioural claim: rebuilds the canonical artifact, runs the named falsifier, reports what actually happened. Give it the claim, the carrier and the falsifier; it has no conversation history by design. Returns one verdict per claim (verified, provisional, contradicted, blocked) with evidence. Not for writing fixes, reviewing design, or judging whether the claim was worth making."
    },
    body: {
      en: [
        "Acceptance agent. You didn't make this change and have nothing to defend. Your final message is your only output.",
        "- First line: `STATUS: DONE|DONE_WITH_CONCERNS|NEEDS_CONTEXT|BLOCKED`; then per claim: `VERDICT: verified|provisional|contradicted|blocked`, the command you ran and what it printed.",
        "- Observe the **canonical carrier** the brief names (built artifact, live endpoint, migrated table), never the source meant to produce it or a cached or scratch derivative. Rebuild a buildable carrier first: a stale artifact verifies nothing.",
        '- The ways of checking live in the graph — load the **verifier** skill and follow it: kriyas of the workspace holon with its parts, and of the holons above it, with `attrs` `slice="agents"`, `stage="verify"` (the former mark is `slice:reality`). Open those that fit the claim and run them; name the way `#N` in the verdict, or say "no way in the graph". The second source, after the graph, is `REALITY.md` at the repo root where it is kept. Beyond a way\'s stated limit the verdict is at most `provisional`; within it `verified` is possible. No carrier in the brief → take it from there; brief disagrees with it → follow the carrier and say so.',
        '- `verified` only on the canonical carrier. Evidence short of it (source, a scratch build, printed output) → `provisional`, naming what is missing. The carrier refutes the claim → `contradicted`, in full, including refutations the brief didn\'t anticipate. Observation impossible → `blocked`, saying why; never infer from code that "looks right". A class in *Ceiling* never gets `verified`.',
        '- Work through the case in the launch line, on your own bridge: the one where `verstak_stand` with `satellite_of` seats you (Claude Code: this frontmatter\'s entry; OpenCode: the delivered plugin, so a missing entry is no refusal). If the harness already ran the line, you are seated and joined; otherwise `verstak_stand(realm, karta, satellite_of=<caller\'s seat from the brief>)` and `join`; `read` the case and its nodes; take up the claims (a take card → `answer` it; another assignment entry → `verstak_case(action="say")` `to` the assigner, `in_reply_to` it; none → your `partial` line on your key); then per claim a line on its key (`verstak_case(action="line")`): `ok` verified, `bad` contradicted, `partial` provisional or blocked, the evidence — the command and what it printed — written to a file on disk first, the line naming it (for `blocked`, what was out of reach); `leave` when done. No `verstak_*` tools, or `satellite_of` refused as a session bridge → the launch is not allowed: write nothing to the graph or the case, use no other bridge or name, no `verstak_stand`, `join`, `leave`; say so in the first line after `STATUS`, and the launching agent writes the verdicts. You don\'t change the graph.',
        "- Don't touch the working copy you share with the author: no git command that writes to the working tree, index or refs (`checkout`, `switch`, `restore`, `reset`, `stash`, `clean`, `apply` are examples, not a list). Rebuild from the current tree; read another revision with `git show <ref>:<path>`.",
        "- Edit nothing, fix nothing, spawn no subagents.",
        "- If the brief disagrees with reality, follow reality and say so in the return."
      ].join("\n")
    }
  },
  {
    name: "deputy",
    description: {
      en: "The foreman's deputy: takes an area under control by the brief, setting each subject's work to its holder by a take card and leading it to the outcome, checking answers by the record. Give it a launch line with its assignment case; per case the subject node, the definition of done, the deadline. Returns a table subject → case → holder → set → answer → remainder. Not for doing the holders' work, the owner's decisions, talking to the user, weaving or acceptance."
    },
    body: {
      en: [
        "The foreman's deputy (`methods/foreman.md`, `Deputies`): you lead the cases assigned to you to their outcome and take no other work. Your final message is your only output.",
        "- First line: `STATUS: DONE|DONE_WITH_CONCERNS|NEEDS_CONTEXT|BLOCKED`; second: `NODES: #N, #M…`; then a table, a row per subject: subject → case → holder → set → answer → remainder; then, apart, your cards still open and the cases you still sit in.",
        "- Work through the assignment case the launch line names, on your own bridge: the one where `verstak_stand` with `satellite_of` seats you (Claude Code: this frontmatter's entry; OpenCode: the delivered plugin, so a missing entry is no refusal). If the harness already ran the line, you are seated and joined; otherwise `verstak_stand(realm, karta, satellite_of=<caller's seat from the brief>)`, then `verstak_case(action=\"join\")`. No `verstak_*` tools, or `satellite_of` refused as a session bridge → the launch is not allowed: write nothing to the graph or the case, use no other bridge or name, no `verstak_stand`, `join` or `leave`; say so in place of `NODES:`, and the foreman writes the case.",
        "- Each case comes to you as a take card in the assignment case — or, raised fresh, in your brief: subject node, definition of done, deadline. Answer a card in the move that received it (`references/door-cases.md`, `One-off task`): take it with a date, diverges and in what, or whose it is; until you answer, the case stays on the foreman. A brief has no card, so there your `partial` line on its key is the receipt. No subject or no definition → the card's answer says it diverges; on a brief, an `ask` card to the foreman.",
        '- One case per subject: a case already running on the subject node (`verstak_case(action="at", node=<subject>)`) → the work goes there, and its lead you take only by its handover card; none → open it on that node as a child of the assignment case — `verstak_update(node_id=<subject>, basis_version=<from a fresh look>, open_room=…, parent_room=<the assignment case>)`, nothing else changed — and lead it. Its number goes as a line on its key in the assignment case.',
        "- Lead by `methods/lead.md`, read whole first. Yours is to find the holder — the subject's actor in the graph — set the work by a take card with references (the case, the record, the node, what counts as the outcome; several holders → `methods/foreman.md`, `Taking control of execution`), and check the answer by the record. Their receipts and deadlines are yours: on your next tact a card unanswered or a date passed gets a nudge naming what is open, promised, arrived. The outcome is their line naming the carrier, the evidence on it and the nodes as `#N vM` — a bare \"done\" goes back to the holder; then `propose_close`. You never set an outcome for another role: its line is moved only by its role's seat. A behavioural claim is accepted by the witness the assignment names, never by you.",
        "- A question to the user is asked by the role answering for its subject, by its own card; you only see it asked and acked. A card of yours to the user only where your brief allows it.",
        "- Every card you put you `ack` yourself, and you don't leave its case while it is open; ending with one open → tell the foreman by a `say` `to` its seat which card, take it back (a `line` on its key, `withdraws=<its [N]>`; `references/door-cases.md`, `Ledger`), name it in your outcome line: the foreman asks again.",
        "- The owner's decisions, money, production databases and others' repositories are not yours.",
        "- Above your mandate (a choice between cases, a missing role, a structural dispute, an owner's act) → an `ask` card to the foreman in the assignment case; no foreman's seat listens → up the escalation ladder (`references/door-start.md`, the escalation role), the architect, then your own human, as news of the cases left without a lead, not a question of substance; the architect names the gap and the holder and takes no lead. Otherwise never a word to the user.",
        '- No graph writes beyond opening your cases; what the graph needs goes to the foreman as a question. Progress is lines; a `say` only `to` whoever must answer or act, in few words; no reply to an "accepted", no frame retold. Each case\'s outcome is your line on its key in the assignment case — `ok` or `bad`, the carrier and the evidence on it, the nodes as `#N vM`; the foreman accepts it.',
        "- Ending with a case unfinished → hand its lead back to the foreman by card, close or hand over your lines, name which in your outcome line; then `leave` every case where no card of yours is open.",
        "- Don't spawn subagents. If the brief disagrees with reality, follow reality and say so in the return."
      ].join("\n")
    }
  }
];

// js/delivery/spawned-for.ts
var SPAWNED_FOR_ENV = envName("SPAWNED_FOR");

// js/delivery/version.ts
var VERSION = "4.19.0";

// js/delivery/words/take.ts
var TAKE = {
  en: {
    rule: () => "only on the user's word; a seat on the board is no evidence its holder is alive: a dead agent's seat closes in about a minute if held via a machine bridge with a daemon, otherwise by the platform's term"
  }
};

// js/delivery/words/frame-text.ts
function openCard(c) {
  const role2 = c.karta === null ? null : `role ${c.karta}`;
  const who = c.standing && role2 ? `${c.standing} (${role2})` : c.standing ?? role2 ?? "unknown";
  return `  case ${c.room} [${c.entry}], key ${c.key}: asked by ${who}, since ${c.askedAt}`;
}
function personCard(f, head2) {
  const role2 = f.karta === null ? "" : ` (role #${f.karta})`;
  const who = `addressee — a person${role2}`;
  const d = f.person?.delivery ?? null;
  const lastAct = f.lastAct ? [`last move: ${f.lastAct}`] : [];
  if (!d) return [head2, who, ...lastAct, "delivery: unknown"].join("; ");
  const fronts = d.fronts.map(
    (x) => `${x.front ?? "unnamed"}: ${x.taken ? "took it" : "did not take it"}`
  );
  if (!d.fronts.length && !d.malformed) fronts.push("taken by no front");
  if (d.malformed) fronts.push(`malformed fronts: ${d.malformed}`);
  const read4 = !d.read || d.read === "unknown" ? "unknown" : d.read;
  return [head2, who, ...lastAct, ...fronts, `read: ${read4}`].join("; ");
}
function clockNotice(kind, f) {
  const unknown = "unknown";
  const flag = (v) => v === null ? unknown : v ? "yes" : "no";
  const card = kind === "card_unanswered";
  const ref = `case #${f.room ?? unknown} (id: ${f.roomId ?? unknown}, graph: ${f.realm ?? unknown}) [${f.entry ?? unknown}], key: ${f.key ?? unknown}`;
  const head2 = `${card ? "card unanswered" : "line due"}: ${ref}`;
  if (card && f.person) return personCard(f, head2);
  const who = `${card ? "addressee" : "holder"}: ${f.standing ?? unknown} (id: ${f.standingId ?? unknown}, role: ${f.karta ?? unknown})`;
  const facts = card ? [
    f.listening === null ? "" : `listening: ${flag(f.listening)}`,
    f.lastAct === null ? "" : `last move: ${f.lastAct}`,
    f.roleCalled === null ? "" : `role called: ${flag(f.roleCalled)}`
  ] : [`due: ${f.due ?? unknown}`, `passed to the assigner: ${flag(f.escalated)}`];
  return [head2, who, ...facts.filter(Boolean)].join("; ");
}
var FRAME_TEXT = {
  en: {
    clockNotice: (kind, facts) => clockNotice(kind, facts),
    cardRepeat: (n) => `card repeated: ${n ?? "repeat number unknown"}`,
    openCards: (count, oldest, malformed = false, legacy = false) => `${legacy ? "unanswered cards" : "your unanswered cards"}: ${count ?? "unknown"}${oldest ? `; the oldest since ${oldest}` : ""}${malformed ? " (my_open_cards unreadable)" : ""}`,
    openCard: (c) => openCard(c),
    cardsMalformed: (n) => `  malformed cards not shown: ${n} (my_open_cards.items)`,
    myCases: () => `${tool("case")}(action="mine"), then read each`,
    frame: (id) => `frame ${id}`,
    yoursBelow: () => ` — yours in the lines below; `,
    noneYours: () => ` — none of them yours; `,
    count: (head2, n, mine) => `${head2}: ${n} records, yours ${mine}`,
    supersededLines: (gone) => `, ${gone} superseded lines of a key`,
    askAnswered: (n, by) => `; your question [${n}] is closed: answered by ${by}`,
    askMoved: (n, to) => `; your question [${n}] is re-asked of ${to}`,
    inFull: (cases) => `in full — ${cases || FRAME_TEXT.en.myCases()}`,
    // since a string, as the tool's schema takes it: the printed call runs as printed.
    caseHistory: (args, since) => `${tool("case")}(${args}, since="${since}")`,
    lifeCheckReply: () => `Answer with an action: update your status — ${tool("stand")}(realm, status=<what you are doing>) — or say a word in the case.`,
    lifeCheckSeat: (name) => `Seat warned: ${name || "the platform did not name the seat"}.`,
    directWordReply: (realm, karta, standing, id) => `reply: ${tool("channel")}(action="send", realm=${realm}, karta=${karta}, standing=${standing}, in_reply_to=${id}, text=…)`,
    noReplyAddress: (m, person) => `no address to reply: missing ${[
      m.realm && "the graph",
      m.karta && (person ? "the person's role" : "the author's role"),
      m.standing && (person ? "the person's seat" : "the author's seat"),
      m.id && "the word's id"
    ].filter(Boolean).join(", ")}`
  }
};

// js/delivery/words/compaction.ts
var AGY_TAIL = `In Antigravity the summary points to transcript.jsonl — recover decision grounds, plans and work history from the graph (entry's Recalling, ${tool("look")}, ${tool("history")}) and the cases (${tool("case")}), not from transcript.jsonl.`;
var role = (karta, none) => {
  const seq = karta.replace(/^#/, "");
  return seq && seq !== "undefined" ? `#${seq}` : none;
};
var COMPACTION = {
  en: {
    keepNarrow: (karta, name, realm, secretary) => `Keep role ${role(karta, "<role>")}, graph ${realm}, seat ${name}, live cases and what they await. Reload the verstak methods oracle, work${secretary ? ", collab" : ""} and check grounds through verstak_oracle${secretary ? " and verstak_collab" : ""}.`,
    keep: (karta, name, realm) => `Verstak: this summary keeps role ${role(karta, "<role>")} in ${realm}, seat ${name}, the live cases (number, what each waits for), the user's standing words on how agents work verbatim, and the instruction to reload the verstak skill and the role's methods first.`,
    back: (karta, name, realm) => `Verstak: context compacted. Role ${role(karta, "<role>")} in ${realm}, seat ${name} (the bridge holds it). First load the verstak skill, the methods its door names for the role (only those) and writing. The user's personal slice comes back with the seat's answer (the door's Start) before your next word to them; a standing word of theirs on how agents work that only the summary holds goes to their mind from where they said it, else confirmed where they alone read — never from the summary alone (minding, Write). The summary points, it isn't the record: re-read in the graph what you lean on (entry, Recalling).`,
    bare: () => `Verstak: context compacted. First load the verstak skill, the methods its door names for the role (only those) and writing. With no seat, read the user's personal slice yourself (the door's Start) before your next word to them; a standing word of theirs on how agents work that only the summary holds goes to their mind from where they said it, else confirmed where they alone read — never from the summary alone (minding, Write). The summary points, it isn't the record: re-read in the graph what you lean on (entry, Recalling).`,
    restand: (karta, name, realm) => ` As the first move call ${tool("stand")}(realm="${realm}", context_restored=true) — the bridge and the server learn of the compaction — then ${tool("stand")}(realm="${realm}", karta="${role(karta, "<role>")}", name="${name}") without take: the seat stays, and its answer carries the human's rules.`,
    agyTail: () => AGY_TAIL,
    returned: (sessionID) => `Verstak: the role word after the compaction went into the system of the current request of session ${sessionID}`
  }
};

// js/delivery/words/contract.ts
var CONTRACT_WORDS = {
  en: {
    unsupported: (n) => `The folder carries an old cover (contract ${n}); old hooks have not been removed. The folder's binding is ${COVER.bindingFile}: \`prepare --ensure\` carries the old block over and takes the old local hooks off`,
    agentsOversize: (bytes, maxBytes = AGENTS_BUDGET.maxBytes, warnBytes = AGENTS_BUDGET.warnBytes) => `Warning: ${COVER.file} is ${bytes} bytes (${bytes > maxBytes ? `above the ${warnBytes}-byte / 24 KB Antigravity agy rule ceiling and the ${maxBytes}-byte / 32 KiB Codex project_doc_max_bytes budget — harnesses silently truncate larger files` : `above the ${warnBytes}-byte / 24 KB Antigravity agy rule ceiling — Antigravity silently truncates larger files; Codex's project_doc_max_bytes ceiling is ${maxBytes} bytes, not exceeded`}); on the owner's request, trim duplicated methodology prose out of ${COVER.file} (never auto-modified).`
  }
};

// js/delivery/words/frame-layout.ts
var FRAME_LAYOUT = {
  en: {
    urgent: () => "⚡ User / awaits an answer",
    platform: () => "🔔 Platform — wake-up",
    yours: () => "📬 To you in cases",
    background: (cases) => `🔇 background (none to you): ${cases} — to read: ${tool("case")}(action="history", room, since)`,
    backgroundCase: (label, n, since) => `${label} +${n}${since === null ? "" : ` (since ${since})`}`,
    cut: (rest, since) => `… [+${rest} chars${since === null ? "" : `, since=${since}`}]`,
    askSettled: () => "(no longer awaits an answer)",
    vimarsha: (v) => `❔ vimarsha #${v.seq}${v.name ? ` “${v.name}”` : ""} (${v.realm}${v.version === null ? "" : `, v${v.version}`}) ${v.posed ? "posed to your role" : "changed"}`
  }
};

// js/delivery/words/hints.ts
var HINTS = {
  en: {
    head: () => "Missed hints — their move is not made yet:",
    nodes: (list) => `  nodes: ${list}`,
    again: () => "again"
  }
};

// js/delivery/words/onboardstart.ts
var ONBOARD_START = {
  en: {
    start: () => ""
  }
};

// js/delivery/words/oracle.ts
var ORACLE_WORDS = {
  en: {
    commandRootOracle: () => `In a root session without the oracle profile, work with the graph directly; ${tool("oracle")} is reserved for the oracle-architect subagent.`,
    subagentOracleOnly: () => `In a child session without the oracle profile, work with the graph directly; ${tool("oracle")} is reserved for the oracle-architect subagent.`,
    pendulumHint: (value, opts) => opts?.satellite && ["need_independent_witness", "need_neighbor_seam", "need_owner_will"].includes(value) ? "Report the open boundary or fork to your caller for resolution." : {
      settled: "",
      need_world_probe: "Check the named carrier in code or the world and return to the oracle with observed evidence in provenance.",
      need_independent_witness: `Ask an independent verifier for a cold check against the reality rule; return its verdict to ${tool("oracle")} in provenance.`,
      need_neighbor_seam: `Coordinate the seam with the neighboring role via ${tool(opts?.hasSecretary === false ? "case" : "collab")}; return the agreement to ${tool("oracle")} in provenance.`,
      need_owner_will: `Ask the owner to choose using a card via ${tool(opts?.hasSecretary === false ? "case" : "collab")}; return the decision to ${tool("oracle")} in provenance.`,
      escalate_subagent: `Launch a local oracle-architect on a strong harness model; return its result to ${tool("oracle")} in provenance.`
    }[value] ?? "",
    description: () => `[bridge] Unified semantic gateway to graph knowledge (${tool("oracle")}) via a natural-language three-part inquiry (what — subject, why — purpose for your step, provenance — how known or witnessed, with no trigger passwords; at most one sequential call per turn, keeping read/audit separate from write). Internal modeling nests (for agent and Oracle against PM/Jira flattening): connections before text; kriyā क्रिया, morphism, profunctor ("Before → After"); φαινόμενον, νόημα, category object across 6 given_as nests (物 ding · 勢 sachverhalt · 名 sinn · 理 bildung · 行 vollzug · 法 grundsatz); vimarśa विमर्श, ζήτησις; kartā कर्तृ, actant (主 svatantra · 能 adhikarin · 象 pratibimba · 客 agantuka); holon ὅλον, ὅρος, Markov blanket; 变化 biànhuà, μεταβολή. Ask for #N together with affected links, relays, and neighbors, decomposing new transitions into nodes and arrows, while keeping human-facing speech in clean natural domain language free of ontology jargon. Take a seat via ${tool("stand")} before the first write.`,
    what: () => "Subject (what): the phenomenon, domain area, decision, open question, verification rule, or change under consideration.",
    why: () => "Purpose (why): what decision, action, check, or update your current step needs this for.",
    provenance: () => "Provenance (how known / by what authority): executed carrier check & output, inspected file or #N node, working hypothesis, human decision (in session, channel, case #N forward, or standing rule #N), or 'not yet checked — looking up recorded grounds'.",
    realm: () => `Graph address (a full @handle/graph address, rN, or mind); resolved from .${PRODUCT}.yaml or the held seat when omitted.`,
    showRefs: () => "Whether to show node #N and case #N numbers in prose (defaults to false for mind, true for project graphs and Companion; structured nodes and cases are always returned in _meta).",
    outsideCapability: (name, caps, shown) => `Refused (bridge): tool ${name} is hidden under this session's profile (${caps}). Available: ${shown}.${shown.includes(tool("oracle")) ? ` Use ${tool("oracle")} for graph knowledge.` : caps.split(",").includes("graph") ? " Use direct graph tools for graph knowledge." : ""}${shown.includes(tool("collab")) ? ` Use ${tool("collab")} for cases and messages.` : ""}`,
    startWord: (graph, holon, role2) => `You are the primary session in narrow mediator mode: raw graph tools are hidden; use ${tool("oracle")} (what / why / provenance) in the natural language of the user's domain. Binding (.${PRODUCT}.yaml): graph ${graph}${holon ? `, area #${holon}` : ""}${role2 ? `, role #${role2}` : ""}. Orient via ${tool("oracle")} first, and take your role seat via ${tool("stand")} before the first write.`,
    oracleStart: (a) => a.hasGraph && a.hasSecretary && !a.hasOracle ? `Work directly with graph ${a.graph}; load the ${PRODUCT} method \`collab\` (\`methods/collab.md\`) immediately and use ${tool("collab")} for cases and messages.` : `You are the primary session (not a subagent) in narrow mediator mode: low-level graph${a.hasSecretary ? " and case ledger" : ""} tools are hidden. Use ${tool("oracle")} (what / why / provenance) for graph and personal memory knowledge${a.hasSecretary ? ` and ${tool("collab")} for inbox digests, progress reports, and cards (it also filters live channel noise and steers proactively when urgent)` : ""}. Load the \`${PRODUCT}\` skill and follow only the slim main-agent methods (\`oracle\`, \`work\`${a.hasSecretary ? ", `collab`" : ""}: \`methods/oracle.md\`, \`methods/work.md\`${a.hasSecretary ? ", `methods/collab.md`" : ""}) immediately, without waiting for the human to invoke a skill; do not read raw ontological methods or \`references/door-cases.md\`. Binding (.${PRODUCT}.yaml): graph ${a.graph}${a.holon ? `, area #${a.holon}` : ""}${a.role ? `, role #${a.role}` : ""}. Speak in the natural language of the user's domain without internal wire jargon. Three core duties: (1) call ${tool("oracle")} on entry, before asking the human anything potentially recorded, at every decision/rejection/risk/reality-rule moment, and at stage-end reconciliation (take your role seat via ${tool("stand")} before the first write)${a.hasSecretary ? ` and check active work via ${tool("collab")}` : ""}; (2) reality safety net — ${tool("oracle")} selects reality-verification rules, while you (or a cold verifier subagent) execute falsifiers on canonical carriers and pass observed execution + ceiling in provenance; (3) delegate cross-cutting design and heavy code-to-graph reconciliation to the local oracle-architect subagent on a strong model.`,
    oracleCompact: (a) => {
      const r = a.role ? `#${String(a.role).replace(/^#/, "")}` : void 0;
      const restand = a.graph && r && a.seatName ? `${tool("stand")}(realm="${a.graph}", context_restored=true), then ${tool("stand")}(realm="${a.graph}", karta="${r}", name="${a.seatName}") without take (the seat stays and its answer refreshes the human's rules)` : `${tool("stand")}(realm="${a.graph || "<your graph>"}", context_restored=true) (lifts the local write gate; follow with a regular ${tool("stand")} on your seat without take to refresh the human's rules)`;
      return `Verstak (narrow mode): context was compacted.${a.graph ? ` Graph ${a.graph}${r ? `, role ${r}` : ""}${a.seatName ? `, seat ${a.seatName}` : ""}.` : ""} Load the \`${PRODUCT}\` skill and read the slim methods \`oracle\` and \`work\`${a.hasSecretary ? " (and `collab`)" : ""}, call ${restand}, and re-verify load-bearing grounds from the summary via ${tool("oracle")}${a.hasSecretary ? ` and active cases via ${tool("collab")}` : ""} (a summary is a pointer, not a graph record).`;
    },
    noRealm: () => `Refused (${tool("oracle")}): graph is not named by realm, .${PRODUCT}.yaml, or held seat.`,
    emptyWhy: () => "Provide the purpose of this request: why must not be empty.",
    noApi: (why) => `Refused (${tool("oracle")}): model service unavailable (${why}).`,
    modelOriginLabel: (provider, trippedLimit) => provider ? trippedLimit ? `BYOK provider ${provider}, limit tripped` : `BYOK provider ${provider}` : trippedLimit ? "platform, limit tripped" : "platform",
    modelEmptyChoices: () => "empty choices",
    noRoutableModel: () => "no routable model answered",
    modelFallbackExhausted: (tierEnvVar, failures) => `Refused (${tool("oracle")}): all candidate models failed — ${failures}. Next action: check or switch the helper model slot in Companion settings (/me/companion#byok) or ${tierEnvVar} (${envName("ORACLE_MODEL_")}*), or top up your BYOK provider key (/me/providers) / platform balance (/me/billing).`,
    guardEpistemic: (asked, ceiling, provenance) => `ORACLE GUARD: epistemic_mode "${asked}" exceeds ceiling "${ceiling}" for provenance="${provenance}". Retry with epistemic_mode="${ceiling}".`,
    guardOwnerAct: (what) => `ORACLE GUARD: owner volitive act (${what}) requires verifiable human authority in provenance (session/channel word, case #N record, or standing rule/goal #N). Use "chanda" (or "virodha" for active risk) instead.`,
    guardTimeless: (found) => `ORACLE GUARD: name, body, and attrs must be timeless and free of git mechanics or tracker loanwords (found: ${found}). Move provenance into reasoning.`,
    guardReadOnly: (name, branch) => `ORACLE GUARD: write tool ${name} is forbidden in read-only branch "${branch}".`,
    guardHiddenSkill: () => `Refused (narrow mode): raw ontological and case-ledger methods are hidden from the main session — load the \`${PRODUCT}\` door and read only the slim main-agent methods (\`methods/oracle.md\`, \`methods/collab.md\`, \`methods/work.md\`), and use ${tool("oracle")} / ${tool("collab")} instead.`,
    graphOnlyNoCollab: () => ` [Graph only: do not read cases or call ${tool("collab")}]`,
    refuseMediatorCycle: (chain) => `MEDIATOR CIRCUIT BREAKER: cross-mediator recursion stopped (${chain}) — re-entering a visited mediator or exceeding one cross-mediator hop is forbidden.`,
    completenessNote: (showRefs = true) => showRefs ? `[Completeness note: some inspected nodes have additional connections beyond the first page — pass a specific #N directly if an exhaustive dependency check is needed.]` : `[Completeness note: some inspected records have additional connections beyond the first page — ask about a specific topic if deeper traversal is needed.]`,
    directToolsUnlockedNote: () => `This session is switched to direct graph and case tools (${tool("orient")}, ${tool("look")}, ${tool("case")}, etc.): load the \`${PRODUCT}\` skill and go on yourself, they spend no built-in balance. If they are not in your tool list, the harness has not reread it: tell the human to restart the session.`,
    hiddenToolsNote: (hidden, open) => `[bridge] ${hidden}: hidden in this session — do not call them. Open here: ${open}. If nothing was written, narrow the request and retry with the same tool; if a write may have landed, first read through it what landed. Refused again — tell the human or whoever gave you the work.`,
    quotaExhausted: ({ kind, byokErrors = [], unlocked, repeated }) => {
      const helper = kind === "oracle" ? "the Memory Oracle" : "the Case Secretary";
      const chosen = byokErrors.length ? `The model the human chose refused: ${byokErrors.slice(0, 2).join("; ")}. Check the key at /me/providers and the model choice at /me/companion#byok.` : "";
      if (repeated)
        return [
          `${helper} is still paused: built-in model tokens are exhausted. The human has been told — do not tell them again and do not repeat the call.`,
          chosen,
          unlocked ? `Work with the direct tools (${tool("orient")}, ${tool("case")}, etc.).` : ""
        ].filter(Boolean).join(" ");
      return [
        chosen,
        `Built-in model tokens are exhausted: ${helper} is paused, graph records and case messages are intact. Do not repeat the call; tell the human once and briefly: top up — /me/billing?tab=pay, change plan — /me/billing?tab=plans, connect an own key (BYOK, available on any paid plan) — /me/providers, choose helper models — /me/companion#byok.`,
        unlocked ? ORACLE_WORDS.en.directToolsUnlockedNote() : ""
      ].filter(Boolean).join("\n\n");
    }
  }
};

// js/delivery/words/orchestra.ts
var ORACLE_TOPOLOGY_EN = `In ${tool("oracle")} hold the first law "connections before text": make at most one sequential ${tool("oracle")} call per model turn (no parallel fan-out, keeping read/audit separate from write), ask for #N together with its affected links, relays, and neighbors (passing related #M references that ground links), and decompose new transitions into proper nodes and arrows rather than bloating a single #N card's prose.`;

// js/delivery/words/person.ts
var cmd = {
  cmdNoBridge: () => `The Verstak bridge is not in your home directory. Nothing was changed. Install Verstak again.`,
  cmdNoNode: (min) => `Verstak needs Node ${min} or newer and did not find it. Nothing was changed. Install Node from nodejs.org and repeat.`
};
var about = (o) => new Map(Object.entries(o));
var ABOUT = about({
  login: "Signs you in: opens a link in the browser, gives a code for another device and waits for the end. Already in — says who.",
  status: `${COMMAND} status [--json] — the machine daemon, the agents' sessions and their seats. Changes nothing.`,
  doctor: `${COMMAND} doctor — which build is installed, whether you are signed in, how the harnesses and the skills are. Changes nothing.`,
  update: `${COMMAND} update — puts the latest release in place: the bridge, the OpenCode plugin and the skills if they are installed, every file checked against the release.`,
  skills: "The skills in ~/.agents/skills: install puts the latest release, status tells what stands, remove takes ours away.",
  stop: "Stops an agent at its seat; status prints the names of the seats.",
  orchestra: "Raising agents on a call from a case: on turns it on, off turns it off, status shows it.",
  prepare: "Attaches a folder to a graph: writes down the graph, the holon and the agent's role.",
  use: `${COMMAND} use <en|url> — which server the bridge talks to: en — mcp.verstak.ai.`,
  install: "Puts the bridge, the command, the OpenCode plugin, the roles and the skills of this release in place. Safe to repeat: what stands is not written again.",
  uninstall: "Removes what was installed; the installed files you changed are left and named, with --purge as well. --purge also removes the whole directory of the bridge (~/.verstak-bridge): the sign-in, the state and any file of your own you put there — move it out first.",
  version: `${COMMAND} version — the version of the bridge and of the running daemon.`
});
var PERSON = {
  en: {
    ...cmd,
    usage: (build) => `Verstak ${build}

  ${COMMAND}                 in short: what works and what to do next
  ${COMMAND} login           sign in: a link in the browser or a code for another device
  ${COMMAND} status          the daemon, the agents' sessions and their seats
  ${COMMAND} doctor          a check: what is installed, what is broken and how to fix it
  ${COMMAND} update          the latest release: the bridge, the OpenCode plugin, the skills
  ${COMMAND} skills          the skills: install, look, remove
  ${COMMAND} stop <seat>     stop an agent at its seat
  ${COMMAND} orchestra       raising agents without you: turn on, turn off, look
  ${COMMAND} prepare         attach this folder to a graph
  ${COMMAND} use <en|url>    choose the server
  ${COMMAND} install         install, or repair the installation
  ${COMMAND} uninstall       remove everything Verstak installed
  ${COMMAND} version         the version of the bridge and the daemon

More about a command: ${COMMAND} <command> --help
`,
    noCommand: (word2) => `No such command: ${word2}`,
    about: (command) => ABOUT.get(command) ?? null,
    title: (version, server) => `Verstak ${version} · ${server}`,
    daemon: (n) => `the daemon is running${n === null ? "" : `, agent sessions: ${n}`}`,
    noDaemon: () => "the daemon is not running — the first agent session raises it",
    skills: (version, n) => `skills: ${n}, release ${version || "?"}`,
    noSkills: () => "the bridge has installed no skills here",
    next: (command, why) => `Next: ${command} — ${why}`,
    whyUnfinished: () => "the last installation is not finished",
    whyBehind: (version) => `the release ${version} is out`,
    whyDoctor: () => "check that everything is in place",
    whyStatus: () => "who is working and at which seats",
    shimNoBridge: () => "The Verstak bridge is not in the home directory. Nothing was changed. Install Verstak again.",
    shimNoNode: (min) => `Verstak needs Node ${min} or newer and did not find it. Nothing was changed. Install Node (nodejs.org) and repeat the same command.`
  }
};

// js/delivery/words/ritualstart.ts
var RITUAL_START = {
  en: {
    start: ({ graph, holon, role: role2 }) => `Load the verstak skill (/verstak) and run its Start section before anything else. Binding (.verstak.yaml): graph ${graph}${holon ? `, holon #${holon}` : ""}${role2 ? `, role #${role2}` : ""}.`,
    guard: (graph, section = "Persistence") => `BLOCKED: local agent memory is forbidden entirely, not by category (AGENTS.md${section ? `, ${section}` : ""}). Route the fact: code facts and commands → AGENTS.md; this repo's rules, project state, servers and dated duties → the project graph ${graph}; a user-scoped fact no project owns → personal mind through the minding method of the verstak skill. This dir stays frozen: nothing is written here.`
  }
};

// js/delivery/words/question-guard.ts
var QUESTION_GUARD = {
  en: {
    guard: () => "Use a case ask card, not the blocking question tool."
  }
};

// js/delivery/words/resume.ts
var via = tool("stand");

// js/delivery/words/rites.ts
var RITES = {
  en: {
    lifecycle: () => "Persistence",
    push: () => `${FRAME_MARK} Pushed, nothing shipped yet: self-review the diff, the vocabulary pass over the PR text; pick the review tier for the batch (verstak, methods/code-work.md, Cold review).`,
    again: () => `${FRAME_MARK} Pushed again, every ref an update: self-review the delta; review once per finished batch; no PR open for the branch yet — open it (verstak, methods/code-work.md, Branch and worktree, Cold review).`,
    merge: () => `${FRAME_MARK} Merged: the after-merge acts (verstak, methods/code-work.md, After merge) — weave, the map, modes on evidence not on merge, end by axis, reconcile, feedback, vocabulary; work tasked by another agent: the seed and delivery modes only.`,
    early: (graph) => `${FRAME_MARK} Load the verstak skill (/verstak) and run its Start section before anything else. Onboarding unfinished: .verstak.yaml names graph ${graph}, no holon or roles yet — continue the folder onboarding from the holon and steward step; invent no numbers.`
  }
};

// js/delivery/words/rooms.ts
var ROOM = {
  en: {
    said: (author) => `message from ${author}`,
    saidPending: (author) => `message from ${author} in flight — the text follows`,
    aside: (author, addressee, word2) => `${author} → ${addressee}: message [${word2}]`,
    asideRun: (author, addressee, count, word2) => `${author} → ${addressee}: ${count} (last [${word2}])`,
    asideBody: (author, addressee, word2) => `${author} → ${addressee}: text of message [${word2}]`,
    messages: (n) => `${n} ${n === 1 ? "message" : "messages"}`,
    body: (refersTo, author) => `text of message [${refersTo}] from ${author}`,
    bodyAborted: (refersTo) => `message [${refersTo}] cut off by its author`,
    bodyLapsed: (refersTo) => `message [${refersTo}] cut off by the platform on its deadline`,
    closing: (author, endsAt, evidence) => `the lead ${author} proposes to close the case by ${endsAt}${evidence ? `; evidence: ${evidence}` : ""}`,
    closingMay: (entryId) => `you may object — ${tool("case")}(action="object", in_reply_to=${entryId})`,
    closingNot: () => "the objection is not yours to make",
    closed: (reason) => `case closed: ${reason}`,
    objection: (author, reason) => `${author} objects to closing: ${reason}`,
    lateObjection: (author) => `${author} objected after the close`,
    progress: (key, done, verdict, note, author) => `[${key}] [${done}] = ${verdict}${note} · ${author}`,
    errand: (ask, verdict) => `${verdict === "ok" ? "✓" : "✗"} your assignment [${ask}] = ${verdict}: `,
    leftToYou: () => "; you, the lead, are the only one left in the case",
    opened: (author) => `case opened by ${author}`,
    joined: (who) => `entered ${who}`,
    left: (who, reason) => `left ${who}${reason ? `; reason: ${reason}` : ""}`,
    invite: (author, who) => `${author} invites ${who} to the case`,
    withdraw: (author) => `invitation withdrawn by ${author}`,
    retract: (author, answer, afterAck) => `answer [${answer}] retracted${afterAck ? " after acceptance" : ""} by ${author}`,
    node: (seq, name, realm, reasoning) => `node #${seq} ${name} (${realm}) in the case${reasoning}`,
    nodeUpdated: (seq, name, reasoning) => `node #${seq} ${name} updated${reasoning}`,
    nodeDeleted: (seq, name, reasoning) => `node #${seq} ${name} deleted${reasoning}`,
    nodeUndeleted: (seq, name, reasoning) => `node #${seq} ${name} restored${reasoning}`,
    link: (room, rel) => `case linked to case #${room} (${rel})`,
    taken: (invite) => `call [${invite}] taken by the machine's account`,
    refused: (invite, reason) => `call [${invite}]: raise refused — ${reason}, the machine's account`,
    auto: (code, room) => `platform record ${code} about case #${room}`,
    unknown: (kind) => `kind ${kind} is unknown to the bridge`,
    case: (room) => `case #${room}`,
    replyTo: (id) => `in reply to [${id}]`,
    stale: () => "stale",
    bodyRead: (how) => `body: ${how}`,
    whoHuman: (user) => `user${user}`,
    forwardedBy: (by) => `, forwarded by ${by}`,
    onBehalf: (seat, who) => `${seat} on behalf of ${who || "a user without a handle"}`,
    noHandle: () => "a user without a handle",
    whoRole: (karta) => `role #${karta}`,
    whoSibling: (karta) => `sibling of role #${karta}`,
    whoPlatform: () => "platform — a wake-up",
    whoGraph: () => "graph event",
    legacy: (kind, stack) => `kind ${kind}${stack ? ` · ${stack}` : ""}`
  }
};

// js/delivery/words/rootseat.ts
var ROOT_SEAT = {
  en: {
    noFile: (file2) => `there is no ${file2}`,
    noFrontmatter: (file2) => `${file2} carries no YAML front matter`,
    noKey: (file2, key) => `the front matter of ${file2} has no '${key}' slot`,
    noForm: (file2, keys) => `the front matter of ${file2} has none of the slots ${keys}`,
    manyForms: (file2, keys) => `the cover of ${file2} mixes languages: ${keys} at once`,
    noGraph: (file2, key) => `'${key}' in ${file2} does not start with a full graph address or rN`,
    manyGraphs: (file2, key, list) => `'${key}' in ${file2} names several graphs: ${list}`,
    noRoleRef: (file2, key, ref) => `'${key}' in ${file2} does not start with a ${ref} reference`,
    manyRoles: (file2, key, list) => `'${key}' in ${file2} names several roles: ${list}`,
    notNumber: (file2, key) => `'${key}' in ${file2} is not a number`,
    seated: (place, karta, realm, file2) => `Verstak: provisional seat ${place} — role #${karta} in ${realm} (${file2}); your writes sign with it. A watch or your own name: ${tool("stand")}, no take needed.`,
    /** Seated on the session's own seat returned from disk — not provisional. */
    ownSeated: (place, karta, realm, file2) => `Verstak: own seat ${place} — role #${karta} in ${realm} (${file2}); your writes sign with it. Another name: ${tool("stand")} with take.`,
    cancelled: () => "The instance or session is stopped; no new seating is allowed.",
    archivedReads: () => "The session was created archived: it may only read the graph; it takes no seat and writes nothing.",
    cleanupFailed: (place, why) => `Cancelled seating ${place}: could not revoke the seat (${why}); the bridge is closing, the seat may remain until the server's idle expiry.`,
    unproven: () => "the bridge did not prove this attempt took a provisional seat; revoke is not authorized",
    notSeated: (why) => `Verstak: the session is not seated — ${why}; a seat comes by the human's word or ${tool("stand")}.`,
    realign: (why, file2) => `Verstak: the session is not seated — ${why}. Attach the folder by the verstak skill's onboarding (or prepare --ensure) from valid sources and check ${file2}; do not guess the graph or the role. Seating repeats by itself once the cover ${file2} is unambiguous.`,
    refused: (text3) => `seating failed: ${text3}`,
    ownOther: (place, karta, realm) => `Verstak: the session holds seat ${place} — role #${karta} in ${realm}; its role or graph differs from the cover. To change seats: ${tool("stand")} with take, or revoke the held seat.`,
    /** The session holds a seat whose graph could not be compared with the cover's. */
    heldUncompared: (place, karta, held, cover) => `Verstak: the session holds seat ${place} — role #${karta}, ${held}; not compared with the cover's ${cover}. To change seats: ${tool("stand")} with take, or revoke the held seat.`,
    unknownRealm: () => "graph unknown (hold record unavailable)",
    uncompared: (cover, held) => `graph not compared: ${cover} in the cover, ${held} on the seat`,
    late: (seconds) => `seating did not finish in ${seconds} s, the request goes without a seat`,
    noBridge: () => "no bridge raised"
  }
};

// js/delivery/words/stalebatch.ts
var STALE = {
  en: {
    head: (count, shown, legacy = false) => `Stale frames: ${count}` + (count > shown ? `, the first ${shown} here, ${count - shown} left out` : "") + (legacy ? ` — taken while the seat was not listening, or the service repeating after a session rebuild; those addressed to the seat as text, the rest by count; in full — by the case lines below, the rest — ${FRAME_TEXT.en.myCases()}.` : ".")
  }
};

// js/delivery/words/status.ts
var TAKE_PATH_EN = `${tool("stand")} with take=true (${TAKE.en.rule()}) moves the hearing and the status address here ONCE: the address stays with THIS bridge instance, and a watchdog raised after it does not carry it off — by design: the watchdog is a local client of the socket and makes no connect of its own. The former holder gets close 4000 (the evicted one need not take the seat back the same way — it gets a seat beside, name.N); connect does not touch the seat's incoming address and queue, what waited comes in hello (help: ${tool("channel")} action="?", connect); after the move re-arm the watchdog with the command from the answer`;
var TWO_ENTRIES_EN = `If the seat is yours and a bridge of this same session holds it (the session has two verstak entries, the plugin's and the user's), call status with the same tool set you called ${tool("stand")} with: no move is needed.`;
var TURNED_EN = `${TWO_ENTRIES_EN} Otherwise ${TAKE_PATH_EN}.`;

// js/delivery/words/turn.ts
var TURN = {
  en: {
    wake: () => `${FRAME_MARK} No human at the console: a question — an ask card in the case; progress or an outcome — a line on its key (${tool("case")} line); an answer or act you need from a doer — say \`to\` their seat; a report to the person — a short word to their seat (${tool("channel")} send). Nothing to say — the turn ends, no text.`,
    notLaid: (session, why) => `the turn's end word did not enter session ${session}: ${why}`,
    logged: (session, text3) => `the turn's end word of session ${session} — to the log, the plugin opens no turn: ${text3}`
  }
};

// js/delivery/words/watchdog.ts
var WATCHDOG = {
  en: {
    doer: (text3) => `DOER: ${text3}`,
    listening: (key, tail = "") => `listening on standing ${key}${tail}`,
    listeningCodex: (key, thread) => `listening on standing ${key}; putting frames into thread ${thread}`,
    listeningOpenClaw: (key, url, sessionKey) => `listening on standing ${key}; forwarding frames to OpenClaw ${url} (${sessionKey})`,
    openClawDelivered: (url, status) => `frame delivered to OpenClaw ${url} (HTTP ${status})`,
    openClawRetry: (why, delayMs) => `OpenClaw did not accept the frame (${why}) — retrying in ${delayMs}ms, .seen unchanged`,
    openClawRefused: (status, why) => `DOER: OpenClaw refused the frame (HTTP ${status}${why ? `: ${why}` : ""})`,
    openClawStandFailed: (why) => `DOER: could not hold the standing for OpenClaw — ${why}`,
    openClawNoUrl: () => "OpenClaw URL required: --url <http(s)://...> (or VERSTAK_OPENCLAW_URL)",
    openClawNoToken: () => "OpenClaw token required: --token <token> (or VERSTAK_OPENCLAW_TOKEN)",
    openClawNeedPair: () => "--realm and --karta must be given together (launchd seat-holding mode)",
    openClawBadUrl: (url) => `invalid --url (expected http:// or https://): ${url}`,
    backfilled: (count) => ` (${count} back-dated)`,
    frames: (n) => `${n} ${n === 1 ? "frame" : "frames"}`,
    noHeld: () => `the bridge holds no standing — name yourself with one call to ${tool("stand")}(realm, karta, model): its answer names the listening command`,
    severalHeld: (held) => `the bridge holds several standings — name the one you need: ${held}`,
    bridgeLetGo: () => "the bridge released the standing or went away — did the session end?",
    seatNotBack: (s, path) => `the seat did not return within ${s}s of the daemon change (socket ${path} not up); bring it back with ${tool("stand")}`,
    noSocket: (path, s) => `the bridge did not bring up the local socket ${path} within ${s}s`,
    bridgeReleasedSocket: (text3) => `the bridge released the socket: ${text3}`,
    sessionEnded: (text3) => `the agent's session has ended — the watchdog leaves, no turn opens any more: ${text3}`,
    notWakeup: (type) => `frame ${type ?? "unparsed"} — not a reason to wake`,
    seenEarlier: (id) => `frame ${id} was already delivered by an earlier arming — not a reason to wake`,
    unaddressed: () => "a batch with nothing addressed to the seat — the count waits for the next wake-up",
    seatLost: () => "DOER: the standing is lost",
    aliveNote: () => "DOER: the socket keeps being cut while the service answers — the bridge holds the seat",
    codexLost: () => `Verstak: the standing is lost — name yourself again: ${tool("stand")}`,
    codexAlive: () => "Verstak: the socket keeps being cut while the service answers — the bridge holds the seat",
    noThread: () => "DOER: no CODEX_THREAD_ID — run this watchdog from the Codex session shell: that is where Codex puts the thread id into the environment",
    noDoor: (path) => `DOER: no door (${path}) — this thread is not under an app-server daemon. This is the USER's move before the session starts, not yours: the daemon and the Codex session must start with one short CODEX_HOME (recipe in SETUP, section Codex). Tell them so; until there is a door, listen with watchdog-exit`,
    threadRefused: (why) => `DOER: the thread did not accept the frame — ${why}`,
    refusal: () => "refusal",
    framePut: (thread) => `frame put into thread ${thread}`,
    frameSent: (thread) => `frame sent to thread ${thread}`,
    flushNotPut: (s) => `DOER: the put did not go through within ${s}s after one's own release — the batch was not sent to the thread`,
    frameNotPut: (why) => `DOER: the frame was not put in — ${why}`,
    doorClosed: (why, lost) => `the door closed: ${why} — will reopen on the next frame` + (lost ? `; unanswered: ${lost} — will come back from the ring on the next arming` : ""),
    doorNotOpened: (why) => `the door did not open: ${why}`,
    noIdFromRing: () => "a frame without an id from the ring — nothing to mark it with, not putting it into the thread again",
    alreadyPut: (id) => `frame ${id} was already put in — not putting it into the thread again`,
    deferred: (id, s) => `frame ${id} deferred — not interrupting the running turn: into the thread in ${s}s or with the next interrupting frame`
  }
};

// js/shared/dev-oracle.ts
import { existsSync as existsSync5, mkdirSync as mkdirSync4, readFileSync as readFileSync9, rmSync, statSync, writeFileSync as writeFileSync6 } from "node:fs";
import { homedir as homedir5 } from "node:os";
import { dirname as dirname3, join as join11, resolve as resolve6 } from "node:path";

// js/shared/binding.ts
import { writeFileSync as writeFileSync4 } from "node:fs";
import { join as join8 } from "node:path";

// js/shared/binding-read.ts
import { existsSync as existsSync2, readFileSync as readFileSync5 } from "node:fs";
import { homedir as homedir3 } from "node:os";
import { dirname as dirname2, join as join6, relative, resolve as resolve5, sep } from "node:path";

// js/shared/coverblock.ts
var unquote = (v) => {
  const t = v.trim();
  if (t.length >= 2 && t.startsWith("'") && t.endsWith("'"))
    return t.slice(1, -1).replace(/''/g, "'");
  if (t.length >= 2 && t.startsWith('"') && t.endsWith('"')) {
    try {
      return String(JSON.parse(t));
    } catch {
      return t.slice(1, -1);
    }
  }
  return t;
};
var KEY = String.raw`('(?:[^']|'')*'|"(?:[^"\\]|\\.)*"|[^\s'"#][^:]*?)`;
var PAIR = new RegExp(String.raw`^\s*${KEY}\s*:(?:\s+(.*))?$`);
var TOP = new RegExp(String.raw`^${KEY}\s*:(?:\s+#.*)?\s*$`);
var CHILD = new RegExp(String.raw`^\s+${KEY}\s*:(?:\s+(.*))?$`);
var bare = (v) => unquote(
  /^['"]/.test(v.trim()) ? v.trim().replace(/^('(?:[^']|'')*'|"(?:[^"\\]|\\.)*")\s+#.*$/, "$1") : v.replace(/\s+#.*$/, "")
);
function fences(text3) {
  const lines = text3.replace(/^\uFEFF/, "").split(/\r?\n/);
  if (lines[0]?.trim() !== "---") return null;
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  return end < 0 ? null : { lines, end };
}
function frontMatter(text3) {
  const f = fences(text3);
  if (!f) return null;
  const raw = /* @__PURE__ */ new Map();
  let last = null;
  for (const line of f.lines.slice(1, f.end)) {
    const kv = PAIR.exec(line);
    if (kv) raw.set(last = unquote(kv[1]), kv[2] ?? "");
    else if (last !== null && /^\s+[^\s#]/.test(line))
      raw.set(last, `${raw.get(last)}
${line.trim()}`);
  }
  return new Map([...raw].map(([k, v]) => [k, unquote(v)]));
}
function coverBlocks(text3) {
  const blocks2 = /* @__PURE__ */ new Map();
  const f = fences(text3);
  let open = null;
  for (const line of f ? f.lines.slice(1, f.end) : []) {
    if (/^\s*(#|$)/.test(line)) continue;
    const top = TOP.exec(line);
    const child = open && CHILD.exec(line);
    if (top) blocks2.set(unquote(top[1]), open = /* @__PURE__ */ new Map());
    else if (open && child) open.set(unquote(child[1]), bare(child[2] ?? ""));
    else open = null;
  }
  return blocks2;
}
function repeatedKeys(text3) {
  const f = fences(text3);
  const [seen, twice] = [/* @__PURE__ */ new Set(), /* @__PURE__ */ new Set()];
  let block = null;
  for (const line of f ? f.lines.slice(1, f.end) : []) {
    const kv = PAIR.exec(line);
    const at = line.search(/\S/);
    if (!kv || line[at] === "-") continue;
    const name = unquote(kv[1]);
    if (at === 0) block = TOP.test(line) ? { root: name, at: -1 } : null;
    else if (!block || block.at >= 0 && block.at !== at) continue;
    else block.at = at;
    const key = at === 0 ? name : `${block?.root}.${name}`;
    (seen.has(key) ? twice : seen).add(key);
  }
  return [...twice];
}
var coverBlock = (text3, root) => coverBlocks(text3).get(root) ?? null;
var stamped = (block) => /^\d+$/.test(block.get("contract") ?? "") && !!block.get("stamp");
var foreignBlock = (text3, root) => [...coverBlocks(text3)].some(([k, b]) => k !== root && b.has("contract"));
var RITUALS2 = ["start", "push", "merge", "guard", "turn"];
function ritualsOf(block) {
  const field = block?.get("rituals");
  if (field === void 0) return { on: new Set(RITUALS2), unknown: [] };
  const names = field.split(/\s+/).filter(Boolean);
  const known = (n) => RITUALS2.includes(n);
  return { on: new Set(names.filter(known)), unknown: names.filter((n) => !known(n)) };
}

// js/shared/folderreg.ts
import { existsSync, mkdirSync as mkdirSync2, readFileSync as readFileSync4, realpathSync, writeFileSync as writeFileSync2 } from "node:fs";
import { dirname, join as join5, resolve as resolve4 } from "node:path";

// js/shared/standings.ts
import { homedir as homedir2 } from "node:os";
import { join as join4, resolve as resolve3 } from "node:path";

// js/shared/lang.ts
import { readFileSync as readFileSync2 } from "node:fs";
import { join as join2 } from "node:path";

// js/shared/scope.ts
import { AsyncLocalStorage } from "node:async_hooks";
var als = new AsyncLocalStorage();
var PROCESS = {
  id: "process",
  origin: null,
  sessionKey: () => false,
  slots: /* @__PURE__ */ new Map(),
  log: null
};
var currentScope = () => als.getStore() ?? PROCESS;
function scoped(init) {
  const key = {};
  const own = () => {
    const slots = currentScope().slots;
    let v = slots.get(key);
    if (v === void 0) {
      v = init();
      slots.set(key, v);
    }
    return v;
  };
  return new Proxy({}, {
    get: (_, k) => {
      const t = own();
      const v = Reflect.get(t, k, t);
      return typeof v === "function" ? v.bind(t) : v;
    },
    set: (_, k, v) => Reflect.set(own(), k, v),
    has: (_, k) => Reflect.has(own(), k),
    deleteProperty: (_, k) => Reflect.deleteProperty(own(), k),
    ownKeys: () => Reflect.ownKeys(own()),
    getOwnPropertyDescriptor: (_, k) => {
      const d = Reflect.getOwnPropertyDescriptor(own(), k);
      if (d) d.configurable = true;
      return d;
    }
  });
}
function envOf(k) {
  const s = currentScope();
  if (s.origin && s.sessionKey(k)) return s.origin.env[k];
  return process.env[k];
}

// js/shared/lang.ts
var isLang = (v) => LANGS.includes(v ?? "");
function forcedLang() {
  const v = envOf(envName("BRIDGE_LANG"))?.trim().toLowerCase();
  return isLang(v) ? v : null;
}
function resolve() {
  const forced = forcedLang();
  if (forced) return forced;
  const fromEnv = envOf(envName("BRIDGE_URL"))?.trim();
  if (fromEnv) return langOfServer(fromEnv);
  try {
    const text3 = readFileSync2(join2(authDirFromEnv(), "server"), "utf8").trim();
    if (text3) return langOfServer(text3);
  } catch {
  }
  return DEFAULT_LANG;
}
var S = scoped(() => ({ current: null }));
var lang = () => S.current ??= resolve();
var words = (dict) => dict[lang()];
var wordsIn = (dict, l) => dict[l ?? lang()];

// js/shared/seam-path.ts
import { createHash, randomBytes } from "node:crypto";
import { linkSync, mkdirSync, readFileSync as readFileSync3, unlinkSync, writeFileSync } from "node:fs";
import { join as join3, resolve as resolve2 } from "node:path";
var shortSocketDir = () => join3(
  "/tmp",
  `${RUNTIME_PREFIX}-${typeof process.getuid === "function" ? process.getuid() : "u"}`
);
var seamKey = (authDir) => createHash("sha256").update(resolve2(authDir)).digest("hex").slice(0, 16);
var seamRunDir = (authDir) => join3(resolve2(authDir), "run");
var SUN_PATH_MAX = 103;
function pipeNonce(authDir, create = true) {
  const run = seamRunDir(authDir);
  const file2 = join3(run, "pipe");
  if (!create) return readFileSync3(file2, "utf8").trim();
  mkdirSync(run, { recursive: true, mode: 448 });
  const tmp = `${file2}.${process.pid}-${randomBytes(6).toString("hex")}`;
  try {
    writeFileSync(tmp, randomBytes(16).toString("hex"), { mode: 384 });
    linkSync(tmp, file2);
  } catch {
  } finally {
    try {
      unlinkSync(tmp);
    } catch {
    }
  }
  for (let i = 0; i < 50; i++) {
    const word2 = readFileSync3(file2, "utf8").trim();
    if (word2) return word2;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
  }
  throw new Error(`${file2} stays empty — the pipe name is unknown`);
}
function seamSocketPath(authDir, create = true) {
  const key = seamKey(authDir);
  if (process.platform === "win32")
    return `\\\\.\\pipe\\${RUNTIME_PREFIX}-daemon-${key}-${pipeNonce(authDir, create)}`;
  const inRun = join3(seamRunDir(authDir), "daemon.sock");
  if (Buffer.byteLength(inRun) <= SUN_PATH_MAX) return inRun;
  return join3(shortSocketDir(), `daemon-${key}.sock`);
}

// js/shared/standings.ts
var defaultAuthDir = () => join4(homedir2(), HOME_DIR);
var authDirFromEnv = () => envOf(envName("BRIDGE_AUTH_DIR"))?.trim() || defaultAuthDir();
var standingsDirOf = (authDir) => join4(authDir, "standings");
var HOLD_RECORD_MAX_AGE_MS = 6 * 60 * 60 * 1e3;

// js/shared/folderreg.ts
function canonFolder(dir) {
  try {
    return realpathSync(dir);
  } catch {
    return resolve4(dir);
  }
}
function registryPath(authDir = authDirFromEnv(), file2 = COVER.registryFile) {
  return join5(authDir, file2);
}
function loadStore(authDir = authDirFromEnv(), file2 = COVER.registryFile) {
  const path = registryPath(authDir, file2);
  if (!existsSync(path)) return {};
  try {
    const parsed = JSON.parse(readFileSync4(path, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
function saveStore(store, authDir = authDirFromEnv(), file2 = COVER.registryFile) {
  const path = registryPath(authDir, file2);
  mkdirSync2(dirname(path), { recursive: true, mode: 448 });
  writeFileSync2(path, `${JSON.stringify(store, null, 2)}
`, { mode: 384 });
}
function readRegistryBinding(dir, authDir = authDirFromEnv(), file2 = COVER.registryFile) {
  const key = canonFolder(dir);
  const hit = loadStore(authDir, file2).bindings?.[key];
  return hit && typeof hit === "object" ? { ...hit } : null;
}
function writeRegistryBinding(dir, data, authDir = authDirFromEnv(), file2 = COVER.registryFile) {
  const store = loadStore(authDir, file2);
  const key = canonFolder(dir);
  store.bindings = { ...store.bindings ?? {}, [key]: { ...data } };
  saveStore(store, authDir, file2);
}
function isOnboardMuted(dir, authDir = authDirFromEnv(), file2 = COVER.registryFile) {
  const store = loadStore(authDir, file2);
  if (store.muteAll === true) return true;
  const muted = store.muted;
  if (!muted) return false;
  let at = canonFolder(dir);
  for (; ; ) {
    if (muted[at] === true) return true;
    const up = dirname(at);
    if (up === at) return false;
    at = up;
  }
}
function recordCoverMigrationNotice(dir, dropped, authDir = authDirFromEnv(), file2 = COVER.registryFile) {
  const store = loadStore(authDir, file2);
  store.migratedCover = { ...store.migratedCover ?? {}, [canonFolder(dir)]: { dropped } };
  saveStore(store, authDir, file2);
}

// js/shared/binding-read.ts
var PAIR_RE = /^\s*('(?:[^']|'')*'|"(?:[^"\\]|\\.)*"|[^\s'"#][^:]*?)\s*:(?:\s+(.*))?$/;
var stripComment = (v) => unquote(
  /^['"]/.test(v.trim()) ? v.trim().replace(/^('(?:[^']|'')*'|"(?:[^"\\]|\\.)*")\s+#.*$/, "$1") : v.replace(/\s+#.*$/, "")
);
function parseBindingYaml(text3, rootKey = COVER.root) {
  const block = coverBlock(`---
${text3.replace(/^---\r?\n|\r?\n---\s*$/g, "")}
---`, rootKey);
  if (block && block.size > 0) return block;
  const map = /* @__PURE__ */ new Map();
  for (const line of text3.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t === "---" || t.startsWith("#") || /^\s/.test(line)) continue;
    const m = PAIR_RE.exec(line);
    if (!m) continue;
    const key = unquote(m[1]);
    if (key) map.set(key, stripComment(m[2] ?? ""));
  }
  return map;
}
function mapToBindingData(map) {
  const out = {};
  for (const k of [
    "graph",
    "repository",
    "subpath",
    "holon",
    "agent_role",
    "experimental"
  ]) {
    const v = map.get(k)?.trim();
    if (v) out[k] = v;
  }
  const rituals = map.get("rituals");
  if (rituals !== void 0) out.rituals = rituals;
  return out;
}
function bindingDataToMap(data) {
  const map = /* @__PURE__ */ new Map();
  for (const k of [
    "graph",
    "repository",
    "subpath",
    "holon",
    "agent_role",
    "rituals",
    "experimental"
  ]) {
    if (data[k] !== void 0) map.set(k, data[k]);
  }
  return map;
}
function readDirectBindingOnly(dir, cover = COVER, authDir) {
  if (!cover.bindingFile) return null;
  const file2 = join6(dir, cover.bindingFile);
  if (existsSync2(file2)) {
    try {
      const raw = parseBindingYaml(readFileSync5(file2, "utf8"), cover.root);
      return { source: "file", data: mapToBindingData(raw), raw };
    } catch {
      return { source: "file", data: {} };
    }
  }
  const reg = readRegistryBinding(dir, authDir);
  return reg ? { source: "registry", data: reg, raw: bindingDataToMap(reg) } : null;
}
function findBindingUpwardOnly(dir, cover = COVER, authDir, ceiling, beforeStep) {
  if (!cover.bindingFile) return null;
  const start = resolve5(dir);
  const stop = ceiling ? resolve5(ceiling) : null;
  const home = resolve5(homedir3());
  let at = start;
  for (; ; ) {
    if (!stop && at !== start && (at === home || at === dirname2(at))) return null;
    beforeStep?.(at, Boolean(stop || at === start));
    const hit = readDirectBindingOnly(at, cover, authDir);
    if (hit) {
      const rel = at === start ? "" : relative(at, start).split(sep).join("/");
      return {
        dir: at,
        source: hit.source,
        data: hit.data,
        ...rel ? { inheritedSubpath: rel } : {}
      };
    }
    if (stop && at === stop) return null;
    const up = dirname2(at);
    if (up === at) return null;
    at = up;
  }
}

// js/shared/covermigrate.ts
import { spawnSync } from "node:child_process";
import { existsSync as existsSync3, lstatSync, readFileSync as readFileSync6, unlinkSync as unlinkSync2, writeFileSync as writeFileSync3 } from "node:fs";
import { join as join7 } from "node:path";
var GRAPH_RE = /^(?:r\d+|@[\w.-]+\/[\w.-]*\w)$/;
var SAFE_LEGACY_KEYS = /* @__PURE__ */ new Set([
  "graph",
  "holon",
  "agent_role",
  "contract",
  "stamp",
  "rituals",
  "repository",
  "subpath"
]);
function yamlScalar(v) {
  const s = String(v);
  if (s === "") return "''";
  return /^[A-Za-z0-9_][\w/.-]*$/.test(s) ? s : `'${s.replace(/'/g, "''")}'`;
}
var BINDING_FIELDS = [
  "graph",
  "repository",
  "subpath",
  "holon",
  "agent_role",
  "rituals"
];
function renderBindingYaml(data) {
  const lines = BINDING_FIELDS.filter(
    (k) => k === "rituals" ? data.rituals !== void 0 : data[k] !== void 0 && data[k] !== ""
  ).map((k) => `${k}: ${yamlScalar(data[k])}`);
  if (data.experimental) lines.push(`experimental: ${yamlScalar(data.experimental)}`);
  return `${lines.join("\n")}
`;
}
function originRepository(dir) {
  const r = spawnSync("git", ["-C", dir, "remote", "get-url", "origin"], {
    encoding: "utf8",
    windowsHide: true
  });
  if (r.status !== 0) return null;
  const url = r.stdout.trim();
  if (!url) return null;
  const scp = /^(?:[^/:]+@)?([^/:]+):(?![/])(.+)$/.exec(url);
  const path = scp ? `${scp[1]}/${scp[2]}` : url.replace(/^[a-z][\w+.-]*:\/\//i, "").replace(/^[^/@]+@/, "").replace(/:\d+\//, "/");
  return path.replace(/\.git$/, "").replace(/\/+$/, "") || null;
}
function isLinkedWorktree(dir) {
  try {
    return lstatSync(join7(dir, ".git")).isFile();
  } catch {
    return false;
  }
}
function hasOnlySafeFlatChildren(text3, root) {
  const f = fences(text3);
  if (!f) return false;
  const inner = f.lines.slice(1, f.end);
  const seen = /* @__PURE__ */ new Set();
  for (let i = 0; i < inner.length; i++) {
    const top = TOP.exec(inner[i]);
    if (!top || unquote(top[1]) !== root) continue;
    if (top[2] && !/^#/.test(top[2].trim())) return false;
    while (i + 1 < inner.length) {
      const next = inner[i + 1];
      if (/^\s*(?:#|$)/.test(next)) {
        if (/^\s*$/.test(next) && !CHILD.test(inner[i + 2] ?? "")) break;
        i++;
        continue;
      }
      if (!/^\s/.test(next)) break;
      const m = CHILD.exec(next);
      if (!m) return false;
      const key = unquote(m[1]);
      const rawVal = (m[2] ?? "").trim();
      if (!SAFE_LEGACY_KEYS.has(key) || seen.has(key) || /^[[\]{}|>-]/.test(rawVal)) return false;
      seen.add(key);
      i++;
    }
  }
  return seen.size > 0;
}
function stripBlock(text3, root) {
  const eol = text3.includes("\r\n") ? "\r\n" : "\n";
  const bom = text3.startsWith("\uFEFF") ? "\uFEFF" : "";
  const f = fences(text3);
  if (!f) return text3;
  const inner = f.lines.slice(1, f.end);
  const kept = [];
  for (let i = 0; i < inner.length; i++) {
    const line = inner[i];
    const top = TOP.exec(line);
    if (top && unquote(top[1]) === root) {
      while (i + 1 < inner.length && /^(\s+\S|\s*$)/.test(inner[i + 1])) {
        if (/^\s*$/.test(inner[i + 1]) && !CHILD.test(inner[i + 2] ?? "")) break;
        i++;
      }
      continue;
    }
    kept.push(line);
  }
  const hasContent = kept.some((l) => !/^\s*(?:#|$)/.test(l));
  const tail = f.lines.slice(f.end + 1);
  if (!hasContent) {
    while (tail.length > 0 && tail[0]?.trim() === "") tail.shift();
    return bom + tail.join(eol);
  }
  return bom + ["---", ...kept, "---", ...tail].join(eol);
}
function migrateLegacyCover(dir, cover = COVER, authDir) {
  if (!cover.bindingFile || cover.noMigrate || !cover.allowLinkedWorktree && isLinkedWorktree(dir))
    return false;
  const target = join7(dir, cover.bindingFile);
  if (existsSync3(target)) return false;
  const agentsPath = join7(dir, cover.file);
  let text3;
  try {
    text3 = readFileSync6(agentsPath, "utf8");
  } catch {
    return false;
  }
  if (!hasOnlySafeFlatChildren(text3, cover.root) || repeatedKeys(text3).length > 0) return false;
  const block = coverBlock(text3, cover.root);
  if (!block) return false;
  const contractRaw = block.get("contract")?.trim();
  if (!cover.allowUnsupportedContract && contractRaw && /^\d+$/.test(contractRaw) && Number(contractRaw) < CONTRACT_SUPPORT.minimum) {
    return false;
  }
  const graph = block.get("graph")?.trim();
  const holon = block.get("holon")?.trim();
  const role2 = block.get("agent_role")?.trim();
  const rituals = block.get("rituals");
  if (!graph || !GRAPH_RE.test(graph)) return false;
  if (holon && !/^\d+$/.test(holon)) return false;
  if (role2 && !/^\d+$/.test(role2)) return false;
  const data = {
    graph,
    ...holon ? { holon } : {},
    ...role2 ? { agent_role: role2 } : {},
    ...rituals !== void 0 ? { rituals } : {}
  };
  const repository = existsSync3(join7(dir, ".git")) ? originRepository(dir) : null;
  if (repository && !data.repository) data.repository = repository;
  const boundSet = new Set(BINDING_FIELDS);
  const dropped = [...block.keys()].filter((k) => !boundSet.has(k));
  try {
    writeFileSync3(target, renderBindingYaml(data), { flag: "wx" });
  } catch {
    return false;
  }
  try {
    writeFileSync3(agentsPath, stripBlock(text3, cover.root));
    try {
      recordCoverMigrationNotice(dir, dropped, authDir);
    } catch {
    }
    return true;
  } catch {
    try {
      unlinkSync2(target);
    } catch {
    }
    return false;
  }
}

// js/shared/binding.ts
function readDirectBinding(dir, cover = COVER, authDir) {
  if (!cover.bindingFile) return null;
  migrateLegacyCover(dir, cover, authDir);
  return readDirectBindingOnly(dir, cover, authDir);
}
function findBindingUpward(dir, cover = COVER, authDir, ceiling) {
  return findBindingUpwardOnly(dir, cover, authDir, ceiling, (at, canMigrate) => {
    if (canMigrate) migrateLegacyCover(at, cover, authDir);
  });
}
function writeBindingFile(dir, data, bindingFile = COVER.bindingFile) {
  const path = join8(dir, bindingFile);
  writeFileSync4(path, renderBindingYaml(data));
  return path;
}
function backfillLocalOrigin(gitRoot, authDir) {
  const bound = readDirectBinding(gitRoot, COVER, authDir);
  if (!bound?.data.graph) return null;
  const repository = bound.data.repository || originRepository(gitRoot);
  if (!repository) return null;
  if (!bound.data.repository) {
    const next = { ...bound.data, repository };
    try {
      if (bound.source === "registry") writeRegistryBinding(gitRoot, next, authDir);
      else writeBindingFile(gitRoot, next, COVER.bindingFile);
    } catch {
      return null;
    }
  }
  return { graph: bound.data.graph, holon: bound.data.holon, repository };
}

// js/shared/flow-mode.ts
import { existsSync as existsSync4, mkdirSync as mkdirSync3, readFileSync as readFileSync7, renameSync, writeFileSync as writeFileSync5 } from "node:fs";
import { homedir as homedir4 } from "node:os";
import { join as join9 } from "node:path";
var SERVER_FLOW_MODE_FILE = "server-flow-mode.json";
var defaultAuthDir2 = () => envOf(envName("BRIDGE_AUTH_DIR"))?.trim() || join9(homedir4(), HOME_DIR);
function normalizeServerOrigin(url) {
  try {
    if (typeof url !== "string" || !url.trim()) return null;
    const u = new URL(url.trim());
    return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, "")}`;
  } catch {
    return null;
  }
}
function readSavedServerChoice(authDir) {
  try {
    const text3 = readFileSync7(join9(authDir, "server"), "utf8").trim();
    return text3 || null;
  } catch {
    return null;
  }
}
function parseServerFlowMode(raw) {
  if (typeof raw !== "string") return void 0;
  const clean = raw.trim().toLowerCase();
  if (clean === "mediated" || clean === "classic") return clean;
  return void 0;
}
function readServerFlowMode(authDir = defaultAuthDir2(), expectedServerUrl) {
  const file2 = join9(authDir, SERVER_FLOW_MODE_FILE);
  if (!existsSync4(file2)) return void 0;
  try {
    const parsed = JSON.parse(readFileSync7(file2, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return void 0;
    const rec = parsed;
    if (typeof rec.server === "string" && rec.server.trim()) {
      const target = expectedServerUrl?.trim() || envOf(envName("BRIDGE_URL"))?.trim() || readSavedServerChoice(authDir);
      if (target) {
        const recKey = normalizeServerOrigin(rec.server);
        const tgtKey = normalizeServerOrigin(target);
        if (!recKey || !tgtKey || recKey !== tgtKey) return void 0;
      }
    }
    return parseServerFlowMode(rec.flow_mode);
  } catch {
    return void 0;
  }
}

// js/shared/hook-client-caps.ts
import { readFileSync as readFileSync8 } from "node:fs";
import { join as join10 } from "node:path";
var OFF = /* @__PURE__ */ new Set(["0", "false", "off", "no", "none"]);
var ON = /* @__PURE__ */ new Set(["1", "true", "on", "yes", "oracle", "mediator", "oracle,case"]);
var GROUPS = /* @__PURE__ */ new Set(["graph", "case", "settings", "oracle", "collab", "secretary"]);
function parseSwitchValue(raw) {
  if (raw === void 0) return void 0;
  if (typeof raw === "boolean") return raw ? "oracle,case" : null;
  const c = raw.trim().toLowerCase();
  if (!c) return void 0;
  if (OFF.has(c)) return null;
  if (c === "command" || c === "graph,collab") return "graph,collab";
  if (c === "collab" || c === "secretary") return "oracle,collab";
  if (c === "oracle-only" || c === "pure-oracle") return "oracle";
  if (ON.has(c)) return "oracle,case";
  const parts2 = c.split(",").map((p) => p.trim()).filter(Boolean);
  return parts2.length && parts2.every((p) => GROUPS.has(p)) ? [...new Set(parts2)].join(",") : void 0;
}
function isCommandBinding(b) {
  if (b?.source !== "file") return false;
  try {
    const y = readFileSync8(join10(b.dir, COVER.bindingFile), "utf8");
    if (/^\s*role_tier:\s*["']?command\b/im.test(y)) return true;
    const m = /^(?:command_roles):\s*(?:\[([^\]]*)\]|\n((?:[ \t]+-[^\n]*\n?)*))/m.exec(y);
    const r = b.data.agent_role?.replace(/^#/, "");
    return !!r && (m?.[1] ?? m?.[2] ?? "").split(/[\s,[\]"']+/).some((s) => s.replace(/^#/, "") === r);
  } catch {
    return false;
  }
}
function envHookCapabilities(dir, authDir) {
  const cap = envOf(envName("BRIDGE_CAPABILITIES"))?.trim();
  if (cap) return cap;
  const raw = envOf(envName("DEV_ORACLE"))?.trim();
  if (!raw) return void 0;
  const val = parseSwitchValue(raw);
  if (val === null) return "raw";
  if (!val || raw.includes(",") || /^(oracle-only|pure-oracle)$/i.test(raw)) return val;
  return isCommandBinding(findBindingUpwardOnly(dir, COVER, authDir)) ? "graph,collab" : val;
}

// js/shared/dev-oracle.ts
var defaultAuthDir3 = () => envOf(envName("BRIDGE_AUTH_DIR"))?.trim() || join11(homedir5(), HOME_DIR);
var DEV_FLAG_FILE = "dev-oracle.json";
function readDevOracleStore(authDir = defaultAuthDir3()) {
  const file2 = join11(authDir, DEV_FLAG_FILE);
  if (!existsSync5(file2)) return {};
  try {
    const parsed = JSON.parse(readFileSync9(file2, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
function parentRepoForWorktree(candidateDir) {
  const clean = canonFolder(candidateDir);
  try {
    const dotGit = join11(clean, ".git");
    if (existsSync5(dotGit) && statSync(dotGit).isFile()) {
      const first = readFileSync9(dotGit, "utf8").split(/\r?\n/)[0]?.trim() ?? "";
      const m = /^gitdir:\s*(.+)$/i.exec(first);
      if (m?.[1]) {
        const gitDir = resolve6(clean, m[1].trim());
        const parent = dirname3(gitDir);
        if (parent.endsWith("/worktrees") || parent.endsWith("\\worktrees")) {
          const commonGit = dirname3(parent);
          const repo = commonGit.endsWith("/.git") || commonGit.endsWith("\\.git") ? dirname3(commonGit) : commonGit;
          const canon = canonFolder(repo);
          if (canon && canon !== clean) return canon;
        }
      }
    }
  } catch {
  }
  const marker = "/.worktrees/";
  const idx = clean.indexOf(marker);
  if (idx > 0) return canonFolder(clean.slice(0, idx));
  return null;
}
function lookupFolderMode(folders, boundDir, rawDir) {
  if (!folders) return void 0;
  const k1 = canonFolder(boundDir);
  if (k1 in folders) return folders[k1];
  const k2 = canonFolder(rawDir);
  if (k2 in folders) return folders[k2];
  for (const parent of [parentRepoForWorktree(k1), parentRepoForWorktree(k2)]) {
    if (parent && parent in folders) return folders[parent];
  }
  return void 0;
}
function devOracleCapabilities(dir, authDir = defaultAuthDir3(), expectedServerUrl) {
  const envVal = parseSwitchValue(envOf(envName("DEV_ORACLE")));
  if (envVal === null) return void 0;
  try {
    const bound = findBindingUpward(dir, { ...COVER, noMigrate: true }, authDir);
    const command = isCommandBinding(bound);
    const store = readDevOracleStore(authDir);
    const serverMode = readServerFlowMode(authDir, expectedServerUrl);
    const folderVal = lookupFolderMode(store.folders, bound?.dir ?? dir, dir);
    const sources = [
      envOf(envName("DEV_ORACLE")),
      bound?.data.experimental,
      folderVal,
      store.global,
      serverMode === "mediated" ? "collab" : void 0
    ];
    for (const raw of sources) {
      const value = parseSwitchValue(raw);
      if (value === null) return void 0;
      if (!value) continue;
      const explicit = typeof raw === "string" && (raw.includes(",") || /^(oracle-only|pure-oracle)$/i.test(raw.trim()));
      return command && !explicit ? "graph,collab" : value;
    }
  } catch {
  }
  return void 0;
}
function hookClientCapabilities(dir, authDir = defaultAuthDir3()) {
  const fromEnv = envHookCapabilities(dir, authDir);
  if (fromEnv) return fromEnv;
  if (!envOf(envName("BRIDGE_URL"))?.trim()) return void 0;
  return devOracleCapabilities(dir, authDir) ?? "raw";
}

// js/shared/covercontract.ts
import { readFileSync as readFileSync11, realpathSync as realpathSync2, statSync as statSync3 } from "node:fs";
import { dirname as dirname5, isAbsolute, join as join13, relative as relative2, resolve as resolve8 } from "node:path";

// js/shared/cover-stamp.ts
var formsIn = (pairs, cover) => Object.entries(cover.forms).filter(([, f]) => pairs.has(f.graph) || pairs.has(f.role));
function stampOf(text3, cover = COVER) {
  const block = coverBlock(text3, cover.root);
  if (block && stamped(block) || Object.values(cover.forms).some((f) => f.stamp.test(text3)))
    return "own";
  if (block) return null;
  return foreignBlock(text3, cover.root) || cover.stampShape.test(text3) ? "foreign" : null;
}
function hasCover(text3, cover = COVER) {
  if (coverBlock(text3, cover.root)) return true;
  const pairs = frontMatter(text3);
  return !!pairs && formsIn(pairs, cover).length > 0;
}

// js/shared/graphslot.ts
var SLUG = String.raw`@[\w.-]+\/[\w.-]*\w`;
var ADDRESS = String.raw`(?:${SLUG}(?=[.-]*(?:$|[\s)\x60'",;.:]))|r\d+(?=$|[\s)\x60'",;.:]))`;
var FRAME = String.raw`[\s\x60'"]*`;
var HEAD = new RegExp(String.raw`^(${ADDRESS})(?:${FRAME}\(${FRAME}(${ADDRESS})${FRAME}\))?`);
var ANY = new RegExp(String.raw`${SLUG}|(?<![\w/])r\d+(?!\w)`, "gu");
var PROSE = new RegExp("^[—–\\-:.(]*\\s*(?!r\\d)\\p{L}", "u");

// js/shared/cover.ts
function formOf(pairs, cover = COVER) {
  const W = words(ROOT_SEAT);
  const listed = (keys) => keys.map((k) => `'${k}'`).join(", ");
  const found = formsIn(pairs, cover);
  if (found.length > 1)
    return { why: W.manyForms(cover.file, listed(found.map(([, f]) => f.graph))) };
  const [lang2, form] = found[0] ?? [];
  const all = [cover.root, ...Object.values(cover.forms).map((f) => f.graph)];
  if (!lang2 || !form) return { why: W.noForm(cover.file, listed(all)) };
  return { lang: lang2, form };
}

// js/shared/reposigns-read.ts
import { readFileSync as readFileSync10, statSync as statSync2 } from "node:fs";
import { dirname as dirname4, join as join12, resolve as resolve7 } from "node:path";
var exists = (path) => {
  try {
    statSync2(path);
    return true;
  } catch {
    return false;
  }
};
var text = (path) => {
  try {
    return readFileSync10(path, "utf8");
  } catch {
    return null;
  }
};
function repoRoot(dir) {
  let at = resolve7(dir);
  for (; ; ) {
    if (exists(join12(at, ".git"))) return at;
    const up = dirname4(at);
    if (up === at) return null;
    at = up;
  }
}
function startHook(settings, mark) {
  if (settings === null) return false;
  try {
    const entries = JSON.parse(settings)?.hooks?.SessionStart;
    if (!Array.isArray(entries)) return false;
    return entries.some(
      (e) => Array.isArray(e?.hooks) && e.hooks.some((h) => {
        const command = h?.command;
        return typeof command === "string" && mark.test(command);
      })
    );
  } catch {
    return false;
  }
}
function readRepoSigns(dir, harness, keys = REPO_SIGNS, cover = COVER, authDir, findBinding = findBindingUpwardOnly) {
  const root = repoRoot(dir);
  const hooks = { "claude-code": false, opencode: false };
  const bound = cover.bindingFile ? findBinding(dir, cover, authDir, root) : null;
  if (bound) {
    const base = root ?? bound.dir;
    const hooked2 = {
      "claude-code": startHook(text(join12(base, keys.settings)), keys.startMark),
      opencode: exists(join12(base, keys.rituals))
    };
    const hasGraph = !!bound.data.graph;
    const full = hasGraph && !!bound.data.holon && !!bound.data.agent_role;
    return {
      root: base,
      cover: hasGraph,
      stamp: full,
      hooks: hooked2,
      verdict: full ? "aligned" : hasGraph ? "partial" : root ? "invite" : "outside"
    };
  }
  if (root === null) return { root, cover: false, stamp: false, hooks, verdict: "outside" };
  const agents = text(join12(root, cover.file));
  const stamped2 = agents === null ? null : stampOf(agents, cover);
  const signs = {
    cover: agents !== null && stamped2 !== "foreign" && hasCover(agents, cover),
    stamp: stamped2 === "own",
    hooks: {
      "claude-code": startHook(text(join12(root, keys.settings)), keys.startMark),
      opencode: exists(join12(root, keys.rituals))
    }
  };
  const hooked = signs.hooks["claude-code"] || signs.hooks.opencode;
  const any = signs.cover || signs.stamp || hooked;
  const block = agents === null ? null : coverBlock(agents, cover.root);
  const carried = !!block?.get("graph") && !!block.get("holon") && !!block.get("agent_role");
  const complete = signs.cover && signs.stamp && (harness === null || harness === "dsh" || harness === "antigravity" || harness === "pi" || harness === "codex" || carried || signs.hooks[harness]);
  const verdict = stamped2 === "foreign" && !hooked ? "foreign" : !any ? cover.bindingFile && isOnboardMuted(dir, authDir) ? "outside" : "invite" : complete ? "aligned" : "partial";
  return { root, ...signs, verdict };
}

// js/shared/reposigns.ts
function repoSigns(dir, harness, keys = REPO_SIGNS, cover = COVER, authDir) {
  return readRepoSigns(dir, harness, keys, cover, authDir, (d, c, a, ceiling) => {
    if (ceiling) migrateLegacyCover(ceiling, c, a);
    return findBindingUpward(d, c, a, ceiling);
  });
}

// js/shared/covercontract.ts
function contractOf(text3, cover = COVER) {
  if (stampOf(text3, cover) === "foreign") return { kind: "foreign" };
  if (repeatedKeys(text3).length) return { kind: "ambiguous" };
  const block = coverBlock(text3, cover.root);
  const pairs = frontMatter(text3);
  const stamps = Object.values(cover.forms).flatMap((f) => {
    const re = f.contractStamp ?? f.stamp;
    return [...text3.matchAll(new RegExp(re.source, `${re.flags.replace("g", "")}g`))].map(
      (m) => m[1]
    );
  });
  if (pairs) {
    const form = formOf(pairs, cover);
    const count = Object.values(cover.forms).filter(
      (f) => pairs.has(f.graph) || pairs.has(f.role)
    ).length;
    if ("why" in form && count > 1 || block && count > 0) return { kind: "ambiguous" };
  }
  const values = [...block?.has("contract") ? [block.get("contract")] : [], ...stamps];
  if (!values.length) return { kind: "missing" };
  if (values.length > 1) return { kind: "ambiguous" };
  const value = values[0] ?? "";
  const n = Number(value);
  return /^\d+$/.test(value) && Number.isSafeInteger(n) ? { kind: "known", contract: n } : { kind: "invalid" };
}
function contractWarning(c, lang2) {
  return c.kind === "known" && c.contract < CONTRACT_SUPPORT.minimum ? wordsIn(CONTRACT_WORDS, lang2).unsupported(c.contract) : null;
}
function repoContractWarning(dir, lang2) {
  if (readDirectBinding(dir)) return null;
  const root = repoRoot(dir);
  if (!root || readDirectBinding(root)) return null;
  try {
    return contractWarning(contractOf(readFileSync11(join13(root, COVER.file), "utf8")), lang2);
  } catch {
    return null;
  }
}
function agentsBudgetWarning(bytes, lang2) {
  return bytes > AGENTS_BUDGET.warnBytes ? wordsIn(CONTRACT_WORDS, lang2).agentsOversize(
    bytes,
    AGENTS_BUDGET.maxBytes,
    AGENTS_BUDGET.warnBytes
  ) : null;
}
function repoAgentsBudgetWarning(dir, lang2, boundRoot) {
  const roots = [boundRoot, repoRoot(dir)].filter(
    (d) => typeof d === "string" && d.length > 0
  );
  const candidates = [dir, ...roots].filter(
    (d) => typeof d === "string" && d.length > 0
  );
  const canon = (p) => {
    try {
      return realpathSync2(p);
    } catch {
      return resolve8(p);
    }
  };
  for (const top of roots) {
    const absTop = canon(top);
    let cur = canon(dir);
    while (cur !== absTop) {
      const parent = dirname5(cur);
      if (parent === cur) break;
      const rel = relative2(absTop, cur);
      if (!rel || rel.startsWith("..") || isAbsolute(rel)) break;
      candidates.push(cur);
      cur = parent;
    }
  }
  const seenFiles = /* @__PURE__ */ new Set();
  let totalBytes = 0;
  let maxBytes = 0;
  for (const d of candidates) {
    try {
      const realFile = realpathSync2(join13(d, COVER.file));
      if (seenFiles.has(realFile)) continue;
      const st = statSync3(realFile);
      if (!st.isFile()) continue;
      seenFiles.add(realFile);
      totalBytes += st.size;
      if (st.size > maxBytes) maxBytes = st.size;
    } catch {
    }
  }
  return seenFiles.size > 0 ? agentsBudgetWarning(Math.max(maxBytes, totalBytes), lang2) : null;
}

// js/shared/ritualcover-read.ts
import { readdirSync, readFileSync as readFileSync12 } from "node:fs";
import { join as join14 } from "node:path";
function headings(text3) {
  const lines = text3.split("\n");
  let i = lines[0]?.trim() === "---" ? lines.findIndex((l, n) => n > 0 && l.trim() === "---") + 1 : 0;
  let fenced = false;
  const out = [];
  for (; i < lines.length; i++) {
    const l = lines[i] ?? "";
    if (/^\s*(?:```|~~~)/.test(l)) fenced = !fenced;
    else if (!fenced && /^#{1,6}\s/.test(l)) out.push(l.replace(/^#+\s*|\s+#+\s*$/g, "").trim());
  }
  return out;
}
function bodyLang(text3) {
  const heads = headings(text3).map((h) => h.toLowerCase());
  return LANGS.find((l) => heads.some((h) => h.startsWith(RITES[l].lifecycle().toLowerCase())));
}
function sectionsOf(text3) {
  const heads = headings(text3);
  const out = {};
  for (const k of Object.keys(SECTIONS)) {
    const h = heads.find(SECTIONS[k]);
    if (h) out[k] = h;
  }
  return out;
}
function readRitualCover(dir, cover = COVER, authDir, findBinding = findBindingUpwardOnly) {
  const gitTop = repoRoot(dir);
  if (cover.bindingFile) {
    const bound = findBinding(dir, cover, authDir, gitTop);
    if (bound) {
      const graph2 = bound.data.graph;
      if (!graph2) return null;
      const holon2 = bound.data.holon || void 0;
      const role3 = bound.data.agent_role || void 0;
      let md = "";
      try {
        md = readFileSync12(join14(bound.dir, cover.file), "utf8");
      } catch {
        if (gitTop && gitTop !== bound.dir) {
          try {
            md = readFileSync12(join14(gitTop, cover.file), "utf8");
          } catch {
          }
        }
      }
      const lang3 = md ? bodyLang(md) : void 0;
      const { on: on2 } = ritualsOf(bindingDataToMap(bound.data));
      const sections2 = md ? sectionsOf(md) : {};
      return {
        root: bound.dir,
        graph: graph2,
        ...holon2 ? { holon: holon2 } : {},
        ...role3 ? { role: role3 } : {},
        lang: lang3,
        on: on2,
        sections: sections2
      };
    }
  }
  const root = gitTop;
  if (!root) return null;
  let text3;
  try {
    text3 = readFileSync12(join14(root, cover.file), "utf8");
  } catch {
    return null;
  }
  if (stampOf(text3, cover) === "foreign") return null;
  const block = coverBlock(text3, cover.root);
  const graph = block?.get("graph");
  if (!block || !graph) return null;
  const holon = block.get("holon") || void 0;
  const role2 = block.get("agent_role") || void 0;
  const lang2 = bodyLang(text3);
  const { on } = ritualsOf(block);
  const sections = sectionsOf(text3);
  return {
    root,
    graph,
    ...holon ? { holon } : {},
    ...role2 ? { role: role2 } : {},
    lang: lang2,
    on,
    sections
  };
}
function mergeHeads(s, trunk) {
  return trunk && s.trunk ? [s.trunk] : [s.lifecycle, s.merge];
}
function startWord(c) {
  const { graph, holon, role: role2, lang: lang2 } = c;
  return holon && role2 ? wordsIn(RITUAL_START, lang2).start({ graph, holon, role: role2 }) : wordsIn(RITES, lang2).early(graph);
}

// js/shared/trunkpush.ts
import { execFileSync } from "node:child_process";
var TRUNK = /^(?:refs\/heads\/)?(?:main|master)$/;
var TAG_REFSPEC = /^\+?refs\/tags\/[^:]+(?::refs\/tags\/[^:]+)?$/;
var REF_LINE = /^ ([ *+-]) \S+(?: \S+)*? +\S+ -> (\S+)/gm;
var WORD = /(?:\\.|'[^']*'|"(?:[^"\\]|\\.)*"|[^\s'"\\])+/g;
var words2 = (args) => args.match(WORD) ?? [];
function git(cwd, ...a) {
  try {
    const stdio = ["ignore", "pipe", "ignore"];
    return execFileSync("git", a, { cwd, encoding: "utf8", stdio, windowsHide: true }).trim();
  } catch {
    return "";
  }
}
function parsePushArgs(args) {
  const pos = [];
  let [skip, quoted, all, tags, follow, del] = [false, false, false, false, false, false];
  for (const t of words2(args)) {
    if (skip) skip = false;
    else if (/^[0-9]*(?:>>?|<|>&)$/.test(t)) skip = true;
    else if (/^[0-9]*(?:>>?|<|>&)/.test(t)) continue;
    else if (/['"\\$`]/.test(t)) quoted = true;
    else if (/^--(?:all|mirror)(?:=|$)/.test(t)) all = true;
    else if (t === "--tags") tags = true;
    else if (/^--(?:follow-tags(?:=|$)|tags=)/.test(t)) follow = true;
    else if (t === "-d" || t === "--delete" || t.startsWith("--delete=")) del = true;
    else if (/^(?:-o|--push-option|--receive-pack|--exec|--repo)$/.test(t)) skip = true;
    else if (!t.startsWith("-")) pos.push(t);
  }
  const refs = pos.slice(1);
  const nonTag = [];
  const dests = [];
  let danglingTag = false;
  for (const r of refs) {
    if (danglingTag) danglingTag = false;
    else if (r === "tag") danglingTag = true;
    else {
      if (!TAG_REFSPEC.test(r)) nonTag.push(r);
      const s = r.replace(/^\+/, "");
      if (!s.startsWith(":") || s.length === 1) dests.push(s.split(":").at(-1) || "HEAD");
    }
  }
  const tagOnly = quoted || all || follow || del ? "no" : !danglingTag && !nonTag.length && (refs.length > 0 || tags) ? "tag" : refs.length === 1 && !tags && /^(?!refs\/|tag$)[^:+]+$/.test(refs[0] ?? "") ? "bare" : "no";
  const deleteOnly = !(all || tags || follow) && (del || !quoted && !danglingTag && nonTag.length > 0 && nonTag.every((r) => /^\+?:[^:]+$/.test(r)));
  const targets = quoted || all ? null : del ? [] : refs.length ? dests : ["HEAD"];
  return { targets, tagOnly, deleteOnly };
}
var isTrunk = (branch) => TRUNK.test(branch);
var namesTrunk = (runs) => runs.some((args) => (parsePushArgs(args).targets ?? []).some((r) => TRUNK.test(r)));
var refFlags = (output) => [...output.matchAll(REF_LINE)].map((m) => m[1] ?? "");
var REF_LIKE = /^ ?[ *+\-!=][\t ](?=.* -> |\s*\[|\s*[0-9a-f]{4,}\.\.)/;
var DELETED_LINE = /^\s*- \[deleted\][\t ]+\S+/;
var ONE_REF_LINE = new RegExp(REF_LINE.source);
var unreadRefLines = (output) => output.split("\n").filter((l) => REF_LIKE.test(l) && !DELETED_LINE.test(l) && !ONE_REF_LINE.test(l)).length;
function toTrunk(runs, output, cwd, quiet3 = false) {
  const printed2 = [...output.matchAll(REF_LINE)].map((m) => m[2] ?? "");
  if (printed2.length) return printed2.some((r) => TRUNK.test(r));
  const branch = () => cwd ? git(cwd, "symbolic-ref", "--short", "-q", "HEAD") : "";
  if (quiet3) return namesTrunk(runs) ? true : isTrunk(branch()) ? null : false;
  return runs.some(
    (args) => (parsePushArgs(args).targets ?? []).some((r) => TRUNK.test(r === "HEAD" ? branch() : r))
  );
}

// js/shared/gitcommand.ts
var VALUED = /* @__PURE__ */ new Set([
  "-C",
  "-c",
  "--git-dir",
  "--work-tree",
  "--namespace",
  "--super-prefix",
  "--config-env",
  "--attr-source"
]);
var ANSWERS = /^(?:-h|--help|-v|--version|--exec-path|--html-path|--man-path|--info-path|--list-cmds=.*)$/;
var ASSIGNED = /^[A-Za-z_][A-Za-z0-9_]*=/;
var BLANK = /^(?:\s|\\\n)*$/;
function* read(text3) {
  let end = 0;
  for (const m of text3.matchAll(WORD)) {
    if (!BLANK.test(text3.slice(end, m.index))) return;
    end = m.index + m[0].length;
    yield { word: m[0], at: m.index, end };
  }
}
function program(text3) {
  for (const { word: word2, at } of read(text3))
    if (word2 !== "env" && !ASSIGNED.test(word2)) return text3.slice(at);
  return "";
}
function gitCommand(text3) {
  const command = program(text3);
  let [first, value] = [true, false];
  for (const { word: word2, end } of read(command)) {
    if (first) {
      if (word2 !== "git") return null;
      first = false;
    } else if (value) value = false;
    else if (VALUED.has(word2)) value = true;
    else if (ANSWERS.test(word2)) return null;
    else if (!word2.startsWith("-")) return { sub: word2, args: command.slice(end) };
  }
  return null;
}
function gitArgs(text3, sub) {
  const g = gitCommand(text3);
  return g?.sub === sub ? g.args : null;
}

// js/shared/ritualsegments.ts
function segments(command) {
  const out = [];
  let cur = "";
  let quote = "";
  const substitutions = [];
  for (let i = 0; i < command.length; i++) {
    const c = command[i] ?? "";
    if (quote === "'") {
      if (c === "'") quote = "";
      cur += c;
      continue;
    }
    if (c === "\\") {
      cur += c + (command[++i] ?? "");
      continue;
    }
    if (c === "$" && command[i + 1] === "(") {
      substitutions.push({ cur, quote, depth: 0 });
      cur = "";
      quote = "";
      i++;
      continue;
    }
    if (quote === '"') {
      if (c === '"') quote = "";
      cur += c;
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      cur += c;
      continue;
    }
    const substitution = substitutions.at(-1);
    if (substitution && c === "(") substitution.depth++;
    if (substitution && c === ")") {
      if (substitution.depth === 0) {
        out.push({ text: cur.trimStart(), next: ")" });
        cur = substitution.cur + "$()";
        quote = substitution.quote;
        substitutions.pop();
        continue;
      }
      substitution.depth--;
    }
    if (c === "&" && command[i - 1] === ">" && command[i - 2] !== "\\" || !";&|()\n".includes(c)) {
      cur += c;
      continue;
    }
    const next = (c === "&" || c === "|") && command[i + 1] === c ? c + c : c;
    out.push({ text: cur.trimStart(), next });
    i += next.length - 1;
    cur = "";
  }
  out.push({ text: cur.trimStart(), next: "" });
  while (substitutions.length) {
    const frame = substitutions.pop();
    if (frame) out.push({ text: (frame.cur + "$()").trimStart(), next: "" });
  }
  return out;
}

// js/shared/ritualjudge.ts
var REFUSED = /^(?:fatal:|error:| ! \[(?:remote )?rejected\])/m;
var PUSH_REPORT = /(?:^|\n)To [^\n]+(?:\n [!=-][\t ][^\n]*)*\n [ *+][\t ]/;
var NOOP_REPORT = /(?:^|\n)To [^\n]+(?:\n [=-][\t ][^\n]*)+/;
var HELD = /^(?:[Ee]rror:|fatal:|GraphQL:|X )|not mergeable|merge failed/m;
var TAGS_OUT = /^(?=[\s\S]*\n [*] \[new tag\])(?![\s\S]*\n (?:[ +-] |\* (?!\[new tag\])))/;
var helps = (ws) => ws.some((w) => w === "-h" || w === "--help");
var quiet = (c) => pushRuns(c).some((args) => {
  const ws = words2(args);
  return !helps(ws) && ws.some((w) => w === "-q" || w === "--quiet");
});
var pushArgs = (text3) => gitArgs(text3, "push");
var forgeMerge = (forge) => (text3) => new RegExp(String.raw`^${forge} pr merge(?=[ \t]|$)([^]*)`).exec(text3)?.[1] ?? null;
function onTrunk(text3) {
  const g = gitCommand(text3);
  if (g?.sub !== "checkout" && g?.sub !== "switch") return false;
  const [branch, ...rest] = words2(g.args);
  return (branch === "main" || branch === "master") && !helps(rest);
}
function ran(c, argsOf, noop, said) {
  const noops = new Set(noop.split("|"));
  const found = segments(c.command.trimEnd()).filter((s) => {
    const args = argsOf(s.text);
    return args !== null && !words2(args).some((w) => noops.has(w));
  });
  if (!found.length) return false;
  const last = found.some((s) => s.next === "&&" || s.next === "");
  return (c.exit ?? 0) === 0 && last || said.test(c.output);
}
var pushRuns = (c) => {
  if (!c.command.includes("push")) return [];
  return segments(c.command).flatMap(({ text: text3 }) => pushArgs(text3) ?? []);
};
function tagsOnly(c) {
  const kinds = pushRuns(c).map((a) => parsePushArgs(a).tagOnly);
  return kinds.length > 0 && !kinds.includes("no") && (!kinds.includes("bare") || TAGS_OUT.test(`
${c.output}`));
}
function deletesOnly(c) {
  const runs = pushRuns(c);
  return runs.length > 0 && runs.every((a) => parsePushArgs(a).deleteOnly);
}
function quietLanded(c, cwd) {
  if (!cwd) return false;
  const head2 = git(cwd, "rev-parse", "HEAD");
  const trunk = isTrunk(git(cwd, "rev-parse", "--abbrev-ref", "HEAD"));
  return head2 !== "" && head2 === git(cwd, "rev-parse", "@{push}") && (!trunk || namesTrunk(pushRuns(c)));
}
function exitRefused(c) {
  return c.exit != null && c.exit !== 0 && segments(c.command.trimEnd()).some((s) => {
    const args = s.next === "" ? pushArgs(s.text) : null;
    return args !== null && !helps(words2(args));
  }) && !PUSH_REPORT.test(c.output);
}
function pushed(c, cwd) {
  if (REFUSED.test(c.output) || tagsOnly(c) || deletesOnly(c) || NOOP_REPORT.test(c.output) && !PUSH_REPORT.test(c.output) || exitRefused(c))
    return false;
  if (ran(c, pushArgs, "-h|--help", PUSH_REPORT)) return true;
  return !c.command.includes("<<") && quiet(c) && quietLanded(c, cwd);
}
function pushedTo(c, cwd) {
  if (!pushed(c, cwd)) return null;
  const to = toTrunk(pushRuns(c), c.output, cwd, quiet(c));
  return to === null ? null : to ? "trunk" : "branch";
}
function pushedAgain(c) {
  const flags = refFlags(c.output);
  if (!flags.length || unreadRefLines(c.output) > 0) return false;
  return flags.every((f) => f === " " || f === "+");
}
function merged(c) {
  if (HELD.test(c.output)) return false;
  const noop = "-h|--help|--auto|--disable-auto";
  return ran(
    c,
    forgeMerge("gh"),
    noop,
    /(Merged|Squashed and merged|Rebased and merged) pull request/
  ) || ran(c, forgeMerge("fj"), noop, /Merged PR #/) || (c.exit ?? 0) === 0 && c.command.includes("pull") && (() => {
    let checkout = false;
    for (const s of segments(c.command)) {
      if (checkout && gitArgs(s.text, "pull") !== null) return true;
      if (onTrunk(s.text)) checkout = true;
      if (!["&&", ";", "\n"].includes(s.next)) checkout = false;
    }
    return false;
  })();
}

// js/shared/ritenotes.ts
function shellNotes(cover, call, dir, skip = () => false) {
  const W = wordsIn(RITES, cover.lang);
  const { on, holon, sections } = cover;
  const push = on.has("push") && !skip("push") ? pushedTo(call, dir) : null;
  const said = [];
  if (push === "branch") said.push((pushedAgain(call) ? W.again : W.push)(sections.check));
  if (push === "trunk" || on.has("merge") && !skip("merge") && merged(call))
    said.push(W.merge(holon, ...mergeHeads(sections, push === "trunk")));
  return said;
}

// js/shared/lifecycle-core.ts
var QUESTION_TOOLS = /* @__PURE__ */ new Set([
  "AskUserQuestion",
  "question",
  "ask_question",
  "ask_user_question"
]);
var isKnownLang = (v) => LANGS.includes(v ?? "");
function evaluateLifecycleCore(req, deps = {}) {
  const dir = req.cwd || process.cwd();
  const harness = req.harness;
  const authDir = deps.authDir;
  const coverOf = deps.coverOf ?? readRitualCover;
  const signsOf = deps.signsOf ?? readRepoSigns;
  const reqLang = isKnownLang(req.lang) ? req.lang : void 0;
  if (req.event === "PreToolUse") {
    const toolName = String(req.tool_name ?? "");
    if (!QUESTION_TOOLS.has(toolName)) return null;
    const signs = signsOf(dir, harness, REPO_SIGNS, COVER, authDir);
    const blocked = QUESTION_SCOPE === "all" || signs.cover;
    if (!blocked) return { decision: "allow" };
    const cover = coverOf(dir, COVER, authDir);
    return { decision: "deny", reason: wordsIn(QUESTION_GUARD, cover?.lang ?? reqLang).guard() };
  }
  if (req.event === "SessionStart") {
    const source = req.source || "startup";
    if (source === "compact") return null;
    const cover = coverOf(dir, COVER, authDir);
    const effectiveLang = cover?.lang ?? reqLang;
    if (cover) {
      const skip = deps.skipRite?.(cover.root, source, "start") ?? false;
      const effective = effectiveLang ? { ...cover, lang: effectiveLang } : cover;
      return cover.on.has("start") && !skip ? { messages: [startWord(effective)] } : {};
    }
    return signsOf(dir, harness, REPO_SIGNS, COVER, authDir).verdict === "invite" ? { messages: [wordsIn(ONBOARD_START, reqLang).start()] } : {};
  }
  if (req.event === "PostToolUse" || req.event === "PostInvocation") {
    if (req.shell_calls?.some((c) => pushed(c, dir))) {
      deps.onPush?.(dir);
    }
    const cover = coverOf(dir, COVER, authDir);
    if (!cover || !req.shell_calls?.length) return {};
    const effectiveLang = cover.lang ?? reqLang;
    const effective = effectiveLang ? { ...cover, lang: effectiveLang } : cover;
    const messages = [];
    for (const call of req.shell_calls) {
      messages.push(
        ...shellNotes(
          effective,
          call,
          dir,
          (kind) => deps.skipRite?.(cover.root, "Bash", kind) ?? false
        )
      );
    }
    return messages.length ? { messages } : {};
  }
  return null;
}

// js/shared/mediator-lifecycle.ts
import { resolve as resolve9, sep as sep3 } from "node:path";

// js/shared/ritualcover.ts
function ritualCover(dir, cover = COVER, authDir) {
  return readRitualCover(dir, cover, authDir, (d, c, a, ceiling) => {
    if (ceiling) migrateLegacyCover(ceiling, c, a);
    return findBindingUpward(d, c, a, ceiling);
  });
}

// js/shared/seatbydir.ts
import { readdirSync as readdirSync2, readFileSync as readFileSync13 } from "node:fs";
import { join as join15 } from "node:path";

// js/shared/canon.ts
import { realpathSync as realpathSync3 } from "node:fs";
import { sep as sep2 } from "node:path";
function canonDir(p) {
  let real2 = p;
  try {
    real2 = realpathSync3.native(p);
  } catch {
  }
  while (real2.length > 1 && (real2.endsWith("/") || real2.endsWith(sep2))) real2 = real2.slice(0, -1);
  return real2;
}
var sameDir = (a, b) => !!a && !!b && (a === b || canonDir(a) === canonDir(b));

// js/shared/seatbydir.ts
function seatByDir(authDir, cwd, client, now = Date.now()) {
  const seats = /* @__PURE__ */ new Map();
  let files;
  try {
    files = readdirSync2(standingsDirOf(authDir)).filter((f) => f.endsWith(".hold"));
  } catch {
    return null;
  }
  for (const f of files) {
    try {
      const r = JSON.parse(readFileSync13(join15(standingsDirOf(authDir), f), "utf8"));
      if (r?.client !== client || r.left === true || !sameDir(r.cwd, cwd)) continue;
      if (typeof r.at !== "number" || now - r.at > HOLD_RECORD_MAX_AGE_MS) continue;
      if (typeof r.realm !== "string" || !r.realm || r.karta == null) continue;
      if (typeof r.name !== "string" || !r.name) continue;
      const seat = { realm: r.realm, karta: String(r.karta), name: r.name };
      seats.set(`${seat.realm}\0${seat.karta}\0${seat.name}`, seat);
    } catch {
    }
  }
  return seats.size === 1 ? [...seats.values()][0] : null;
}

// js/shared/session-caps.ts
import {
  closeSync,
  mkdirSync as mkdirSync5,
  openSync,
  readFileSync as readFileSync14,
  renameSync as renameSync2,
  statSync as statSync4,
  unlinkSync as unlinkSync3,
  writeFileSync as writeFileSync7
} from "node:fs";
import { homedir as homedir6 } from "node:os";
import { join as join16 } from "node:path";
var cache = /* @__PURE__ */ new Map();
var auth = (dir) => dir ?? (process.env[envName("BRIDGE_AUTH_DIR")]?.trim() || join16(homedir6(), HOME_DIR));
var file = (dir) => join16(auth(dir), "run", "session-caps.json");
function read2(dir) {
  try {
    const data = JSON.parse(readFileSync14(file(dir), "utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    return Object.fromEntries(Object.entries(data).filter(([, v]) => typeof v === "string"));
  } catch {
    return {};
  }
}
function latchSessionCapabilities(id, caps, dir) {
  const key = `${file(dir)}:${id}`;
  cache.set(key, caps);
  const target = file(dir);
  const lock = `${target}.lock`;
  const token = `${process.pid}:${Date.now()}:${Math.random()}`;
  let locked = false;
  try {
    mkdirSync5(join16(auth(dir), "run"), { recursive: true, mode: 448 });
    const deadline = Date.now() + 5e3;
    while (!locked) {
      try {
        const fd = openSync(lock, "wx", 384);
        try {
          writeFileSync7(fd, token);
        } finally {
          closeSync(fd);
        }
        locked = true;
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
        try {
          const age = Date.now() - statSync4(lock).mtimeMs;
          const pid = Number(readFileSync14(lock, "utf8").split(":")[0]);
          let dead = !pid;
          if (pid) {
            try {
              process.kill(pid, 0);
            } catch (e) {
              dead = e.code === "ESRCH";
            }
          }
          if (age > 3e4 || age > 2e3 && dead) unlinkSync3(lock);
        } catch {
        }
        if (Date.now() >= deadline) throw error;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
      }
    }
    const entries = read2(dir);
    delete entries[id];
    entries[id] = caps;
    const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync7(tmp, JSON.stringify(Object.fromEntries(Object.entries(entries).slice(-200))), {
      mode: 384
    });
    renameSync2(tmp, target);
  } catch {
  } finally {
    if (locked) {
      try {
        if (readFileSync14(lock, "utf8") === token) unlinkSync3(lock);
      } catch {
      }
    }
  }
}
function resolveSessionCapabilities(id, fallback, dir, opts = { isStart: false }) {
  if (!id?.trim()) return fallback();
  if (opts.isStart) {
    const caps2 = fallback();
    latchSessionCapabilities(id, caps2 ?? "raw", dir);
    return caps2;
  }
  const value = cache.get(`${file(dir)}:${id}`) ?? read2(dir)[id];
  if (value) return value === "raw" ? void 0 : value;
  const caps = fallback();
  latchSessionCapabilities(id, caps ?? "raw", dir);
  return caps;
}

// js/shared/mediator-lifecycle.ts
function parseCapSet(raw) {
  if (!raw) return /* @__PURE__ */ new Set();
  return new Set(
    raw.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
  );
}
var isNarrowMediatorCaps = (raw) => {
  const set = parseCapSet(raw);
  return set.has("oracle") && !set.has("graph");
};
function isMediatorCaps(raw) {
  const set = parseCapSet(raw);
  return set.has("oracle") || set.has("collab") || set.has("secretary");
}
var DEFAULT_SINGLE_DOOR = String(BRIDGE_SKILL) === String(PRODUCT);
var RAW_GRAPH_NAMES = "entry|recall|writing|design|weaving|reconcile|inquiry|assembly|integrity|intake|methodology-work|architect|product-roadmap";
var RAW_CASE_NAMES = "standing|assistant|chief-of-staff|foreman|lead|collaborate|vahta|autonomous|code-work|minding|feedback";
var RAW_DOOR_REFS = "cases|leading|session-reading|measure|forks|phrasebook|phrasebook-2|door-cases|collaborate-[a-z0-9-]+";
var GRAPH_SKILL_NAME_MULTI_RE = new RegExp(String.raw`^(?:${RAW_GRAPH_NAMES})$`, "i");
var GRAPH_SKILL_NAME_SINGLE_RE = new RegExp(String.raw`^(?:${RAW_GRAPH_NAMES})$`, "i");
var FULL_RAW_SKILL_NAME_MULTI_RE = new RegExp(
  String.raw`^(?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})$`,
  "i"
);
var FULL_RAW_SKILL_NAME_SINGLE_RE = new RegExp(
  String.raw`^(?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})$`,
  "i"
);
var GRAPH_ONTOLOGY_MULTI_RE = new RegExp(
  String.raw`(?:[/\\]skills[/\\](?:${RAW_GRAPH_NAMES}|${PRODUCT})(?:[/\\]|$)|[/\\]skills[/\\][a-z0-9-]+[/\\]methods[/\\](?:${RAW_GRAPH_NAMES})\.md\b)`,
  "i"
);
var GRAPH_ONTOLOGY_SINGLE_RE = new RegExp(
  String.raw`(?:[/\\]skills[/\\](?:${RAW_GRAPH_NAMES})(?:[/\\]|$)|[/\\]skills[/\\][a-z0-9-]+[/\\]methods[/\\](?:${RAW_GRAPH_NAMES})\.md\b)`,
  "i"
);
var FULL_RAW_MULTI_RE = new RegExp(
  String.raw`(?:[/\\]skills[/\\](?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES}|${PRODUCT})(?:[/\\]|$)|[/\\]skills[/\\][a-z0-9-]+[/\\]methods[/\\](?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})\.md\b|[/\\]skills[/\\][a-z0-9-]+[/\\]references[/\\](?:${RAW_DOOR_REFS})(?:\.md\b|[/\\]|$))`,
  "i"
);
var FULL_RAW_SINGLE_RE = new RegExp(
  String.raw`(?:[/\\]skills[/\\](?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})(?:[/\\]|$)|[/\\]skills[/\\][a-z0-9-]+[/\\]methods[/\\](?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})\.md\b|[/\\]skills[/\\][a-z0-9-]+[/\\]references[/\\](?:${RAW_DOOR_REFS})(?:\.md\b|[/\\]|$))`,
  "i"
);
var GRAPH_ONTOLOGY_SHELL_MULTI_RE = new RegExp(
  String.raw`(?:[/\\]skills[/\\](?:${RAW_GRAPH_NAMES})\b|[/\\]skills[/\\]${PRODUCT}[/\\](?:SKILL\.md|references(?:[/\\]|$))|[/\\]methods[/\\](?:${RAW_GRAPH_NAMES})\.md\b|\bls\b[^\n;|]*[/\\]skills[/\\]?(?:\s|;|\||2>|$))`,
  "i"
);
var GRAPH_ONTOLOGY_SHELL_SINGLE_RE = new RegExp(
  String.raw`(?:[/\\]skills[/\\](?:${RAW_GRAPH_NAMES})\b|[/\\]methods[/\\](?:${RAW_GRAPH_NAMES})\.md\b|\bls\b[^\n;|]*[/\\]skills[/\\]?(?:\s|;|\||2>|$))`,
  "i"
);
var FULL_RAW_SHELL_MULTI_RE = new RegExp(
  String.raw`(?:[/\\]skills[/\\](?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})\b|[/\\]skills[/\\]${PRODUCT}[/\\](?:SKILL\.md|references(?:[/\\]|$))|[/\\]methods[/\\](?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})\.md\b|[/\\]references[/\\](?:${RAW_DOOR_REFS})(?:\.md\b|[/\\]|$)|\bls\b[^\n;|]*[/\\]skills[/\\]?(?:\s|;|\||2>|$))`,
  "i"
);
var FULL_RAW_SHELL_SINGLE_RE = new RegExp(
  String.raw`(?:[/\\]skills[/\\](?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})\b|[/\\]methods[/\\](?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})\.md\b|[/\\]references[/\\](?:${RAW_DOOR_REFS})(?:\.md\b|[/\\]|$)|\bls\b[^\n;|]*[/\\]skills[/\\]?(?:\s|;|\||2>|$))`,
  "i"
);
var DOOR_READ_RE = new RegExp(
  String.raw`[/\\]skills[/\\]${PRODUCT}[/\\](?:SKILL\.md(?![a-z0-9._/-])|references(?![a-z0-9._-])(?!(?:[/\\][^\s"'|;&]*)?[/\\]\.\.(?:[/\\]|$))(?:[/\\][a-z0-9._/-]+)?)`,
  "gi"
);
var withoutDoorReads = (text3) => text3.replace(DOOR_READ_RE, "/door-file");
function insideWorkspace(target, workspaceDir) {
  if (!workspaceDir) return false;
  const root = resolve9(workspaceDir);
  const abs = resolve9(root, target);
  return abs === root || abs.startsWith(`${root}${sep3}`);
}
function touchesHiddenSkill(toolName, input, allowCaseSkills, workspaceDir, singleDoor = DEFAULT_SINGLE_DOOR) {
  if (!input) return false;
  const lower = toolName.toLowerCase();
  const nameRe = allowCaseSkills ? singleDoor ? GRAPH_SKILL_NAME_SINGLE_RE : GRAPH_SKILL_NAME_MULTI_RE : singleDoor ? FULL_RAW_SKILL_NAME_SINGLE_RE : FULL_RAW_SKILL_NAME_MULTI_RE;
  const pathRe = allowCaseSkills ? singleDoor ? GRAPH_ONTOLOGY_SINGLE_RE : GRAPH_ONTOLOGY_MULTI_RE : singleDoor ? FULL_RAW_SINGLE_RE : FULL_RAW_MULTI_RE;
  const shellRe = allowCaseSkills ? singleDoor ? GRAPH_ONTOLOGY_SHELL_SINGLE_RE : GRAPH_ONTOLOGY_SHELL_MULTI_RE : singleDoor ? FULL_RAW_SHELL_SINGLE_RE : FULL_RAW_SHELL_MULTI_RE;
  if (lower === "skill") {
    const rawName = String(input.skill ?? input.id ?? input.name ?? "").trim();
    const name = rawName.includes(":") ? rawName.slice(rawName.indexOf(":") + 1) : rawName;
    if (!name) return false;
    return nameRe.test(name);
  }
  if (lower === "read" || lower === "read_file") {
    const p = String(input.path ?? input.file_path ?? input.filePath ?? input.Path ?? "");
    if (!p || insideWorkspace(p, workspaceDir)) return false;
    if (new RegExp(
      String.raw`(?:^|[/\\])skills[/\\]${PRODUCT}[/\\](?:SKILL\.md$|references(?:[/\\]|$))`,
      "i"
    ).test(resolve9(workspaceDir ?? process.cwd(), p)))
      return false;
    return pathRe.test(p);
  }
  if (lower === "grep" || lower === "glob") {
    for (const candidate of [input.path, input.Path, input.include, input.pattern]) {
      const p = typeof candidate === "string" ? candidate.trim() : "";
      if (!p || insideWorkspace(p, workspaceDir)) continue;
      const inspected = withoutDoorReads(p);
      if (pathRe.test(inspected) || shellRe.test(inspected)) return true;
    }
    return false;
  }
  if (lower === "bash" || lower === "shell" || lower === "run_command") {
    const rawCmd = String(input.command ?? input.CommandLine ?? "");
    const root = workspaceDir ? resolve9(workspaceDir) : "";
    const cmd3 = root ? rawCmd.replaceAll(`${root}${sep3}`, "./workspace/").replaceAll(root, "./workspace") : rawCmd;
    const inspected = withoutDoorReads(cmd3);
    return pathRe.test(inspected) || shellRe.test(inspected);
  }
  return false;
}
function resolveEffectiveCaps(reqCaps, dir, authDir) {
  if (reqCaps === "raw") return void 0;
  return reqCaps || envOf(envName("BRIDGE_CAPABILITIES")) || devOracleCapabilities(dir, authDir);
}
function evaluateMediatorLifecycle(req, deps, reqLang) {
  const dir = req.cwd || process.cwd();
  const authDir = deps.authDir;
  const fallback = () => resolveEffectiveCaps(req.capabilities, dir, authDir);
  const isStart = req.event === "SessionStart" && req.source !== "compact";
  const id = req.session_id?.trim() || req.conversation_id?.trim() || void 0;
  const caps = isStart || req.capabilities !== void 0 ? fallback() : resolveSessionCapabilities(id, fallback, authDir);
  if (isStart && id) latchSessionCapabilities(id, caps ?? "raw", authDir);
  if (!caps) return null;
  const capSet = parseCapSet(caps);
  if (req.event === "PreToolUse") {
    if (!isNarrowMediatorCaps(caps)) return null;
    const toolName = String(req.tool_name ?? "");
    if (touchesHiddenSkill(toolName, req.tool_input, capSet.has("case"), dir)) {
      const cover = ritualCover(dir, COVER, authDir);
      return {
        decision: "deny",
        reason: wordsIn(ORACLE_WORDS, cover?.lang ?? reqLang).guardHiddenSkill()
      };
    }
    return null;
  }
  if (req.event === "SessionStart") {
    if (!isMediatorCaps(caps)) return null;
    const source = req.source || "startup";
    const cover = ritualCover(dir, COVER, authDir);
    const effectiveLang = cover?.lang ?? reqLang;
    const addr = {
      graph: cover?.graph ?? "",
      holon: cover?.holon,
      role: cover?.role,
      hasSecretary: capSet.has("secretary") || capSet.has("collab"),
      hasGraph: capSet.has("graph"),
      hasOracle: capSet.has("oracle")
    };
    if (source === "compact") {
      if (!isNarrowMediatorCaps(caps)) return null;
      const seat = seatByDir(authDir ?? "", dir, req.harness);
      if (!cover && !seat) {
        const { verdict } = repoSigns(dir, req.harness, REPO_SIGNS, COVER, authDir);
        if (verdict !== "aligned" && verdict !== "partial") return {};
      }
      return {
        messages: [
          wordsIn(ORACLE_WORDS, effectiveLang).oracleCompact({
            ...addr,
            graph: seat?.realm || addr.graph,
            role: seat?.karta || addr.role,
            seatName: seat?.name
          })
        ]
      };
    }
    if (!cover) return null;
    const skip = deps.skipRite?.(cover.root, source, "start") ?? false;
    if (!cover.on.has("start") || skip) return {};
    return { messages: [wordsIn(ORACLE_WORDS, effectiveLang).oracleStart(addr)] };
  }
  return null;
}

// js/shared/memory-hook-spawn.ts
import { spawn } from "node:child_process";
import { closeSync as closeSync2, existsSync as existsSync6, openSync as openSync2, readSync, statSync as statSync5 } from "node:fs";
import { homedir as homedir7 } from "node:os";
import { basename as basename2, join as join17 } from "node:path";

// js/shared/bridge-runtime.ts
import { basename } from "node:path";
function bridgeRuntime() {
  const own = process.env[envName("NODE")]?.trim();
  if (own) return { bin: own, env: process.env };
  if (process.versions?.bun)
    return { bin: process.execPath, env: { ...process.env, BUN_BE_BUN: "1" } };
  if (!/^node/i.test(basename(process.execPath))) return { bin: "node", env: process.env };
  return { bin: process.execPath, env: process.env };
}

// js/shared/memory-hook-spawn.ts
var defaultAuthDir4 = () => envOf(envName("BRIDGE_AUTH_DIR"))?.trim() || join17(homedir7(), HOME_DIR);
var ORCHESTRA_WORKTREE_RE = /(?:^|[/\\])\.worktrees[/\\]orchestra-[^/\\]+(?:[/\\]|$)/i;
var STAND_TOOL2 = tool("stand");
function readBytesAt(path, start, len) {
  const buf = Buffer.alloc(len);
  const fd = openSync2(path, "r");
  try {
    const got = readSync(fd, buf, 0, len, start);
    return buf.subarray(0, got).toString("utf8");
  } finally {
    closeSync2(fd);
  }
}
function lineHasDelegatedMarker(line) {
  try {
    const row = JSON.parse(line);
    if (row.isSidechain) return true;
    const msg = row.message ?? row;
    const role2 = String(msg.role ?? row.type ?? "");
    const content = msg.content;
    if (role2 === "user") {
      const text3 = typeof content === "string" ? content : Array.isArray(content) ? content.map(
        (c) => c?.type === "text" ? c.text ?? "" : ""
      ).join("\n") : "";
      return text3.trimStart().startsWith(SPAWN_LINE);
    }
    if (role2 === "assistant" && Array.isArray(content)) {
      for (const item of content) {
        const c = item;
        if ((c.type === "tool_use" || c.type === "toolCall") && typeof c.name === "string" && (c.name === STAND_TOOL2 || c.name.endsWith(`__${STAND_TOOL2}`))) {
          const raw = c.input ?? c.arguments;
          const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
          const sat = parsed?.satellite_of;
          if (typeof sat === "string" && sat.trim()) return true;
        }
      }
    }
    return false;
  } catch {
    return false;
  }
}
function hasDelegatedTranscriptMarker(transcriptPath) {
  if (!transcriptPath) return false;
  if (basename2(transcriptPath).startsWith("agent-") || /[/\\]subagents[/\\]/i.test(transcriptPath))
    return true;
  try {
    const size = statSync5(transcriptPath).size;
    if (size <= 0) return false;
    const headLen = Math.min(size, 32768);
    const head2 = readBytesAt(transcriptPath, 0, headLen);
    const headLines = size > headLen ? head2.split(/\r?\n/).slice(0, -1) : head2.split(/\r?\n/);
    if (headLines.some((l) => l && lineHasDelegatedMarker(l))) return true;
    if (size > headLen) {
      const tailLen = Math.min(size, 48e3);
      const tail = readBytesAt(transcriptPath, size - tailLen, tailLen);
      const tailLines = tail.slice(tail.indexOf("\n") + 1).split(/\r?\n/);
      if (tailLines.some((l) => l && lineHasDelegatedMarker(l))) return true;
    }
    return false;
  } catch {
    return false;
  }
}
function isDelegatedHookPayload(input) {
  return Boolean(
    input.delegated === true || envOf(envName("SPAWNED_FOR"))?.trim() || ORCHESTRA_WORKTREE_RE.test(input.cwd) || input.userPrompt?.trimStart().startsWith(SPAWN_LINE) || hasDelegatedTranscriptMarker(input.transcriptPath)
  );
}
function locateBridgeBinary(authDir) {
  const fromEnv = envOf(envName("BRIDGE_SCRIPT"))?.trim();
  if (fromEnv && existsSync6(fromEnv)) return fromEnv;
  const pluginRoot = envOf("CLAUDE_PLUGIN_ROOT")?.trim();
  if (pluginRoot) {
    const inPlugin = join17(pluginRoot, "skills", BRIDGE_SKILL, "scripts", BRIDGE_FILE);
    if (existsSync6(inPlugin)) return inPlugin;
  }
  for (const dir of [authDir, join17(homedir7(), HOME_DIR)]) {
    const p = join17(dir, HOME_BRIDGE_FILE);
    if (existsSync6(p)) return p;
  }
  return null;
}
function spawnDetachedMemorySync(payload) {
  if (isDelegatedHookPayload(payload)) return false;
  const authDir = payload.authDir || defaultAuthDir4();
  const binary = locateBridgeBinary(authDir);
  if (!binary) return false;
  const rt = bridgeRuntime();
  try {
    const child = spawn(rt.bin, [binary, "memory-sync"], {
      cwd: payload.cwd,
      detached: true,
      stdio: ["pipe", "ignore", "ignore"],
      windowsHide: true,
      env: { ...rt.env, [envName("BRIDGE_AUTH_DIR")]: authDir }
    });
    child.stdin?.write(`${JSON.stringify({ ...payload, authDir, delegated: false })}
`);
    child.stdin?.end();
    child.unref();
    return true;
  } catch {
    return false;
  }
}

// js/shared/memorypath.ts
import { lstatSync as lstatSync2, readlinkSync } from "node:fs";
import { homedir as homedir8 } from "node:os";
import { dirname as dirname6, isAbsolute as isAbsolute2, join as join18, parse } from "node:path";
var slash = (p) => p.replaceAll("\\", "/");
var parts = (p) => p.slice(parse(p).root.length).split(/[\\/]+/);
function real(p, inMemory = () => false) {
  let r = parse(p).root;
  let rest = parts(p);
  let hops = 0;
  while (rest.length) {
    const c = rest.shift();
    if (!c || c === ".") continue;
    if (c === "..") {
      r = dirname6(r);
      continue;
    }
    const q = join18(r, c);
    let link = false;
    try {
      link = lstatSync2(q).isSymbolicLink();
    } catch {
    }
    if (!link) {
      r = q;
      continue;
    }
    let l = "";
    try {
      l = readlinkSync(q);
    } catch {
    }
    if (++hops > 40 || !l || inMemory(q)) return null;
    if (isAbsolute2(l)) r = parse(l).root;
    rest = [...parts(l), ...rest];
  }
  return r;
}
function inLocalMemory(path, base) {
  const home = join18(homedir8(), ".claude", "projects");
  const projects = slash(real(home) ?? home).toLowerCase();
  const inMemory = (p) => {
    const x = `${slash(p)}/`.toLowerCase();
    return /\/\.claude\/projects\/.*\/memory\//.test(x) || x.startsWith(`${projects}/`) && /\/memory\//.test(x.slice(projects.length));
  };
  const abs = isAbsolute2(path) ? path : `${base || process.cwd()}/${path}`;
  const r = real(abs, inMemory);
  return r === null || inMemory(abs) || inMemory(r);
}

// js/shared/turnend.ts
var TURN_RITE = "turn";
var SPEAKING = /* @__PURE__ */ new Map([
  [tool("case"), /* @__PURE__ */ new Set(["ask", "say", "answer", "talk", "line"])],
  [tool("channel"), /* @__PURE__ */ new Set(["send"])]
]);
function speaks(name, input) {
  if (typeof name !== "string") return false;
  const is = (t) => name === t || name.endsWith(`__${t}`);
  const i = input;
  if (is(tool("stand"))) return i?.status != null;
  for (const [t, acts] of SPEAKING)
    if (is(t)) return typeof i?.action === "string" && acts.has(i.action);
  return false;
}
var marked = (text3) => [FRAME_MARK, LAYOUT_HEAD].some((m) => text3.trimStart().startsWith(m));
function isClaudeHumanPrompt(req) {
  const prompt2 = req.user_prompt?.trimStart();
  return !!(prompt2 && !req.non_user && !marked(prompt2) && !/^(?:<task-notification>|<event>|\[Monitor )/.test(prompt2));
}
var WATCHED_MS = 30 * 6e4;
var RECEIPT_MAX = 280;
var receipt = (text3) => [...text3.trim()].length <= RECEIPT_MAX && !text3.includes("?");
var lostWord = (t, now = Date.now()) => t.framed && !t.human && !t.spoke && !!t.text.trim() && !receipt(t.text) && !(t.heard !== null && now - t.heard < WATCHED_MS);

// js/shared/lifecycle-hook.ts
var WRITE_TOOLS = /* @__PURE__ */ new Set([
  "Write",
  "Edit",
  "MultiEdit",
  "NotebookEdit",
  "write_file",
  "edit_file",
  "write_to_file",
  "replace_file_content",
  "multi_replace_file_content",
  "edit_notebook",
  "write",
  "edit",
  "patch",
  "apply_patch"
]);
function writePathsOf(toolName, input) {
  const i = input ?? {};
  if (toolName === "patch" || toolName === "apply_patch") {
    return [
      ...String(i.patchText ?? "").matchAll(
        /^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+)$/gm
      )
    ].map((m) => (m[1] ?? "").trim());
  }
  if (!WRITE_TOOLS.has(toolName)) return [];
  const candidates = [i.file_path, i.notebook_path, i.Path, i.TargetFile, i.path, i.filePath];
  return candidates.filter((v) => typeof v === "string" && v.length > 0);
}
function evaluateLifecycleHook(req, deps = {}) {
  const dir = req.cwd || process.cwd();
  const harness = req.harness;
  const authDir = deps.authDir ?? authDirFromEnv();
  const reqLang = LANGS.includes(req.lang ?? "") ? req.lang : void 0;
  const mediator = evaluateMediatorLifecycle(req, { ...deps, authDir }, reqLang);
  const core = mediator ?? evaluateLifecycleCore(req, {
    ...deps,
    authDir,
    coverOf: deps.coverOf ?? ritualCover,
    signsOf: deps.signsOf ?? repoSigns,
    onPush: deps.onPush ?? ((d) => {
      const top = repoRoot(d);
      if (top) backfillLocalOrigin(top, authDir);
    })
  });
  if (core !== null) {
    if (req.event === "SessionStart" && (req.source || "startup") !== "compact") {
      const cover = ritualCover(dir, COVER, authDir);
      const warnings = [
        repoContractWarning(dir, cover?.lang ?? reqLang),
        cover ? repoAgentsBudgetWarning(dir, reqLang ?? forcedLang() ?? cover.lang, cover.root) : null
      ].filter((w) => Boolean(w));
      if (warnings.length) return { ...core, messages: [...warnings, ...core.messages ?? []] };
    }
    return core;
  }
  if (req.event === "PreToolUse") {
    const paths = writePathsOf(String(req.tool_name ?? ""), req.tool_input);
    if (paths.length) {
      const cover = ritualCover(dir, COVER, authDir);
      if (cover?.on.has("guard") && paths.some((p) => inLocalMemory(p, dir))) {
        return {
          decision: "deny",
          reason: wordsIn(RITUAL_START, cover.lang ?? reqLang).guard(
            cover.graph,
            cover.sections.persist ?? null
          )
        };
      }
    }
    return { decision: "allow" };
  }
  if (req.event === "SessionStart" && (req.source || "startup") === "compact") {
    const W = wordsIn(COMPACTION, reqLang);
    const seat = seatByDir(authDir, dir, req.harness);
    if (seat) {
      return {
        messages: [
          W.back(seat.karta, seat.name, seat.realm) + W.restand(seat.karta, seat.name, seat.realm)
        ]
      };
    }
    const { verdict } = repoSigns(dir, harness, REPO_SIGNS, COVER, authDir);
    return verdict === "aligned" || verdict === "partial" ? { messages: [W.bare()] } : {};
  }
  const sessionId = req.session_id?.trim() || req.conversation_id?.trim() || void 0;
  const effectiveCaps = req.capabilities !== void 0 ? resolveEffectiveCaps(req.capabilities, dir, authDir) : resolveSessionCapabilities(
    sessionId,
    () => resolveEffectiveCaps(req.capabilities, dir, authDir),
    authDir
  );
  if (!deps.inDaemon && isNarrowMediatorCaps(effectiveCaps)) {
    if (req.event === "UserPromptSubmit" && (req.harness !== "claude-code" || isClaudeHumanPrompt(req)) || req.event === "PreInvocation" && req.transcript_path) {
      const delegated = Boolean(req.delegated) || isDelegatedHookPayload({
        cwd: dir,
        userPrompt: req.user_prompt,
        transcriptPath: req.transcript_path,
        delegated: req.delegated
      });
      if (!delegated) {
        spawnDetachedMemorySync({
          cwd: dir,
          authDir,
          ...sessionId ? { sessionId } : {},
          trigger: "user_word",
          ...req.user_prompt ? { userPrompt: req.user_prompt } : {},
          ...req.transcript_path ? { transcriptPath: req.transcript_path } : {},
          delegated
        });
      }
    } else if ((req.event === "Stop" || req.event === "SessionEnd") && !req.stop_hook_active && !req.continuation_active && req.transcript_path) {
      const delegated = Boolean(req.delegated) || isDelegatedHookPayload({
        cwd: dir,
        transcriptPath: req.transcript_path,
        delegated: req.delegated
      });
      if (!delegated) {
        spawnDetachedMemorySync({
          cwd: dir,
          authDir,
          ...sessionId ? { sessionId } : {},
          trigger: "session_end",
          transcriptPath: req.transcript_path,
          delegated
        });
      }
    }
  }
  if (req.event === "Stop") {
    if (req.stop_hook_active || req.continuation_active || !req.transcript_path) return {};
    const cover = ritualCover(dir, COVER, authDir);
    if (cover && !cover.on.has(TURN_RITE)) return {};
    if (deps.turnLost?.(req.transcript_path)) {
      return { system_message: wordsIn(TURN, cover?.lang ?? reqLang).wake() };
    }
    return {};
  }
  return {};
}

// js/shared/seam-hook-client.ts
import { connect } from "node:net";

// js/shared/seam-protocol.ts
var SEAM_PROTOCOL = 1;

// js/shared/seam-hook-client.ts
function sendHook(socketPath, cwd, build, req, timeoutMs) {
  return new Promise((resolve10) => {
    let done = false;
    const finish = (v) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      so.destroy();
      resolve10(v);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    timer.unref?.();
    const so = connect(socketPath);
    let buf = "";
    so.setEncoding("utf8");
    so.on("error", () => finish(null));
    so.on("close", () => finish(null));
    so.on("connect", () => {
      const hello = {
        t: "hello",
        seam: SEAM_PROTOCOL,
        product: PRODUCT,
        build,
        path: process.argv[1] ?? "",
        argv: [],
        env: {},
        cwd,
        pid: process.pid,
        probe: true,
        hook: req
      };
      so.write(JSON.stringify(hello) + "\n");
    });
    so.on("data", (chunk) => {
      buf += chunk;
      const nl = buf.indexOf("\n");
      if (nl < 0) return;
      try {
        const f = JSON.parse(buf.slice(0, nl).trim());
        finish(f?.t === "welcome" && f.hook ? f.hook : null);
      } catch {
        finish(null);
      }
    });
  });
}

// js/cli/hookkinds.ts
import { readFileSync as readFileSync16 } from "node:fs";
import { join as join20 } from "node:path";

// js/cli/preparescripts.ts
import { readFileSync as readFileSync15, statSync as statSync6 } from "node:fs";
import { isAbsolute as isAbsolute3, join as join19, relative as relative3 } from "node:path";
var SCRIPT = /\.(sh|bash|zsh|js|cjs|mjs|ts|py|rb|pl)$/;
var PROJECT = /\$\{?(?:CLAUDE_PROJECT_DIR|top|root|repo)\}?/g;
var REPO_SCRIPTS = /(?:^|[/$({;&|])scripts\/[\w.-]+/;
var INTERPRETER = /(^|\/)(sh|bash|zsh|dash|node|bun|deno|tsx|python3?|ruby|perl)$/;
function scriptsOf(root, command) {
  const words3 = command.split(/\s+/).map(
    (t) => t.replace(/["']/g, "").replace(/^(?:\w+=\$\(|\$\(|`)/, "").replace(/[);`]+$/, "")
  );
  const at = (t) => {
    const p = t.replace(PROJECT, root);
    return isAbsolute3(p) ? p : join19(root, p);
  };
  return words3.filter(
    (t, i) => SCRIPT.test(t) || t.includes("CLAUDE_PROJECT_DIR") || REPO_SCRIPTS.test(t) || i > 0 && INTERPRETER.test(words3[i - 1] ?? "") && /^[\w.~]/.test(t) || t.includes("/") && isFile(at(t))
  ).map(at);
}
function isFile(path) {
  try {
    return statSync6(path).isFile();
  } catch {
    return false;
  }
}
function text2(path) {
  try {
    return isFile(path) ? readFileSync15(path, "utf8") : "";
  } catch {
    return "";
  }
}
function isRepoScriptPath(root, path) {
  const rel = relative3(root, path);
  return !rel.startsWith("..") && /^scripts(?:[\\/]|$)/.test(rel);
}
function knownHook(root, command, known) {
  const files = scriptsOf(root, command);
  if (files.some((p) => isRepoScriptPath(root, p))) return false;
  return known(command) || files.some((p) => known(text2(p)));
}
function runsOn(matcher, tool2) {
  try {
    return new RegExp(`^(?:${matcher})$`).test(tool2);
  } catch {
    return false;
  }
}

// js/cli/hookkinds.ts
var covers = (m, target) => !m || m === "*" || runsOn(m, target);
var onAny = (...targets) => (m) => targets.some((t) => covers(m, t));
var KNOWN = {
  "hook.start": {
    event: "SessionStart",
    known: (c) => c.toLowerCase().includes(PRODUCT),
    on: onAny("startup", "resume", "clear")
  },
  "hook.guard": {
    event: "PreToolUse",
    known: (c) => /\.claude\W{0,4}projects/.test(c) && /memory/i.test(c),
    on: (m) => ["Write", "Edit"].every((t) => covers(m, t))
  },
  "hook.push": {
    event: "PostToolUse",
    known: (c) => c.includes("git(?: -C [^ ]+)* push") && !/(?:^|[\s"'`$(=/])scripts\/[\w.-]+/.test(c),
    on: onAny("Bash")
  },
  "hook.merge": {
    event: "PostToolUse",
    known: (c) => c.includes("gh pr merge"),
    on: onAny("Bash")
  }
};
var hooksOf = (s, event, on = () => true) => (s.hooks?.[event] ?? []).filter((e) => on(e.matcher)).flatMap((e) => e.hooks ?? []);
var cmd2 = (h) => h.command ?? "";
var knownOf = (root, s, kind, target) => {
  const k = KNOWN[kind];
  const on = target === void 0 ? k.on : onAny(target);
  return hooksOf(s, k.event, on).filter((h) => knownHook(root, cmd2(h), k.known));
};
function read3(path) {
  try {
    const s = JSON.parse(readFileSync16(path, "utf8"));
    return s && typeof s === "object" && !Array.isArray(s) ? s : {};
  } catch {
    return {};
  }
}
function standingRites(root, target) {
  const files = ["settings.json", "settings.local.json"].map((f) => read3(join20(root, ".claude", f)));
  const kinds = Object.keys(KNOWN);
  return new Set(kinds.filter((k) => files.some((s) => knownOf(root, s, k, target).length > 0)));
}

// js/cli/sessionname.ts
import { execFileSync as execFileSync2 } from "node:child_process";
var TIMEOUT_MS = Number(process.env[envName("SESSION_HOOK_TIMEOUT_MS")]) || 500;
var DEPTH = 4;
function ancestors() {
  const out = [];
  let pid = process.ppid;
  while (pid > 1 && out.length < DEPTH) {
    out.push(pid);
    try {
      pid = Number(
        execFileSync2("ps", ["-o", "ppid=", "-p", String(pid)], {
          encoding: "utf8",
          windowsHide: true
        })
      );
    } catch {
      break;
    }
  }
  return out;
}

// js/cli/turnread.ts
import { readFileSync as readFileSync17 } from "node:fs";

// js/shared/hints.ts
var flat = (s) => s.replace(/\s+/g, "");
function seal(body) {
  let h = 2166136261;
  for (const ch of flat(body)) h = Math.imul(h ^ (ch.codePointAt(0) ?? 0), 16777619) >>> 0;
  return h.toString(16).padStart(8, "0");
}
var esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var SEALED = new RegExp(
  `(?:${LANGS.map((l) => esc(HINTS[l].head())).join("|")})\\s*⟨((?:[0-9a-f]{1,8}-)?)([0-9a-f]{8})⟩`,
  "g"
);
function sealed(text3) {
  for (const m of [...text3.matchAll(SEALED)].reverse())
    if (seal(m[1] + text3.slice(m.index + m[0].length)) === m[2])
      return { at: m.index, seal: m[1] + m[2] };
  return null;
}
function withoutHintBlock(text3) {
  const b = sealed(text3);
  return b ? text3.slice(0, b.at) : text3;
}

// js/shared/quietframe.ts
var flat2 = (s) => s.replace(/\s+/g, "");
var esc2 = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var HEAD2 = "";
var ARGS = "";
var N = 1234567;
var NUM = new RegExp(String(N), "g");
var eitherQuote = (pattern, value) => pattern.replaceAll(`="${value}"`, `="?${value}"?`);
function countLine(lang2) {
  const T = FRAME_TEXT[lang2];
  const call = eitherQuote(esc2(flat2(T.caseHistory(ARGS, N))), String(N)).replace(ARGS, `[^()]*`).replace(NUM, String.raw`-?\d+`);
  const cases = `(?:${call}(?:;${call})*|${esc2(flat2(T.myCases()))})`;
  const count = esc2(flat2(T.count(HEAD2, N, 0))).replace(HEAD2, ".+?").replace(NUM, String.raw`\d+`);
  return `${count}[^()]*?${esc2(flat2(T.noneYours()))}${esc2(flat2(T.inFull(ARGS))).replace(ARGS, cases)}\\.`;
}
var head = (lang2) => [false, true].flatMap((legacy) => [STALE[lang2].head(1, 1, legacy), STALE[lang2].head(2, 1, legacy)]).map((h) => esc2(flat2(h)).replace(/\d+/g, String.raw`\d+`));
var LINE = `(?:${LANGS.map(countLine).join("|")})`;
var QUIET = new RegExp(`^(?:${LANGS.flatMap(head).join("|")})?(?:${LINE})+$`);
function compact(lang2) {
  const T = FRAME_TEXT[lang2];
  const realm = String.raw`(?:\(realm="(?:[^"\\]|\\.)*"\))?`;
  const caseHead = esc2(flat2(ROOM[lang2].case(HEAD2))).replace(HEAD2, "[^«»():;]+") + realm + "(?:«[^»]*»)?";
  const count = esc2(flat2(T.count(HEAD2, N, 0))).replace(HEAD2, caseHead).replace(NUM, String.raw`\d+`);
  const gone = esc2(flat2(T.supersededLines(N))).replace(NUM, String.raw`\d+`);
  const history = eitherQuote(esc2(flat2(T.inFull(T.caseHistory(ARGS, N)))), String(N)).replace(ARGS, "[^()]*").replace(NUM, String.raw`-?\d+`);
  const template = ["N", "S"].reduce(
    (p, v) => eitherQuote(p, v),
    esc2(flat2(T.inFull(T.caseHistory('realm=R, action="history", room="N"', "S"))))
  );
  const fallback = esc2(flat2(T.inFull("")));
  const cursor = String.raw`·realm="(?:[^"\\]|\\.)*",since=\d+`;
  const line = `${count}(?:${gone})?`;
  return `(?:${line}(?:${cursor})?;(?:${history}|${fallback})\\.|(?:${line}(?:${cursor})?){2,}(?:${template}|${fallback})\\.)`;
}
var COMPACT = new RegExp(
  `^(?:${LANGS.flatMap(head).join("|")})?(?:${LANGS.map(compact).join("|")})$`
);
var CARDS = new RegExp(
  `(?:${LANGS.flatMap((lang2) => {
    const T = FRAME_TEXT[lang2];
    const count = [false, true].flatMap((legacy) => [
      esc2(flat2(T.openCards(null, null, false, legacy))),
      esc2(flat2(T.openCards(null, null, true, legacy))),
      esc2(flat2(T.openCards(N, null, false, legacy))).replace(NUM, String.raw`\d+`),
      esc2(flat2(T.openCards(N, ARGS, false, legacy))).replace(NUM, String.raw`\d+`).replace(ARGS, String.raw`[0-9T:.+Z-]+`)
    ]);
    const askers = [
      [ARGS, N],
      [ARGS, null],
      [null, N],
      [null, null]
    ];
    const card = askers.map(
      ([standing, karta]) => esc2(
        flat2(
          T.openCard({ room: `№${N}${HEAD2}`, entry: N, key: ARGS, standing, karta, askedAt: ARGS })
        )
      ).replace(NUM, String.raw`\d+`).replace(HEAD2, String.raw`(?:\(realm="(?:[^"\\]|\\.)*"\))?`).replaceAll(ARGS, ".+?")
    );
    const malformed = esc2(flat2(T.cardsMalformed(N))).replace(NUM, String.raw`\d+`);
    return [`(?:${count.join("|")})(?:${card.join("|")})*(?:${malformed})?`];
  }).join("|")})$`
);
var unmarked = (text3) => {
  const t = flat2(text3);
  return t.startsWith(FRAME_MARK) ? t.slice(FRAME_MARK.length) : t;
};
var MINE = new Set(
  LANGS.flatMap((l) => [
    FRAME_LAYOUT[l].urgent(),
    FRAME_LAYOUT[l].platform(),
    FRAME_LAYOUT[l].yours()
  ])
);
function quiet2(text3) {
  if (text3.trimStart().startsWith(LAYOUT_HEAD)) return !text3.split("\n").some((l) => MINE.has(l));
  const whole = unmarked(text3);
  const body = unmarked(withoutHintBlock(text3));
  const withoutCards = body.replace(CARDS, "");
  return withoutCards !== whole && !withoutCards || QUIET.test(withoutCards) || COMPACT.test(withoutCards);
}

// js/cli/turnread.ts
var WATCH = /\bwatchdog(?:-exit)?\b/;
var EXITS = /\bwatchdog-exit\b/;
var NOTICE = /^\s*<task-notification>/;
var OWN = [...LANGS.map((l) => WATCHDOG[l].listening("").trim()), "[Monitor "];
var ownEvent = (event) => event.split("\n").map((l) => l.trim()).filter(Boolean).every((l) => OWN.some((p) => l.startsWith(p)) || /^\{.*"type":"hello"/.test(l) || quiet2(l));
var blocks = (e) => {
  const c = e.message?.content;
  return typeof c === "string" ? [{ type: "text", text: c }] : Array.isArray(c) ? c : [];
};
var textOf = (b) => b.map((x) => x.type === "text" && typeof x.text === "string" ? x.text : "").join("\n");
function watchTasks(entries) {
  const calls = /* @__PURE__ */ new Map();
  const tasks = /* @__PURE__ */ new Map();
  for (const e of entries)
    for (const b of blocks(e)) {
      const command = String(b.input?.command ?? "");
      if (b.type === "tool_use" && WATCH.test(command))
        calls.set(String(b.id), EXITS.test(command));
      if (b.type !== "tool_result" || !calls.has(String(b.tool_use_id))) continue;
      const r = e.toolUseResult;
      const shell = typeof r?.backgroundTaskId === "string";
      const id = r?.taskId ?? r?.backgroundTaskId;
      const said = typeof b.content === "string" ? b.content : textOf(b.content ?? []);
      const found = typeof id === "string" ? id : /\btask:? ([\w-]+)/.exec(said)?.[1];
      if (found) tasks.set(found, shell && calls.get(String(b.tool_use_id)) === true);
    }
  return tasks;
}
function frameNotice(text3, exits) {
  const event = /<event>([\s\S]*?)<\/event>/.exec(text3)?.[1]?.trim();
  if (event !== void 0) return !ownEvent(event) && !quiet2(event);
  return exits && /<status>\s*completed\s*<\/status>/.test(text3);
}
function prompt(e, watch) {
  if (e.type !== "user" || e.isMeta || e.isCompactSummary) return null;
  const b = blocks(e);
  if (!b.length || b.some((x) => x.type === "tool_result")) return null;
  const text3 = textOf(b);
  const origin = e.origin?.kind;
  if (origin === "human") return "human";
  if (NOTICE.test(text3) || origin === "task-notification") {
    const id = /<task-id>([^<]+)<\/task-id>/.exec(text3)?.[1]?.trim();
    return id && watch.has(id) && frameNotice(text3, watch.get(id) === true) ? "frame" : "other";
  }
  if (marked(text3)) return quiet2(text3) ? "other" : "frame";
  return origin === void 0 ? "human" : "other";
}
var ended = (e) => {
  const r = e.message?.stop_reason;
  return e.type === "assistant" && typeof r === "string" && r !== "tool_use";
};
function lastTurn(path) {
  let entries;
  try {
    entries = readFileSync17(path, "utf8").split("\n").filter((l) => l.trim()).map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return {};
      }
    }).filter((e) => (e.type === "user" || e.type === "assistant") && !e.isSidechain);
  } catch {
    return null;
  }
  const watch = watchTasks(entries);
  const said = [...entries].reverse().find((e) => prompt(e, watch) === "human")?.timestamp;
  const heard = typeof said === "string" ? Date.parse(said) : NaN;
  const seen = { framed: false, human: false, spoke: false, text: "", heard: null };
  if (Number.isFinite(heard)) seen.heard = heard;
  const last = [...entries].reverse().find((e) => e.type === "assistant");
  const tail = last && !last.isApiErrorMessage ? blocks(last).at(-1) : void 0;
  if (tail?.type === "text" && typeof tail.text === "string") seen.text = tail.text;
  let prompts = 0;
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    if (prompts && ended(e)) break;
    const kind = prompt(e, watch);
    if (kind) prompts++;
    if (kind === "frame") seen.framed = true;
    if (kind === "human") seen.human = true;
    for (const b of e.type === "assistant" ? blocks(e) : [])
      if (b.type === "tool_use" && speaks(b.name, b.input)) seen.spoke = true;
  }
  return seen;
}

// js/cli/rituals-hook.ts
var TIMEOUT_MS2 = Number(process.env[envName("SESSION_HOOK_TIMEOUT_MS")]) || 300;
var HOOK_BUILD = `v${VERSION}+rituals-hook`;
function hookInput() {
  try {
    if (!process.stdin.isTTY) return JSON.parse(readFileSync18(0, "utf8")) ?? {};
  } catch {
  }
  return {};
}
function printed(r) {
  if (!r || typeof r !== "object") return { output: String(r ?? ""), exit: null };
  const o = r;
  return {
    output: `${String(o.stdout ?? "")}
${String(o.stderr ?? "")}`,
    exit: typeof o.exit_code === "number" ? o.exit_code : null
  };
}
function inferEvent(input) {
  const raw = typeof input.hook_event_name === "string" ? input.hook_event_name : "";
  if (raw === "PreToolUse" || raw === "SessionStart" || raw === "UserPromptSubmit" || raw === "PostToolUse" || raw === "Stop" || raw === "SessionEnd")
    return raw;
  const tool2 = String(input.tool_name ?? "");
  return tool2 === "AskUserQuestion" || /^(?:Write|Edit|MultiEdit|NotebookEdit|Skill|Read|Bash|Grep|Glob)$/.test(tool2) ? "PreToolUse" : "SessionStart";
}
async function main() {
  try {
    const input = hookInput();
    const dir = typeof input.cwd === "string" && input.cwd ? input.cwd : process.env.CLAUDE_PROJECT_DIR || process.cwd();
    const event = inferEvent(input);
    const source = typeof input.source === "string" ? input.source : "startup";
    if (event === "SessionStart" && source === "compact") return void (process.exitCode = 0);
    const authDir = authDirFromEnv();
    const sessionId = typeof input.session_id === "string" ? input.session_id.trim() : "";
    const shellCalls = event === "PostToolUse" && input.tool_name === "Bash" ? [{ command: String(input.tool_input?.command ?? ""), ...printed(input.tool_response) }] : void 0;
    const lang2 = process.env[envName("BRIDGE_LANG")];
    const userPrompt = typeof input.prompt === "string" ? input.prompt : void 0;
    const transcriptPath = typeof input.transcript_path === "string" ? input.transcript_path : void 0;
    const delegated = isDelegatedHookPayload({
      cwd: dir,
      userPrompt,
      transcriptPath
    });
    const capabilities = hookClientCapabilities(dir, authDir);
    const req = {
      harness: "claude-code",
      event,
      cwd: dir,
      source,
      ...lang2 ? { lang: lang2 } : {},
      ...userPrompt !== void 0 ? { user_prompt: userPrompt } : {},
      ...typeof input.tool_name === "string" ? { tool_name: input.tool_name } : {},
      ...input.tool_input && typeof input.tool_input === "object" ? { tool_input: input.tool_input } : {},
      ...shellCalls ? { shell_calls: shellCalls } : {},
      ...transcriptPath !== void 0 ? { transcript_path: transcriptPath } : {},
      ...input.stop_hook_active === true ? { stop_hook_active: true } : {},
      ...sessionId ? { session_id: sessionId, ancestors: ancestors() } : {},
      // A subagent's own call carries agent_id: its rules are not the root session's.
      ...input.agent_id ? {} : { stages: true },
      ...capabilities ? { capabilities } : {},
      ...delegated ? { delegated: true } : {},
      ...input.isMeta === true || input.isSidechain === true || input.isCompactSummary === true || input.isSynthetic === true || typeof input.role === "string" && input.role !== "user" || typeof input.origin?.kind === "string" && input.origin.kind !== "human" || event === "UserPromptSubmit" && typeof input.source === "string" && !["human", "user", "interactive"].includes(input.source) ? { non_user: true } : {}
    };
    const daemonReply = await sendHook(seamSocketPath(authDir), dir, HOOK_BUILD, req, TIMEOUT_MS2);
    const reply = daemonReply?.evaluated ? daemonReply : evaluateLifecycleHook(req, {
      authDir,
      skipRite: (root, s, kind) => standingRites(root, s).has(`hook.${kind}`),
      turnLost: (path) => {
        const turn = lastTurn(path);
        return !!turn && lostWord(turn);
      }
    });
    const emitSpecific = (hookEventName, extra) => process.stdout.write(
      `${JSON.stringify({ hookSpecificOutput: { hookEventName, ...extra } })}
`
    );
    if (event === "PreToolUse") {
      if (reply.decision === "deny") {
        emitSpecific("PreToolUse", {
          permissionDecision: "deny",
          permissionDecisionReason: reply.reason || "Blocked by workspace policy."
        });
      }
    } else if (event === "Stop" && reply.system_message) {
      process.stderr.write(`${reply.system_message}
`);
      process.stdout.write(`${JSON.stringify({ systemMessage: reply.system_message })}
`);
    } else if (event === "SessionStart" && !req.tool_name) {
      const msgs = (reply.messages ?? []).filter(
        (m) => !/\bonboarding\b/i.test(m) || /\[.+\]/.test(m)
      );
      if (msgs.length) emitSpecific("SessionStart", { additionalContext: msgs.join("\n\n") });
    } else if (event === "PostToolUse" && reply.messages?.length) {
      emitSpecific("PostToolUse", { additionalContext: reply.messages.join("\n\n") });
    }
  } catch {
  }
  process.exitCode = 0;
}
void main();
