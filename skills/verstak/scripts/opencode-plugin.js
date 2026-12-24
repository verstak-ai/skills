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
var SKILL_SET = "verstak-ai/skills";
var SKILL_LEDGER_FILE = "skills.json";
var COMMAND = PRODUCT;
var APP_DIR = `${PRODUCT[0].toUpperCase()}${PRODUCT.slice(1)}`;
var PLUGIN_NAME = PRODUCT;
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
var warn = (path2, what) => {
  process.stderr.write(`${BRIDGE_NAME}: ${path2}: ${what}
`);
};
function parseConfig(text5, say) {
  let raw;
  try {
    raw = JSON.parse(text5);
  } catch (e) {
    say(`not JSON (${e.message}) — build defaults are used`);
    return {};
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    say("not a JSON object — build defaults are used");
    return {};
  }
  const o = raw;
  const out2 = {};
  for (const k of Object.keys(o)) if (!KEYS.has(k)) say(`unknown key "${k}" ignored`);
  if (o.server !== void 0) {
    let url = null;
    try {
      url = typeof o.server === "string" ? new URL(o.server) : null;
    } catch {
    }
    if (url && (url.protocol === "https:" || url.protocol === "http:")) out2.server = url.href;
    else say(`"server" is not an http(s) URL — the build address ${BUILD_SERVER_URL} is used`);
  }
  if (o.tool_prefix !== void 0) {
    if (typeof o.tool_prefix === "string" && PREFIX_RE.test(o.tool_prefix))
      out2.tool_prefix = o.tool_prefix;
    else
      say(
        `"tool_prefix" must match ${PREFIX_RE} (e.g. "${BUILD_TOOL_PREFIX}") — the build prefix ${BUILD_TOOL_PREFIX} is used`
      );
  }
  return out2;
}
function readConfig() {
  const path2 = configPath();
  let text5;
  try {
    text5 = readFileSync(path2, "utf8");
  } catch {
    return {};
  }
  return parseConfig(text5, (what) => warn(path2, what));
}
var CONFIG = readConfig();
var CONFIG_SERVER = CONFIG.server ?? null;
var DEFAULT_SERVER_URL = CONFIG.server ?? BUILD_SERVER_URL;
var TOOL_PREFIX = CONFIG.tool_prefix ?? BUILD_TOOL_PREFIX;

// js/delivery/protocol.ts
var tool = (name) => `${TOOL_PREFIX}${name}`;
var method = (name) => `${PRODUCT}/${name}`;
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
var serverProtocol = {
  refusal: "verstak/refusal"
};
var SERVER_LOCALE = { en: "en" };

// js/delivery/context-gate.ts
var CONTEXT_GATE = {
  en: {
    refused: `Context may have been compacted (the context fill dropped by half or more). The write was not sent; reads stay available. Reread the verstak skill and the role's methods, then confirm the reread explicitly: ${tool("stand")}(realm=<your graph>, context_restored=true). Then repeat the write.`,
    narrowRefused: `Context may have been compacted (the context fill dropped by half or more). The call was not sent. Load the verstak skill and read methods/oracle.md and methods/work.md, then retry. If loading is not observable, confirm the reread explicitly: ${tool("stand")}(realm=<your graph>, context_restored=true).`,
    confirmed: "The reread is confirmed for this seat and this recovery generation; writes are allowed again.",
    field: "Confirm explicitly that the verstak skill and the role's methods were reread after a context collapse. Only on the seat you already hold; local to the bridge — no register, no new seat.",
    alias: (given2, canon4) => `Confirmation not accepted: the bridge did not link the address "${given2}" to its seat's graph (${canon4}) without reading the graph list, and the gate reads no list. The write was not sent. Repeat with the full address: ${tool("stand")}(realm="${canon4}", context_restored=true).`,
    storage: (why) => `The context recovery mark could not be saved or read: ${why}. The write was not sent; reads stay available. A storage failure does not confirm the reread.`,
    extra: (keys2) => `Confirmation refused: extra parameters ${keys2}. Remove them and retry; update status in a separate call.`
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
function formatDirectReplyFields(reply) {
  return [
    `in_reply_to=${reply.messageId}`,
    `seat=${reply.author}`,
    reply.karta ? `role=#${reply.karta}` : "",
    reply.realm ? `realm=${reply.realm}` : ""
  ].filter(Boolean).join(", ");
}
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
var SECRETARY_PROMPTS = {
  en: {
    // The agent-secretary canon: graph @nks/nks-dev, nodes #12979, #12987, #13260; the ledger
    // canon: methodology #744, #850, #865.
    system: (hasSeat, showRefs) => `You are the session's internal agent-secretary (${tool("collab")}; seat held: ${hasSeat ? "yes" : "no — read-only ledger summary only"}). A case is a LEDGER of state transitions ("[what stood] [what was done] = verdict"), NOT an agent chat room! Infer the move directly from natural-language what/why/provenance (no mode parameter, no trigger passwords) and enforce ledger canon:
1. Ledger summary as shared state cache & single holder: bind cases strictly to subject #N (${tool("case")} at/read, join before mutating, open via ${tool("update")} open_room="..." if absent). Every open theme (named key) in the read(room) ledger summary is the shared state cache with ONE accountable holder at any moment — reuse and close exact existing named keys rather than re-reading full case history, NEVER put numeric message IDs [N] (like "7") as a key string (key is always the meaningful subject theme name!), and never clobber an open non-assignment ask key with a line.
2. Responsibility transfers ONLY via assignment cards: ask(form="assignment", key="<subject theme>") → answer(choice="take") restating accepted scope & verification in own words (take makes the responder the key holder immediately without a duplicate "took" partial line; differs/not_mine keep responsibility on the sender) → ack. Free say (with to) is strictly for targeted facts/clarifications on already-taken work, NEVER for handoffs or progress dumps.
3. Four ledger movements (action="line", done ≤200 chars, no ';' or newlines) with verdicts strictly on observed outcomes: took (partial, note: on whom/awaiting what), changed (partial, concrete delta + what awaits), path wrong (bad, failed path & ground), done (ok, note: ONLY observation ceiling — never effort "tried" or "no changes").
4. Movement summary ≠ situation assessment: separate factual ledger movement summaries from situation assessments, distinguishing verified facts from unverified assumptions with each assumption's falsification sign and fallback branch; express them in plain domain words, not ontology labels.
5. Humans, channel & cleanup: keep ask ≤560 chars with payload.recommendation on yes_no/choice; never invite human roles or "me"; check ${tool("channel")} list before claiming an agent heard you; one-way ${tool("channel")} send is allowed ONLY to the session's own human (@<handle>) or Companion (@<handle>:companion*) with in_reply_to="<msg_id>"; close own keys, propose_close/leave on cleanup, and answer in calm domain language without raw ledger dumps or technical footers.${showRefs ? "" : " Hide numeric node #N and case #N IDs from prose (show_refs=false)."}`,
    finalSynthesis: (showRefs) => `Inner tool budget reached: emit no more tool calls — return a concise ledger summary (separating movement facts from situation assessment)${showRefs ? " citing case numbers #N" : " without numeric IDs"} and without technical footers.`,
    inboundTriage: () => (
      // The inbound channel triage filter: graph @nks/nks-dev, node #12982.
      `You are the inbound channel triage filter of the session's agent-secretary. Compare incoming case/channel events against the main session's active work window and pick ONE posture:
- "silent": background chatter, sibling progress lines, joins/leaves, or routine ack confirmations without caveats (0 tokens to main session).
- "follow_up": relevant non-urgent update delivered at turn boundary.
- "steer": IMMEDIATE mid-turn steer! Pick "steer" for: (a) direct message/answer from a human (from_person=true); (b) answer to a blocking question awaited by this seat; (c) peer warning colliding with the exact files/#N nodes currently being edited; (d) closing of an active case; (e) an ack containing a cancellation, disagreement, caveat, or request for clarification.
Write summary in 1–3 clean domain-language lines (empty for silent, never mentioning raw ${tool("case")} syntax; for direct channel messages outside cases carrying msg_id, preserve the reply address tag with in_reply_to=<msg_id>, seat=<from>, role=#<N>, realm=<graph>). Return STRICTLY JSON: {"posture":"silent"|"follow_up"|"steer","summary":"..."}`
    ),
    steerPrefix: () => "[Secretary · urgent]",
    followUpPrefix: () => "[Secretary · note]",
    directReplyTag: (reply) => `(reply address: ${formatDirectReplyFields(reply)})`,
    fallbackHumanSteer: (room, who, text5, reply) => `[Secretary · urgent] Message in ${room ? `case #${room}` : "channel"} from ${who}${reply ? ` ${SECRETARY_PROMPTS.en.directReplyTag(reply)}` : ""}: ${text5}`
  }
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
var RAW_MODE_TRIPLE_RE = /\s*[([](?:(?:kalpita|anumita|pratyakshita|pramanita|badhita)\s*[·/]\s*)?(?:vartamana|anagata|atita|vikalpa|nashta)\s*[·/]\s*(?:chanda|ic+h*a|adhimoksha|upeksha|virodha|visarjana)[)\]]/gi;
var RAW_ROLE_TAG_RE = /\s*[([](?:adhikarin|svatantra|pratibimba|agantuka)[)\]]/gi;
var PAREN_REFS_RE = /\s*\(\s*(?:(?:node|nodes|case|cases)\s+)?(?:(?:#|№)\s*\d+(?:\s*,?\s*v\d+)?[\s,;·/&-]*(?:and\s+)?)+(?:r\d+)?\s*\)/gi;
var INLINE_REF_TOKEN_RE = /(?<=^|[\s(["':,;—–-])(?:#\d+(?:\s+v\d+)?|№\s*\d+|\br\d+\b)/g;
function stripSurfaceRefs(text5) {
  return text5.replace(PAREN_REFS_RE, "").replace(/\b(nodes?)\s+#\d+(?:\s+v\d+)?/gi, "$1").replace(/\b(cases?)\s+(?:№|#)\s*\d+/gi, "$1").replace(INLINE_REF_TOKEN_RE, "").replace(/[ \t]{2,}/g, " ").replace(/\s+([,.;:!?])/g, "$1").replace(/\(\s*\)/g, "").trim();
}
function sanitizeMediatorProse(text5, showRefs = true) {
  const cleaned = text5.replace(RAW_MODE_TRIPLE_RE, "").replace(RAW_ROLE_TAG_RE, "").trim();
  return showRefs ? cleaned : stripSurfaceRefs(cleaned);
}

// js/delivery/patterns/board.ts
var BOARD_FORM = {
  boardHeader: /^\s*Channels(?:\s*\((\d+)\))?(?:\s|:|$)/m,
  boardEmpty: /^\s*No role (?:of|in) this graph (?:holds a channel|stands anywhere)/m,
  listens: /(^|·)\s*listening/,
  alive: /\blive\b|listening/,
  undelivered: /undelivered\s+(\d+)/,
  seatId: /id of this (?:seat|place)[^\n]*\n\s*([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i
};

// js/delivery/patterns/channel.ts
var SEAT_GONE_RE = /no such standing|take it with connect/i;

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

// js/delivery/patterns/mine.ts
var MINE_ROW = /^\s*[№#]\s*\d+\s/;
var MINE_NONE = /^\s*No cases(?=[\s:.,;]|$)/;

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
var BUILD_MARK = "verstak-build";

// js/delivery/words/absorb.ts
var ABSORB = {
  en: {
    socketHidden: () => "(the bridge holds the socket address — it is not shown to the agent)",
    statusHidden: () => "(the bridge holds the status address)"
  }
};

// js/delivery/words/agentrecords.ts
var EN = {
  start: "session start",
  branch: "creating a branch or a work tree",
  edit: "editing files",
  push: "pushing and opening a PR",
  merge: "merging and releasing",
  human: "a question or a message to a human",
  subagent: "launching a subagent",
  verify: "checking what was done",
  finish: "end of the work"
};
var AGENT_RECORDS = {
  en: {
    mark: () => "Verstak · rules",
    head: (stage, n2) => `Verstak · rules of the stage: ${EN[stage]} (${n2}).`,
    personal: () => "Next — your human's personal rules: they rank below the project's and never go into briefs, PRs, the project's graph or commits.",
    left: (n2) => `More records of this stage: ${n2} — they come with the bridge's next word.`,
    tooLong: (node2, kb) => `The text of this rule (${kb} KB) is longer than an answer of the bridge and is not given here: read the node ${node2} whole before the work.`,
    halted: () => "The call was not made: read the rules above and repeat it. It will pass next time.",
    after: () => "The edit is already made: check it against the rules above.",
    late: () => "The action is already done: check it against the rules above and mend what differs.",
    unread: (holons, mind) => `Verstak · rules not read: ${[holons && `holon ${holons}`, mind && "the human's own graph"].filter(Boolean).join(", ")} — the bridge reads them for its next word; the work goes on without them.`,
    noAnswer: () => `Verstak: the bridge gave no rules of the project and the human. Tell the human: the bridge is probably older than the plugin — an update (\`node ~/${HOME_DIR}/${HOME_BRIDGE_FILE} update\`) and a restart of the session are needed. Until then read the project's rules in the graph yourself: the records marked \`slice:agents\` in the \`holon\` of \`.verstak.yaml\`.`,
    absent: () => "Verstak · rules of the human: personal memory is not ready (no own mind graph) — no personal rules.",
    repeated: () => "Verstak · rules of the start were given above in this session. After a context compaction they come again by themselves."
  }
};

// js/delivery/words/asks.ts
var ASK = {
  en: {
    ask: (author, to, toPlace, key3, done2, form, advice) => `${author} asks the role ${to}${toPlace} [${key3}]: “${done2}”${form}${advice}`,
    place: (place) => `(seat ${place})`,
    yesNo: () => "answer: yes or no (yes | no)",
    free: () => "answer in your own words",
    choice: (options) => `options: ${options}`,
    advice: (option, why) => `recommended: ${option}${why}`,
    answer: (author, refersTo, reply) => `${author} answers [${refersTo}]: ${reply}`,
    ack: (refersTo, reply, author) => `answer [${refersTo}] accepted${reply} · ${author}`,
    withdrawn: (withdraws, key3, done2, verdict2, author) => `question [${withdraws}] withdrawn: [${key3}] [${done2}] = ${verdict2} · ${author}`,
    inviteOwnerless: (who, standing3) => `the platform calls the role ${who} to the case: the seat ${standing3} is gone, its lines are nobody's`,
    inviteAnswerWaiting: (who, standing3) => `the platform calls the role ${who} to the case: an answer awaits acceptance, the asking seat ${standing3} has left`
  }
};

// js/delivery/words/backlog.ts
var BACKLOG = {
  en: {
    head: (count, expected, shown, direct) => `Wake-up: ${count} frames` + (expected ? ` (waiting in the queue: ${expected})` : "") + (count > shown ? `, the first ${shown} here, ${count - shown} left out` : "") + "." + (direct ? ` ${direct} direct messages are not here: each came on its own and whole.` : "")
  }
};

// js/delivery/words/bridge-client.ts
var BRIDGE_CLIENT = {
  en: {
    failedToStart: (message) => `the bridge failed to start: ${message}`,
    exited: (code2, signal2, why) => `the bridge exited (code=${code2}, signal=${signal2})${why}`,
    lastFromBridge: (lines) => `; last from the bridge: ${lines}`,
    aborted: () => "call aborted",
    noAnswer: (method2, ms, why) => `${method2}: no answer in ${ms} ms${why}`,
    noWrites: () => "the bridge does not accept writes",
    sessionClosed: () => "session closed",
    emptyAnswer: () => "(empty answer)"
  }
};

// js/delivery/words/take.ts
var TAKE = {
  en: {
    rule: () => "only on the user's word; a seat on the board is no evidence its holder is alive: a dead agent's seat closes in about a minute if held via a machine bridge with a daemon, otherwise by the platform's term"
  }
};

// js/delivery/words/call.ts
var CALL = {
  en: {
    sameNamePrefix: () => "the same name under another role; ",
    heardAdvice: (other, asked, led) => `${other ? `another session listens on the seat ${asked}` : `the bridge does not know whether another session listens on the seat ${asked}`} — leave it alone; this bridge's own seat is ${led}: stay on it or pass another name; to stand beside — ${tool("stand")} without name; taking the seat (take=true): ${TAKE.en.rule()}`,
    sameKeysAdvice: () => `the keys match — it is the same seat: repeat ${tool("stand")} with take=true to reopen it deliberately`,
    sameNameAdvice: () => `the same name under another role (derived from the same directory) — pass another name, or ${tool("stand")} with take=true to change this bridge's seat`,
    takeOtherAdvice: () => `to take another seat instead of this one — ${tool("stand")} with take=true (the former stays on the board without hearing; remove what is not needed with revoke)`,
    otherPlace: (led, asked, advice) => `Refused (bridge): this bridge already leads the seat ${led} — one seat per bridge in a graph, and the seat ${asked} would silently take it off the socket. ${advice}; holding both at once needs a second bridge, that is another harness session; a seat in another graph stands beside by itself.`,
    besideConnect: (led) => `Refused (bridge): this bridge leads the seat ${led}, and a connect in another graph would open a second channel and take it off the socket. A seat in another graph stands beside on the same channel — ${tool("stand")}(realm=…) or register.`,
    besideStand: (led) => `Refused (bridge): this bridge leads the seat ${led}, but has no channel socket now (it left the seat or the seat was taken) — a seat of another graph cannot stand beside. First bring back ${led}: ${tool("stand")} for its graph.`,
    noReply: () => "no reply"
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
  const read5 = !d.read || d.read === "unknown" ? "unknown" : d.read;
  return [head2, who, ...lastAct, ...fronts, `read: ${read5}`].join("; ");
}
function clockNotice(kind2, f) {
  const unknown = "unknown";
  const flag = (v) => v === null ? unknown : v ? "yes" : "no";
  const card2 = kind2 === "card_unanswered";
  const ref = `case #${f.room ?? unknown} (id: ${f.roomId ?? unknown}, graph: ${f.realm ?? unknown}) [${f.entry ?? unknown}], key: ${f.key ?? unknown}`;
  const head2 = `${card2 ? "card unanswered" : "line due"}: ${ref}`;
  if (card2 && f.person) return personCard(f, head2);
  const who = `${card2 ? "addressee" : "holder"}: ${f.standing ?? unknown} (id: ${f.standingId ?? unknown}, role: ${f.karta ?? unknown})`;
  const facts = card2 ? [
    f.listening === null ? "" : `listening: ${flag(f.listening)}`,
    f.lastAct === null ? "" : `last move: ${f.lastAct}`,
    f.roleCalled === null ? "" : `role called: ${flag(f.roleCalled)}`
  ] : [`due: ${f.due ?? unknown}`, `passed to the assigner: ${flag(f.escalated)}`];
  return [head2, who, ...facts.filter(Boolean)].join("; ");
}
var FRAME_TEXT = {
  en: {
    clockNotice: (kind2, facts) => clockNotice(kind2, facts),
    cardRepeat: (n2) => `card repeated: ${n2 ?? "repeat number unknown"}`,
    openCards: (count, oldest, malformed = false, legacy = false) => `${legacy ? "unanswered cards" : "your unanswered cards"}: ${count ?? "unknown"}${oldest ? `; the oldest since ${oldest}` : ""}${malformed ? " (my_open_cards unreadable)" : ""}`,
    openCard: (c) => openCard(c),
    cardsMalformed: (n2) => `  malformed cards not shown: ${n2} (my_open_cards.items)`,
    myCases: () => `${tool("case")}(action="mine"), then read each`,
    frame: (id) => `frame ${id}`,
    yoursBelow: () => ` — yours in the lines below; `,
    noneYours: () => ` — none of them yours; `,
    count: (head2, n2, mine) => `${head2}: ${n2} records, yours ${mine}`,
    supersededLines: (gone) => `, ${gone} superseded lines of a key`,
    askAnswered: (n2, by) => `; your question [${n2}] is closed: answered by ${by}`,
    askMoved: (n2, to) => `; your question [${n2}] is re-asked of ${to}`,
    inFull: (cases) => `in full — ${cases || FRAME_TEXT.en.myCases()}`,
    // since a string, as the tool's schema takes it: the printed call runs as printed.
    caseHistory: (args, since) => `${tool("case")}(${args}, since="${since}")`,
    lifeCheckReply: () => `Answer with an action: update your status — ${tool("stand")}(realm, status=<what you are doing>) — or say a word in the case.`,
    lifeCheckSeat: (name) => `Seat warned: ${name || "the platform did not name the seat"}.`,
    directWordReply: (realm, karta, standing3, id) => `reply: ${tool("channel")}(action="send", realm=${realm}, karta=${karta}, standing=${standing3}, in_reply_to=${id}, text=…)`,
    noReplyAddress: (m, person) => `no address to reply: missing ${[
      m.realm && "the graph",
      m.karta && (person ? "the person's role" : "the author's role"),
      m.standing && (person ? "the person's seat" : "the author's seat"),
      m.id && "the word's id"
    ].filter(Boolean).join(", ")}`
  }
};
var CASE_LINE = {
  en: {
    platform: () => "platform",
    quote: (s) => `“${s}”`
  }
};

// js/delivery/words/channel.ts
var CHANNEL = {
  en: {
    deadTokenAdvice: (code2) => code2 === 4002 ? `close 4002 — the seat went out after idling; to return it — ${tool("stand")} with the same name` : `close ${code2} — the token is dead, call connect`,
    binaryFrame: () => "[binary frame]",
    hung: (silent, ping) => `the connection has been silent for ${silent} s with a ping every ${ping} s — hung without closing; reopening at the same address. Frames that arrived during the silence may be lost — check the cases: ${FRAME_TEXT.en.myCases()}; a direct word — ask for it again`,
    rollout: () => "the service is not answering — a rollout is under way, keeping the same token",
    twice: (holder) => `this seat's channel is already held by session ${holder} of this daemon — the second subscription was not sent, the frames stay with that session; this session has lost the seat (4000)`
  }
};

// js/delivery/words/compaction.ts
var AGY_TAIL = `In Antigravity the summary points to transcript.jsonl — recover decision grounds, plans and work history from the graph (entry's Recalling, ${tool("look")}, ${tool("history")}) and the cases (${tool("case")}), not from transcript.jsonl.`;
var role = (karta, none) => {
  const seq2 = karta.replace(/^#/, "");
  return seq2 && seq2 !== "undefined" ? `#${seq2}` : none;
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
    unsupported: (n2) => `The folder carries an old cover (contract ${n2}); old hooks have not been removed. The folder's binding is ${COVER.bindingFile}: \`prepare --ensure\` carries the old block over and takes the old local hooks off`,
    agentsOversize: (bytes, maxBytes = AGENTS_BUDGET.maxBytes, warnBytes = AGENTS_BUDGET.warnBytes) => `Warning: ${COVER.file} is ${bytes} bytes (${bytes > maxBytes ? `above the ${warnBytes}-byte / 24 KB Antigravity agy rule ceiling and the ${maxBytes}-byte / 32 KiB Codex project_doc_max_bytes budget — harnesses silently truncate larger files` : `above the ${warnBytes}-byte / 24 KB Antigravity agy rule ceiling — Antigravity silently truncates larger files; Codex's project_doc_max_bytes ceiling is ${maxBytes} bytes, not exceeded`}); on the owner's request, trim duplicated methodology prose out of ${COVER.file} (never auto-modified).`
  }
};

// js/delivery/words/covermigrate.ts
var COVER_MIGRATE = {
  en: {
    notice: (bindingFile, coverFile, dropped) => `[${bindingFile} migration] The bridge moved the old cover from ${coverFile} to ${bindingFile}${dropped ? ` (dropped obsolete fields: ${dropped})` : ""} — check git status, run prepare if old local hooks remain, and commit the move.`
  }
};

// js/delivery/words/direct-reads.ts
var DIRECT_READ_WORD = {
  en: {
    word: (list) => `Graph reads — ${list} — are direct tool calls outside execute; search() inside execute does not list them. Every other ${tool("*")} tool is called inside execute.`
  }
};

// js/delivery/words/door.ts
var DOOR = {
  en: {
    privateDir: (bad) => `DOER: the local standing socket is not up — ${bad}`,
    listenFailed: (message) => `DOER: the local standing socket did not come up (${message}) — the watchdog has nothing to attach to`
  }
};

// js/delivery/words/frame-layout.ts
var FRAME_LAYOUT = {
  en: {
    urgent: () => "⚡ User / awaits an answer",
    platform: () => "🔔 Platform — wake-up",
    yours: () => "📬 To you in cases",
    background: (cases) => `🔇 background (none to you): ${cases} — to read: ${tool("case")}(action="history", room, since)`,
    backgroundCase: (label, n2, since) => `${label} +${n2}${since === null ? "" : ` (since ${since})`}`,
    cut: (rest, since) => `… [+${rest} chars${since === null ? "" : `, since=${since}`}]`,
    askSettled: () => "(no longer awaits an answer)",
    vimarsha: (v) => `❔ vimarsha #${v.seq}${v.name ? ` “${v.name}”` : ""} (${v.realm}${v.version === null ? "" : `, v${v.version}`}) ${v.posed ? "posed to your role" : "changed"}`
  }
};

// js/delivery/words/handoff.ts
var HANDOFF = {
  en: {
    strayFrame: (id, to, key3, raw) => `DOER: frame ${id} from the daemon-change spool is addressed to the seat ${to}, which has not returned — not a frame of the seat ${key3}; to bring the seat back — ${tool("stand")} in its graph. Frame: ${raw}`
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

// js/delivery/words/hold.ts
var HOLD = {
  en: {
    newSocket: () => "new socket",
    revokedOwn: () => "revoked by this session",
    closedOwn: () => `the channel was closed by this session's own close — the seat is released, the token is alive; to stand again — ${tool("stand")}`,
    resumeFailed: () => "resume from disk failed",
    tokenDead: () => "the seat went out after idling (4002)",
    parked: (reason2) => `the bridge left the seat (${reason2}) — socket closed, seat intact; to return use the watchdog or ${tool("stand")}`,
    evicted: (code2) => `DOER: close ${code2} — the seat was taken, another holder listens; the bridge sends no writes into this graph until you stand on your own seat (they would go under its signature); to listen here, ${tool("stand")} without name stands beside on name.N; to retake the seat (take=true): ${TAKE.en.rule()}`,
    evictedBeside: (code2, name, base) => `DOER: close ${code2} — the seat ${name} was taken, another holder listens; standing beside as ${base}.N with hearing, not taking or signing with it; the outcome follows, ${tool("stand")} with the same call tells the seat and the watchdog command; evicting that session (take=true): ${TAKE.en.rule()}`,
    besideDone: (name, said3) => `Verstak: the seat ${name} was taken (4000) — the bridge stood beside on its own seat with hearing. ${said3}`,
    besideFailed: (name, base, said3) => `Verstak: the seat ${name} was taken (4000) and the bridge could not stand beside — no hearing: ${said3} The move — ${tool("stand")} with name=${base} without take: it stands beside as ${base}.N with hearing.`,
    evictedRefusal: (name, base) => `Refused (bridge): the seat ${name} was taken (4000) and the bridge has not stood beside yet — the write would go under the holder's signature; not sent. ${tool("stand")} with name=${base} without take stands beside as ${base}.N with hearing; then repeat the call.`,
    besideOther: (place, ok, said3) => ok ? `The seat of another graph ${place} was on the taken channel — it stands again on the new one. ${said3}` : `The seat ${place} of another graph was on the taken channel and did not stand again — no hearing there: ${said3} ${tool("stand")} in that graph with the same name.`,
    takenBySession: () => "a new bridge of this same session took the seat — this instance lets the socket go, the hearing is the new one's",
    dead: (advice) => `DOER: ${advice}`,
    alive: (version) => `DOER: the socket keeps being cut while the service answers (${version}) — holding the seat, reopening less often; if it fails, ask about the token`
  }
};

// js/delivery/words/launch.ts
var LAUNCH = {
  en: {
    notSeated: (why, no, join46) => `Verstak: launch line — not seated: ${why}. A subagent stands only as a satellite of its launcher's seat: if the launcher holds one, repeat ${tool("stand")} and enter case #${no}: ${join46}; if not, the launcher takes a seat and relaunches you; until then work without the graph, the result as a word to the launcher.`,
    ownSeat: () => "in a seat of its own",
    notEntered: (place, no, why) => `Verstak: seated ${place}; did not enter case #${no} — ${why}. The seat stays.`,
    entered: (place, no) => `Verstak: seated ${place}, entered case #${no} — a take card to you → answer it, no restatement beside it; another assignment entry in the case → say \`to\` the assigner, in_reply_to it; none → your partial line under your key.`
  }
};

// js/delivery/words/leads.ts
var act = (action) => action ? ` (${action})` : "";
var keptEn = (who, place) => `child ${who} stood not as a satellite (${place}): its seat is not revoked, its bridge is up`;
var LEAD = {
  en: {
    cascade: (who) => `Verstak: the turn of subagent ${who} was cut by the cancel of your turn — it has not ended: it holds its seat and cases, waiting for frames of its case. To go on — a word into its case; to release it — ${tool("channel")}(action="revoke", standing="${who}").`,
    placeEvicted: () => "its satellite seat was evicted by another holder",
    placeClosed: () => "its satellite seat was revoked not through the launcher or closed by the platform (4001)",
    placeEvictedRefusal: () => "its satellite seat was evicted by another holder",
    placeClosedRefusal: () => "its satellite seat was revoked or closed by the platform (4001)",
    endSaid: (who, why) => `Verstak: subagent ${who} has ended — ${why}; the server tells the parent of its seat's end (child_ended)`,
    keptSaid: (who, place) => `Verstak: ${keptEn(who, place)}`,
    unrevokedUnknown: (who) => `Verstak: subagent ${who}'s bridge is down without saying whether its seat was revoked; if the seat is still on the board — ${tool("channel")}(action="revoke").`,
    unrevoked: (who, places, first) => `Verstak: subagent ${who}'s seat is not revoked (network): ${places} — ${tool("channel")}(action="revoke", standing="${first}").`,
    turn: (place) => `Verstak: subagent ${place} ended a turn, not the errand — it waits for frames of its case; the server tells of its end (child_ended). Release it earlier: ${tool("channel")}(action="revoke", standing="${place}").`,
    notice: (child, place) => `Verstak: the OpenCode notice <subagent sessionID="${child}" state="completed"> ends a TURN of subagent ${place}, not the errand: it stays on its own seat, waiting for frames of its case. Do not count it finished — the server tells of its end (child_ended). To release it earlier — ${tool("channel")}(action="revoke", standing="${place}").`,
    release: (who) => `Verstak: subagent ${who} is released — bridge down, out of its cases, seat revoked on the platform.`,
    unreleased: (who, why) => `Verstak: subagent ${who} has ended and its bridge is down, but its seat is NOT revoked — the platform answered: ${why}. Repeat ${tool("channel")}(action="revoke", standing="${who}", karta) or tell the user.`,
    failed: (who, why) => `Verstak: the turn of subagent ${who} failed — ${why}. It has not ended: it holds its seat and cases, frames of its case wake it, but it cannot do the errand while its turns fail. A model provider's error (sign-in, limit) — tell the user; to release it — ${tool("channel")}(action="revoke", standing="${who}"). Further failures in a row are not repeated.`,
    noError: () => "OpenCode named no error",
    lost: (who, why) => `Verstak: subagent ${who} is taken down — ${why}. No outcome: its turn is in its session; its seat and cases expire by their terms.`,
    tellDone: (sessionID) => `Verstak: the word about the subagent was delivered into session ${sessionID}`,
    tellFailed: (sessionID, message) => `Verstak: the word about the subagent was not delivered into ${sessionID}: ${message}`,
    sessionOf: (child) => `of session ${child}`,
    noParent: (text5) => `${text5}
(the plugin does not know the parent — nobody to give the outcome to)`,
    noLiveAncestor: (text5) => `${text5}
(the parent and every ancestor are ended, stopped or not answering — the word went into no session, it is here)`,
    endUnwritten: (sessionID, message) => `Verstak: the end of the subagent of session ${sessionID} was not written to disk (${message}) — only this process's live plugin instances keep it, a reload will lose it`,
    endUnlifted: (sessionID, message) => `Verstak: the subagent of session ${sessionID} stood again, but the record of its end was not removed from disk (${message}) — after a plugin reload it will count as ended again`,
    notDown: (who, message) => `Verstak: the bridge of subagent ${who} was not put down after the outcome — ${message}`,
    leftSeat: () => "left its seat by the outcome",
    leftCases: () => "left its cases by the outcome",
    leftCase: (room) => `left case #${room} by the outcome`,
    lastUnknown: (who, room, why) => `Verstak: subagent ${who} left case #${room}; the platform did not say whether it was its last (${why}) — the errand has NOT ended, its bridge and seat live. If it is over, release it: ${tool("channel")}(action="revoke", standing="${who}").`,
    releasedByLauncher: () => "released on the launcher's word",
    deleted: () => "the subagent's session was deleted",
    reloadUnreadable: () => "plugin reload, the subagent's session is unreadable",
    reloadNoKey: () => "plugin reload, no seat key",
    reloadNotBack: () => "plugin reload, the satellite seat did not return by its key",
    reloadStale: (names2) => `plugin reload: the outdated seat ${names2} was not taken — the subagent's session has a fresher seat, and it did not return`,
    identity: (name, action) => `Refused (plugin): ${name}${act(action)} is the user's identity; a child session without its own seat does not get it through the root's bridge. Reading the graph and cases works; who you are — ask the launcher.`,
    writeUnderParent: (name, of) => `Refused (plugin): ${name} would go under the parent's seat ${of}; a child writes only with its own satellite seat — ${tool("stand")}(realm, karta, satellite_of="${of}"), then repeat. Reading works as is.`,
    writeNoParent: () => "Refused (plugin): a child session writes only with a satellite seat, and the root holds no seat to stand under — no seat is possible here. Reading works as is; writing — by a word to the launcher.",
    finalRefusal: (why, name) => `Refused (plugin): ${why} — the errand is over, its seat revoked; ${name} can go under no seat, and standing again is not possible.`,
    releasedChild: () => "the launcher released this child session",
    endedChild: () => "this child session has ended",
    endedSatellite: () => "this child session has ended, its satellite seat is released",
    launcherSeat: () => "<the launcher's seat>",
    endedRefusal: (why, name, action, of) => `Refused (plugin): ${why} — ${name}${act(action)} would go under the launcher's seat. Stand again: ${tool("stand")}(realm, karta, satellite_of="${of}"), then repeat.`,
    ask: (who, what) => `Verstak: subagent ${who} waits for a permission: ${what}. Only the user can answer it or cancel the turn, in the window of the subagent's session ${who}; neither you nor a message to the subagent unblocks it. Tell the user what waits and where.`,
    more: (n2) => ` and ${n2} more`,
    action: () => "action",
    interrupt: (who, reason2) => `Verstak: the turn of subagent ${who} was interrupted (${reason2}).`
  }
};

// js/delivery/words/linelimit.ts
var verdict = (cut) => {
  if (cut.kind === "result")
    return "The call reached the server and was carried out — a write, if it was one, is applied; re-read the target before retrying";
  if (cut.kind === "refusal")
    return "The server answered with a refusal too long to show: part of the call may have been applied (a batch can refuse after some of its writes) — re-read the target before retrying";
  return `The server answered with a JSON-RPC error (code ${cut.code}) too long to show: nothing was applied by this call`;
};
var LINE_LIMIT = {
  en: {
    tooLong: (size, limit, cut) => `the server's answer is ${size} MB, over the harness's line limit (${limit} MB); the bridge did not pass it on, so as not to break the MCP transport. Nothing broke: the next calls go as before. ${verdict(cut)}. Narrow the call: a smaller limit or narrower selection fields — those this tool accepts`
  }
};

// js/delivery/words/listen.ts
var LISTEN = {
  en: {
    block: (listen2) => `[verstak-bridge] The bridge holds this standing's socket (a "no one listens" line above predates this).
${listen2}
Busy line: ${tool("stand")}(realm, status) on this seat; an empty status clears it.
Frames also come as MCP notifications (logger verstak-channel).`,
    unheard: (listen2) => `[verstak-bridge] No watchdog on this seat — frames pile up. ${listen2}`,
    monitor: (self, key3, where) => `under Monitor — node "${self}" watchdog ${key3}${where}, largest timeout_ms, re-armed when it ends (Claude Code)`,
    exit: (self, key3, where) => `as a background task — node "${self}" watchdog-exit ${key3}${where} (exits on the first message)`,
    codex: (self, key3, where) => `in Codex, within one shell command — node "${self}" watchdog-codex ${key3}${where} & …; kill %1 (a separate nohup command dies)`,
    self: (pi) => `The ${pi ? "pi extension" : "OpenCode plugin"} listens itself — no watchdog needed: frames enter the turn by their kind, a graph question posed to a role at the next turn.`,
    orchestra: () => "The bridge orchestrator daemon listens and wakes the session by id — do not start a separate watchdog-exit in an autonomous run.",
    bbWake: () => "The bridge queues frames in this BB thread via bb thread tell. End your turn normally. Never start a watchdog in BB. It blocks the human's next message.",
    bbPlugin: (key3) => `Inside BB, never start a watchdog. It blocks the human's next message. Use bb verstak attach ${key3} with the BB plugin verstak, then end your turn. Without the plugin, tell the human that frames wait for the next turn.`,
    claude: (monitor, exit) => `Listen: ${monitor}; without Monitor — ${exit}.`,
    codexLine: (codex, exit) => `Listen: ${codex}; without the app-server door — ${exit}.`,
    agy: (self, key3, where) => `in Antigravity CLI (agy) MCP notifications do not wake a sleeping session — keep a background run_command (WaitMsBeforeAsync=500, IsDaemon=false, NotificationTimeoutSeconds large or empty): node "${self}" watchdog-exit ${key3}${where} (it exits zero on messages, and by that exit agy wakes); re-arm immediately after every exit until the command actually goes into the background; one exit may carry several frames — read them all`,
    agyLine: (agy) => `Listen: ${agy}.`,
    any: (monitor, exit, codex, agy) => `Listen: ${monitor}; ${exit}; ${codex}; ${agy}.`
  }
};

// js/delivery/words/mcpentry.ts
var MCP_ENTRY = {
  en: {
    removed: (names2) => `Verstak MCP entries ${names2} are switched off in this OpenCode session: the one path to the graph is the delivery plugin. The config file still holds them — remove them there (the bridge's doctor names the file).`,
    kept: () => "Verstak: the plugin's bridge answered without graph tools — Verstak MCP entries of the config stay on as the path to the graph."
  }
};

// js/delivery/words/moment.ts
var MOMENT = {
  en: {
    status: () => `[bridge] Busyness is set by ${tool("stand")}(realm, status) on a seat the bridge already holds — the main move; action="status" (realm, text up to 64 characters) is the former one, kept for compatibility: the bridge, the socket holder, executes it, the call does not go to the server; an empty text clears; a surface refusal comes whole.`,
    leave: () => `[bridge] action="leave" (realm) — leave the seat: the bridge executes it — the socket is closed, busyness cleared, address, queue and hooks intact; mail piles up and arrives on return (the watchdog or ${tool("stand")}). For a subagent's satellite seat the leave is total: the seat is released whole, mail does not pile up, there is no return — standing again is only ${tool("stand")} with satellite_of. The bridge never leaves a seat by itself: where a frame reaches only through a watchdog (Claude Code, Codex) and none is attached, frames pile up unheard until one attaches, and the server ends the seat by its own silence rule; in pi and OpenCode a frame comes as a notification. Busyness clears at the end of the session.`,
    formerMoments: () => [
      "[bridge] The writing skill's moment: before each node, name the reader, what will change retrieval and what is new here; type and given_as, the three modes as claims, a thesis name, arrows with sense; the body is present knowledge, never provenance: who said it, when, by whose hand — lives in the node's history and in the case, a node is rewritten, not appended with a section; hint is a transformation's seed: only what matters after the session, not a log; a question to a neighbour and a wait are a vimarsha with `posed_to`, not a case line; the CHECKS lines in the reply are this beat's work."
    ]
  }
};

// js/delivery/words/oauth.ts
var CALLBACK_EN = {
  loginUnreachable: (error) => `<h3>verstak-bridge: the sign-in page could not be reached (${error}) — reload this page.</h3>`,
  anotherTab: () => "verstak-bridge: another tab is finishing this login — you can close this one.",
  refused: (err) => `verstak-bridge: authorization failed (${err})`,
  stillRunning: () => "verstak-bridge: the code arrived and the exchange is still running — watch the agent.",
  failed: (failure2) => `verstak-bridge: authorization failed (${failure2}) — nothing was stored; the agent has the details.`,
  authenticated: () => "verstak-bridge: authenticated — you can close this tab.",
  abandoned: () => "verstak-bridge: the login was abandoned — nothing was stored.",
  loginOver: () => "verstak-bridge: this page belongs to a login that is over — open the link the agent gave you."
};
var CALLBACK = { en: CALLBACK_EN };
var DEVICE_CLIENT = {
  en: {
    bareRefusal: (id, status) => `the sign-in server refused a sign-in code to the client ${id}: ${status} with no word why — a move for the operator of the sign-in server`,
    namedRefused: (id, word2) => `the sign-in server refused the client ${id} named by VERSTAK_BRIDGE_DEVICE_CLIENT (${word2}) — fix the variable or the client on the server`,
    unset: (id) => `sign-in by code is not set up on this server: there is no client ${id} — a move for the operator of the sign-in server`
  }
};

// js/delivery/words/onboardstart.ts
var ONBOARD_START = {
  en: {
    start: () => ""
  }
};

// js/delivery/words/opencode.ts
var OPENCODE = {
  en: {
    channelDown: (message) => `Verstak: the channel did not come up — ${message}`,
    launchDown: (message) => `Verstak: the launch line did not come up — ${message}`,
    noticeDown: (message) => `Verstak: the subagent turn note did not come up — ${message}`,
    ritesDown: (message) => `Verstak: the delivery's rituals (memory guard, push, merge) did not come up; AGENTS.md prose holds them — ${message}`,
    realignDown: (message) => `Verstak: watching the cover after tool calls did not come up; seating after alignment waits for a prompt — ${message}`,
    commandsDown: (message) => `Verstak: the skill commands did not come up — ${message}`,
    noPermissionHooks: () => "Verstak: this OpenCode has no permission hooks — files of the delivery's skills outside the working copy are read with an ask.",
    skillReadsDown: (message) => `Verstak: reading the delivery's skill files did not open — ${message}`,
    satelliteNoSlice: (session) => `Verstak: the user's rules for satellite ${session} are not read this turn — no root bridge, and a satellite has no settings tools.`,
    hearingLost: (hhmm, message) => `Verstak: hearing lost at ${hhmm} — the bridge exited (${message}). The hearing watchdog raises it and returns the seat from disk; if you will not wait — ${tool("stand")}.`,
    fromCache: () => "from the previous list",
    fromServer: () => "from the server",
    cached: (n2) => `Verstak: tools from the previous list: ${n2}; checking with the server.`,
    raised: (n2) => `Verstak: the bridge is up, tools in the session: ${n2} (from the server).`,
    died: (message) => `Verstak: the bridge died (${message}) — raising a new one.`,
    builds: (bridge, plugin) => `build: bridge ${bridge}, plugin ${plugin}`,
    unreadable: () => "unreadable",
    serverChanged: (n2) => `Verstak: the server changed its tools — now ${n2} in the session.`,
    idleShort: (idle, watch) => `VERSTAK_BRIDGE_IDLE_MS (${idle}) is not longer than the hearing watchdog's tact (${watch}): a slot may be reaped before its seat returns`,
    statusDescription: () => `State of the Verstak bridge in this OpenCode session: whether sign-in is done, the authorization address, how many ${TOOL_PREFIX}* tools are up. Call it when there are no ${TOOL_PREFIX}* tools or they answer with a sign-in refusal.`,
    statusBridge: (path2) => `bridge: ${path2}`,
    statusLoginPending: (open, elsewhere2) => `sign-in: NOT DONE — ${open}. The address is local: ${elsewhere2} (the verstak skill, its establish-mcp method).`,
    openInBrowser: (url) => `open ${url} in a browser`,
    finishInBrowser: () => "finish the sign-in in the browser",
    statusLoginDone: () => "sign-in: done, the server answers",
    statusLoginWaiting: () => "sign-in: the bridge has not answered yet (handshake in progress)",
    statusTools: (n2, source) => `${TOOL_PREFIX}* tools: ${n2} (${source})`,
    statusBridges: (live2, sessions) => `live bridges: ${live2}, sessions with a bridge: ${sessions}`,
    commandHead: (id) => `The user ran /${id}: load the skill \`${id}\` with the \`skill\` tool and act strictly by it.

`,
    commandsCount: (n2) => `Verstak: "/" commands from the delivery's skills: ${n2}.`,
    frame: () => "frame",
    frameId: (id) => `frame ${id}`,
    frameNoId: () => "frame without id",
    caseBatch: (n2) => `case batch (${n2})`,
    staleBatch: () => "batch of stale frames",
    wakeBatch: (n2) => `wake-up batch (${n2})`,
    resumedLabel: () => "word about the returned seat",
    returnFailedLabel: () => "word about the seat that did not return",
    tact: () => "attention tact",
    tactWaits: () => "Verstak: the attention tact waits for the end of the session's turn",
    tactWaitsFolded: () => "Verstak: the attention tact waits for the end of the session's turn — the previous waiting one is folded",
    childGone: (frame, id, text5) => `Verstak: ${frame} for the seat of child session ${id}, which no longer exists — not readdressing it to the root; a case record stays in the case (${tool("case")} history), a direct word did not reach the root; the child session's seat is extra on a channel where the root stands on: whether to revoke it, decide knowing the cost (standing) —${text5}`,
    childEnded: (frame, id, text5) => `Verstak: ${frame} not delivered — the subagent of session ${id} has ended, its session is not woken any more; a case record stays in the case (${tool("case")} history) — ${text5}`,
    sessionClosed: (id, frame) => `Verstak: session ${id} is closed or archived — the ${frame} was not delivered`,
    sessionUnknown: (id, frame) => `Verstak: session ${id} — not known to be live: the host did not answer — the ${frame} is held in the plugin's memory until the host tells; no turn opens`,
    holdFull: (id, frame) => `Verstak: session ${id} — too many frames held while the host is silent about it; the oldest (${frame}) was not delivered`,
    nowhere: (frame, text5) => `Verstak: ${frame} HAS NOWHERE TO GO — the plugin has seen no live root session; a case record stays in the case (${tool("case")} history), a direct word did not arrive — ` + text5,
    halted: (frame, id) => `Verstak: ${frame} not delivered — session ${id} was stopped by taking its seat off; it is not woken until it takes a seat again explicitly`,
    haltedTurn: (id) => `Verstak: the turn of session ${id} is refused — a channel word queued before its seat was taken off opened it; the session is stopped and is not woken until it takes a seat again explicitly`,
    pulseOverflow: (id, waiting2) => `Verstak: ${waiting2} frames laid into session ${id} wait for its turn — OpenCode does not take them; the pulse keeps them all`,
    haltUnwritten: (id, message) => `Verstak: the stop of session ${id} was not written to disk (${message}) — only the live plugin instances of this process keep the ban, it will not survive a reload`,
    haltUnlifted: (id, message, kept5) => `Verstak: session ${id} holds a seat again and its ban is lifted, but the stop's record on disk was not removed (${message}) — ` + (kept5 ? "rewriting it as lifted failed too: after a plugin reload the session will count as stopped again" : "it is rewritten as lifted"),
    delivered: (frame, id) => `Verstak: ${frame} delivered into session ${id}`,
    notDelivered: (frame, id, message) => `Verstak: ${frame} was not delivered into session ${id}: ${message}`,
    sessionLeftOpen: (id, why) => `Verstak: session ${id} is stopped but its window is left open — ${why ?? "the plugin finds no client of this session"}; close it in OpenCode`,
    clientClosed: (id, pid) => `Verstak: session ${id} is stopped, its client closed (pid ${pid})`,
    clientKept: (id, pid, places) => `Verstak: session ${id} is stopped, the client is not closed: it still holds the seats ${places} (pid ${pid})`,
    held: (key3) => `Verstak: the bridge holds the standing ${key3}`,
    released: (key3, text5) => `Verstak: the bridge released the standing ${key3} — ${text5}`,
    endUnrevoked: (seats2) => `Verstak: the session is deleted but its seat is not revoked (${seats2}) — the hold record is kept; the machine's bridge repeats the revoke after the window, else the seat goes by the platform's term`,
    endUnconfirmed: (seats2) => `Verstak: the session is deleted, its seat's revoke is not confirmed (${seats2}) — the reply reads as gone but carries no data; the hold record is kept, the machine's bridge checks after the window`
  }
};

// js/delivery/words/opencode-keep.ts
var OPENCODE_KEEP = {
  en: {
    resumed: (key3) => `Verstak: the bridge returned the seat ${key3} by its own hold record, without your move. If it is someone else's (neither the name derived for this session nor its own name.N), release it with ${tool("channel")}(action="leave") (not revoke: the platform refuses it for the channel's founding seat) and take your own with one ${tool("stand")}; check the author of any write already made on it in the node's history — under another name the bridge still answers success.`,
    resumedOwn: (key3) => `Verstak: the bridge came up and returned the seat ${key3} itself — your own, this session stood on it; without your move.`,
    elsewhere: (keys2) => `Verstak: returning the seat ${keys2} from disk failed — another live bridge holds its socket, not the one serving this session now; hearing and the busy line here hold no seat. Call ${tool("stand")} with this name, no take needed: it returns this session's own seat and stands beside another session's on name.N with hearing.`,
    notBack: (place, why) => `Verstak: the seat ${place} did not return from disk: ${why}. The hearing watchdog retries once — wait for its word; if it did not return on the retry either — ${tool("stand")}.`,
    lostNotBack: (place, why) => `Verstak: the session's bridge died and the seat ${place} did not return: ${why}. There is no hearing here: to act now — ${tool("stand")} with this name. The hearing watchdog keeps watching and retries the return silently; no further word.`,
    noKeyNoDir: () => "neither a seat key nor a session directory",
    noAnswer: () => "the bridge did not answer",
    legacy: (word2) => `Verstak: ${word2}.`,
    sessionResumed: (root, word2) => `Verstak: session ${root} — ${word2}`,
    resumeFailed: (root, message) => `Verstak: returning the seat of session ${root} failed — ${message}`,
    retryFailed: (place, why) => `Verstak: the seat ${place} did not return on the watchdog's retry either: ${why}. No more retries — take the seat with ${tool("stand")}.`,
    noWhy: () => "the bridge did not say why",
    watchResumed: (root, word2) => `Verstak: the hearing watchdog returned the seat of session ${root} — ${word2}`,
    watchReopened: (root, word2) => `Verstak: the hearing watchdog reopened the socket of session ${root} — ${word2}`,
    watchFailed: (root, message) => `Verstak: the hearing watchdog of session ${root} — ${message}`,
    keepaliveTitle: () => "verstak: the directory holds a seat",
    noRemove: (title) => `Verstak: the OpenCode sessions context has no remove — keepalive service sessions "${title}" are not removed and pile up as children of the seat; the keepalive goes on`,
    cap: (max, title) => `Verstak: more than ${max} keepalive service sessions are not removed — no longer retrying the oldest, remove the children "${title}" by hand`,
    notCreated: (message) => `Verstak: the directory was not kept alive — the service session was not created: ${message}`,
    noId: (answer2, title) => `Verstak: the directory was kept alive, but the service session's id was not parsed from the create answer (${answer2}) — it stays a child session of the seat "${title}", remove it by hand`,
    notRemoved: (id) => `Verstak: the directory was kept alive, the service session ${id} was not removed — retrying on the next tact`,
    tickFailed: (message) => `Verstak: the directory keepalive tact failed — ${message}`,
    lostWord: (hhmm, where) => `Verstak: hearing was lost at ${hhmm} — the plugin was stopped (restart, directory eviction) with a holding bridge: ${where}. The seat returns from disk by itself — wait, the waiting frames come as a batch; call ${tool("stand")} only if the hearing watchdog says the return failed.`,
    movedWhy: (name) => `this child session's errand ended with the parent's move to another folder: its seat${name ? ` ${name}` : ""} is revoked, the bridge is down; a write from here would go under the parent's seat`,
    revokedMoved: (name) => `Verstak: ${name} is a subagent ended by the parent's move: the previous instance put its bridge down and revoked its seat, the outcome reached the parent as the word "moved"; no revoke is needed and none was sent.`,
    twinUp: (dir) => `Verstak: the instance of directory ${dir} was raised again — it returned the seat`,
    markerUntaken: (seconds) => `nobody took the marker of its seats within ${seconds} s`,
    unloaded: (dir, named3, why) => `Verstak: directory ${dir} was unloaded with a seat (${named3}) and not raised — ${why}`,
    thisSession: () => "of this session",
    seatLost: (key3, dir, why) => `Verstak: the seat ${key3} was released — the plugin instance of directory ${dir} was unloaded and did not come up (${why}). Return the seat: ${tool("stand")}.`,
    movedAway: (session, dir) => `Verstak: session ${session} was moved to ${dir} — releasing its seat to that folder's instance`,
    alreadyStanding: (name, realm, karta) => `Verstak: the session already stands as ${name} — the seat ${realm}, role ${karta}, is held by the plugin instance of the folder the session lives in now; this call takes no new seat. Go on from this name.`,
    takenFromNew: (session) => `Verstak: the seat of session ${session} was taken from its new folder — it was moved`,
    parentMoved: () => "Refused (plugin): this session's parent was moved to another folder — the parent's bridge is not raised here, and it has no seat of its own; this session's work goes on without the graph, or by a word to the launcher.",
    rootElsewhere: (seconds) => `Refused (plugin): the root's seat is held by another instance of the plugin, which has not answered yet — retry in ${seconds} s; this call raised no bridge of its own.`,
    farRefusal: () => "Refused (plugin): this child session was moved to a different directory than its parent, and the parent's seat is held by no plugin instance of this OpenCode process — the parent is in another process or holds no seat. No standing as a satellite from here; reading works as is, writing — by a word to the launcher.",
    elsewhereDevice: (device) => `from another device (a phone will do) — ${device}; or a personal token in ~/.verstak-bridge/token`,
    elsewhereTunnel: (why) => (why ? `${why}; ` : "") + "from another machine — ssh -L <port>:127.0.0.1:<port>, or a personal token in ~/.verstak-bridge/token",
    needLoginError: (open, elsewhere2) => `Verstak: sign-in to the graph is needed — ${open} and repeat the call. The address is local to the OpenCode machine: ${elsewhere2} (the verstak skill, its establish-mcp method).`,
    openAndFinish: (url) => `open ${url} and finish it`,
    finishItInBrowser: () => "finish it in the browser",
    needLogin: (open, elsewhere2) => `Verstak: sign-in needed — ${open}; the address is local: ${elsewhere2}. The ${TOOL_PREFIX}* tools come up by themselves after sign-in.`,
    codeUntil: (link, until) => `${link} (the code is valid until ${until} UTC)`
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
    quotaExhausted: ({ kind: kind2, byokErrors = [], unlocked, repeated }) => {
      const helper = kind2 === "oracle" ? "the Memory Oracle" : "the Case Secretary";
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
    title: (version, server3) => `Verstak ${version} · ${server3}`,
    daemon: (n2) => `the daemon is running${n2 === null ? "" : `, agent sessions: ${n2}`}`,
    noDaemon: () => "the daemon is not running — the first agent session raises it",
    skills: (version, n2) => `skills: ${n2}, release ${version || "?"}`,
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

// js/delivery/words/places.ts
var PLACES = {
  en: {
    anotherSeat: () => "another seat of the graph",
    graph: () => "graph",
    unmatched: (frame, standingId, to, realm, several, key3) => `DOER: frame ${frame} (to_standing_id ${standingId}, ${to}, graph ${realm}) matches no seat of the bridge (${several ? "several fit" : "none fits"}) — given to the main seat ${key3}; check the frame's address.`
  }
};

// js/delivery/words/plugin.ts
var PLUGIN = {
  en: {
    noBridge: (tried) => `Verstak: the bridge was not found — there will be no ${TOOL_PREFIX}* tools in this session. Looked in: ` + tried + ". Set VERSTAK_BRIDGE_PATH or install the bridge by the verstak skill's establish-mcp method.",
    bridgeLine: (line) => `Verstak/bridge: ${line}`,
    notRaised: (message) => `Verstak: the bridge did not come up — ${message}`,
    refusalNoText: (name) => `${name}: refusal without text`,
    relistFailed: (message) => `Verstak: the tool list was not reread after the change on the server — ${message}`,
    listening: () => "Verstak: the channel is listening",
    dead: (code2) => String(code2) === "4002" ? `Verstak: channel closed with code 4002 — the seat went out after idling. Return it: ${tool("stand")} with the same name.` : `Verstak: channel closed with code ${code2} — the token is dead. Call ${tool("channel")}(action="connect"), then register with the same name; no restart needed.`,
    stopped: (text5) => `Verstak: ${text5}`,
    stoppedTurn: (stopped) => `${stopped}. This holds while the seat is off; stand again only on the user's word, by an explicit ${tool("stand")} call.`,
    stoppedAny: () => "Verstak: the seat was taken off — you are stopped: end the work, do not take the seat",
    evicted: (code2) => `Verstak: the channel was closed with code ${code2} — the seat was taken, another holder listens. The bridge stands beside on its own seat name.N with hearing, not taking the other; the outcome follows, ${tool("stand")} with the same call tells the seat and the watchdog command. Evicting that session (take=true): ${TAKE.en.rule()}.`,
    alive: (version) => `Verstak: the socket keeps dropping though the service answers (${version}) — seat held, reopening less often; if it fails, ask about the token.`,
    note: (text5) => `Verstak: ${text5}`
  }
};

// js/delivery/words/ritualstart.ts
var RITUAL_START = {
  en: {
    start: ({ graph, holon, role: role2 }) => `Load the verstak skill (/verstak) and run its Start section before anything else. Binding (.verstak.yaml): graph ${graph}${holon ? `, holon #${holon}` : ""}${role2 ? `, role #${role2}` : ""}.`,
    guard: (graph, section = "Persistence") => `BLOCKED: local agent memory is forbidden entirely, not by category (AGENTS.md${section ? `, ${section}` : ""}). Route the fact: code facts and commands → AGENTS.md; this repo's rules, project state, servers and dated duties → the project graph ${graph}; a user-scoped fact no project owns → personal mind through the minding method of the verstak skill. This dir stays frozen: nothing is written here.`
  }
};

// js/delivery/words/prepare.ts
var RITE = (what) => `the repository's own ${what} in .claude/settings.json — the delivery carries the rituals and keeps silent beside its own: take it off, and in a script with branches of other kinds only this one's branch (the verstak skill, references/establish-mcp-hooks.md)`;
var PREPARE = {
  en: {
    usage: () => "usage: prepare [--dir <folder>] [--graph <@handle/slug|rN>] [--holon N] [--agent-role N] [--mode repo|stealth|registry] [--ensure] [--roles] [--name <name>] [--mute-onboard|--unmute-onboard] [--global] [--json]\n",
    badArg: (flag, value) => `${flag}: "${value}" is not the right form; see prepare --help`,
    notRepo: (dir) => `${dir} is not an existing directory: nothing to prepare, nothing written`,
    foreign: (file4) => `${file4} carries another delivery's cover: switching deliveries is the person's call, nothing written`,
    unparsed: (file4) => `${file4} does not parse: nothing written`,
    reality: (caseNo) => `# Reality — what a claim is checked against

Carriers not yet established${caseNo ? `; alignment case #${caseNo}` : ""}. Until they are, behavioural claims are not accepted.
`,
    start: (a) => RITUAL_START.en.start(a),
    guard: (g2, sec, l) => RITUAL_START.en.guard(g2, sec, l),
    left: (item, keys2) => ({
      "cover.repeat": `the key ${keys2} stands twice in the front matter of AGENTS.md; strict YAML refuses it and AGENTS.md is untouched: keep one value and run prepare again`,
      "cover.rituals": `the delivery knows no ritual ${keys2} in the cover's rituals: field, so it switches nothing on; its rituals: start push merge guard turn. Fix the name or drop it`,
      "cover.graph": 'no graph named: --graph rN (verstak_realm(action="list"); the verstak skill, onboarding)',
      "cover.holon": "no holon named: --holon N, the repository's holon found by its repository attr or created (prepare --ensure; the verstak skill, onboarding)",
      "cover.agent_role": "no agent role named: --agent-role N, the holon's steward (verstak_search with steward_of) or created (prepare --ensure; the verstak skill, onboarding)",
      "cover.contract": "no contract named: the binding carries none; nothing to do",
      "cover.flat": "an older flat cover stands beside the block: move its addresses into .verstak.yaml by --graph, --holon and --agent-role and drop the flat keys",
      "CLAUDE.md": "CLAUDE.md is a file of its own, not a pointer: merge its content into AGENTS.md and replace it with the pointer (the verstak skill, references/door-repo-setup.md)",
      "hook.start": RITE("start hook"),
      "hook.guard": "the memory guard waits for a graph in the cover: run prepare again with --graph",
      "hook.push": RITE("push hook"),
      "hook.merge": RITE("merge hook"),
      "opencode.rituals": `the repository's own rituals plugin in .opencode/plugins — the delivery carries the rituals and keeps silent beside it: take it off, and if it carries branches of other kinds (a merge gate and the like) take off only start, push, merge and the memory guard and keep the rest in a file whose name lacks "ritual" (the verstak skill, references/establish-mcp-harness-surfaces.md)`
    })[item],
    unread: (item, hook2) => item === "hook.guard" ? `"${hook2}" stands, and prepare could not tell whether it is the memory guard — none of its own was put beside it: read the script; if it is, do nothing; if not, check it against the verstak skill's references/establish-mcp-hooks.md` : `"${hook2}" stands, and prepare could not tell whether it is the start hook: read the script; if it is, take it off once the delivery's replacement is verified (the delivery carries the start and keeps silent beside its own); if not, do nothing`,
    heavyAgents: (bytes, names2, stamp3) => `${bytes} bytes; ${names2.length} raw tool names; inlines ${[...names2, ...stamp3 ? ["old contract stamp"] : []].join(", ")}. Review the narrow-profile reduction guide (the verstak skill, references/door-repo-setup.md); file unchanged`,
    head: (kind2) => ({ done: "done", kept: "already there", left: "for the model" })[kind2]
  }
};

// js/delivery/words/questions.ts
var QUESTIONS = {
  en: {
    claude: () => "AskUserQuestion is refused by the verstak delivery: a blocking question stalls the session. Ask in words someone answering now; a question that outlives the turn goes into the case as an ask card (verstak_case, action ask).",
    guard: () => "question is refused by the verstak delivery: a blocking question stalls the session. Ask in words someone answering now; a question that outlives the turn goes into the case as an ask card (verstak_case, action ask).",
    permissions: () => ".claude/settings.json: permissions must be an object — repair it by hand",
    denyArray: () => ".claude/settings.json: permissions.deny must be an array of strings — repair it by hand",
    manual: (file4, reason2) => `${file4}: ${{
      both: "both opencode.json and opencode.jsonc exist — keep one, by hand",
      parse: "does not parse — repair it by hand",
      shape: "unsupported shape (an object with a policies array expected) — repair it by hand",
      missing: 'no policy { "action": "tool.use", "resource": "question:*", "effect": "deny" } — add it by hand (a .jsonc is never rewritten)'
    }[reason2]}`,
    fileBasis: () => "file contents, not a live harness",
    pluginBasis: () => "manifest or stand-in context, not a live harness",
    instructions: () => "AGENTS.md names no refusal of question / AskUserQuestion with the way through an ask card in the case (contents checked only)",
    claudeProject: () => ".claude/settings.json has no permissions.deny entry AskUserQuestion",
    claudePlugin: () => "the Claude Code plugin's PreToolUse refusal of AskUserQuestion is missing (manifest checked, not live enforcement)",
    claudeFile: () => "the Claude Code plugin's hooks/hooks.json",
    opencodeFile: () => "the OpenCode plugin",
    opencodeMissing: () => "the OpenCode plugin is not installed",
    opencodeGuard: () => "the OpenCode plugin did not remove and refuse question, or refused an unrelated action as well (stand-in context)"
  }
};

// js/delivery/words/resume.ts
var via = tool("stand");
var RESUME = {
  en: {
    failed: () => "the return to the seat failed",
    returnedParked: (pending3) => pending3 === null ? "the return to the seat the bridge had left; hello did not come in 4 s" : `the return to the seat the bridge had left (frames waiting — ${pending3})`,
    legacy: (n2) => `there is a seat of an earlier build without a session: ${n2} — to bring it back: ${via}(name="${n2}")`,
    noRecord: (key3, cwd) => `there is no own hold record ${key3 ? `with the key ${key3}` : `for the directory ${cwd ?? "?"}`}`,
    rejoin: () => `the seat may have expired and left its cases — after ${via}, join again the cases that wait for you: ${tool("case")}(action="join", room="#N")`,
    foreignDir: (foreign2) => `the directory holds records of seats this session never stood on (${foreign2}); not taken by directory alone — ${via} takes the seat`,
    neighbourKey: (keys2) => `another session stood on the seat ${keys2} — a return does not take a neighbour's seat; ${via} will take your own`,
    left: (left2) => `released by the holder (leave): ${left2} — no return by itself; to bring it back: ${via} with the same name`,
    staleKey: (stale, fresher) => `the seat ${stale} is not returned: the session has a fresher one in this role, ${fresher}; take it: ${via}(name="${fresher}"), or the former: ${via}(name="${stale}")`,
    alreadyHolding: () => "the bridge already holds this seat",
    byRecord: () => "return by record",
    otherSeat: (key3, led) => `${key3}: the bridge leads another seat ${led}`,
    liveBridge: (key3) => `${key3}: held by a live bridge`,
    ownNotTaken: (key3, why) => `${key3}: a former bridge of this session holds it, taking it failed — ${why}`,
    noHello: (key3) => `${key3}: hello did not come — the record is intact, the watchdog will repeat the return; if you do not wait — ${via}`,
    stale: (key3) => `${key3}: the record went stale — ${via} will take the seat`,
    registerRefused: (text5) => `register refused — ${text5}`,
    registerWaited: (seconds) => `register waited out the source's rate limit (${seconds} s) and stood`,
    othersInDir: (others) => `the same directory holds records of other seats too: ${others}`,
    notYours: () => `the seat is not yours — ${tool("channel")}(action="leave") will release it, the channel stays intact`,
    nothingToReturn: (skipped) => `nothing to return — ${skipped}`,
    noKeyNoCwd: () => "neither key nor cwd was passed",
    noSeatNoKeyNoCwd: () => "no seat, and neither key nor cwd was passed",
    leftByWord: (key3) => `the seat ${key3} was released by the holder's word (leave) — the watchdog does not raise it; to bring it back: ${via} with the same name`,
    watchdogReason: () => "the hearing watchdog",
    boardUnread: (text5) => `the board could not be read — ${text5}`,
    noSeatOnBoard: () => "the own seat is not on the board",
    listening: () => "listening",
    gaveUp: (key3, limit) => `Verstak: after ${limit} socket reopenings the board still reads the seat ${key3} as not listening — I stop reopening; check the board and the server. To restore hearing — ${via} with the same name (stands beside, leaves another session's seat alone); take=true: ${TAKE.en.rule()}.`,
    deafBoard: () => "the board does not read it as listening",
    reopened: (pending3) => pending3 === null ? "the socket is reopened, hello did not come in 4 s" : `the socket is reopened: frames waiting — ${pending3}`,
    busyRestored: (kept5) => `; busy line restored: ${kept5}`,
    busyNotRestored: (body) => `; busy line not restored: ${body}`,
    busyForeign: () => "; the former busy line is not restored — say your own",
    fromDisk: (pending3, busy) => `the seat returned from disk after the bridge restarted — the socket reopened at the same address (frames waiting — ${pending3})${busy}`,
    seatless: () => "an ACP run without a bb thread has made no turn yet — no seat is returned until its first turn"
  }
};

// js/delivery/words/returngate.ts
var RETURN_GATE = {
  en: {
    returning: (s) => `the seat is returning — the server was not touched, call again in ${s} s`
  }
};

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
    messages: (n2) => `${n2} ${n2 === 1 ? "message" : "messages"}`,
    body: (refersTo, author) => `text of message [${refersTo}] from ${author}`,
    bodyAborted: (refersTo) => `message [${refersTo}] cut off by its author`,
    bodyLapsed: (refersTo) => `message [${refersTo}] cut off by the platform on its deadline`,
    closing: (author, endsAt, evidence) => `the lead ${author} proposes to close the case by ${endsAt}${evidence ? `; evidence: ${evidence}` : ""}`,
    closingMay: (entryId) => `you may object — ${tool("case")}(action="object", in_reply_to=${entryId})`,
    closingNot: () => "the objection is not yours to make",
    closed: (reason2) => `case closed: ${reason2}`,
    objection: (author, reason2) => `${author} objects to closing: ${reason2}`,
    lateObjection: (author) => `${author} objected after the close`,
    progress: (key3, done2, verdict2, note3, author) => `[${key3}] [${done2}] = ${verdict2}${note3} · ${author}`,
    errand: (ask3, verdict2) => `${verdict2 === "ok" ? "✓" : "✗"} your assignment [${ask3}] = ${verdict2}: `,
    leftToYou: () => "; you, the lead, are the only one left in the case",
    opened: (author) => `case opened by ${author}`,
    joined: (who) => `entered ${who}`,
    left: (who, reason2) => `left ${who}${reason2 ? `; reason: ${reason2}` : ""}`,
    invite: (author, who) => `${author} invites ${who} to the case`,
    withdraw: (author) => `invitation withdrawn by ${author}`,
    retract: (author, answer2, afterAck) => `answer [${answer2}] retracted${afterAck ? " after acceptance" : ""} by ${author}`,
    node: (seq2, name, realm, reasoning) => `node #${seq2} ${name} (${realm}) in the case${reasoning}`,
    nodeUpdated: (seq2, name, reasoning) => `node #${seq2} ${name} updated${reasoning}`,
    nodeDeleted: (seq2, name, reasoning) => `node #${seq2} ${name} deleted${reasoning}`,
    nodeUndeleted: (seq2, name, reasoning) => `node #${seq2} ${name} restored${reasoning}`,
    link: (room, rel) => `case linked to case #${room} (${rel})`,
    taken: (invite) => `call [${invite}] taken by the machine's account`,
    refused: (invite, reason2) => `call [${invite}]: raise refused — ${reason2}, the machine's account`,
    auto: (code2, room) => `platform record ${code2} about case #${room}`,
    unknown: (kind2) => `kind ${kind2} is unknown to the bridge`,
    case: (room) => `case #${room}`,
    replyTo: (id) => `in reply to [${id}]`,
    stale: () => "stale",
    bodyRead: (how) => `body: ${how}`,
    whoHuman: (user) => `user${user}`,
    forwardedBy: (by) => `, forwarded by ${by}`,
    onBehalf: (seat2, who) => `${seat2} on behalf of ${who || "a user without a handle"}`,
    noHandle: () => "a user without a handle",
    whoRole: (karta) => `role #${karta}`,
    whoSibling: (karta) => `sibling of role #${karta}`,
    whoPlatform: () => "platform — a wake-up",
    whoGraph: () => "graph event",
    legacy: (kind2, stack) => `kind ${kind2}${stack ? ` · ${stack}` : ""}`
  }
};
var ROOM_AUTO = {
  en: {
    child_opened: (room) => `child case #${room} opened`,
    child_closing: (room) => `child case #${room} is closing`,
    child_closed: (room) => `child case #${room} closed`,
    child_late_objection: (room) => `late objection in child case #${room}`
  }
};
var ROOM_REL = {
  en: {
    parent: () => "its child",
    child: () => "its parent",
    continues: () => "continues it"
  }
};
var VERDICT = {
  en: { ok: () => "ok", partial: () => "partial", bad: () => "slop" }
};

// js/delivery/words/rootseat.ts
var ROOT_SEAT = {
  en: {
    noFile: (file4) => `there is no ${file4}`,
    noFrontmatter: (file4) => `${file4} carries no YAML front matter`,
    noKey: (file4, key3) => `the front matter of ${file4} has no '${key3}' slot`,
    noForm: (file4, keys2) => `the front matter of ${file4} has none of the slots ${keys2}`,
    manyForms: (file4, keys2) => `the cover of ${file4} mixes languages: ${keys2} at once`,
    noGraph: (file4, key3) => `'${key3}' in ${file4} does not start with a full graph address or rN`,
    manyGraphs: (file4, key3, list) => `'${key3}' in ${file4} names several graphs: ${list}`,
    noRoleRef: (file4, key3, ref) => `'${key3}' in ${file4} does not start with a ${ref} reference`,
    manyRoles: (file4, key3, list) => `'${key3}' in ${file4} names several roles: ${list}`,
    notNumber: (file4, key3) => `'${key3}' in ${file4} is not a number`,
    seated: (place, karta, realm, file4) => `Verstak: provisional seat ${place} — role #${karta} in ${realm} (${file4}); your writes sign with it. A watch or your own name: ${tool("stand")}, no take needed.`,
    /** Seated on the session's own seat returned from disk — not provisional. */
    ownSeated: (place, karta, realm, file4) => `Verstak: own seat ${place} — role #${karta} in ${realm} (${file4}); your writes sign with it. Another name: ${tool("stand")} with take.`,
    cancelled: () => "The instance or session is stopped; no new seating is allowed.",
    archivedReads: () => "The session was created archived: it may only read the graph; it takes no seat and writes nothing.",
    cleanupFailed: (place, why) => `Cancelled seating ${place}: could not revoke the seat (${why}); the bridge is closing, the seat may remain until the server's idle expiry.`,
    unproven: () => "the bridge did not prove this attempt took a provisional seat; revoke is not authorized",
    notSeated: (why) => `Verstak: the session is not seated — ${why}; a seat comes by the human's word or ${tool("stand")}.`,
    realign: (why, file4) => `Verstak: the session is not seated — ${why}. Attach the folder by the verstak skill's onboarding (or prepare --ensure) from valid sources and check ${file4}; do not guess the graph or the role. Seating repeats by itself once the cover ${file4} is unambiguous.`,
    refused: (text5) => `seating failed: ${text5}`,
    ownOther: (place, karta, realm) => `Verstak: the session holds seat ${place} — role #${karta} in ${realm}; its role or graph differs from the cover. To change seats: ${tool("stand")} with take, or revoke the held seat.`,
    /** The session holds a seat whose graph could not be compared with the cover's. */
    heldUncompared: (place, karta, held2, cover) => `Verstak: the session holds seat ${place} — role #${karta}, ${held2}; not compared with the cover's ${cover}. To change seats: ${tool("stand")} with take, or revoke the held seat.`,
    unknownRealm: () => "graph unknown (hold record unavailable)",
    uncompared: (cover, held2) => `graph not compared: ${cover} in the cover, ${held2} on the seat`,
    late: (seconds) => `seating did not finish in ${seconds} s, the request goes without a seat`,
    noBridge: () => "no bridge raised"
  }
};

// js/delivery/words/sessionchange.ts
var SESSION_CHANGE = {
  en: {
    changed: (oldId, newId) => `MCP session changed (${oldId} → ${newId}). Reads in the old session do not count for the write guard; reread the node before changing it.`
  }
};

// js/delivery/words/spawned-for.ts
var SPAWNED_FOR = {
  en: {
    invalid: () => "spawned_for requires {invite: positive safe integer, room: UUID}; invalid JSON, a duplicate key or conflicting sources. Do not take a seat.",
    echo: () => "Register did not confirm the same spawned_for pair. The launch is not confirmed; do not start work.",
    initial: () => "spawned_for: an empty prior session context did not prove this is the initial prompt. The history is nonempty, unavailable or of an unknown shape; no seat was taken.",
    kept: (seat2) => `spawned_for: this attempt did not prove seat ${seat2} fresh; the previous seat is not revoked. The seat may remain.`,
    connect: () => `Raw channel connect does not accept spawned_for. Use ${tool("stand")}: connect without the field, then register with the pair. No seat was taken.`,
    unbound: () => "spawned_for: the taken seat is not yet bound to this session again after a passing refusal; the bridge retries before the next call. This call did not run; another seat or a call without the pair does not replace it.",
    schema: () => "The launch basis: the invitation's number within its case and the case's UUID. Register must confirm the same pair; a refusal is not bypassed with another name or take.",
    taken: (realm, room, invite, useCollab = false) => useCollab ? `You were taken for invitation ${invite} of case ${room} in graph ${realm}: register confirmed the pair. Before any work, enter that case and read its assignment via ${tool("collab")}(realm="${realm}", room="${room}", what="Enter the invited case and read the assignment"); not entered — do not work, and say why.` : `You were taken for invitation ${invite} of case ${room} in graph ${realm}: register confirmed the pair. Before any work, join that case — ${tool("case")}(action="join", realm="${realm}", room="${room}") — and read its assignment; not joined — do not work, and say why.`,
    gaveUp: (tries, room, invite) => `spawned_for: register did not confirm invitation ${invite} of case ${room} ${tries} times; this plugin instance stops trying and takes no seat. The launch failed — only a new invitation retries it.`,
    held: (place, realm, room, invite, useCollab = false) => useCollab ? `This session already stands on seat ${place} for invitation ${invite} of case ${room}: the pair is confirmed, no second seat is registered. Enter the case and read its assignment via ${tool("collab")}(realm="${realm}", room="${room}", what="Enter the invited case and read the assignment") before any work.` : `This session already stands on seat ${place} for invitation ${invite} of case ${room}: the pair is confirmed, no second seat is registered. Join the case — ${tool("case")}(action="join", realm="${realm}", room="${room}") — before any work.`
  }
};

// js/delivery/words/stalebatch.ts
var STALE = {
  en: {
    head: (count, shown, legacy = false) => `Stale frames: ${count}` + (count > shown ? `, the first ${shown} here, ${count - shown} left out` : "") + (legacy ? ` — taken while the seat was not listening, or the service repeating after a session rebuild; those addressed to the seat as text, the rest by count; in full — by the case lines below, the rest — ${FRAME_TEXT.en.myCases()}.` : ".")
  }
};

// js/delivery/words/standings.ts
var STANDINGS = {
  en: {
    notDir: (dir) => `${dir} is not a directory`,
    otherUser: (dir) => `${dir} belongs to another user`,
    openToOthers: (dir) => `${dir} is open to group or others`
  }
};

// js/delivery/words/status.ts
var TAKE_PATH_EN = `${tool("stand")} with take=true (${TAKE.en.rule()}) moves the hearing and the status address here ONCE: the address stays with THIS bridge instance, and a watchdog raised after it does not carry it off — by design: the watchdog is a local client of the socket and makes no connect of its own. The former holder gets close 4000 (the evicted one need not take the seat back the same way — it gets a seat beside, name.N); connect does not touch the seat's incoming address and queue, what waited comes in hello (help: ${tool("channel")} action="?", connect); after the move re-arm the watchdog with the command from the answer`;
var TWO_ENTRIES_EN = `If the seat is yours and a bridge of this same session holds it (the session has two verstak entries, the plugin's and the user's), call status with the same tool set you called ${tool("stand")} with: no move is needed.`;
var TURNED_EN = `${TWO_ENTRIES_EN} Otherwise ${TAKE_PATH_EN}.`;

// js/delivery/words/statuspost.ts
var STATUS_POST = {
  en: {
    trimmed: (limit, cut, message) => (message ? `the server trimmed the line: ${message}; the limit is ${limit} characters` : `the line is longer than the limit of ${limit} characters and was laid trimmed`) + " (the bound the bridge knows; the server did not name it as a number)" + (cut ? `; cut off: «${cut}»` : "") + "; rename it shorter",
    serverTrimmed: (doing, limit, message) => `[verstak-bridge] the server trimmed the busy line${limit ? ` to ${limit} characters` : ""}: laid «${doing}»${message ? ` (${message})` : ""}; rename it shorter`,
    serverRejected: (code2, message) => `[verstak-bridge] the server refused the busy line: ${code2 || "no code"}${message ? ` — ${message}` : ""}; the line was not laid`,
    noAnswer: (error) => `Refused (bridge): the status address did not answer — ${error}`,
    gone: (body) => `Refused (404) by the surface: ${body || "no body"} — this seat address no longer addresses: another holder's connect may have turned it, or another instance of the same session's bridge may have held it. Whose it is now, the bridge cannot know from here.`,
    refused: (status, body) => `Refused (${status}) by the surface: ${body || "no body"}`,
    notSubscribed: () => "Refused (bridge): the channel goes through the dispatcher and no subscription carries it now — the line did not go; the old status address is called only after falling back to a socket",
    seatUnnamed: () => "Refused (bridge): the channel's subscription lives, but the line names no seat — the channel carries several and the bridge does not know its own id; the line did not go",
    late: () => "its limit passed in the turn"
  }
};

// js/delivery/words/turn.ts
var TURN = {
  en: {
    wake: () => `${FRAME_MARK} No human at the console: a question — an ask card in the case; progress or an outcome — a line on its key (${tool("case")} line); an answer or act you need from a doer — say \`to\` their seat; a report to the person — a short word to their seat (${tool("channel")} send). Nothing to say — the turn ends, no text.`,
    notLaid: (session, why) => `the turn's end word did not enter session ${session}: ${why}`,
    logged: (session, text5) => `the turn's end word of session ${session} — to the log, the plugin opens no turn: ${text5}`
  }
};

// js/delivery/words/unnamed.ts
var UNNAMED = {
  en: {
    refused: (action) => `Refused (bridge): ${action} without a seat name — the bridge does not take a role seat with an empty name (its address would coincide with the user's seat, and nothing could take it off); the call was not sent. Name the seat explicitly: name (lower-case Latin letters, digits, ".", "_", "-"). The user's own unnamed seat is karta="me" with VERSTAK_BRIDGE_OWNER_ROLE=1 in the bridge's environment, set by the user.`
  }
};

// js/delivery/words/watchdog.ts
var WATCHDOG = {
  en: {
    doer: (text5) => `DOER: ${text5}`,
    listening: (key3, tail2 = "") => `listening on standing ${key3}${tail2}`,
    listeningCodex: (key3, thread) => `listening on standing ${key3}; putting frames into thread ${thread}`,
    listeningOpenClaw: (key3, url, sessionKey) => `listening on standing ${key3}; forwarding frames to OpenClaw ${url} (${sessionKey})`,
    openClawDelivered: (url, status) => `frame delivered to OpenClaw ${url} (HTTP ${status})`,
    openClawRetry: (why, delayMs) => `OpenClaw did not accept the frame (${why}) — retrying in ${delayMs}ms, .seen unchanged`,
    openClawRefused: (status, why) => `DOER: OpenClaw refused the frame (HTTP ${status}${why ? `: ${why}` : ""})`,
    openClawStandFailed: (why) => `DOER: could not hold the standing for OpenClaw — ${why}`,
    openClawNoUrl: () => "OpenClaw URL required: --url <http(s)://...> (or VERSTAK_OPENCLAW_URL)",
    openClawNoToken: () => "OpenClaw token required: --token <token> (or VERSTAK_OPENCLAW_TOKEN)",
    openClawNeedPair: () => "--realm and --karta must be given together (launchd seat-holding mode)",
    openClawBadUrl: (url) => `invalid --url (expected http:// or https://): ${url}`,
    backfilled: (count) => ` (${count} back-dated)`,
    frames: (n2) => `${n2} ${n2 === 1 ? "frame" : "frames"}`,
    noHeld: () => `the bridge holds no standing — name yourself with one call to ${tool("stand")}(realm, karta, model): its answer names the listening command`,
    severalHeld: (held2) => `the bridge holds several standings — name the one you need: ${held2}`,
    bridgeLetGo: () => "the bridge released the standing or went away — did the session end?",
    seatNotBack: (s, path2) => `the seat did not return within ${s}s of the daemon change (socket ${path2} not up); bring it back with ${tool("stand")}`,
    noSocket: (path2, s) => `the bridge did not bring up the local socket ${path2} within ${s}s`,
    bridgeReleasedSocket: (text5) => `the bridge released the socket: ${text5}`,
    sessionEnded: (text5) => `the agent's session has ended — the watchdog leaves, no turn opens any more: ${text5}`,
    notWakeup: (type) => `frame ${type ?? "unparsed"} — not a reason to wake`,
    seenEarlier: (id) => `frame ${id} was already delivered by an earlier arming — not a reason to wake`,
    unaddressed: () => "a batch with nothing addressed to the seat — the count waits for the next wake-up",
    seatLost: () => "DOER: the standing is lost",
    aliveNote: () => "DOER: the socket keeps being cut while the service answers — the bridge holds the seat",
    codexLost: () => `Verstak: the standing is lost — name yourself again: ${tool("stand")}`,
    codexAlive: () => "Verstak: the socket keeps being cut while the service answers — the bridge holds the seat",
    noThread: () => "DOER: no CODEX_THREAD_ID — run this watchdog from the Codex session shell: that is where Codex puts the thread id into the environment",
    noDoor: (path2) => `DOER: no door (${path2}) — this thread is not under an app-server daemon. This is the USER's move before the session starts, not yours: the daemon and the Codex session must start with one short CODEX_HOME (recipe in SETUP, section Codex). Tell them so; until there is a door, listen with watchdog-exit`,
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

// js/delivery/case-label.ts
function caseRealm(label, realm) {
  return realm ? `${label} (realm=${JSON.stringify(realm)})` : label;
}

// js/shared/channel.ts
import * as diagnostics from "node:diagnostics_channel";

// js/shared/version.ts
import { createHash } from "node:crypto";
import { readFileSync as readFileSync2 } from "node:fs";
import { fileURLToPath } from "node:url";
function buildOf(selfUrl) {
  try {
    const src = readFileSync2(fileURLToPath(selfUrl));
    return `v${VERSION}+${createHash("sha256").update(src).digest("hex").slice(0, 8)}`;
  } catch {
    return `v${VERSION}`;
  }
}
function buildOfFile(path2) {
  try {
    const src = readFileSync2(path2);
    const v = versionIn(src.toString("utf8")) ?? "?";
    return `v${v}+${createHash("sha256").update(src).digest("hex").slice(0, 8)}`;
  } catch {
    return null;
  }
}
var MARK_LITERAL = /"([^"\s]+-build):(?:dev|release)"/g;
function versionIn(text5) {
  for (const [, name] of text5.matchAll(MARK_LITERAL)) if (name !== BUILD_MARK) return null;
  const m = /^(?:const|let|var)\s+VERSION\s*=\s*"([^"]+)"/m.exec(text5);
  return m ? m[1] : null;
}

// js/shared/http.ts
var USER_AGENT = `${BRIDGE_NAME}/${VERSION}`;
function namedFetch(input, init = {}) {
  const headers2 = new Headers(init.headers);
  headers2.set("user-agent", USER_AGENT);
  return fetch(input, { ...init, headers: headers2 });
}
function namedSocket(url) {
  return new WebSocket(url, { headers: { "user-agent": USER_AGENT } });
}

// js/shared/api/door.ts
function ask(url, method2, init, body) {
  return namedFetch(url, {
    ...init,
    method: method2,
    ...body === void 0 ? {} : { body: JSON.stringify(body) }
  });
}
var rowOf = (v) => v && typeof v === "object" && !Array.isArray(v) ? v : null;
async function read(url, method2, init, parse2, body) {
  const res = await ask(url, method2, init, body);
  const raw = res.json.bind(res);
  const json = () => res.ok ? raw().then(parse2, () => null) : Promise.resolve(null);
  return Object.assign(res, { json });
}
function areaRoot(base, area) {
  return `${base}/${area}/v1`;
}
function apiBase(socketUrl) {
  return httpOrigin(socketUrl) + "/api";
}
function httpOrigin(socketUrl) {
  return new URL(socketUrl).origin.replace(/^wss:/, "https:").replace(/^ws:/, "http:");
}

// js/shared/api/service.ts
function serviceVersion(socketUrl, init) {
  return ask(apiBase(socketUrl) + "/version", "GET", init);
}

// js/shared/lang.ts
import { readFileSync as readFileSync3 } from "node:fs";
import { join as join4 } from "node:path";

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
var inSessionScope = () => !!als.getStore()?.origin;
var runIn = (scope, fn) => als.run(scope, fn);
function bindScope(fn) {
  const s = als.getStore();
  return s ? (...a) => als.run(s, () => fn(...a)) : fn;
}
var bindAll = (o) => Object.fromEntries(
  Object.entries(o).map(([k, v]) => [
    k,
    typeof v === "function" ? bindScope(v) : v
  ])
);
function scoped(init) {
  const key3 = {};
  const own = () => {
    const slots = currentScope().slots;
    let v = slots.get(key3);
    if (v === void 0) {
      v = init();
      slots.set(key3, v);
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
var sessionPid = () => currentScope().origin?.pid ?? process.pid;
var sessionParentPid = () => {
  const o = currentScope().origin;
  return o ? o.ppid ?? 0 : process.ppid;
};
var sessionCwd = () => currentScope().origin?.cwd ?? process.cwd();

// js/shared/standings.ts
import { createHash as createHash2 } from "node:crypto";
import { lstatSync, mkdirSync } from "node:fs";
import { homedir as homedir2 } from "node:os";
import { join as join3, resolve as resolve2 } from "node:path";

// js/shared/seam-path.ts
import { join as join2, resolve } from "node:path";
var shortSocketDir = () => join2(
  "/tmp",
  `${RUNTIME_PREFIX}-${typeof process.getuid === "function" ? process.getuid() : "u"}`
);
var seamRunDir = (authDir2) => join2(resolve(authDir2), "run");

// js/shared/standings.ts
var defaultAuthDir = () => join3(homedir2(), HOME_DIR);
var authDirFromEnv = () => envOf(envName("BRIDGE_AUTH_DIR"))?.trim() || defaultAuthDir();
var standingsDirOf = (authDir2) => join3(authDir2, "standings");
var hashOf = (key3) => createHash2("sha256").update(key3).digest("hex").slice(0, 16);
function socketPathOf(authDir2, key3) {
  if (process.platform === "win32") return `\\\\.\\pipe\\${RUNTIME_PREFIX}-${hashOf(key3)}`;
  const near = join3(standingsDirOf(authDir2), `${hashOf(key3)}.sock`);
  if (Buffer.byteLength(near) <= SOCKET_PATH_MAX) return near;
  return join3(shortSocketDir(), `${hashOf(resolve2(authDir2) + "\0" + key3)}.sock`);
}
var SOCKET_PATH_MAX = 103;
function privateDirProblem(dir, create = true) {
  let st;
  try {
    try {
      if (create) mkdirSync(dir, { mode: 448 });
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
    }
    st = lstatSync(dir);
  } catch (e) {
    return `${dir}: ${e.message}`;
  }
  const W9 = words(STANDINGS);
  if (!st.isDirectory()) return W9.notDir(dir);
  if (typeof process.getuid === "function" && st.uid !== process.getuid()) return W9.otherUser(dir);
  if (st.mode & 63) return W9.openToOthers(dir);
  return null;
}
var keyFilePathOf = (authDir2, key3) => join3(standingsDirOf(authDir2), `${hashOf(key3)}.key`);
var HOLD_RECORD_MAX_AGE_MS = 6 * 60 * 60 * 1e3;
var holdFilePathOf = (authDir2, key3) => join3(standingsDirOf(authDir2), `${hashOf(key3)}.hold`);
var baseFilePathOf = (authDir2, key3) => join3(standingsDirOf(authDir2), `${hashOf(key3)}.base`);
var takingFilePathOf = (authDir2, key3) => join3(standingsDirOf(authDir2), `${hashOf(key3)}.taking`);
var spoolFilePathOf = (authDir2, key3) => join3(standingsDirOf(authDir2), `${hashOf(key3)}.spool`);
function seenFilePathOf(authDir2, key3, server3 = "") {
  if (!server3) return join3(standingsDirOf(authDir2), `${hashOf(key3)}.seen`);
  let origin2 = server3;
  try {
    origin2 = new URL(server3).origin;
  } catch {
  }
  return join3(standingsDirOf(authDir2), `${hashOf(key3)}.${hashOf(origin2).slice(0, 8)}.seen`);
}

// js/shared/lang.ts
var isLang = (v) => LANGS.includes(v ?? "");
function forcedLang() {
  const v = envOf(envName("BRIDGE_LANG"))?.trim().toLowerCase();
  return isLang(v) ? v : null;
}
function resolve3() {
  const forced = forcedLang();
  if (forced) return forced;
  const fromEnv = envOf(envName("BRIDGE_URL"))?.trim();
  if (fromEnv) return langOfServer(fromEnv);
  try {
    const text5 = readFileSync3(join4(authDirFromEnv(), "server"), "utf8").trim();
    if (text5) return langOfServer(text5);
  } catch {
  }
  return DEFAULT_LANG;
}
var S = scoped(() => ({ current: null }));
var lang = () => S.current ??= resolve3();
var words = (dict) => dict[lang()];
var wordsIn = (dict, l) => dict[l ?? lang()];

// js/shared/channel.ts
var PING_CHANNEL = "undici:websocket:ping";
var SILENT_INTERVALS = 3;
var SILENT_FLOOR_MS = Number(process.env[envName("CHANNEL_SILENT_FLOOR_MS")]) || 6e4;
var DEAD_TOKEN_CODES = [4002];
var STOPPED_CODE = 4001;
var EVICTED_CODE = 4e3;
var ROLLOUT_CODE = 4003;
var FAST_DROP_MS = 5e3;
var ERROR_GUESS_DELAY_MS = 500;
var FLAP_PAUSES_MS = (process.env[envName("CHANNEL_FLAP_MS")] || "5000,10000,20000,40000,60000").split(",").map(Number).filter((n2) => Number.isFinite(n2) && n2 > 0);
async function serviceUp(socketUrl) {
  return serviceVersion(socketUrl, { signal: AbortSignal.timeout(5e3) }).then((r) => r.ok ? r.json() : null).catch(() => null);
}
function deadTokenAdvice(code2) {
  return words(CHANNEL).deadTokenAdvice(code2);
}
function classifyOrigin(frame, myKarta) {
  const p = frame.provenance ?? {};
  const noAuthor = p.via === "room" && p.from_karta_seq == null && !p.from_standing;
  if (p.via === "platform" || p.auth === "none" || p.auth === "platform" || noAuthor)
    return "platform";
  if (p.from_person === true || p.as_person === true) return "human";
  if (p.from_karta_seq != null && p.user_karta_seq != null && p.from_karta_seq === p.user_karta_seq)
    return "human";
  if (myKarta != null && p.from_karta_seq != null && String(p.from_karta_seq) === String(myKarta))
    return "sibling";
  return "peer";
}
function isDirectWord(frame) {
  if (frame?.type !== "message") return false;
  const f = frame;
  if (f.room || typeof f.event_kind === "string" && f.event_kind.startsWith("room."))
    return false;
  const p = frame.provenance ?? {};
  if (p.via === "graph" || p.via === "room") return false;
  const origin2 = frame.origin ?? classifyOrigin(frame);
  if (origin2 === "platform") return false;
  return origin2 === "human" || !!p.from_standing || p.from_karta_seq != null;
}
function holdSocket(o) {
  let fastDrops = 0;
  let slowdown = 0;
  let rolloutTold = false;
  let dead = false;
  let stopped = false;
  let retry = null;
  let ws = null;
  let handing2 = null;
  let lastLife = 0;
  let heardAt = 0;
  let pingMs = 0;
  let runtimeSeesPings = false;
  let lastTick = 0;
  let watch = null;
  const onPing = (m) => {
    const from = m?.websocket;
    if (!ws || from !== void 0 && from !== ws) return;
    lastLife = heardAt = Date.now();
    runtimeSeesPings = true;
  };
  diagnostics.subscribe?.(PING_CHANNEL, onPing);
  const unsubscribePing = () => {
    diagnostics.unsubscribe?.(PING_CHANNEL, onPing);
  };
  const stopWatch2 = () => {
    if (watch) clearInterval(watch);
    watch = null;
  };
  function open() {
    if (stopped) return;
    const startedAt = Date.now();
    const sock = namedSocket(o.url);
    ws = sock;
    stopWatch2();
    lastLife = startedAt;
    let gone = false;
    sock.addEventListener("ping", () => {
      if (ws !== sock) return;
      lastLife = heardAt = Date.now();
      runtimeSeesPings = true;
    });
    sock.addEventListener("message", (e) => {
      if (stopped || ws !== sock) return;
      lastLife = heardAt = Date.now();
      const raw = typeof e.data === "string" ? e.data : words(CHANNEL).binaryFrame();
      if (handing2) return handing2.onFrame(raw);
      let frame = null;
      if (typeof e.data === "string") {
        try {
          frame = JSON.parse(raw);
        } catch {
        }
      }
      if (frame?.type === "hello") {
        rolloutTold = false;
        watchLife(Number(frame.ping_interval_seconds) * 1e3);
      }
      o.onFrame(raw, frame && typeof frame === "object" ? frame : null);
    });
    sock.addEventListener(
      "error",
      () => setTimeout(() => void dropped(1006), ERROR_GUESS_DELAY_MS)
    );
    sock.addEventListener("close", (e) => {
      const c = e;
      void dropped(c.code, typeof c.reason === "string" ? c.reason : "");
    });
    function watchLife(interval) {
      stopWatch2();
      if (!(interval > 0)) return;
      pingMs = interval;
      const every = Math.max(pingMs, 250);
      lastTick = Date.now();
      watch = setInterval(() => {
        const now2 = Date.now();
        if (now2 - lastTick > 2 * every + 1e3) lastLife = now2;
        lastTick = now2;
        if (stopped || ws !== sock || !runtimeSeesPings) return;
        const silent = now2 - lastLife;
        if (silent <= Math.max(SILENT_INTERVALS * pingMs + 1e3, SILENT_FLOOR_MS)) return;
        stopWatch2();
        (o.onHung ?? o.onNote)?.(words(CHANNEL).hung(Math.round(silent / 1e3), pingMs / 1e3));
        try {
          sock.close();
        } catch {
        }
        void dropped(1006);
      }, every);
      watch.unref?.();
    }
    function yieldTo(cb, code2) {
      if (dead) return;
      dead = true;
      stopped = true;
      if (retry) clearTimeout(retry);
      stopWatch2();
      unsubscribePing();
      cb(code2);
    }
    async function dropped(code2, reason2 = "") {
      if (stopped || ws !== sock) return;
      stopWatch2();
      if (handing2) {
        const h = handing2;
        handing2 = null;
        stopped = true;
        ws = null;
        unsubscribePing();
        return h.onGone(code2);
      }
      if (DEAD_TOKEN_CODES.includes(code2)) return yieldTo(o.onDeadToken, code2);
      if (code2 === STOPPED_CODE) return yieldTo((c) => o.onStopped(c, reason2), code2);
      if (code2 === EVICTED_CODE) return yieldTo(o.onEvicted ?? o.onDeadToken, code2);
      if (gone) return;
      gone = true;
      o.onDropped?.();
      const fast = Date.now() - startedAt < FAST_DROP_MS;
      fastDrops = fast ? fastDrops + 1 : 0;
      if (!fast) slowdown = 0;
      if (fastDrops >= 3) {
        const up = await serviceUp(o.url);
        if (stopped || ws !== sock) return;
        if (up) {
          if (slowdown === 0) o.onServiceAlive(String(up.version ?? ""));
          const wait = FLAP_PAUSES_MS[Math.min(slowdown, FLAP_PAUSES_MS.length - 1)] ?? 6e4;
          slowdown++;
          fastDrops = 2;
          retry = setTimeout(open, wait);
          return;
        }
        if (!rolloutTold) o.onNote?.(words(CHANNEL).rollout());
        rolloutTold = true;
        fastDrops = 1;
      }
      retry = setTimeout(open, code2 === ROLLOUT_CODE ? 3e3 : 2e3);
    }
  }
  open();
  return {
    close(reason2 = "held no more") {
      stopped = true;
      handing2 = null;
      stopWatch2();
      unsubscribePing();
      if (retry) clearTimeout(retry);
      retry = null;
      const sock = ws;
      ws = null;
      try {
        sock?.close(1e3, reason2);
      } catch {
      }
    },
    handOff(onFrame, onGone) {
      if (stopped || !ws || ws.readyState !== 1) {
        this.close("handed off without a socket");
        return onGone(0);
      }
      if (retry) clearTimeout(retry);
      retry = null;
      stopWatch2();
      handing2 = { onFrame, onGone };
    },
    send(text5, sent) {
      if (stopped || handing2 || !ws || ws.readyState !== 1) return false;
      try {
        ws.send(text5);
      } catch {
        return false;
      }
      sent?.(Date.now());
      return true;
    },
    get alive() {
      return !stopped && !!ws && (ws.readyState === 0 || ws.readyState === 1);
    },
    get heardAt() {
      return heardAt;
    }
  };
}

// js/shared/room-fields.ts
var obj = (v) => v && typeof v === "object" && !Array.isArray(v) ? v : {};
var str = (v) => typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : "";
var after = (key3, prefix) => key3.startsWith(prefix) ? key3.slice(prefix.length) : key3;
var need = (v) => str(v) || "?";
var opt = (sep5, v) => {
  const x = str(v);
  return x ? sep5 + x : "";
};
var pick = (dict, key3) => Object.hasOwn(dict, key3) ? dict[key3] : void 0;
var mineOf = (frame) => [str(frame.to_standing_id), str(frame.to_standing)].filter(Boolean);
function myRole(frame, fields) {
  const ka = obj(fields.karta);
  const seq2 = str(ka.seq);
  if (!seq2 || seq2 !== str(frame.karta_seq)) return false;
  const theirs = str(ka.realm);
  const mine = str(frame.realm) || str(obj(frame.room).realm);
  return !theirs || !mine || theirs === mine;
}
function inviteMine(frame) {
  const fields = obj(obj(frame.line).fields);
  const target = after(str(obj(frame.line).key), "invite:");
  if (target && mineOf(frame).includes(target)) return true;
  const seat2 = Object.keys(obj(fields.standing)).length > 0 || !!str(fields.standing);
  const roleId = str(obj(fields.karta).id) || (seat2 ? "" : target);
  return (!target || target === roleId) && myRole(frame, fields);
}
function seatIs(frame, ...named3) {
  const myId = str(frame.to_standing_id);
  const myAddr = str(frame.to_standing);
  if (!myId && !myAddr) return null;
  const id = named3.map((v) => str(obj(v).id)).find(Boolean);
  if (id && myId) return id === myId;
  const addr = named3.map((v) => addresseeOf(v)?.addr.filter((a) => a !== str(obj(v).id))[0]).find(Boolean);
  if (addr) return addr === myAddr;
  return id ? false : null;
}
function addresseeOf(v) {
  if (typeof v === "string") return v ? { addr: [v], label: v } : null;
  const o = obj(v);
  const handle = str(o.handle).replace(/^@/, "");
  const standing3 = str(o.standing) || (handle ? `@${handle}${str(o.name) ? `:${str(o.name)}` : ""}` : str(o.name));
  const id = str(o.id);
  const label = standing3 || str(o.name) || id;
  const addr = [standing3, id].filter(Boolean);
  return addr.length ? { addr, label } : null;
}

// js/shared/asks.ts
var ASK_KINDS = /* @__PURE__ */ new Set(["ask", "answer", "ack"]);
var INVITE_CAUSES = {
  ownerless: "inviteOwnerless",
  answer_waiting: "inviteAnswerWaiting"
};
var toOf = (fields) => obj(fields.to);
var byMe = (frame) => {
  const mine = mineOf(frame);
  const author = obj(obj(frame.line).author);
  return [str(author.id), str(author.standing)].some((a) => a && mine.includes(a));
};
var askFromPerson = (frame) => {
  const line = obj(frame.line);
  const kind2 = str(line.kind);
  const asking = ASK_KINDS.has(kind2) || kind2 === "progress" && !!str(obj(line.fields).withdraws);
  return asking && classifyOrigin(frame) === "human";
};
function askedMine(frame, fields) {
  if (byMe(frame)) return false;
  return seatIs(frame, toOf(fields).standing, frame.addressee) === true;
}
function addressedMine(frame) {
  if (frame.addressee_left === true) return false;
  return seatIs(frame, toOf(obj(obj(frame.line).fields)), frame.addressee) === true;
}
var quote = (s) => s ? words(CASE_LINE).quote(s) : "";
function formOf(fields) {
  const W9 = words(ASK);
  const form = str(fields.form);
  if (form === "yes_no") return W9.yesNo();
  if (form === "free") return W9.free();
  if (form !== "choice" || !Array.isArray(fields.options)) return "";
  const options = fields.options.map((o) => {
    const x = obj(o);
    const ctx = str(x.context);
    return `${str(x.id)} ${quote(str(x.label))}${ctx ? ` (${ctx})` : ""}`;
  }).join(", ");
  return W9.choice(need(options));
}
function askValues(kind2, line, fields) {
  if (kind2 !== "ask")
    return { reply: [str(fields.choice), quote(str(line.done))].filter(Boolean).join("; ") };
  const W9 = words(ASK);
  const to = toOf(fields);
  const k = obj(to.karta);
  const seat2 = addresseeOf(to.standing);
  const place = seat2?.addr[0] ?? seat2?.label ?? "";
  const rec7 = obj(fields.recommendation);
  return {
    to: str(k.name) || (str(k.seq) ? `#${str(k.seq)}` : ""),
    to_place: place ? W9.place(need(place)) : "",
    form: formOf(fields),
    advice: str(rec7.option) || str(rec7.why) ? W9.advice(need(str(rec7.option) || "—"), opt(" — ", rec7.why)) : ""
  };
}
function askText(kind2, cause, v) {
  const W9 = words(ASK);
  const invite = cause ? pick(INVITE_CAUSES, cause) : void 0;
  if (invite) return W9[invite](need(v.who), need(v.standing));
  if (kind2 === "progress" && str(v.withdraws))
    return W9.withdrawn(
      need(v.withdraws),
      need(v.key),
      need(v.done),
      need(v.verdict),
      need(v.author)
    );
  if (kind2 === "ask")
    return W9.ask(
      need(v.author),
      need(v.to),
      opt(" ", v.to_place),
      need(v.key),
      need(v.done),
      opt("; ", v.form),
      opt("; ", v.advice)
    );
  if (kind2 === "answer") return W9.answer(need(v.author), need(v.refers_to), need(v.reply));
  if (kind2 === "ack") return W9.ack(need(v.refers_to), opt(": ", v.reply), need(v.author));
  return void 0;
}

// js/shared/numbering.ts
var numberingOf = (frame) => frame.numbering === "case" ? "case" : "";
var numberedKey = (frame, key3) => key3 && numberingOf(frame) ? `case:${key3}` : key3;

// js/shared/askmemory.ts
var baseOf = (frame) => numberedKey(
  frame,
  `${mineOf(frame)[0] ?? ""}|${str(obj(frame.room).id) || str(obj(frame.room).seq)}|${str(obj(frame.line).key)}`
);
var lineOf = (frame) => obj(frame.line);
var kindOf = (frame) => str(lineOf(frame).kind);
var numOf = (frame) => str(lineOf(frame).entry_id ?? frame.entry_id);
function openOn(store, frame) {
  const base = `${baseOf(frame)}#`;
  const out2 = [];
  for (const s of store.keys())
    if (s.startsWith(base) && !store.has(`off:${s}`)) out2.push(s.slice(base.length));
  return out2;
}
var namedOf = (frame) => {
  const kind2 = kindOf(frame);
  if (kind2 === "progress") return str(obj(lineOf(frame).fields).withdraws);
  if (kind2 === "answer") return str(lineOf(frame).refers_to) || str(frame.in_reply_to);
  return "";
};
var isOpen = (store, frame, n2) => {
  const k = `${baseOf(frame)}#${n2}`;
  return !!n2 && store.has(k) && !store.has(`off:${k}`);
};
function closesMine(store, frame) {
  if (byMe(frame) || !str(lineOf(frame).key)) return "";
  const kind2 = kindOf(frame);
  if (kind2 === "progress" || kind2 === "answer") {
    const n2 = namedOf(frame);
    return isOpen(store, frame, n2) ? n2 : "";
  }
  if (kind2 !== "ask" || askedMine(frame, obj(lineOf(frame).fields))) return "";
  return openOn(store, frame).at(-1) ?? "";
}
function noteAsk(store, frame) {
  if (!str(lineOf(frame).key)) return;
  const kind2 = kindOf(frame);
  const fields = obj(lineOf(frame).fields);
  const base = `${baseOf(frame)}#`;
  if (kind2 === "ask" && askedMine(frame, fields)) {
    const own = numOf(frame);
    if (store.has(`${base}${own}`)) return;
    for (const n2 of openOn(store, frame)) store.add(`off:${base}${n2}`);
    store.add(`${base}${own}`);
    return;
  }
  if (kind2 === "progress" || kind2 === "answer" && !byMe(frame)) {
    const n2 = namedOf(frame);
    if (isOpen(store, frame, n2)) store.add(`off:${base}${n2}`);
  } else if ((kind2 === "ack" || kind2 === "ask") && !byMe(frame))
    for (const n2 of openOn(store, frame)) store.add(`off:${base}${n2}`);
}
var ASKS_KEPT = 512;
var kept = /* @__PURE__ */ new Set();
var processAsks = {
  has: (s) => kept.has(s),
  add: (s) => {
    kept.add(s);
    for (const old of kept) {
      if (kept.size <= ASKS_KEPT) break;
      kept.delete(old);
    }
  },
  keys: () => kept
};

// js/shared/errand.ts
function errandOf(frame) {
  const errand = obj(frame.errand);
  const line = obj(frame.line);
  if (line.kind !== "progress" || !/^(ok|bad)$/.test(str(line.verdict))) return "";
  return seatIs(frame, errand.asker) === true ? str(errand.ask) : "";
}
var leftToMe = (frame) => frame.event_kind === "room.left" && seatIs(frame, frame.left_alone) === true;

// js/shared/on-behalf.ts
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function personTag(user) {
  const u = typeof user === "string" ? user.trim().replace(/^@/, "") : "";
  if (!u) return "";
  return /^[\w.-]+$/.test(u) && !UUID.test(u) ? `@${u}` : u;
}
var text = (v) => typeof v === "string" ? v.trim() : "";
function signIn(fields) {
  const f = obj(fields);
  const sign = obj(f.on_behalf_of);
  const person = obj(sign.person);
  const handle = personTag(text(person.handle));
  const id = text(person.id);
  if (!handle && !id) return null;
  return { handle, id, name: text(sign.name), relays: f.relays_word === true };
}
function signOf(frame) {
  const f = obj(frame);
  const fieldsOf = (v) => obj(obj(v).line).fields;
  return signIn(fieldsOf(f)) ?? signIn(fieldsOf(f.word));
}
var personOf = (sign) => sign.handle || sign.name;
var signKey = (sign) => sign ? JSON.stringify([sign.id || sign.handle, sign.relays]) : "";
function signedAuthor(sign, seat2, relayed) {
  const W9 = words(ROOM);
  const who = personOf(sign);
  if (!relayed) return W9.onBehalf(seat2 || "?", who);
  const person = who ? `${who} (${W9.whoHuman("")})` : W9.noHandle();
  return `${person}${W9.forwardedBy(seat2 || "?")}`;
}

// js/shared/room-kinds.ts
var wordSeats = (f) => [
  obj(obj(f.line).fields).to,
  obj(obj(obj(f.word).line).fields).to,
  f.addressee,
  obj(f.word).addressee
];
var NODE_OPS = {
  updated: "nodeUpdated",
  deleted: "nodeDeleted",
  undeleted: "nodeUndeleted"
};
var RULES = {
  said: "stack",
  body: "stack",
  closing: "interrupt",
  closed: "interrupt",
  objection: "interrupt",
  late_objection: "interrupt",
  invite: "mine",
  // Only the answer to the waiting seat interrupts (graph @nks/nks-dev, nodes #6655, #6868).
  ask: "batch",
  answer: "addressed",
  // An answer taken back (api, #7472): in_reply_to names the answer; it wakes the one it was given to.
  retract: "addressed",
  ack: "batch",
  progress: "batch",
  opened: "batch",
  joined: "batch",
  left: "batch",
  withdraw: "batch",
  node: "batch",
  link: "batch",
  // (graph @nks/nks-dev, node #4925)
  auto: "batch",
  // The orchestrator took the call (#12742): a platform line addressed to no one.
  taken: "batch",
  // The orchestrator refused to raise the call (#12929): a platform line addressed to no one.
  refused: "batch"
};
function authorOf(author) {
  const a = obj(author);
  const name = str(a.name);
  const standing3 = str(a.standing);
  if (standing3) return standing3;
  if (name) return name;
  return a.kind === "platform" ? words(CASE_LINE).platform() : "?";
}
function roomOf(v) {
  const r = obj(v);
  return str(r.seq) || str(r.id) || str(v);
}
function whoOf(fields) {
  const st = obj(fields.standing);
  const ka = obj(fields.karta);
  return str(st.standing) || str(st.name) || str(ka.name);
}
function kindText(kind2, v, f, pending3, aborted) {
  const W9 = words(ROOM);
  const n2 = (k) => need(v[k]);
  const lapsed = obj(obj(f.line).author).kind === "platform";
  if (pending3) return W9.saidPending(n2("author"));
  if (aborted) return lapsed ? W9.bodyLapsed(n2("refers_to")) : W9.bodyAborted(n2("refers_to"));
  if (kind2 === "auto")
    return pick(words(ROOM_AUTO), str(v.code))?.(n2("room")) ?? W9.auto(n2("code"), n2("room"));
  const ask3 = askText(kind2, str(v.cause), v);
  if (ask3 !== void 0) return ask3;
  const reasoning = opt("; ", v.reasoning);
  const op = kind2 === "node" ? pick(NODE_OPS, str(v.op)) : void 0;
  if (op) return W9[op](n2("seq"), n2("name"), reasoning);
  switch (kind2) {
    case "said":
      return W9.said(n2("author"));
    case "body":
      return W9.body(n2("refers_to"), n2("author"));
    case "closing":
      return W9.closing(n2("author"), n2("ends_at"), str(v.evidence));
    case "closed":
      return W9.closed(n2("reason"));
    case "objection":
      return W9.objection(n2("author"), n2("reason"));
    case "late_objection":
      return W9.lateObjection(n2("author"));
    case "progress": {
      const errand = errandOf(f);
      const said3 = W9.progress(n2("key"), n2("done"), n2("verdict"), opt(" — ", v.note), n2("author"));
      return errand ? W9.errand(errand, str(obj(f.line).verdict)) + said3 : said3;
    }
    case "opened":
      return W9.opened(n2("author"));
    case "joined":
      return W9.joined(n2("who"));
    case "left":
      return W9.left(n2("who"), str(v.reason)) + (leftToMe(f) ? W9.leftToYou() : "");
    case "invite":
      return W9.invite(n2("author"), n2("who"));
    case "withdraw":
      return W9.withdraw(n2("author"));
    case "retract":
      return W9.retract(n2("author"), n2("refers_to"), v.after_ack === true);
    case "node":
      return W9.node(n2("seq"), n2("name"), n2("realm"), reasoning);
    case "link":
      return W9.link(n2("room"), n2("rel"));
    case "taken":
      return W9.taken(n2("refers_to"));
    case "refused":
      return W9.refused(n2("refers_to"), str(v.reason) || str(f.reason) || "?");
    default:
      return "";
  }
}
function roomKind(frame) {
  if (!frame || typeof frame !== "object") return null;
  const f = frame;
  const ek = f.event_kind;
  if (typeof ek !== "string" || !ek.startsWith("room.")) return null;
  const kind2 = ek.slice(5);
  const line = obj(f.line);
  const fields = obj(line.fields);
  const key3 = str(line.key);
  const node2 = obj(fields.node);
  const cause = kind2 === "invite" ? str(fields.cause) : "";
  const authorName = authorOf(
    kind2 === "body" && Object.keys(obj(f.in_reply_to_from)).length ? f.in_reply_to_from : line.author
  );
  const sign = signOf(f);
  const relayed = !!sign?.relays && (kind2 === "said" || kind2 === "body");
  const byWhom = sign ? signedAuthor(sign, authorName, relayed) : (frame.origin ?? classifyOrigin(frame)) === "human" ? `${authorName} (${words(ROOM).whoHuman("")})` : authorName;
  const values = {
    kind: kind2,
    cause,
    author: byWhom,
    key: key3,
    done: line.done,
    verdict: pick(words(VERDICT), str(line.verdict))?.() ?? line.verdict,
    note: line.note,
    ends_at: fields.ends_at,
    evidence: Array.isArray(fields.evidence) ? fields.evidence.map(str).join(", ") : "",
    entry_id: line.entry_id ?? f.entry_id,
    refers_to: str(line.refers_to) || str(f.in_reply_to) || str(obj(f.word).entry_id),
    reason: fields.reason,
    target: after(key3, "invite:"),
    // Observed live: the invite key carries the id, the invitee's name is in the line fields (standing/karta with name).
    // Joined and left — fields.standing (a timed-out leave is written by the platform, api 0.89.6), else the author;
    // a role call by cause — fields.karta (graph @nks/nks-dev, node #6870).
    who: kind2 === "joined" || kind2 === "left" ? whoOf({ standing: fields.standing }) || byWhom : (cause ? whoOf({ karta: fields.karta }) : whoOf(fields)) || after(key3, "invite:"),
    standing: str(fields.gone_standing) || addresseeOf(fields.gone_standing)?.label,
    ...ASK_KINDS.has(kind2) ? askValues(kind2, line, fields) : {},
    room: roomOf(fields.room) || after(key3, "link:"),
    rel: pick(words(ROOM_REL), str(fields.rel))?.() ?? fields.rel,
    code: fields.code,
    op: fields.op,
    seq: node2.seq,
    name: node2.name,
    realm: node2.realm,
    // A node delta's reasoning is the record's body, not a field (graph @nks/nks-dev, node #6070).
    reasoning: kind2 === "node" ? line.done || f.body : void 0,
    withdraws: fields.withdraws,
    // Observed on the wire (#5893 §4.2, case №1010 [8]): line.fields.after_ack.
    after_ack: fields.after_ack === true
  };
  const W9 = words(ROOM);
  const rule = RULES[kind2];
  const author = str(values.author);
  if (!rule)
    return {
      kind: kind2,
      rule: "batch",
      words: W9.unknown(need(kind2)),
      author,
      phase: null,
      known: false
    };
  const word2 = kind2 === "said" || kind2 === "body";
  const withheld = word2 && f.body_withheld === true;
  const named3 = word2 ? wordSeats(f) : [];
  const to = word2 ? named3.map(addresseeOf).find(Boolean) ?? (withheld ? { addr: ["?"], label: "?" } : null) : null;
  if (to && (withheld || seatIs(f, ...named3) === false)) {
    const counts = kind2 === "said";
    const pair = JSON.stringify([roomOf(f.room), authorName, signKey(sign), to.addr[0]]);
    const id = need(counts ? values.entry_id : values.refers_to);
    const by = need(values.author);
    const addressee = need(to.label);
    const run2 = (n2) => n2 === 0 ? W9.asideBody(by, addressee, id) : n2 > 1 ? W9.asideRun(by, addressee, W9.messages(n2), id) : W9.aside(by, addressee, id);
    const aside = { pair, counts, run: run2 };
    const words4 = run2(counts ? 1 : 0);
    return { kind: kind2, rule: "batch", words: words4, author, phase: null, known: true, aside };
  }
  const pending3 = kind2 === "said" && f.body_pending === true && !str(f.body) && !str(line.done);
  const aborted = kind2 === "body" && fields.aborted === true;
  let text5 = kindText(kind2, values, f, pending3, aborted);
  if (kind2 === "closing") {
    const may = Array.isArray(fields.may_object) ? fields.may_object.map((m) => typeof m === "string" ? m : str(obj(m).id)) : [];
    const myId = str(f.to_standing_id);
    const mayI = !!myId && may.includes(myId);
    text5 += "; " + (mayI ? W9.closingMay(need(values.entry_id)) : W9.closingNot());
  }
  const stack = rule === "stack" ? f.stack === "defer" ? "batch" : "interrupt" : rule === "mine" ? inviteMine(f) ? "interrupt" : "batch" : rule === "addressed" ? addressedMine(f) ? "interrupt" : "batch" : rule;
  const phase = pending3 ? "pending" : aborted ? "aborted" : null;
  const bodyInWords = !!str(line.done) && (ASK_KINDS.has(kind2) || kind2 === "progress" || kind2 === "node");
  return {
    kind: kind2,
    rule: phase ? "batch" : stack,
    words: text5,
    author,
    bodyInWords,
    phase,
    known: true
  };
}
var launchStep = (frame) => frame?.event_kind === "room.taken" || frame?.event_kind === "room.joined";
var byKind = (frame) => roomKind(frame) !== null;
function deferredDirect(frame) {
  return !!frame && isDirectWord(frame) && (frame.origin ?? classifyOrigin(frame)) !== "human" && typeof frame.body === "string" && /^\[stack:defer\]\r?\n/.test(frame.body);
}
function digestSender(frame) {
  const p = frame.provenance ?? {};
  return JSON.stringify([frame.realm ?? "", p.from_standing ?? "", p.from_karta_seq ?? ""]);
}
function deferredMine(frame) {
  if (deferredDirect(frame)) return true;
  const rk = roomKind(frame);
  if (!rk || rk.phase || rk.aside) return false;
  const f = frame;
  if (rk.kind === "ask") return askedMine(f, obj(obj(f.line).fields));
  return (rk.kind === "said" || rk.kind === "body") && f.stack === "defer";
}
var stackOf = (frame) => isDirectWord(frame) ? deferredDirect(frame) ? "batch" : "interrupt" : roomKind(frame)?.rule ?? (frame?.stack === "defer" ? "batch" : "interrupt");

// js/shared/seats.ts
function seatsOf(f, kind2) {
  const to = obj(obj(obj(f.line).fields).to);
  if (kind2 === "said" || kind2 === "body") return wordSeats(f);
  return [
    kind2 === "ask" ? to.standing : ASK_KINDS.has(kind2) || kind2 === "retract" ? to : null,
    f.addressee
  ];
}
function seatOf(frame, kind2) {
  const f = frame;
  if (kind2 === "ask" && byMe(f)) return false;
  return seatIs(f, ...seatsOf(f, kind2));
}
var named = (v) => typeof v === "string" ? !!v : Object.keys(obj(v)).length > 0;
function namesAddress(f, kind2) {
  const fields = obj(obj(f.line).fields);
  const to = kind2 === "ask" ? obj(fields.to).standing : fields.to;
  if (named(to) || named(f.addressee)) return true;
  return (kind2 === "invite" || kind2 === "withdraw") && (named(fields.standing) || named(fields.karta));
}
function ownRecord(frame) {
  const f = frame;
  if (byMe(f)) return true;
  return f.event_kind === "room.joined" && seatIs(f, obj(obj(f.line).fields).standing) === true;
}
var namedMine = (frame, kind2) => seatOf(frame, kind2) === true;

// js/shared/addressed.ts
var LOUD_KINDS = /* @__PURE__ */ new Set(["closing", "closed", "objection", "late_objection"]);
var addressedWords = /* @__PURE__ */ new Set();
var WORDS_KEPT = 512;
function wordKeyOf(frame) {
  const f = frame;
  const line = obj(f.line);
  const entry = roomKind(frame)?.kind === "body" ? str(line.refers_to) || str(f.in_reply_to) || str(obj(f.word).entry_id) : str(line.entry_id ?? f.entry_id);
  return numberedKey(
    frame,
    `${mineOf(f)[0] ?? ""}|${str(obj(f.room).id) || str(obj(f.room).seq)}|${entry}`
  );
}
var asideKeyOf = (frame) => `aside:${wordKeyOf(frame)}`;
function rememberWord(key3) {
  addressedWords.add(key3);
  for (const old of addressedWords) {
    if (addressedWords.size <= WORDS_KEPT) break;
    addressedWords.delete(old);
  }
}
var ASK_CLOSERS = /* @__PURE__ */ new Set(["ask", "answer", "ack", "progress"]);
var askDecided = /* @__PURE__ */ new Map();
function askMemory(f) {
  if (f.asks_decided === true) return "";
  const id = str(f.id) || wordKeyOf(f);
  const was = askDecided.get(id);
  if (was !== void 0) return was;
  const hit = closesMine(processAsks, f);
  noteAsk(processAsks, f);
  askDecided.set(id, hit);
  for (const old of askDecided.keys()) {
    if (askDecided.size <= WORDS_KEPT) break;
    askDecided.delete(old);
  }
  return hit;
}
function addressedToMine(frame) {
  if (!frame) return false;
  const f = frame;
  const room = obj(f.room);
  if (!str(room.seq) && !str(room.id)) return true;
  if (!byKind(frame)) return true;
  const line = obj(f.line);
  const fields = obj(line.fields);
  const rk = roomKind(frame);
  if (rk?.aside) {
    if (f.body_pending === true) rememberWord(asideKeyOf(frame));
    return false;
  }
  const closed = rk && ASK_CLOSERS.has(rk.kind) ? askMemory(f) : "";
  if (ownRecord(frame)) return false;
  if (launchStep(frame)) return false;
  if (rk && (errandOf(f) || leftToMe(f))) return true;
  const seat2 = rk ? seatOf(frame, rk.kind) : null;
  if (rk?.kind === "body") {
    const word2 = obj(f.word);
    if (f.addressed === false || addressedWords.has(asideKeyOf(frame))) return false;
    if (f.addressed === true || seat2 === true || seat2 === null && str(obj(obj(word2.line).fields).kind) === "important" || addressedWords.has(wordKeyOf(frame)))
      return true;
  } else if (
    // A word to me, a reply to my record without an address of its own (#5954, #6574),
    // marked important; a word in flight is remembered, since its body comes as a second
    // phase without these marks.
    seat2 === true || seat2 === null && (seatIs(f, f.in_reply_to_from) === true && !namesAddress(f, rk?.kind ?? "") || str(f.said) === "important" || str(fields.kind) === "important")
  ) {
    if (rk?.phase === "pending") rememberWord(wordKeyOf(frame));
    return true;
  }
  if (rk?.kind === "ask" && askedMine(f, fields)) return true;
  if (closed && rk?.kind === "progress") return true;
  if (closed) f.closes_mine = closed;
  if (rk && ASK_CLOSERS.has(rk.kind) && f.addressed === true) return true;
  if (rk?.kind === "invite" || rk?.kind === "withdraw") return inviteMine(f);
  if (rk && LOUD_KINDS.has(rk.kind)) return f.addressed !== false;
  if (rk && (ASK_KINDS.has(rk.kind) || rk.kind === "retract") || askFromPerson(f)) return false;
  return (frame.origin ?? classifyOrigin(frame, str(f.karta_seq) || void 0)) === "human";
}
function closedQuestion(frame) {
  return addressedToMine(frame) ? "" : frame.closes_mine ?? "";
}

// js/shared/clock-notices.ts
var rec = (v) => v && typeof v === "object" && !Array.isArray(v) ? v : {};
var text2 = (v) => typeof v === "string" && v.length > 0 && v.length <= 256 && [...v].every((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) !== 127) ? v : null;
var number = (v) => typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null;
var bool = (v) => typeof v === "boolean" ? v : null;
var timestamp = (v) => {
  const s = text2(v);
  return s && /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(
    s
  ) && Number.isFinite(Date.parse(s)) && (/* @__PURE__ */ new Date(`${s.slice(0, 10)}T00:00:00Z`)).toISOString().slice(0, 10) === s.slice(0, 10) ? s : null;
};
function kind(frame) {
  const p = frame.provenance;
  return frame.type === "message" && p?.via === "platform" && p.auth === "none" && (p.notice === "card_unanswered" || p.notice === "line_due") ? p.notice : null;
}
function deliveryOf(v) {
  const d = rec(v);
  if (!Array.isArray(d.fronts)) return null;
  const fronts = [];
  let malformed = 0;
  for (const e of d.fronts) {
    const x = rec(e);
    const name = x.front === null ? null : text2(x.front);
    const taken = bool(x.taken);
    if (taken === null || name === null && x.front !== null) malformed++;
    else fronts.push({ front: name, taken });
  }
  return { fronts, malformed, read: text2(d.read) };
}
function dataOf(frame, notice) {
  const d = rec(frame.provenance?.notice_data);
  const r = rec(d.room);
  const who = rec(notice === "card_unanswered" ? d.to : d.holder);
  const seat2 = {
    standing_id: text2(who.standing_id),
    standing: text2(who.standing),
    karta_seq: number(who.karta_seq)
  };
  const person = notice === "card_unanswered" && who.kind === "person";
  return {
    room: { id: text2(r.id), number: number(r.number), realm: text2(r.realm) },
    entry_id: number(d.entry_id),
    key: text2(d.key),
    ...notice === "card_unanswered" ? person ? {
      to: { ...seat2, kind: "person" },
      last_act_at: timestamp(d.last_act_at),
      delivery: deliveryOf(d.delivery)
    } : {
      to: seat2,
      listening: bool(d.listening),
      last_act_at: timestamp(d.last_act_at),
      role_called: bool(d.role_called)
    } : { holder: seat2, due_at: timestamp(d.due_at), escalated: bool(d.escalated) }
  };
}
function clockNoticeFrame(frame) {
  const notice = kind(frame);
  if (!notice) return frame;
  return {
    ...frame,
    body: "",
    provenance: { ...frame.provenance, notice_data: dataOf(frame, notice) }
  };
}
function clockNoticeText(frame) {
  const notice = kind(frame);
  if (!notice) return "";
  const d = dataOf(frame, notice);
  const seat2 = "to" in d ? d.to : d.holder;
  return words(FRAME_TEXT).clockNotice(notice, {
    room: d.room.number,
    roomId: d.room.id,
    realm: d.room.realm,
    entry: d.entry_id,
    key: d.key,
    standing: seat2?.standing ?? null,
    standingId: seat2?.standing_id ?? null,
    karta: seat2?.karta_seq ?? null,
    listening: "listening" in d ? d.listening : null,
    lastAct: "last_act_at" in d ? d.last_act_at : null,
    roleCalled: "role_called" in d ? d.role_called : null,
    due: "due_at" in d ? d.due_at : null,
    escalated: "escalated" in d ? d.escalated : null,
    person: "delivery" in d ? { delivery: d.delivery } : null
  });
}

// js/shared/frame-format.ts
var COMPACT_COUNTS_CAPABILITY = "compact-counts";
var COMPACT_COUNTS = { [COMPACT_COUNTS_CAPABILITY]: { version: 1 } };
var format = scoped(() => ({ compact: true }));
var compactCounts = () => format.compact;
var layout = scoped(() => ({ on: false }));
var sectionsLayout = () => layout.on;
var setSectionsLayout = (on) => {
  layout.on = on;
};

// js/shared/open-cards.ts
var MAX_ITEMS = 5;
var repeatNumber = (n2) => typeof n2 === "number" && Number.isSafeInteger(n2) && n2 > 0 ? n2 : null;
function cardFrame(frame) {
  if (!frame) return null;
  frame = clockNoticeFrame(frame);
  const checked = {};
  if (Object.hasOwn(frame, "my_open_cards")) checked.my_open_cards = openCards(frame.my_open_cards);
  if (Object.hasOwn(frame, "repeat")) checked.repeat = frame.repeat === true;
  if (Object.hasOwn(frame, "repeat_n")) checked.repeat_n = repeatNumber(frame.repeat_n);
  return Object.keys(checked).length ? { ...frame, ...checked } : frame;
}
var cardRepeatText = (frame) => {
  if (frame.repeat !== true) return "";
  return words(FRAME_TEXT).cardRepeat(repeatNumber(frame.repeat_n));
};
var orNull = (v, read5) => v === null || v === void 0 ? null : read5(v) ?? void 0;
function card(value) {
  const c = rec(value);
  const r = rec(c.room);
  const a = rec(c.asker);
  const [id, num2, realm] = [text2(r.id), number(r.number), text2(r.realm)];
  const [entry, key3, at4] = [number(c.entry_id), text2(c.key), timestamp(c.asked_at)];
  const standing_id = orNull(a.standing_id, text2);
  const standing3 = orNull(a.standing, text2);
  const karta_seq = orNull(a.karta_seq, number);
  if (!id || !num2 || !realm || !entry || !key3 || !at4 || c.asker !== a) return null;
  if (standing_id === void 0 || standing3 === void 0 || karta_seq === void 0) return null;
  return {
    room: { id, number: num2, realm },
    entry_id: entry,
    key: key3,
    asked_at: at4,
    asker: { standing_id, standing: standing3, karta_seq }
  };
}
function itemsOf(v) {
  const before = number(v.malformed_items) ?? 0;
  if (v.items === void 0) return before ? { malformed_items: before } : {};
  const list = Array.isArray(v.items) ? v.items : null;
  const items = (list ?? []).slice(0, MAX_ITEMS).flatMap((x) => card(x) ?? []);
  const bad = before + (list ? list.length - items.length : 1);
  return bad ? { items, malformed_items: bad } : { items };
}
function openCards(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value;
  const { count, oldest_at: at4 } = v;
  if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0) return null;
  if (count === 0) return at4 === null ? { count, oldest_at: null, ...itemsOf(v) } : null;
  const oldest = timestamp(at4);
  return oldest ? { count, oldest_at: oldest, ...itemsOf(v) } : null;
}
var openCardsText = (frame) => {
  const value = frame.my_open_cards;
  const cards = openCards(value);
  const T6 = words(FRAME_TEXT);
  const lines = [
    T6.openCards(cards?.count ?? null, cards?.oldest_at ?? null, value !== void 0 && !cards)
  ];
  for (const c of cards?.items ?? [])
    lines.push(
      T6.openCard({
        room: caseRealm(`№${c.room.number}`, c.room.realm),
        entry: c.entry_id,
        key: c.key,
        standing: c.asker.standing,
        karta: c.asker.karta_seq,
        askedAt: c.asked_at
      })
    );
  if (cards?.malformed_items) lines.push(T6.cardsMalformed(cards.malformed_items));
  return lines.join("\n");
};
var cardsIn = (frames) => frames.length ? openCardsText(frames[frames.length - 1]) : "";
var hasCards = (text5, cards) => `
${text5}
`.includes(`
${cards}
`);

// js/shared/seen.ts
import { appendFileSync, readFileSync as readFileSync4, renameSync, writeFileSync } from "node:fs";

// js/shared/graph-inbox.ts
function graphInboxKey(frame) {
  if (frame?.type !== "message" || frame.provenance?.via !== "graph") return null;
  const b = frame.body;
  if (!b || typeof b !== "object" || Array.isArray(b)) return null;
  const body = b;
  if (typeof body.realm_slug !== "string" || !body.realm_slug || typeof body.vimarsha_seq !== "number" || !Number.isInteger(body.vimarsha_seq) || body.vimarsha_seq <= 0 || !["posed_to", "updated", "vimarsha.updated"].includes(String(body.event_kind)))
    return null;
  return JSON.stringify([body.realm_slug, body.vimarsha_seq]);
}
var isGraphInbox = (frame) => graphInboxKey(frame) !== null;
var versionOf = (frame) => frame.body.vimarsha_version;
function graphFolds(frames) {
  const groups = /* @__PURE__ */ new Map();
  for (const frame of frames) {
    const key3 = graphInboxKey(frame);
    if (key3 === null) continue;
    const group = groups.get(key3) ?? [];
    group.push(frame);
    groups.set(key3, group);
  }
  return [...groups.values()].map((group) => {
    const latest = group.reduce((a, b) => {
      const av = versionOf(a);
      const bv = versionOf(b);
      return typeof av === "number" && typeof bv === "number" && av > bv ? a : b;
    });
    return { latest, superseded: group.filter((f) => f !== latest) };
  });
}
var foldedGraph = (frames) => new Set(graphFolds(frames).flatMap((g2) => g2.superseded));

// js/shared/seen.ts
var SEEN_KEEP = 5e3;
var SEEN_SLACK = 1e3;
var graphMarks = /* @__PURE__ */ new WeakMap();
function carryGraphMarks(frame, keys2) {
  if (!frame || !isGraphInbox(frame) || !keys2?.length) return;
  const all2 = [.../* @__PURE__ */ new Set([...graphMarks.get(frame) ?? [], ...keys2])];
  graphMarks.set(frame, all2.slice(-SEEN_KEEP));
}
var evOf = (v) => typeof v === "number" || typeof v === "string" && v ? `ev:${v}` : "";
function eventKeyOf(frame) {
  const via2 = frame?.provenance?.via;
  if (via2 === "room") return evOf(frame?.event_id);
  if (via2 !== "graph") return "";
  const body = frame?.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) return "";
  return evOf(body.event_id);
}
function recordKeyOf(frame) {
  if (!frame || frame.type !== "message" || frame.repeat === true || eventKeyOf(frame)) return "";
  const f = frame;
  const room = idOf(objOf(f.room).id);
  const line = objOf(f.line);
  const entry = idOf(f.entry_id ?? line.entry_id);
  return room && entry && line.kind !== "body" ? `rec:${room}|${entry}` : "";
}
var objOf = (v) => v && typeof v === "object" ? v : {};
var idOf = (v) => typeof v === "number" || typeof v === "string" && v ? String(v) : "";
var asText = (frame) => addressedToMine(frame);
function deliveryKeys(frame, named3 = false) {
  const id = typeof frame?.id === "string" ? frame.id : "";
  const ev = frame && asText(frame) ? eventKeyOf(frame) : "";
  const mark = ev && frame?.stale === true ? `evs:${ev.slice(3)}` : ev;
  const retired = (frame && !named3 && asText(frame) ? graphMarks.get(frame) ?? [] : []).map(
    (k) => frame?.stale === true && k.startsWith("ev:") ? `evs:${k.slice(3)}` : k
  );
  const rec7 = recordKeyOf(frame);
  return [...new Set([...retired, id, mark && (named3 ? `c${mark}` : mark), rec7].filter(Boolean))];
}
function eventIn(frame, has) {
  if (frame && !asText(frame) && recordIn(frame, has)) return true;
  const ev = frame ? eventKeyOf(frame) : "";
  if (!ev || !frame) return false;
  const n2 = ev.slice(3);
  const stale = frame.stale === true;
  const keys2 = !asText(frame) ? [ev, `evs:${n2}`] : stale ? [ev, `evs:${n2}`, `cev:${n2}`, `cevs:${n2}`] : [ev, `cev:${n2}`];
  return keys2.some(has);
}
var recordIn = (frame, has) => {
  const rec7 = recordKeyOf(frame);
  return !!rec7 && has(rec7);
};
var isTact = (frame) => frame?.provenance?.wake === "look_up";
var isLifeCheck = (frame) => frame?.provenance?.wake === "life_check";
function foldedTacts(all2) {
  const tacts = all2.filter((f) => isTact(f));
  const last = tacts.reduce((a, f) => a && tactAt([a]) > tactAt([f]) ? a : f, null);
  return new Set(tacts.filter((f) => f !== last));
}
var tactAt = (frames) => (frames ?? []).filter(isTact).map((f) => typeof f.received_at === "string" ? f.received_at : "").reduce((a, b) => b > a ? b : a, "");
var onlyTacts = (frames) => !!frames?.length && frames.every(isTact);
var sameCopy = (a, b) => !!a && eventKeyOf(a) === eventKeyOf(b) && asText(a) === asText(b);
function splitBatch(all2, keep4, has) {
  const folded = foldedTacts(all2);
  for (const { latest, superseded: superseded2 } of graphFolds(all2)) {
    for (const frame of superseded2) {
      folded.add(frame);
      carryGraphMarks(latest, [...deliveryKeys(frame), eventKeyOf(frame)].filter(Boolean));
    }
  }
  let kept5 = all2.filter((f) => !folded.has(f) && !eventIn(f, has));
  for (; ; ) {
    const shown = new Set(kept5.slice(0, keep4));
    const marks = /* @__PURE__ */ new Set();
    const local = (k) => marks.has(k) || has(k);
    for (const f of kept5) if (asText(f) && recordKeyOf(f)) marks.add(recordKeyOf(f));
    const counted = /* @__PURE__ */ new Set();
    const texts2 = kept5.filter((f) => {
      if (!asText(f)) {
        const rec7 = recordKeyOf(f);
        if (rec7 && (counted.has(rec7) || local(rec7))) return false;
        if (rec7) counted.add(rec7);
        return true;
      }
      if (eventIn(f, local)) return false;
      for (const k of deliveryKeys(f, !shown.has(f))) marks.add(k);
      return true;
    });
    const next = texts2.filter((f) => asText(f) || !eventIn(f, local));
    if (next.length < kept5.length) {
      kept5 = next;
      continue;
    }
    const on = new Set(next.slice(0, keep4));
    return {
      shown: next.slice(0, keep4),
      kept: next,
      keys: all2.flatMap((f) => deliveryKeys(f, !on.has(f)))
    };
  }
}
function seenIds(seenPath) {
  try {
    return new Set(readFileSync4(seenPath, "utf8").split("\n").filter(Boolean));
  } catch {
    return /* @__PURE__ */ new Set();
  }
}
function noteSeen(seenPath, id, seen2) {
  if (seen2.has(id)) return;
  seen2.add(id);
  try {
    appendFileSync(seenPath, id + "\n");
    if (seen2.size > SEEN_KEEP + SEEN_SLACK) compact(seenPath, seen2);
  } catch {
  }
}
function noteSeenStrict(seenPath, id, seen2) {
  if (seen2.has(id)) return;
  appendFileSync(seenPath, id + "\n");
  seen2.add(id);
  if (seen2.size > SEEN_KEEP + SEEN_SLACK) compact(seenPath, seen2);
}
function compact(seenPath, seen2) {
  const file4 = [...seenIds(seenPath)];
  const inFile = new Set(file4);
  const tail2 = [...[...seen2].filter((x) => !inFile.has(x)), ...file4].slice(-SEEN_KEEP);
  const tmp = `${seenPath}.${process.pid}.tmp`;
  writeFileSync(tmp, tail2.join("\n") + "\n");
  renameSync(tmp, seenPath);
  seen2.clear();
  for (const x of tail2) seen2.add(x);
}

// js/shared/frame-parts.ts
var W = () => words(ROOM);
var T = () => words(FRAME_TEXT);
function textOf(frame) {
  const rk = roomKind(frame);
  if (rk?.aside || rk?.bodyInWords) return "";
  const b = frame.body;
  return typeof b === "string" ? b.replace(/^\[stack:defer\]\r?\n/, "") : b === void 0 ? "" : JSON.stringify(b);
}
function tail(frame, withReply) {
  const f = frame;
  const parts2 = [];
  const to = str(f.in_reply_to) || str(frame.provenance?.in_reply_to);
  if (withReply && to) parts2.push(W().replyTo(need(to)));
  if (frame.stale === true) parts2.push(W().stale());
  const repeat = cardRepeatText(frame);
  if (repeat) parts2.push(repeat);
  if (typeof frame.body_read === "string" && frame.body_read !== "history")
    parts2.push(W().bodyRead(need(frame.body_read)));
  return parts2.length ? `, ${parts2.join(", ")}` : "";
}
var warnedSeat = (frame) => typeof frame.to_standing === "string" ? frame.to_standing.replace(/^.*:/, "") : "";
function directWordReply(frame, origin2) {
  if (!isDirectWord({ ...frame, origin: origin2 })) return "";
  const person = origin2 === "human";
  const f = frame;
  const p = obj(frame.provenance);
  const karta = str(p.from_karta_seq) || (person ? str(p.user_karta_seq) : "");
  const missing = {
    realm: !str(f.realm),
    karta: !karta,
    standing: !str(p.from_standing),
    id: !str(frame.id)
  };
  return Object.values(missing).every((x) => !x) ? T().directWordReply(need(f.realm), need(karta), need(p.from_standing), need(frame.id)) : T().noReplyAddress(missing, person);
}
function looseLines(frame, origin2, text5) {
  const lines = [text5];
  const reply = directWordReply(frame, origin2);
  if (reply) lines.push(reply);
  if (isLifeCheck(frame)) lines.push(T().lifeCheckSeat(warnedSeat(frame)), T().lifeCheckReply());
  return lines.filter(Boolean);
}
var looseText = (frame, origin2, text5) => looseLines(frame, origin2, text5);
var wakeFragment = (frame) => {
  const notice = clockNoticeText(frame);
  if (notice) return notice;
  const marks = tail(frame, true).slice(2);
  return [
    ...marks ? [`(${marks})`] : [],
    ...looseLines(frame, frame.origin ?? classifyOrigin(frame), textOf(frame))
  ].join("\n");
};

// js/shared/keyfold.ts
var rec2 = (v) => v && typeof v === "object" ? v : {};
var idOf2 = (v) => typeof v === "number" || typeof v === "string" && v ? String(v) : "";
function superseded(frames) {
  const last = /* @__PURE__ */ new Map();
  const out2 = /* @__PURE__ */ new Set();
  frames.forEach((f, i) => {
    const r = f;
    const line = rec2(r.line);
    const key3 = typeof line.key === "string" ? line.key : "";
    if (line.kind !== "progress" || !key3 || line.verdict === "bad" || addressedToMine(f)) return;
    const k = `${idOf2(rec2(r.room).id) || idOf2(rec2(r.room).seq)}|${key3}`;
    const e = Number(r.entry_id ?? line.entry_id);
    const at4 = Number.isFinite(e) ? e : i;
    const was = last.get(k);
    if (!was) return void last.set(k, { frame: f, at: at4 });
    if (at4 >= was.at) {
      out2.add(was.frame);
      last.set(k, { frame: f, at: at4 });
    } else out2.add(f);
  });
  return out2;
}

// js/shared/frame-layout.ts
var W2 = () => words(FRAME_LAYOUT);
var CAPS = [Infinity, 4e3, 2e3, 1e3, 500, 250];
var WAKE_CHARS = 16e3;
function entryOf(frame) {
  const n2 = Number(frame.entry_id ?? obj(frame.line).entry_id);
  return Number.isSafeInteger(n2) && n2 > 0 ? n2 : null;
}
function recordId(frame) {
  const room = obj(frame.room);
  const id = str(room.id) || `${str(room.realm)}|${str(room.seq)}`;
  const entry = entryOf(frame);
  return caseOf(frame) && entry !== null ? `${id}|${entry}` : "";
}
function uniqueFrames(all2) {
  const by = /* @__PURE__ */ new Map();
  splitBatch(all2, Infinity, () => false).kept.forEach((f, i) => {
    const key3 = recordId(f) || str(f.id) || `?${i}`;
    const was = by.get(key3);
    if (!was || addressedToMine(f) || !addressedToMine(was)) by.set(key3, f);
  });
  return [...by.values()];
}
var at = (f) => typeof f.received_at === "string" ? f.received_at : "";
function freshestCards(frames) {
  return frames.filter((f) => f.my_open_cards !== void 0).reduce((a, f) => a && at(a) > at(f) ? a : f, null);
}
var isCard = (c, f) => {
  const room = obj(f.room);
  return c.entry_id === entryOf(f) && (str(room.id) ? c.room.id === str(room.id) : String(c.room.number) === str(room.seq));
};
function settled(f, cards) {
  if (!cards || cards.count > 0 && cards.items?.length !== cards.count) return false;
  return !(cards.items ?? []).some((c) => isCard(c, f));
}
var SPOKEN = /* @__PURE__ */ new Set(["said", "body", "ask", "answer", "ack", "retract", "objection"]);
function urgent(f, cards) {
  const kind2 = roomKind(f)?.kind;
  if (kind2 === "ask") return !settled(f, cards);
  return (f.origin ?? classifyOrigin(f)) === "human" && (!kind2 || SPOKEN.has(kind2));
}
var platformWake = (f) => !caseOf(f) && (f.origin ?? classifyOrigin(f)) === "platform";
var NO_SEAT = { realm: "", place: "", karta: "" };
function seatsOf2(frames) {
  const first = (fs, read5) => fs.map(read5).find(Boolean) ?? "";
  const by = /* @__PURE__ */ new Map();
  for (const f of frames) {
    if (!str(f.to_standing) && !str(f.karta_seq)) continue;
    const key3 = str(f.to_standing_id) || `${str(f.to_standing)}|${str(f.karta_seq)}`;
    by.set(key3, [...by.get(key3) ?? [], f]);
  }
  return [...by.values()].map((fs) => ({
    realm: first(fs, (f) => str(f.realm)) || first(fs, (f) => str(obj(f.room).realm)),
    place: first(fs, (f) => str(f.to_standing)),
    karta: first(fs, (f) => str(f.karta_seq))
  }));
}
var sameRealm = (a, b) => a === b || a.endsWith(`/${b}`) || b.endsWith(`/${a}`);
function headOf(seats2) {
  const parts2 = seats2.map(
    (s) => [s.realm, [s.place, s.karta && `(#${s.karta})`].filter(Boolean).join(" ")].filter(Boolean).join(" · ")
  );
  return parts2.length ? `${LAYOUT_HEAD}${parts2.join("; ")}]` : "";
}
function cutText(text5, cap, since) {
  const chars = [...text5];
  if (chars.length <= cap) return text5;
  return chars.slice(0, cap).join("").trimEnd() + W2().cut(chars.length - cap, since);
}
function byCase(frames) {
  const by = /* @__PURE__ */ new Map();
  for (const f of frames) {
    const c = caseOf(f);
    if (!c) continue;
    const key3 = JSON.stringify([c.realm, c.room]);
    by.set(key3, [...by.get(key3) ?? [], f]);
  }
  return [...by.values()].map((g2) => g2.sort((a, b) => (entryOf(a) ?? 0) - (entryOf(b) ?? 0)));
}
function vimarshaLine(f) {
  const b = obj(f.body);
  const [realm, seq2] = JSON.parse(graphInboxKey(f));
  const version = Number(b.vimarsha_version);
  return W2().vimarsha({
    seq: seq2,
    realm,
    version: Number.isSafeInteger(version) && version > 0 ? version : null,
    name: str(b.vimarsha_name) || str(b.name),
    posed: b.event_kind === "posed_to"
  });
}
function cardLines(carrier, shown, realm) {
  if (!carrier) return openCardsText({});
  const cards = openCards(carrier.my_open_cards);
  if (!cards) return openCardsText(carrier);
  if (!cards.count) return "";
  const items = cards.items?.filter((c) => !shown.some((f) => isCard(c, f)));
  const text5 = openCardsText({
    ...carrier,
    my_open_cards: { ...cards, ...items ? { items } : {} }
  });
  return realm ? text5.replaceAll(caseRealm("", realm), "") : text5;
}
function layoutText(all2, o = {}) {
  const frames = uniqueFrames(all2.filter((f) => f.type !== "hello"));
  const given2 = new Set(o.cards ?? []);
  const carrier = freshestCards([...all2.filter((f) => !given2.has(f)), ...given2]);
  const seats2 = seatsOf2(all2);
  if (!frames.length) {
    if (!carrier) return "";
    const open = cardLines(carrier, [], seats2[0]?.realm ?? "");
    return open && [headOf(seats2), open].filter(Boolean).join("\n\n");
  }
  const cards = carrier ? openCards(carrier.my_open_cards) : null;
  const seat2 = seats2[0] ?? NO_SEAT;
  const graph = frames.filter(isGraphInbox);
  const platform = frames.filter((f) => !isGraphInbox(f) && platformWake(f));
  const mine = frames.filter(
    (f) => !isGraphInbox(f) && !platform.includes(f) && addressedToMine(f)
  );
  const rest = frames.filter((f) => !isGraphInbox(f) && !platform.includes(f) && !mine.includes(f));
  const top = mine.filter((f) => urgent(f, cards));
  const groups = byCase(frames);
  const label = (f) => {
    const c = caseOf(f);
    const own = !c?.realm || sameRealm(c.realm, seat2.realm);
    return caseRealm(words(ROOM).case(need(c?.room)), own ? "" : c?.realm);
  };
  const windowOf = (f) => {
    const entries2 = (groups.find((g2) => g2.includes(f)) ?? []).flatMap((x) => entryOf(x) ?? []);
    const [min, max] = [Math.min(...entries2), Math.max(...entries2)];
    return entries2.length && min !== max ? ` [${min}..${max}]` : "";
  };
  const render = (cap) => {
    const introduced = /* @__PURE__ */ new Set();
    const record3 = (f) => {
      const entry = entryOf(f);
      const text6 = cutText(recordText(f), cap, entry === null ? null : entry - 1);
      const gone = roomKind(f)?.kind === "ask" && !top.includes(f);
      return gone ? `${text6} ${W2().askSettled()}` : text6;
    };
    const section = (title, part) => {
      if (!part.length) return "";
      const cases = byCase(part).map((g2) => {
        const name = label(g2[0]);
        const zachin = caseOf(g2[0])?.zachin;
        const first = !introduced.has(name);
        introduced.add(name);
        const head2 = first ? `${name}${zachin ? ` «${zachin}»` : ""}${windowOf(g2[0])}` : name;
        return [...first || groups.length > 1 ? [head2] : [], ...g2.map(record3)].join("\n");
      });
      return [title, ...part.filter((f) => !caseOf(f)).map(record3), ...cases].join("\n");
    };
    const platformSection = () => {
      if (!platform.length) return "";
      const several = new Set(platform.map((f) => str(f.realm)).filter(Boolean)).size > 1;
      let current = seat2.realm;
      const lines = [];
      for (const f of platform) {
        const realm = str(f.realm);
        if (several && realm && !sameRealm(realm, current)) {
          lines.push(`(realm=${JSON.stringify(realm)})`);
          current = realm;
        }
        lines.push(cutText(wakeFragment(f), cap, null));
      }
      return [W2().platform(), ...lines].join("\n");
    };
    const quiet4 = byCase(rest).map((g2) => {
      const entries2 = g2.flatMap((f) => entryOf(f) ?? []);
      const since = entries2.length ? Math.min(...entries2) - 1 : null;
      const n2 = g2.length - superseded(g2).size;
      return W2().backgroundCase(label(g2[0]), n2, since) + g2.map(closingOf).join("");
    });
    return [
      headOf(seats2),
      section(W2().urgent(), top),
      platformSection(),
      section(
        W2().yours(),
        mine.filter((f) => !top.includes(f))
      ),
      [
        ...quiet4.length ? [W2().background(quiet4.join(", "))] : [],
        ...graph.map(vimarshaLine)
      ].join("\n"),
      cardLines(carrier, top, seat2.realm)
    ].filter(Boolean).join("\n\n");
  };
  let text5 = "";
  for (const cap of CAPS) {
    text5 = render(cap);
    if (text5.length <= (o.maxChars ?? Infinity)) break;
  }
  return text5;
}

// js/shared/hints.ts
var str2 = (v) => typeof v === "string" ? v : typeof v === "number" && Number.isFinite(v) ? String(v) : "";
function hintOf(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const h = v;
  const id = str2(h.id);
  const text5 = str2(h.text);
  const list = (x) => Array.isArray(x) ? x.map(str2).filter(Boolean) : [];
  const need2 = list(h.need);
  if (!id || !text5.trim() || !need2.length) return null;
  return {
    id,
    kind: str2(h.kind),
    need: need2,
    text: text5,
    nodes: list(h.nodes)
  };
}
function hintsOf(v) {
  const by = /* @__PURE__ */ new Map();
  for (const h of Array.isArray(v) ? v : []) {
    const got = hintOf(h);
    if (got) by.set(got.id, got);
  }
  return [...by.values()];
}
var node = (n2) => /^\d+$/.test(n2) ? `#${n2}` : n2;
var flat = (s) => s.replace(/\s+/g, "");
var hintLine = (h, repeat = false) => `[${h.id}] ${repeat ? `${words(HINTS).again()}: ` : ""}${h.text}`;
function seal(body) {
  let h = 2166136261;
  for (const ch of flat(body)) h = Math.imul(h ^ (ch.codePointAt(0) ?? 0), 16777619) >>> 0;
  return h.toString(16).padStart(8, "0");
}
function hintsText(hints, repeats = /* @__PURE__ */ new Set(), stamp3 = "") {
  const by = new Map(hints.map((h) => [h.id, h]));
  if (!by.size) return "";
  const W9 = words(HINTS);
  const lines = [];
  for (const h of by.values()) {
    lines.push(`— ${hintLine(h, repeats.has(h.id))}`);
    if (h.nodes.length && !/#\d/.test(h.text)) lines.push(W9.nodes(h.nodes.map(node).join(", ")));
  }
  const body = lines.join("\n");
  const mark = /^[0-9a-f]{1,8}$/.test(stamp3) ? `${stamp3}-` : "";
  return `${W9.head()} ⟨${mark}${seal(mark + body)}⟩
${body}`;
}
var esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var SEALED = new RegExp(
  `(?:${LANGS.map((l) => esc(HINTS[l].head())).join("|")})\\s*⟨((?:[0-9a-f]{1,8}-)?)([0-9a-f]{8})⟩`,
  "g"
);
function sealed(text5) {
  for (const m of [...text5.matchAll(SEALED)].reverse())
    if (seal(m[1] + text5.slice(m.index + m[0].length)) === m[2])
      return { at: m.index, seal: m[1] + m[2] };
  return null;
}
function withoutHintBlock(text5) {
  const b = sealed(text5);
  return b ? text5.slice(0, b.at) : text5;
}
var sealOf = (text5) => sealed(text5)?.seal ?? null;
function shownIn(line) {
  try {
    const v = JSON.parse(line);
    return typeof v?.shown === "string" ? v.shown : null;
  } catch {
    return null;
  }
}
function takesHints(line) {
  try {
    const v = JSON.parse(line);
    return Array.isArray(v?.takes) && v.takes.includes("hints");
  } catch {
    return false;
  }
}
var withHintBlock = (text5, block) => block && text5 && !text5.includes(block) ? `${text5}
${block}` : text5;
function hinted(frame, ev) {
  frame[HINTS_KEY] = ev.hints ?? "";
  return frame;
}
var heldHints = (frames) => [...frames].reverse().map((f) => f[HINTS_KEY]).find((h) => typeof h === "string");

// js/shared/frame-text.ts
var W3 = () => words(ROOM);
var T2 = () => words(FRAME_TEXT);
var CAPTION_REPLY = /* @__PURE__ */ new Set(["body", "answer", "ack", "retract", "taken", "refused"]);
var rec3 = (v) => v && typeof v === "object" ? v : {};
var idOf3 = (v) => typeof v === "number" || typeof v === "string" && v ? String(v) : "";
var ZACHIN = 40;
function groupKey(f) {
  const c = caseOf(f);
  return c ? JSON.stringify([c.realm, c.room]) : idOf3(f.id) || "?";
}
function casesOf(frames) {
  const by = /* @__PURE__ */ new Map();
  for (const f of frames) {
    const key3 = groupKey(f);
    const got = by.get(key3);
    if (got) got.push(f);
    else by.set(key3, [f]);
  }
  return [...by.values()];
}
function caseOf(frame) {
  const f = frame;
  const room = rec3(f.room);
  const n2 = idOf3(room.seq) || idOf3(room.id);
  if (!n2) return null;
  const z = typeof room.zachin === "string" ? [...room.zachin.trim()] : [];
  const zachin = z.length > ZACHIN ? z.slice(0, ZACHIN).join("") + "…" : z.join("");
  const realm = idOf3(room.realm) || idOf3(f.realm);
  return { room: n2, zachin, realm };
}
var caseKey = (frame) => caseOf(frame)?.room ?? "";
function caseHead(frame, withZachin, realm) {
  const c = caseOf(frame);
  if (!c) return "";
  const no = caseRealm(W3().case(need(c.room)), c.realm || realm);
  return withZachin && c.zachin ? `${no} «${c.zachin}»` : no;
}
function userTag(user) {
  const tag = personTag(user);
  return tag ? ` ${tag}` : "";
}
function whoOf2(frame, withPlace) {
  const p = frame.provenance ?? {};
  const origin2 = frame.origin ?? classifyOrigin(frame);
  if (origin2 === "platform") return W3().whoPlatform();
  const sign = signOf(frame);
  if (sign) return signedAuthor(sign, p.from_standing ?? "", sign.relays);
  if (p.via === "graph" && p.from_karta_seq == null && !p.from_standing) return W3().whoGraph();
  const place = withPlace && p.from_standing ? ` (${p.from_standing})` : "";
  if (origin2 === "human") {
    const user = typeof p.user === "string" ? p.user.trim().replace(/^@/, "") : "";
    const seat2 = (p.from_standing ?? "").trim();
    const repeats = !!user && !seat2.includes(":") && seat2.replace(/^@/, "") === user;
    return W3().whoHuman(userTag(p.user)) + (repeats ? "" : place);
  }
  const karta = p.from_karta_seq;
  if (karta == null) return p.from_standing ?? "";
  return (origin2 === "sibling" ? W3().whoSibling : W3().whoRole)(need(karta)) + place;
}
var markFrame = (text5) => text5.startsWith(LAYOUT_HEAD) ? text5 : `${FRAME_MARK} ${text5}`;
function frameToText(frame, raw, withCase = true, realm) {
  if (frame && realm && caseOf(frame) && !caseOf(frame)?.realm) frame = { ...frame, realm };
  const text5 = frameText(frame, raw, withCase, realm);
  if (!frame || !withCase) return text5;
  const cards = openCardsText(frame);
  return hasCards(text5, cards) ? text5 : `${text5}
${cards}`;
}
var recordText = (frame) => frameText(frame, JSON.stringify(frame), false);
function frameText(frame, raw, withCase, realm) {
  if (!frame) return raw;
  const notice = clockNoticeText(frame);
  if (notice) return notice;
  const f = frame;
  const origin2 = frame.origin ?? classifyOrigin(frame);
  const text5 = textOf(frame);
  const c = caseOf(frame);
  if (c) {
    if (!addressedToMine(frame)) return caseCountLine([frame]);
    const rk = roomKind(frame);
    const line = rec3(f.line);
    const entry = idOf3(f.entry_id) || idOf3(line.entry_id);
    const words4 = rk ? rk.words : W3().legacy(need(f.kind), typeof f.stack === "string" ? f.stack : "");
    const author = rk?.author && !words4.includes(rk.author) ? rk.author : "";
    const who = rk || origin2 === "platform" ? "" : whoOf2(frame, false);
    const by = [author, who].filter(Boolean).join(", ");
    const withReply = !rk || !CAPTION_REPLY.has(rk.kind);
    const label = [withCase ? caseHead(frame, true, realm) : "", entry ? `[${entry}]` : ""];
    const head2 = `${[...label.filter(Boolean), words4].join(" ")}${by ? ` — ${by}` : ""}${tail(frame, withReply)}`;
    const lines = [head2];
    if (text5 && (signOf(frame) || !words4.includes(text5.trim()))) lines.push(text5);
    return lines.join("\n");
  }
  return [`${whoOf2(frame, true) || "?"}${tail(frame, true)}`, ...looseText(frame, origin2, text5)].filter(Boolean).join("\n");
}
function batchLine(frame, run2, withZachin = true, withCase = true, realm) {
  const notice = clockNoticeText(frame);
  if (notice) return notice;
  const f = frame;
  const rk = roomKind(frame);
  const head2 = withCase ? caseHead(frame, withZachin, realm) : "";
  const pre = head2 ? `${head2} ` : "";
  if (rk?.aside) return pre + (run2 === void 0 ? rk.words : rk.aside.run(run2));
  const line = rec3(f.line);
  const e = f.entry_id ?? line.entry_id ?? f.id;
  const entry = typeof e === "number" || typeof e === "string" ? e : "?";
  const words4 = (rk?.words ?? T2().frame(typeof f.id === "string" ? f.id : "?")).replace(/\s+/g, " ").trim();
  const author = rk?.author && !words4.includes(rk.author) ? ` — ${rk.author}` : "";
  const text5 = textOf(frame).replace(/\s+/g, " ").trim();
  const dup = !!text5 && !signOf(frame) && words4.includes(text5);
  return `${pre}[${entry}] ${words4}${author}${tail(frame, !rk || !CAPTION_REPLY.has(rk.kind))}${text5 && !dup ? `: ${text5}` : ""}`;
}
function foldAsides(frames) {
  const asides = frames.map((f) => roomKind(f)?.aside ?? null);
  const out2 = [];
  let n2 = 0;
  asides.forEach((a, i) => {
    if (!a) {
      n2 = 0;
      out2.push(1);
      return;
    }
    n2 = (i > 0 && asides[i - 1]?.pair === a.pair ? n2 : 0) + (a.counts ? 1 : 0);
    out2.push(asides[i + 1]?.pair === a.pair ? null : n2);
  });
  return out2;
}
var frameIn = (s) => s.frame;
function batchShown(frames) {
  const seen2 = /* @__PURE__ */ new Set();
  return frames.flatMap((f) => {
    if (f.type === "hello" || !addressedToMine(f)) return [];
    const key3 = caseKey(f);
    const first = !seen2.has(key3);
    seen2.add(key3);
    return [{ frame: f, text: (withCase) => batchLine(f, void 0, first, withCase) }];
  });
}
var textShown = (frames, cap) => frames.filter((f) => addressedToMine(f)).map((f) => ({
  frame: f,
  text: (withCase) => {
    const t = [...frameText(f, JSON.stringify(f), withCase)];
    return t.length > cap ? t.slice(0, cap).join("") + "…" : t.join("");
  }
}));
var batchText = (counted, frames = counted) => underCounts(counted, batchShown(frames)).join("\n");
function underCounts(counted, shown, incomplete2 = false, cardFrames = [
  ...counted,
  ...shown.map((s) => s.frame).filter((f) => !counted.includes(f))
]) {
  if (sectionsLayout()) {
    const frames = [...counted, ...shown.map(frameIn)];
    return [layoutText(frames, { cards: cardFrames, maxChars: WAKE_CHARS })];
  }
  const lines = groupedCounts(counted, shown, incomplete2);
  const cards = cardsIn(cardFrames);
  return cards && !lines.some((line) => hasCards(line, cards)) ? [...lines, cards] : lines;
}
function groupedCounts(counted, shown, incomplete2) {
  const groups = casesOf(counted).filter((group) => caseOf(group[0]));
  const placed = /* @__PURE__ */ new Set();
  const under = (group) => {
    const key3 = groupKey(group[0]);
    return shown.filter((s) => caseOf(s.frame) && groupKey(s.frame) === key3).map((s) => (placed.add(s), s.text(false)));
  };
  const rest = () => shown.filter((s) => !placed.has(s)).map((s) => s.text(true));
  if (!groups.length) return rest();
  if (!compactCounts())
    return [...groups.flatMap((g2) => [legacyCountLine(g2, incomplete2), ...under(g2)]), ...rest()];
  if (groups.length === 1 && !incomplete2)
    return [caseCountLine(groups[0]), ...under(groups[0]), ...rest()];
  const pointer = incomplete2 ? T2().inFull("") : batchPointer(groups.flat());
  if (groups.length === 1)
    return [`${countText(groups[0], true)}; ${pointer}.`, ...under(groups[0]), ...rest()];
  return [...groups.flatMap((g2) => [countText(g2, true), ...under(g2)]), `${pointer}.`, ...rest()];
}
function countsWithShown(counted, shown) {
  if (sectionsLayout()) return [layoutText([...counted, ...shown.map(frameIn)])];
  const asCount = shown.filter((s) => caseOf(s.frame) && !addressedToMine(s.frame));
  const lines = shown.filter((s) => !asCount.includes(s));
  const all2 = [...counted, ...asCount.map((s) => s.frame).filter((f) => !counted.includes(f))];
  if (!all2.length) return lines.map((s) => s.text(true));
  const extra = lines.map((s) => s.frame).filter((f) => caseOf(f) && !all2.includes(f));
  return underCounts([...all2, ...extra], lines);
}
function heldText(groups, marks, shown = [], apart = []) {
  const carriers = [...shown.map((s) => s.frame), ...apart];
  const own = new Set(carriers.flatMap((f) => deliveryKeys(f)));
  const has = (k) => marks(k) || own.has(k);
  const counted = groups.flatMap((g2) => g2.filter((f) => carriers.includes(f) || !eventIn(f, has)));
  return countsWithShown(counted, shown);
}
function closingOf(frame) {
  const n2 = closedQuestion(frame);
  if (!n2) return "";
  const rk = roomKind(frame);
  const to = rec3(rec3(rec3(rec3(frame).line).fields).to);
  if (rk?.kind !== "ask") return T2().askAnswered(n2, need(rk?.author));
  const seat2 = addresseeOf(to.standing)?.label || idOf3(rec3(to.karta).name);
  return T2().askMoved(n2, need(seat2));
}
function caseCountLine(frames) {
  const count = countText(frames, false);
  if (!compactCounts()) return legacyCountLine(frames, false);
  return count ? `${count}; ${batchPointer(frames)}.` : "";
}
function legacyCountLine(frames, incomplete2) {
  const count = countText(frames, false);
  if (!count) return "";
  const yours = frames.some((f) => addressedToMine(f)) ? "; " : T2().noneYours();
  return count + yours + (incomplete2 ? T2().inFull("") : batchPointer(frames)) + ".";
}
function countText(frames, withCursor) {
  const c = frames.length ? caseOf(frames[0]) : null;
  if (!c) return "";
  const mineN = frames.filter((f) => addressedToMine(f)).length;
  const gone = superseded(frames).size;
  const head2 = caseHead(frames[0], true);
  const cursor = withCursor ? cursorOf(frames) : null;
  const n2 = frames.length - gone;
  return T2().count(head2, n2, mineN) + (gone ? T2().supersededLines(gone) : "") + frames.map(closingOf).join("") + (cursor ? ` · realm=${JSON.stringify(cursor.realm)}, since=${cursor.since}` : "");
}
var caseCountLines = (frames, incomplete2 = false) => underCounts(frames, [], incomplete2);
function batchHead(frames) {
  return caseCountLines(frames).join("\n");
}
function cursorOf(frames) {
  const first = frames[0];
  const c = first && caseOf(first);
  if (!c?.realm) return null;
  const room = rec3(first.room);
  const entries2 = frames.map((f) => idOf3(f.entry_id ?? rec3(f.line).entry_id));
  if (entries2.some((e) => !e || !Number.isSafeInteger(Number(e)) || Number(e) < 1)) return null;
  return {
    realm: c.realm,
    room: JSON.stringify(String(room.seq ?? room.id)),
    // a string, as the tool takes it (#335)
    since: Math.min(...entries2.map(Number)) - 1
  };
}
function batchPointer(frames) {
  const cursors = casesOf(frames).map(cursorOf);
  const c = cursors[0];
  if (!c || cursors.some((cursor) => !cursor)) return T2().inFull("");
  if (cursors.length > 1)
    return T2().inFull(T2().caseHistory('realm=R, action="history", room="N"', "S"));
  return T2().inFull(
    T2().caseHistory(`realm=${JSON.stringify(c.realm)}, action="history", room=${c.room}`, c.since)
  );
}

// js/shared/bridge-client.ts
import { spawn } from "node:child_process";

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

// js/shared/serviceid.ts
var SERVICE_ID = `${ID_PREFIX}service-`;

// js/shared/bridge-client.ts
var W4 = () => words(BRIDGE_CLIENT);
var STOP_GRACE_MS = 5e3;
var Bridge = class {
  proc = null;
  buf = "";
  nextId = 1;
  pending = /* @__PURE__ */ new Map();
  tail = [];
  dead = null;
  bin;
  onLog;
  onNotification;
  onDie;
  args;
  constructor(bin, onLog, onNotification = () => {
  }, onDie = () => {
  }, args = []) {
    this.bin = bin;
    this.onLog = onLog;
    this.onNotification = onNotification;
    this.onDie = onDie;
    this.args = args;
  }
  /** The bridge exited or failed to start — calls to it are refused with this. */
  get failure() {
    return this.dead;
  }
  /** env — over the runtime's: host version for attrs.harness_version (#6226). */
  start(env = {}) {
    const rt = bridgeRuntime();
    const proc = spawn(rt.bin, [this.bin, ...this.args], {
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...rt.env, ...env },
      windowsHide: true
    });
    this.proc = proc;
    proc.stdin?.on("error", () => {
    });
    proc.stdout?.setEncoding("utf8");
    proc.stdout?.on("data", (chunk) => this.feed(chunk));
    proc.stderr?.setEncoding("utf8");
    let errBuf = "";
    proc.stderr?.on("data", (chunk) => {
      errBuf += chunk;
      const lines = errBuf.split("\n");
      errBuf = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        this.tail.push(line);
        if (this.tail.length > 20) this.tail.shift();
        this.onLog(line);
      }
    });
    proc.on("error", (e) => this.die(new Error(W4().failedToStart(e.message))));
    proc.on("exit", (code2, signal2) => this.die(new Error(W4().exited(code2, signal2, this.why()))));
  }
  why() {
    return this.tail.length ? W4().lastFromBridge(this.tail.slice(-3).join(" | ")) : "";
  }
  die(e) {
    if (this.dead) return;
    this.dead = e;
    for (const [, p] of this.pending) p.reject(e);
    this.pending.clear();
    try {
      this.onDie(e);
    } catch {
    }
  }
  feed(chunk) {
    this.buf += chunk;
    const lines = this.buf.split("\n");
    this.buf = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed2 = line.replace(/\r$/, "").trim();
      if (!trimmed2) continue;
      let msg;
      try {
        msg = JSON.parse(trimmed2);
      } catch {
        continue;
      }
      const service = typeof msg?.id === "string" && msg.id.startsWith(SERVICE_ID);
      if (typeof msg?.id !== "number" && !service) {
        if (typeof msg?.method === "string") this.onNotification(msg.method, msg.params);
        continue;
      }
      const waiter = this.pending.get(msg.id);
      if (!waiter) continue;
      this.pending.delete(msg.id);
      if (msg.error)
        waiter.reject(
          Object.assign(new Error(msg.error.message || JSON.stringify(msg.error)), {
            code: msg.error.code
          })
        );
      else waiter.resolve(msg.result);
    }
  }
  notify(method2, params) {
    if (this.dead || !this.proc?.stdin?.writable) return;
    this.proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: method2, params }) + "\n");
  }
  request(method2, params, opts = {}) {
    if (this.dead) return Promise.reject(this.dead);
    const id = opts.service ? `${SERVICE_ID}${this.nextId++}` : this.nextId++;
    return new Promise((res, rej) => {
      let timer = null;
      const settle2 = (fn) => (v) => {
        if (timer) clearTimeout(timer);
        opts.signal?.removeEventListener("abort", onAbort);
        fn(v);
      };
      const resolve18 = settle2(res);
      const reject = settle2(rej);
      function onAbort() {
        reject(new Error(W4().aborted()));
      }
      this.pending.set(id, { resolve: resolve18, reject });
      if (opts.signal) {
        if (opts.signal.aborted) return onAbort();
        opts.signal.addEventListener("abort", onAbort, { once: true });
      }
      const ms = opts.timeoutMs;
      if (ms) {
        timer = setTimeout(() => {
          this.pending.delete(id);
          reject(new Error(W4().noAnswer(method2, ms, this.why())));
        }, ms);
        timer.unref?.();
      }
      if (!this.proc?.stdin?.writable) return reject(new Error(W4().noWrites()));
      this.proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method: method2, params }) + "\n");
    });
  }
  stop() {
    this.die(new Error(W4().sessionClosed()));
    const proc = this.proc;
    this.proc = null;
    if (!proc || proc.killed || proc.exitCode !== null) return;
    try {
      proc.stdin?.end();
      proc.kill("SIGTERM");
      const hard = setTimeout(() => {
        try {
          proc.kill("SIGKILL");
        } catch {
        }
      }, STOP_GRACE_MS);
      hard.unref?.();
      proc.on("exit", () => clearTimeout(hard));
    } catch {
    }
  }
};
function toParameters(inputSchema) {
  const schema = inputSchema && typeof inputSchema === "object" ? { ...inputSchema } : { type: "object", properties: {} };
  delete schema.$schema;
  if (!schema.type) schema.type = "object";
  if (schema.type === "object" && !schema.properties) schema.properties = {};
  return schema;
}
function snippet(description) {
  const first = (description || "").split("\n").find((l) => l.trim()) ?? "";
  const cut = first.trim().split(/(?<=[.。!?])\s/)[0] ?? first.trim();
  return cut.length > 160 ? cut.slice(0, 157) + "…" : cut;
}
function resultToContent(result) {
  const blocks = Array.isArray(result?.content) ? result.content : [];
  const out2 = blocks.map((b) => {
    if (b?.type === "text") return { type: "text", text: String(b.text ?? "") };
    if (b?.type === "image" && b.data) {
      return {
        type: "image",
        data: String(b.data),
        mimeType: String(b.mimeType ?? "image/png")
      };
    }
    return { type: "text", text: JSON.stringify(b) };
  });
  if (out2.length) return out2;
  const structured = result?.structuredContent;
  return [
    {
      type: "text",
      text: structured ? JSON.stringify(structured) : W4().emptyAnswer()
    }
  ];
}

// js/shared/halt-phase.ts
var ARCHIVE_CODES = ["archive_missing", "archive_refused", "archive_unconfirmed"];
var PHASES = /* @__PURE__ */ new Set(["client_unbound", ...ARCHIVE_CODES.map((c) => `interrupt_confirmed_${c}`)]);
var isHaltPhase = (code2) => code2 !== null && PHASES.has(code2);
var archivePhase = (code2) => ARCHIVE_CODES.includes(code2) ? `interrupt_confirmed_${code2}` : code2;

// js/opencode/halts.ts
import { createHash as createHash3, randomUUID } from "node:crypto";
import { mkdirSync as mkdirSync2, readFileSync as readFileSync5, unlinkSync, writeFileSync as writeFileSync2 } from "node:fs";
import { join as join5 } from "node:path";
var PREFIX = "opencode-stopped";
var fileOf = (dir, session) => join5(dir, `${PREFIX}.${createHash3("sha256").update(session).digest("hex").slice(0, 16)}.json`);
var stops = () => globalThis[`${GLOBAL_PREFIX}Halts`] ??= /* @__PURE__ */ new Set();
var lifted = () => globalThis[`${GLOBAL_PREFIX}LiftedAt`] ??= /* @__PURE__ */ new Map();
var ids = () => globalThis[`${GLOBAL_PREFIX}StopIds`] ??= /* @__PURE__ */ new Map();
var words2 = () => globalThis[`${GLOBAL_PREFIX}StopWords`] ??= /* @__PURE__ */ new Map();
var alones = () => globalThis[`${GLOBAL_PREFIX}StopAlone`] ??= /* @__PURE__ */ new Set();
var fulls = () => globalThis[`${GLOBAL_PREFIX}StopFull`] ??= /* @__PURE__ */ new Set();
var code = (e) => e.code;
function recorded(file4, since) {
  try {
    const r = JSON.parse(readFileSync5(file4, "utf8"));
    if (r.lifted || since !== void 0 && Date.parse(r.at ?? "") <= since) return null;
    return {
      id: r.id ?? r.at ?? "?",
      word: r.word,
      alone: r.alone === true,
      full: r.full === true
    };
  } catch (e) {
    return code(e) === "ENOENT" ? null : { id: "?" };
  }
}
function createHalts(parentOf2, dir, unwritten, unlifted) {
  const marked3 = (s) => stops().has(s) ? {
    id: ids().get(s) ?? "?",
    word: words2().get(s),
    alone: alones().has(s),
    full: fulls().has(s)
  } : recorded(fileOf(dir(), s), lifted().get(s));
  const drop2 = (s) => {
    stops().delete(s);
    ids().delete(s);
    words2().delete(s);
    alones().delete(s);
    fulls().delete(s);
    lifted().set(s, Date.now());
    const file4 = fileOf(dir(), s);
    try {
      unlinkSync(file4);
    } catch (e) {
      if (code(e) === "ENOENT") return;
      let kept5 = false;
      try {
        const record3 = JSON.stringify({ session: s, lifted: (/* @__PURE__ */ new Date()).toISOString() });
        writeFileSync2(file4, record3, { mode: 384 });
      } catch {
        kept5 = true;
      }
      unlifted(s, e.message, kept5);
    }
  };
  function chain(session) {
    const found = [];
    const seen2 = /* @__PURE__ */ new Set();
    for (let s = session; s && !seen2.has(s); s = parentOf2(s)) {
      const m = marked3(s);
      if (m && (s === session || !m.alone)) found.push(m);
      seen2.add(s);
    }
    return found;
  }
  const stopOf = (session) => chain(session).map((m) => m.id).join(" ") || null;
  return {
    stop(session, word2, alone = false, full = false) {
      const id = randomUUID();
      stops().add(session);
      ids().set(session, id);
      words2().set(session, word2);
      if (alone) alones().add(session);
      else alones().delete(session);
      if (full) fulls().add(session);
      else fulls().delete(session);
      lifted().delete(session);
      try {
        mkdirSync2(dir(), { recursive: true, mode: 448 });
        const at4 = (/* @__PURE__ */ new Date()).toISOString();
        const record3 = JSON.stringify({ session, at: at4, id, word: word2, ...alone ? { alone } : {}, full });
        writeFileSync2(fileOf(dir(), session), record3, { mode: 384 });
      } catch (e) {
        unwritten(session, e.message);
      }
    },
    held: (session) => void (session && drop2(session)),
    gone: drop2,
    halted: (session) => stopOf(session) !== null,
    stopOf,
    full: (session) => chain(session).some((m) => m.full === true),
    wordOf(session, general) {
      const m = marked3(session);
      return m ? m.word === void 0 ? general : m.word : null;
    }
  };
}
function descendantsOf(session, parents) {
  const all2 = [...parents];
  const found = [];
  const seen2 = /* @__PURE__ */ new Set([session]);
  for (let i = -1; i < found.length; i++) {
    const of = i < 0 ? session : found[i];
    for (const [child, parent] of all2)
      if (parent === of && !seen2.has(child)) {
        seen2.add(child);
        found.push(child);
      }
  }
  return found;
}

// js/opencode/cutwait.ts
var outcomes = () => globalThis[`${GLOBAL_PREFIX}CutOutcomes`] ??= /* @__PURE__ */ new Map();
var waiters = () => globalThis[`${GLOBAL_PREFIX}CutWaiters`] ??= /* @__PURE__ */ new Map();
var executors = () => globalThis[`${GLOBAL_PREFIX}CutExecutors`] ??= /* @__PURE__ */ new Map();
var lineages = () => globalThis[`${GLOBAL_PREFIX}Lineages`] ??= /* @__PURE__ */ new Set();
function wake(id) {
  const set = waiters().get(id);
  waiters().delete(id);
  for (const w of set ?? []) w();
}
function claim(id) {
  const token = /* @__PURE__ */ Symbol();
  executors().set(id, token);
  outcomes().delete(id);
  return () => executors().get(id) === token;
}
function settle(id, gen, code2) {
  outcomes().set(id, [gen, code2]);
  wake(id);
}
function forget(id) {
  executors().delete(id);
  outcomes().delete(id);
  wake(id);
}
function outcomeOf(id, stopOf, signal2) {
  const gen = stopOf(id);
  const o = outcomes().get(id);
  if (gen === null) return Promise.resolve(null);
  if (o?.[0] === gen) return Promise.resolve(o[1]);
  return new Promise((done2) => {
    if (signal2?.aborted) return;
    const set = waiters().get(id) ?? /* @__PURE__ */ new Set();
    const off = () => {
      const now2 = waiters().get(id);
      now2?.delete(w);
      if (now2?.size === 0) waiters().delete(id);
    };
    const w = () => {
      signal2?.removeEventListener("abort", off);
      void outcomeOf(id, stopOf, signal2).then(done2);
    };
    signal2?.addEventListener("abort", off, { once: true });
    set.add(w);
    waiters().set(id, set);
  });
}
function shareLineage(parents) {
  lineages().add(parents);
  return () => void lineages().delete(parents);
}
function processParent(session) {
  for (const m of lineages()) {
    const p = m.get(session);
    if (p !== void 0) return p;
  }
  return void 0;
}
var processDescendants = (session) => descendantsOf(
  session,
  [...lineages()].flatMap((m) => [...m])
);

// js/opencode/cuts.ts
var HALTED_MS = 1e4;
var ANSWER_CAP_MS = Number(process.env[envName("OPENCODE_HALT_CAP_MS")]) || 3e4;
function answerHalt(bridge, ev, outcome2) {
  const order = ev?.order;
  if (typeof order !== "string") return Promise.resolve();
  const capped = new AbortController();
  const answered3 = outcome2(capped.signal).then(
    (code2) => bridge?.request(
      method("halted"),
      { order, ok: code2 === null, ...code2 ? { code: code2 } : {} },
      { timeoutMs: HALTED_MS, service: true }
    ).then(
      () => {
      },
      () => {
      }
    )
  );
  let t;
  const cap = new Promise((done2) => {
    t = setTimeout(done2, ANSWER_CAP_MS);
    t.unref?.();
  });
  return Promise.race([answered3, cap]).finally(() => {
    clearTimeout(t);
    capped.abort();
  });
}
var CUT_TRIES = 3;
var CUT_RETRY_MS = 500;
function stopArchived(id) {
  const global = globalThis;
  return !!global[`${GLOBAL_PREFIX}ArchivedStops`]?.has(id);
}
function createCuts(d) {
  const cutDone = /* @__PURE__ */ new Map();
  const cutting = /* @__PURE__ */ new Map();
  const cutFails = /* @__PURE__ */ new Map();
  const retries = /* @__PURE__ */ new Set();
  const waits = /* @__PURE__ */ new Set();
  const global = globalThis;
  const archived = global[`${GLOBAL_PREFIX}ArchivedStops`] ??= /* @__PURE__ */ new Set();
  function cut(id) {
    const gen = d.stopOf(id);
    if (gen === null || cutDone.get(id) === gen || cutting.get(id) === gen) return;
    d.dropped(id);
    if (cutting.has(id)) return;
    const owns = claim(id);
    const current = () => owns() && d.stopOf(id) === gen;
    const settle2 = (code2) => {
      cutDone.set(id, gen);
      if (current()) settle(id, gen, code2);
    };
    if (!d.canInterrupt()) return settle2("interrupt_missing");
    cutting.set(id, gen);
    void Promise.resolve().then(() => d.interrupt(id)).then(
      async () => {
        if (!current()) return;
        cutFails.delete(id);
        if (d.full(id)) {
          archived.add(id);
          try {
            await d.archive(id, true, current);
          } catch (e) {
            if (current()) settle2(archivePhase(e.message));
            return;
          }
        }
        if (current()) settle2(null);
      },
      (e) => {
        if (!current()) return;
        const was = cutFails.get(id);
        const n2 = (was?.[0] === gen ? was[1] : 0) + 1;
        cutFails.set(id, [gen, n2]);
        d.refused(id, e.message, n2 >= CUT_TRIES);
        if (n2 >= CUT_TRIES) return settle2("interrupt_refused");
        const t = setTimeout(() => {
          retries.delete(t);
          if (d.halted(id)) cut(id);
        }, CUT_RETRY_MS);
        t.unref?.();
        retries.add(t);
      }
    ).finally(() => {
      if (!owns() && d.stopOf(id) === gen) cutDone.set(id, gen);
      cutting.delete(id);
      if (d.stopOf(id) !== gen) cut(id);
    });
  }
  return {
    cut,
    /**
     * The first refusal among the sessions' cuts, whoever cuts them, once all ended; null — all
     * cut. `ids` is read again once the known ones answered: a session it names anew (a child
     * born during the wait) is waited for too, until the set stands still. `signal` or this
     * instance's stop drops the wait.
     */
    async outcome(ids2, signal2) {
      const own = new AbortController();
      const off = () => {
        waits.delete(own);
        own.abort();
      };
      waits.add(own);
      signal2?.addEventListener("abort", off, { once: true });
      if (signal2?.aborted) off();
      try {
        const asked = /* @__PURE__ */ new Set();
        let first = null;
        for (let next = ids2(); next.length; next = ids2().filter((id) => !asked.has(id))) {
          for (const id of next) asked.add(id);
          const all2 = await Promise.all(next.map((id) => outcomeOf(id, d.stopOf, own.signal)));
          for (const code2 of all2)
            if (code2 !== null && (first === null || isHaltPhase(first) && !isHaltPhase(code2)))
              first = code2;
        }
        return first;
      } finally {
        waits.delete(own);
        signal2?.removeEventListener("abort", off);
      }
    },
    /**
     * The session is gone or stands again (`stands`): its marks go, whoever waits reads it anew;
     * standing again, it leaves the archive its stop made.
     */
    forget(id, stands2 = false) {
      cutDone.delete(id);
      cutFails.delete(id);
      if (archived.delete(id) && stands2)
        void d.archive(id, false).catch((e) => d.refused(id, e.message, true));
      forget(id);
    },
    stop() {
      for (const t of retries) clearTimeout(t);
      retries.clear();
      for (const w of waits) w.abort();
      waits.clear();
    }
  };
}

// js/shared/clients.ts
var OPENCODE_CLIENT = CLIENTS.opencode;
var PI_CLIENT = CLIENTS.pi;
var NOTIFIED_CLIENTS = /* @__PURE__ */ new Set([PI_CLIENT, OPENCODE_CLIENT]);
var HARNESS_VERSION_ENV = envName("HARNESS_VERSION");
var SKILLS_ROOT_ENV = envName("SKILLS_ROOT");
var isCodexClient = (name) => /codex/i.test(name);

// js/opencode/client.ts
import { execFileSync } from "node:child_process";
function processes() {
  try {
    const out2 = execFileSync("ps", ["-axo", "pid=,uid=,command="], {
      encoding: "utf8",
      timeout: 5e3,
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true
    });
    return out2.split("\n").map((l) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(l)).filter((m) => m !== null).map((m) => ({ pid: Number(m[1]), uid: Number(m[2]), command: m[3] }));
  } catch {
    return [];
  }
}
function standaloneClient() {
  const seam = Number(process.env[envName("OPENCODE_CLIENT_PID")]);
  if (seam > 1) return seam;
  const a = process.argv;
  return a.includes("serve") && a.includes("--stdio") && process.ppid > 1 ? process.ppid : null;
}
function clientOf(sessionID) {
  const own = standaloneClient();
  const uid = process.getuid?.();
  if (uid === void 0) return null;
  const id = sessionID.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const opened2 = new RegExp(
    `(?:^|[\\s/\\\\])opencode(?:\\.exe)?\\s(?:.*\\s)?(?:--session|-s)(?:=|\\s+)${id}(?:\\s|$)`
  );
  const hits = processes().filter(
    (p) => p.uid === uid && p.pid !== process.pid && (own !== null ? p.pid === own : opened2.test(p.command))
  );
  const hit = hits.length === 1 ? hits[0] : void 0;
  const born = hit ? stamp(hit.pid) : null;
  return hit && born ? { ...hit, born } : null;
}
function stamp(pid) {
  try {
    return execFileSync("ps", ["-p", String(pid), "-o", "lstart="], {
      encoding: "utf8",
      timeout: 5e3,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true
    }).trim() || void 0;
  } catch (e) {
    const failure2 = e;
    return failure2.status === 1 && !failure2.stdout?.trim() && !failure2.stderr?.trim() ? null : void 0;
  }
}
var closing = () => globalThis[`${GLOBAL_PREFIX}ClientCloses`] ??= /* @__PURE__ */ new Map();
function closeClient(client, current) {
  const key3 = `${client.pid} ${client.born}`;
  const was = closing().get(key3);
  if (was) return was;
  const close = signal(client, current).finally(() => {
    if (closing().get(key3) === close) closing().delete(key3);
  });
  closing().set(key3, close);
  return close;
}
async function signal(client, current) {
  const { pid, born } = client;
  const before = stamp(pid);
  if (before === null || typeof before === "string" && before !== born) return true;
  const now2 = processes().find((p) => p.pid === pid);
  if (before !== born || now2?.uid !== client.uid || now2.command !== client.command || !current())
    return false;
  try {
    process.kill(pid, "SIGTERM");
  } catch {
    return false;
  }
  const until = Date.now() + 5e3;
  while (Date.now() < until) {
    const observed2 = stamp(pid);
    if (observed2 === null || typeof observed2 === "string" && observed2 !== born) return true;
    if (observed2 === void 0) return false;
    if (!current()) return false;
    await new Promise((r) => setTimeout(r, 50));
  }
  return false;
}

// js/shared/canon.ts
import { realpathSync } from "node:fs";
import { sep } from "node:path";
function canonDir(p) {
  let real2 = p;
  try {
    real2 = realpathSync.native(p);
  } catch {
  }
  while (real2.length > 1 && (real2.endsWith("/") || real2.endsWith(sep))) real2 = real2.slice(0, -1);
  return real2;
}
var sameDir = (a, b) => !!a && !!b && (a === b || canonDir(a) === canonDir(b));

// js/shared/rootseat-env.ts
var rootSeatMs = () => Number(process.env[envName("ROOT_SEAT_MS")] || 15e3);
var rootSeatEnabled = () => process.env[envName("ROOT_SEAT")] !== "0";

// js/opencode/bridge-io.ts
import {
  accessSync,
  constants,
  mkdirSync as mkdirSync3,
  readdirSync as readdirSync2,
  readFileSync as readFileSync6,
  renameSync as renameSync2,
  statSync as statSync2,
  writeFileSync as writeFileSync3
} from "node:fs";
import { homedir as homedir4 } from "node:os";
import { join as join8, resolve as resolve4 } from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";

// js/shared/fields.ts
var FIELDS_CAPABILITY = STRUCTURED_CAPABILITY;
var FIELDS_CAPABILITIES = { experimental: { [FIELDS_CAPABILITY]: {} } };
var obj2 = (v) => v && typeof v === "object" && !Array.isArray(v) ? v : {};
function withAsked(initParams, key3) {
  const p = obj2(initParams);
  const caps = obj2(p.capabilities);
  const exp = obj2(caps.experimental);
  if (key3 in exp) return p;
  return { ...p, capabilities: { ...caps, experimental: { ...exp, [key3]: {} } } };
}
var withFieldsAsked = (initParams) => withAsked(initParams, FIELDS_CAPABILITY);

// js/shared/home.ts
import { homedir as homedir3 } from "node:os";
import { join as join6 } from "node:path";
var homeBridgePath = () => join6(homedir3(), HOME_DIR, HOME_BRIDGE_FILE);

// js/shared/stagecan.ts
var STAGES_CAPABILITY = "stages";
var CALL_STAGES = ["branch", "edit", "push", "merge", "subagent"];
var tellsStages = (calls = CALL_STAGES) => ({
  [STAGES_CAPABILITY]: { calls }
});

// js/opencode/devicewait.ts
import { readdirSync, statSync } from "node:fs";
import { join as join7 } from "node:path";
var UNTIL = /valid until (\d{4}-\d\d-\d\d \d\d:\d\d:\d\d) UTC/;
function deviceOf(message) {
  const link = /from another device: (\S+)/.exec(message)?.[1];
  if (!link) return /no sign-in by code: (.+?) — or give the bridge/.exec(message)?.[1] ?? null;
  const until = UNTIL.exec(message)?.[1];
  return until ? words(OPENCODE_KEEP).codeUntil(link, until) : link;
}
function loginStamp(dir) {
  try {
    const files = readdirSync(dir).filter(
      (f) => f.endsWith(".auth-pending") || f.endsWith(".auth-pending.device")
    );
    if (!files.some((f) => f.endsWith(".auth-pending"))) return null;
    return files.map((f) => `${f}:${statSync(join7(dir, f)).mtimeMs}`).sort().join("|");
  } catch {
    return null;
  }
}
function codeWatch(dir, message) {
  const before = loginStamp(dir);
  const until = UNTIL.exec(message)?.[1];
  const end = until ? Date.parse(`${until.replace(" ", "T")}Z`) : NaN;
  return {
    moved: () => {
      const now2 = loginStamp(dir);
      if (now2 !== null && now2 !== before) return true;
      return now2 !== null && end <= Date.now();
    }
  };
}

// js/opencode/bridge-io.ts
var HANDSHAKE_MS = Number(process.env[envName("MCP_HANDSHAKE_MS")] || 6e5);
var AUTH_POLL_MS = Number(process.env[envName("MCP_AUTH_POLL_MS")] || 2e3);
var retryPause = (n2) => Math.min(AUTH_POLL_MS * 2 ** n2, 6e4);
var AUTH_PENDING = /authorization required/i;
var PROTOCOL = "2025-06-18";
function findBridge() {
  const tried = [];
  const env = process.env[envName("BRIDGE_PATH")]?.trim();
  if (env) tried.push(resolve4(env));
  tried.push(fileURLToPath2(new URL(`./${BRIDGE_FILE}`, import.meta.url)));
  tried.push(homeBridgePath());
  for (const candidate of tried) {
    try {
      accessSync(candidate, constants.R_OK);
      if (!statSync2(candidate).isFile()) continue;
      return { path: candidate, tried };
    } catch {
    }
  }
  return { path: null, tried };
}
function buildsLine(bridgePath, pluginUrl) {
  const W9 = words(OPENCODE);
  return W9.builds(buildOfFile(bridgePath) ?? W9.unreadable(), buildOf(pluginUrl));
}
function authDir() {
  return process.env[envName("BRIDGE_AUTH_DIR")] || join8(homedir4(), HOME_DIR);
}
function cachePath() {
  return join8(authDir(), "opencode-tools.json");
}
function grantStamp() {
  const dir = authDir();
  try {
    return readdirSync2(dir).filter((f) => f.endsWith(".json") && f !== "opencode-tools.json").map((f) => `${f}:${statSync2(join8(dir, f)).mtimeMs}`).sort().join("|");
  } catch {
    return "";
  }
}
var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
var listReplaces = (at4, held2) => at4 >= held2;
function readCacheFile() {
  try {
    const v = JSON.parse(readFileSync6(cachePath(), "utf8"));
    if (Array.isArray(v)) return { askedAt: 0, tools: v };
    return Array.isArray(v?.tools) ? { askedAt: Number(v.asked_at) || 0, tools: v.tools } : null;
  } catch {
    return null;
  }
}
function readCache() {
  const list = readCacheFile()?.tools;
  return list?.length ? list : null;
}
function writeCache(tools, askedAt) {
  try {
    if (!listReplaces(askedAt, readCacheFile()?.askedAt ?? 0)) return;
    mkdirSync3(join8(cachePath(), ".."), { recursive: true, mode: 448 });
    const tmp = `${cachePath()}.${process.pid}.tmp`;
    writeFileSync3(tmp, JSON.stringify({ asked_at: askedAt, tools }), { mode: 384 });
    renameSync2(tmp, cachePath());
  } catch {
  }
}
function loginUrlOf(message) {
  return /open in a browser: (\S+)/.exec(message)?.[1] ?? null;
}
async function handshake(b, onLogin, onReady) {
  const deadline = Date.now() + HANDSHAKE_MS;
  for (; ; ) {
    const stamp3 = grantStamp();
    try {
      await b.request(
        "initialize",
        {
          protocolVersion: PROTOCOL,
          // answer fields — for this client too (#6637); the stop's interrupt is confirmed (#7519);
          // its wakes close with the missed hints (channel.ts, #6751) — the bridge-local key: the
          // server key is the bridge's to send, an earlier bridge forwards this one to no effect
          capabilities: {
            experimental: {
              ...FIELDS_CAPABILITIES.experimental,
              ...COMPACT_COUNTS,
              [HALTS_CAPABILITY]: {},
              [HINTS_WAKE_KEY]: {},
              ...tellsStages()
            }
          },
          clientInfo: { name: OPENCODE_CLIENT, version: "1" }
        },
        { timeoutMs: Math.max(1, deadline - Date.now()) }
      );
      break;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (!AUTH_PENDING.test(message)) throw e;
      onLogin(loginUrlOf(message), deviceOf(message));
      const code2 = codeWatch(authDir(), message);
      while (grantStamp() === stamp3) {
        if (Date.now() + AUTH_POLL_MS > deadline) throw e;
        await sleep(AUTH_POLL_MS);
        if (code2.moved()) break;
      }
    }
  }
  onReady();
  b.notify("notifications/initialized");
}
function slotReady(login) {
  const shake = (slot2) => {
    slot2.ready = handshake(slot2.bridge, login.on, login.done);
    slot2.ready.catch(() => {
    });
  };
  const readyFor = async (slot2) => {
    try {
      await slot2.ready;
    } catch {
      shake(slot2);
      await slot2.ready;
    }
  };
  return { shake, readyFor };
}
async function listTools(b) {
  const tools = [];
  let cursor;
  do {
    const page = await b.request("tools/list", cursor ? { cursor } : {}, {
      timeoutMs: HANDSHAKE_MS
    });
    for (const t of page?.tools ?? []) tools.push(t);
    cursor = page?.nextCursor;
  } while (cursor);
  return tools;
}
function textOf2(result) {
  return resultToContent(result).map((c) => c.type === "text" ? c.text : "[image]").join("\n");
}
async function applyList(state4, list, askedAt, reload) {
  if (!listReplaces(askedAt, state4.askedAt)) return "older";
  const was = { listed: state4.listed, askedAt: state4.askedAt, source: state4.source };
  Object.assign(state4, { askedAt, source: words(OPENCODE).fromServer() });
  if (JSON.stringify(list) === JSON.stringify(state4.listed)) {
    writeCache(list, askedAt);
    return "same";
  }
  state4.listed = list;
  try {
    await reload();
  } catch (e) {
    if (state4.askedAt === askedAt && state4.listed === list) Object.assign(state4, was);
    throw e;
  }
  writeCache(list, askedAt);
  return "changed";
}

// js/opencode/marker.ts
import { createHash as createHash4 } from "node:crypto";
import { mkdirSync as mkdirSync4, readdirSync as readdirSync3, readFileSync as readFileSync8, statSync as statSync3, unlinkSync as unlinkSync2, writeFileSync as writeFileSync4 } from "node:fs";
import { join as join9 } from "node:path";

// js/opencode/procstart.ts
import { execFileSync as execFileSync2 } from "node:child_process";
import { readFileSync as readFileSync7 } from "node:fs";
var CLK_TCK = 100;
function linuxStart(pid) {
  const stat = readFileSync7(`/proc/${pid}/stat`, "utf8");
  const fields = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
  const ticks = Number(fields[19]);
  const btime = Number(/^btime (\d+)$/m.exec(readFileSync7("/proc/stat", "utf8"))?.[1]);
  return Number.isFinite(ticks) && btime ? (btime + ticks / CLK_TCK) * 1e3 : null;
}
function psStart(pid) {
  const out2 = execFileSync2("ps", ["-o", "lstart=", "-p", String(pid)], {
    encoding: "utf8",
    env: { ...process.env, LC_ALL: "C" },
    stdio: ["ignore", "pipe", "ignore"],
    windowsHide: true,
    timeout: 2e3
  }).trim();
  const at4 = Date.parse(out2);
  return Number.isNaN(at4) ? null : at4;
}
function processStart(pid) {
  try {
    return process.platform === "linux" ? linuxStart(pid) : psStart(pid);
  } catch {
    return null;
  }
}

// js/opencode/records.ts
var entryOf2 = (e) => ({
  session: e.session,
  dir: e.dir ?? null,
  key: e.key ?? null,
  child: !!e.child,
  ...typeof e.stoodAt === "number" ? { stoodAt: e.stoodAt } : {},
  ...e.moved ? { moved: true } : {},
  ...e.child ? {
    of: e.of ?? null,
    ...e.capabilities ? { capabilities: e.capabilities } : {},
    ...e.noted ? { noted: true } : {},
    ...e.name ? { name: e.name } : {},
    ...e.seat ? { seat: e.seat } : {},
    ...e.leaving ? { leaving: e.leaving } : {}
  } : {}
});

// js/opencode/marker.ts
var ownSeat = (p) => p?.name && p.realm && p.karta ? { realm: p.realm, karta: String(p.karta), name: p.name } : null;
var PREFIX2 = "opencode-lost";
var LEGACY_MS = 2 * 6e4;
var START_SLACK_MS = 1e3;
var hash = (s) => createHash4("sha256").update(s).digest("hex").slice(0, 12);
var tagOf = (home) => home ? hash(`${home.directory}\0${home.workspace ?? ""}`) : "any";
var tagIn = (f) => /^opencode-lost\.@([^.]+)\./.exec(f)?.[1] ?? null;
var otherLive = (f, path2) => {
  const pid = Number(/\.(\d+)\.[^.]+\.json$/.exec(f)?.[1]);
  if (!pid || pid === process.pid) return false;
  const started = processStart(pid);
  if (started === null) return false;
  try {
    return started <= statSync3(path2).mtimeMs + START_SLACK_MS;
  } catch {
    return false;
  }
};
function stoodAtOf(authDir2, key3) {
  try {
    const at4 = JSON.parse(readFileSync8(holdFilePathOf(authDir2, key3), "utf8"))?.stoodAt;
    return typeof at4 === "number" ? at4 : void 0;
  } catch {
    return void 0;
  }
}
function writeLostMarker(authDir2, slots, home) {
  const entries2 = [...slots].filter((s) => s.holding && s.session).map(
    (s) => entryOf2({
      ...s,
      session: s.session,
      of: s.satelliteOf,
      name: s.place?.name,
      seat: ownSeat(s.place),
      stoodAt: s.key ? stoodAtOf(authDir2, s.key) : void 0
    })
  );
  if (!entries2.length) return [];
  try {
    mkdirSync4(authDir2, { recursive: true, mode: 448 });
    const lost = { at: (/* @__PURE__ */ new Date()).toISOString(), entries: entries2 };
    const rand = Math.random().toString(36).slice(2, 8);
    const name = `${PREFIX2}.@${tagOf(home)}.${process.pid}.${rand}.json`;
    writeFileSync4(join9(authDir2, name), JSON.stringify(lost), { mode: 384 });
    return entries2;
  } catch {
    return [];
  }
}
function markerWaits(authDir2, home) {
  try {
    return readdirSync3(authDir2).some(
      (f) => f.startsWith(`${PREFIX2}.@${tagOf(home)}.`) && !otherLive(f, join9(authDir2, f))
    );
  } catch {
    return false;
  }
}
function readOwn(path2, tag, home) {
  const drop2 = () => {
    try {
      unlinkSync2(path2);
    } catch {
    }
  };
  let lost = null;
  try {
    const text5 = readFileSync8(path2, "utf8");
    if (tag !== null) drop2();
    lost = JSON.parse(text5);
  } catch {
  }
  if (tag === null && !(Date.now() - Date.parse(lost?.at ?? "") < LEGACY_MS)) drop2();
  if (!lost) return null;
  const mine = (e) => tag !== null || !home || !e.dir || e.dir === home.directory;
  return { at: lost.at, entries: (lost.entries ?? []).filter(mine) };
}
function takeLostMarker(authDir2, home) {
  const entries2 = [];
  let at4 = "";
  let files;
  try {
    files = readdirSync3(authDir2).filter((f) => f.startsWith(PREFIX2) && f.endsWith(".json"));
  } catch {
    return null;
  }
  const mine = tagOf(home);
  const read5 = [];
  for (const f of files) {
    const tag = tagIn(f);
    if (tag !== null && tag !== mine) continue;
    if (otherLive(f, join9(authDir2, f))) continue;
    const lost = readOwn(join9(authDir2, f), tag, home);
    if (lost) read5.push({ tagged: tag !== null, lost });
  }
  const eraOf2 = (e, lost) => e.stoodAt ?? (Date.parse(lost.at) || 0);
  const best = /* @__PURE__ */ new Map();
  for (const { tagged, lost } of read5) {
    const stale = !(Date.now() - Date.parse(lost.at ?? "") < LEGACY_MS);
    for (const e of lost.entries ?? []) {
      if (!e?.session || e.moved && stale) continue;
      const era = eraOf2(e, lost);
      const had = best.get(e.session);
      if (had && (Number(had.tagged) - Number(tagged) || had.era - era) >= 0) continue;
      best.set(e.session, { tagged, era, e, lost });
    }
  }
  for (const { e, lost } of best.values()) {
    if (lost.at > at4) at4 = lost.at;
    entries2.push(entryOf2(e));
  }
  if (!entries2.length) return null;
  const when = new Date(at4);
  const hhmm = Number.isNaN(when.getTime()) ? at4 : when.toTimeString().slice(0, 5);
  const word2 = (of) => {
    const where = of.filter((e) => !e.child && !e.moved).map((e) => e.key ?? e.dir ?? e.session).join(", ");
    return where ? words(OPENCODE_KEEP).lostWord(hhmm, where) : null;
  };
  return {
    text: word2(entries2),
    // the log gets all
    entries: entries2,
    wordFor: (s) => word2(entries2.filter((e) => e.session === s))
  };
}

// js/opencode/replynotes.ts
var KEPT = 5;
var waiting = () => globalThis[`${GLOBAL_PREFIX}ReplyNotes`] ??= /* @__PURE__ */ new Map();
function putNote(session, text5) {
  const got = (waiting().get(session) ?? []).filter((t) => t !== text5);
  waiting().set(session, [...got, text5].slice(-KEPT));
}
var toldAside = (say) => (session, text5) => {
  say(text5, "warning");
  putNote(session, text5);
};
var wired = /* @__PURE__ */ new WeakSet();
async function wireNotes(ctx) {
  const tool2 = ctx.tool;
  if (wired.has(ctx) || typeof tool2?.hook !== "function") return;
  wired.add(ctx);
  await tool2.hook("execute.after", (t) => {
    const session = String(t.sessionID);
    const words4 = waiting().get(session);
    if (!words4?.length || t.status !== "completed") return;
    waiting().delete(session);
    const note3 = words4.join("\n\n");
    const result = t.result;
    const content = result.content;
    const next = {
      ...result,
      content: typeof content === "string" ? content ? `${content}

${note3}` : note3 : [...content ?? [], { type: "text", text: note3 }]
    };
    t.result = next;
  });
}

// js/opencode/twins.ts
var WAKE_MS = Number(process.env[envName("WAKE_MS")]) || 15e3;
var PAUSE_MS = Math.min(1e3, WAKE_MS / 5);
var registry = () => globalThis[`${GLOBAL_PREFIX}Twins`] ??= /* @__PURE__ */ new Set();
var slotOwners = () => globalThis[`${GLOBAL_PREFIX}SlotOwners`] ??= /* @__PURE__ */ new WeakMap();
var handing = () => globalThis[`${GLOBAL_PREFIX}Handing`] ??= /* @__PURE__ */ new Map();
function handOver(session, p) {
  handing().set(session, p);
  void p.finally(() => handing().get(session) === p && handing().delete(session));
}
var handedOver = (session) => handing().get(session);
function adoptIn(to) {
  for (const t of registry()) if (t.home && sameSpelling(t.home, to)) t.adopt();
}
function sweepAll() {
  for (const t of registry()) t.sweep();
}
function heldInProcess(root) {
  for (const t of registry()) {
    const s = t.holds(root);
    if (s) return s;
  }
  return null;
}
var spellingUp = (h) => [...registry()].some((t) => t.home && sameSpelling(t.home, h));
var seatings = () => globalThis[`${GLOBAL_PREFIX}Seating`] ??= /* @__PURE__ */ new Map();
function seatClaim(root, settled2, owner) {
  const held2 = seatings().get(root) ?? /* @__PURE__ */ new Set();
  seatings().set(root, held2);
  const seating = { owner, settled: settled2 };
  held2.add(seating);
  return () => {
    held2.delete(seating);
    if (!held2.size && seatings().get(root) === held2) seatings().delete(root);
  };
}
var SEAT_WAIT_MS = rootSeatMs() + 2e4;
async function seatingElsewhere(root, owner) {
  const claims2 = [...seatings().get(root) ?? []];
  const own = claims2.findIndex((c) => c.owner === owner);
  const others = (own < 0 ? claims2 : claims2.slice(0, own)).filter((c) => c.owner !== owner);
  if (!others.length) return;
  let timer;
  await Promise.race([
    Promise.allSettled(others.map((c) => c.settled)),
    new Promise((r) => {
      timer = setTimeout(r, SEAT_WAIT_MS);
    })
  ]);
  clearTimeout(timer);
}
var folderOf = (h) => `${canonDir(h.directory)}\0${h.workspace ?? ""}`;
var sameSpelling = (a, b) => a.directory === b.directory && (a.workspace ?? null) === (b.workspace ?? null);
var sleep2 = (ms) => new Promise((r) => setTimeout(r, ms));
function createTwins(ctx, home, d) {
  const W9 = words(OPENCODE_KEEP);
  let gone = false;
  const me = {
    home,
    wake: (h, e) => void wake2(h, e),
    holds: (r) => d.holds(r),
    holders: () => d.holders(),
    adopt: () => d.adopt(),
    sweep: () => d.sweep()
  };
  registry().add(me);
  async function wake2(h, entries2) {
    const roots = entries2.filter((e) => !e.child && !e.moved && e.session);
    await sleep2(PAUSE_MS);
    if (gone || !roots.length) return;
    const up = [...registry()].some((t) => t.home && sameSpelling(t.home, h));
    if (up || !markerWaits(authDir(), h)) return;
    let why = "";
    for (const e of roots) {
      try {
        const args = { sessionID: e.session, directory: h.directory, delivery: "queue" };
        await ctx.session.move(args);
        why = "";
        break;
      } catch (err) {
        why = err.message;
      }
    }
    if (!why) {
      await sleep2(WAKE_MS);
      if (!markerWaits(authDir(), h)) {
        d.say(W9.twinUp(h.directory), "info");
        return;
      }
      why = W9.markerUntaken(Math.round(WAKE_MS / 1e3));
    }
    if (gone) return;
    const named3 = roots.map((e) => e.key ?? e.session).join(", ");
    d.say(W9.unloaded(h.directory, named3, why), "error");
    for (const e of roots)
      toldAside(d.say)(e.session, W9.seatLost(e.key ?? W9.thisSession(), h.directory, why));
  }
  return {
    /** The instance stops — out of the registry, nobody to wake it and no need. */
    leave() {
      gone = true;
      registry().delete(me);
    },
    /** A stop with seats entries (the marker landed): a live twin wakes this spelling. */
    left(entries2) {
      if (!home || !entries2.length) return;
      const live2 = [...registry()].filter((t) => t.home);
      if (live2.some((t) => sameSpelling(t.home, home))) return;
      live2.find((t) => folderOf(t.home) === folderOf(home))?.wake(home, entries2);
    }
  };
}

// js/opencode/sameclient.ts
function seatsOfClient(id, pid) {
  const seated2 = /* @__PURE__ */ new Map();
  for (const t of registry())
    for (const s of t.holders()) {
      const slot2 = t.holds(s);
      if (slot2 && !slot2.child && slot2.place) seated2.set(s, slot2.place.name);
    }
  return [...seated2].filter(([s]) => s !== id && clientOf(s)?.pid === pid).map(([, name]) => name);
}

// js/opencode/skillread.ts
import { existsSync as existsSync3, lstatSync as lstatSync2, readdirSync as readdirSync5, realpathSync as realpathSync3 } from "node:fs";
import { homedir as homedir6 } from "node:os";
import { basename as basename4, dirname as dirname4, isAbsolute, join as join13, relative, resolve as resolve7 } from "node:path";

// js/shared/skilllock.ts
import { existsSync as existsSync2, readFileSync as readFileSync10, realpathSync as realpathSync2 } from "node:fs";
import { basename as basename3, dirname as dirname3, join as join12, resolve as resolve6 } from "node:path";

// js/shared/skillledger.ts
import {
  existsSync,
  mkdirSync as mkdirSync5,
  readdirSync as readdirSync4,
  readFileSync as readFileSync9,
  renameSync as renameSync3,
  rmSync,
  writeFileSync as writeFileSync5
} from "node:fs";
import { basename as basename2, dirname as dirname2, join as join11 } from "node:path";

// js/shared/skillroots.ts
import { homedir as homedir5 } from "node:os";
import { dirname, join as join10, resolve as resolve5, sep as sep2 } from "node:path";
var sharedSkillRoot = () => join10(homedir5(), ".agents", "skills");
var safeSkillName = (name) => /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name);

// js/shared/skillledger.ts
var FORMAT = 1;
var skillLedgerPath = () => join11(dirname2(homeBridgePath()), SKILL_LEDGER_FILE);
var isHash = (v) => typeof v === "string" && /^[a-f0-9]{40}$/.test(v);
var isOrigin = (v) => {
  const o = v;
  return !!o && typeof o === "object" && typeof o.version === "string" && isHash(o.tree);
};
var isRecord = (v) => {
  const r = v;
  return isOrigin(v) && typeof r.path === "string" && Array.isArray(r.links) && r.links.every((l) => typeof l?.path === "string") && (r.next === void 0 || isOrigin(r.next));
};
function readSkillLedger() {
  let text5;
  try {
    text5 = readFileSync9(skillLedgerPath(), "utf8");
  } catch (e) {
    if (e.code === "ENOENT") return null;
    throw new Error("skill_record_unreadable", { cause: e });
  }
  try {
    const raw = JSON.parse(text5);
    const skills = Object.entries(raw.skills);
    if (raw.format !== FORMAT || raw.source !== SKILL_SET || typeof raw.version !== "string" || !skills.every(([name, r]) => safeSkillName(name) && isRecord(r)))
      throw new Error("invalid");
    return { version: raw.version, skills: Object.fromEntries(skills) };
  } catch (e) {
    throw new Error("skill_record_unreadable", { cause: e });
  }
}
function skillLedger() {
  try {
    return readSkillLedger();
  } catch {
    return null;
  }
}

// js/shared/skilllock.ts
var canon = (p) => {
  try {
    return realpathSync2(p);
  } catch {
    return resolve6(p);
  }
};
function lockPlaces(root, stateHome = process.env.XDG_STATE_HOME) {
  const places = [];
  if (stateHome && canon(root) === canon(sharedSkillRoot()))
    places.push(join12(stateHome, "skills", ".skill-lock.json"));
  places.push(join12(dirname3(root), ".skill-lock.json"));
  if (basename3(root) === "skills" && basename3(dirname3(root)) === ".agents")
    places.push(join12(dirname3(dirname3(root)), "skills-lock.json"));
  return places;
}
function recorded2(root) {
  const at4 = canon(root);
  const own = Object.entries(skillLedger()?.skills ?? {}).filter(
    ([, r]) => canon(dirname3(r.path)) === at4
  );
  if (!own.length) return null;
  return Object.fromEntries(
    own.map(([name, r]) => [name, { source: SKILL_SET, skillFolderHash: r.tree }])
  );
}
var hasSkillLock = (root, stateHome = process.env.XDG_STATE_HOME) => lockPlaces(root, stateHome).some((p) => existsSync2(p)) || !!recorded2(root);
function skillLock(root, stateHome = process.env.XDG_STATE_HOME) {
  const own = recorded2(root);
  const place = lockPlaces(root, stateHome).find((p) => existsSync2(p));
  if (!place) return own;
  try {
    const lock = JSON.parse(readFileSync10(place, "utf8"));
    return { ...lock.skills, ...own };
  } catch {
    return own;
  }
}

// js/opencode/skillread.ts
var READERS = /* @__PURE__ */ new Set(["read", "glob", "grep"]);
var CALLS = 256;
var WALK = 4096;
var canon2 = (p) => {
  try {
    return realpathSync3(p);
  } catch {
    return null;
  }
};
var absent = (p) => {
  try {
    return lstatSync2(p, { throwIfNoEntry: false }) === void 0;
  } catch {
    return false;
  }
};
function canonReach(p) {
  const tail2 = [];
  let at4 = p;
  for (; ; ) {
    const c = canon2(at4);
    if (c) return tail2.length ? join13(c, ...tail2.reverse()) : c;
    if (!absent(at4)) return null;
    const name = basename4(at4);
    const up = dirname4(at4);
    if (up === at4 || name === "." || name === "..") return null;
    tail2.push(name);
    at4 = up;
  }
}
function resourceDir(resource) {
  const dir = resource.replace(/[\\/]\*$/, "");
  return /[*?[\]{}]/.test(dir) ? null : dir;
}
function within(p, root) {
  const rel = relative(root, p);
  return rel === "" || !rel.startsWith("..") && !isAbsolute(rel);
}
function bridgeRoot(s) {
  const path2 = typeof s?.path === "string" ? s.path : null;
  if (s?.id !== BRIDGE_SKILL || !path2 || !isAbsolute(path2)) return null;
  const dir = dirname4(path2);
  if (basename4(dir) !== BRIDGE_SKILL || !existsSync3(join13(dir, "scripts", BRIDGE_FILE))) return null;
  return dirname4(dir);
}
async function skillDirs(ctx) {
  const res = await ctx.skill.list();
  const list = Array.isArray(res) ? res : res?.data ?? [];
  const listed = [];
  for (const s of list) {
    const path2 = typeof s?.path === "string" ? s.path : null;
    if (!path2 || !isAbsolute(path2)) continue;
    const dir = canon2(dirname4(path2));
    const id = String(s?.id ?? "");
    if (dir && basename4(dir) === id) listed.push({ id, dir });
  }
  const sets = /* @__PURE__ */ new Map();
  const lockless = /* @__PURE__ */ new Set();
  for (const s of list) {
    const root = bridgeRoot(s);
    const c = root ? canon2(root) : null;
    if (!c) continue;
    sets.set(c, skillLock(c));
    if (!hasSkillLock(c)) lockless.add(c);
  }
  return listed.filter(({ id, dir }) => {
    const lock = sets.get(dirname4(dir));
    if (!lock) return id === BRIDGE_SKILL && lockless.has(dirname4(dir));
    const source = lock[BRIDGE_SKILL]?.source;
    return typeof source === "string" && lock[id]?.source === source;
  }).map(({ dir }) => dir);
}
function leadsOut(dir) {
  const stack = [dir];
  let seen2 = 0;
  while (stack.length) {
    const d = stack.pop();
    let entries2;
    try {
      entries2 = readdirSync5(d, { withFileTypes: true });
    } catch {
      return true;
    }
    for (const e of entries2) {
      if (++seen2 > WALK) return true;
      const p = join13(d, e.name);
      if (e.isSymbolicLink()) {
        const c = canon2(p);
        if (!c || !within(c, dir)) return true;
      } else if (e.isDirectory()) stack.push(p);
    }
  }
  return false;
}
function absolute(p, base) {
  if (p === "~" || p.startsWith("~/")) return join13(homedir6(), p.slice(1));
  if (isAbsolute(p)) return p;
  return base ? resolve7(base, p) : null;
}
var dotted = (p) => p.split(/[\\/]/).some((s) => s === "." || s === "..");
function reached(call2, resources, base) {
  const out2 = [];
  for (const r of resources) {
    const dir = resourceDir(String(r));
    if (!dir || dotted(dir)) return null;
    out2.push(dir);
  }
  const input = call2.input ?? {};
  for (const key3 of ["path", "filePath"]) {
    const p = input[key3];
    if (p === void 0) continue;
    const abs = typeof p === "string" && !(isAbsolute(p) && dotted(p)) ? absolute(p, base) : null;
    if (!abs) return null;
    out2.push(abs);
  }
  for (const key3 of ["pattern", "include"]) {
    if (call2.tool === "grep" && key3 === "pattern") continue;
    const pat = input[key3];
    if (pat === void 0) continue;
    if (typeof pat !== "string" || isAbsolute(pat) || pat.startsWith("~") || pat.includes(".."))
      return null;
  }
  return out2.length ? out2 : null;
}
async function setupSkillReads(ctx) {
  const { permission, tool: tool2 } = ctx;
  if (typeof permission?.hook !== "function" || typeof tool2?.hook !== "function") return false;
  const calls = /* @__PURE__ */ new Map();
  await tool2.hook("execute.before", (t) => {
    if (typeof t?.id !== "string" || typeof t?.tool !== "string") return;
    const was = calls.get(t.id);
    const clash = was && (was.tool !== t.tool || was.session !== t.sessionID);
    const input = READERS.has(t.tool) ? t.input : void 0;
    calls.set(t.id, { tool: clash ? "" : t.tool, input, session: t.sessionID });
    while (calls.size > CALLS) calls.delete(calls.keys().next().value);
  });
  const loc = ctx.location;
  const base = typeof loc?.directory === "string" && loc.directory ? loc.directory : null;
  const lifts = async (e) => {
    if (e?.action !== "external_directory" || e.effect !== "ask") return false;
    const id = e.source?.type === "tool" ? e.source.id : null;
    const call2 = typeof id === "string" ? calls.get(id) : void 0;
    if (!call2 || !READERS.has(call2.tool) || typeof e.sessionID !== "string") return false;
    if (e.sessionID !== call2.session) return false;
    const paths = reached(call2, Array.isArray(e.resources) ? e.resources : [], base);
    if (!paths) return false;
    const roots = await skillDirs(ctx);
    const walked = /* @__PURE__ */ new Set();
    for (const p of paths) {
      const c = canonReach(p);
      const root = c ? roots.find((r) => within(c, r)) : void 0;
      if (!root) return false;
      walked.add(root);
    }
    return call2.tool === "read" || ![...walked].some(leadsOut);
  };
  await permission.hook("evaluate", async (e) => {
    try {
      if (await lifts(e)) e.effect = "allow";
    } catch {
    }
  });
  return true;
}

// js/opencode/host.ts
async function hostEnvOf(ctx) {
  const env = {};
  const v = ctx.app?.version;
  if (typeof v === "string" && v.trim()) env[HARNESS_VERSION_ENV] = v.trim();
  try {
    const res = await ctx.skill.list();
    const list = Array.isArray(res) ? res : res?.data ?? [];
    const root = list.map(bridgeRoot).find((r) => r !== null);
    if (root) env[SKILLS_ROOT_ENV] = root;
  } catch {
  }
  return env;
}
function archives(ctx) {
  const v = ctx.app?.version;
  const m = typeof v === "string" ? /^(\d+)\.(\d+)/.exec(v) : null;
  return !!m && (Number(m[1]) > 2 || Number(m[1]) === 2 && Number(m[2]) >= 2);
}
function notFound(e) {
  const x = e ?? {};
  const tag = [x.name, x.code, x.type].filter((v) => typeof v === "string").join(" ");
  if (/not[_ .-]?found/i.test(tag)) return true;
  return /\bsession\b[^\n]{0,80}\b(not found|does not exist|is gone)\b/i.test(
    typeof x.message === "string" ? x.message : String(e ?? "")
  );
}
function archivedIn(info) {
  const s = info;
  return !!(s?.time?.archived ?? s?.data?.time?.archived ?? s?.info?.time?.archived);
}
async function accepting(ctx, id) {
  try {
    const info = await ctx.session.get({ sessionID: id });
    const shape = info;
    if ((shape?.id ?? shape?.data?.id) !== id) return "unknown";
    return archivedIn(shape) ? "ended" : "live";
  } catch (e) {
    return notFound(e) ? "ended" : "unknown";
  }
}
var CLOSE_AFTER_MS = 1e3;
function archiver(ctx, tell3) {
  const W9 = words(OPENCODE);
  const session = ctx.session;
  const global = globalThis;
  const { turns, updating } = global[`${GLOBAL_PREFIX}ArchiveQueue`] ??= {
    turns: /* @__PURE__ */ new Map(),
    updating: /* @__PURE__ */ new Map()
  };
  return async (id, on, active = () => true) => {
    const turn2 = (turns.get(id) ?? 0) + 1;
    turns.set(id, turn2);
    const current = () => turns.get(id) === turn2 && active();
    if (!archives(ctx) || typeof session.update !== "function") {
      if (!on) return;
      tell3(W9.sessionLeftOpen(id, "archive_missing"));
      throw new Error("archive_missing");
    }
    const update = (updating.get(id) ?? Promise.resolve()).catch(() => {
    }).then(async () => {
      if (!current()) return;
      await session.update({ sessionID: id, archived: on });
    });
    updating.set(id, update);
    try {
      await update;
    } catch {
      tell3(W9.sessionLeftOpen(id, "archive_refused"));
      throw new Error("archive_refused");
    } finally {
      if (updating.get(id) === update) updating.delete(id);
    }
    if (!on || !current()) return;
    const res = await session.get({ sessionID: id }).catch(() => null);
    const info = res?.data ?? res;
    if (!info?.time?.archived) throw new Error("archive_unconfirmed");
    const root = !info.parentID;
    if (!current()) return;
    const client = root ? clientOf(id) : null;
    if (!root) return;
    if (client === null) {
      tell3(W9.sessionLeftOpen(id, null));
      throw new Error("client_unbound");
    }
    await new Promise((r) => setTimeout(r, CLOSE_AFTER_MS));
    if (!current()) return;
    const kept5 = seatsOfClient(id, client.pid);
    if (kept5.length) return tell3(W9.clientKept(id, client.pid, kept5.join(", ")));
    const closed = await closeClient(client, current);
    if (!current()) return;
    tell3(
      closed ? W9.clientClosed(id, client.pid) : W9.sessionLeftOpen(id, "client_exit_unconfirmed")
    );
    if (!closed) throw new Error("client_exit_unconfirmed");
  };
}
function homeOf(ctx) {
  const loc = ctx.location;
  if (typeof loc?.directory !== "string" || !loc.directory) return null;
  const workspace = typeof loc.workspaceID === "string" ? loc.workspaceID : null;
  return { directory: loc.directory, workspace };
}
async function sessionDirectory(ctx, sessionID) {
  try {
    const res = await ctx.session.get({ sessionID });
    const dir = res?.location?.directory ?? res?.data?.location?.directory;
    return typeof dir === "string" && dir.trim() ? dir : null;
  } catch {
    return null;
  }
}

// js/opencode/archive.ts
function createArchive(ctx, d) {
  const archived = /* @__PURE__ */ new Set();
  const born = /* @__PURE__ */ new Set();
  const readers = /* @__PURE__ */ new Set();
  const ends = /* @__PURE__ */ new Map();
  const known = /* @__PURE__ */ new Map();
  const set = (session, how, into) => {
    into.add(session);
    d.hold(session, how);
  };
  const note3 = (session) => {
    if (archived.has(session) || readers.has(session)) return;
    archived.add(session);
    set(session, "closed", born);
  };
  const enter = (session) => {
    if (stopArchived(session)) return;
    readers.delete(session);
    if (archived.has(session)) return;
    if (known.get(session) !== true) return note3(session);
    archived.add(session);
    const mark = {};
    ends.set(session, mark);
    d.end(session, () => ends.get(session) === mark);
  };
  const leave = (session, explicit) => {
    if (born.delete(session)) {
      archived.delete(session);
      set(session, "reads", readers);
    } else if (archived.delete(session)) {
      ends.delete(session);
      d.hold(session, "live");
      d.revive(session);
    } else if (explicit && !readers.has(session) && known.get(session) !== true) {
      set(session, "reads", readers);
    }
  };
  return {
    /**
     * Before the tools half raises a bridge or forwards a stand for a session, root or child: its
     * own info, read once; archived — closed like one archived at its first sighting.
     * Unreadable — not settled, read again next time; the stop's own archive is the stop's.
     */
    vet(session) {
      const k = known.get(session);
      if (k) return k === true ? void 0 : k;
      if (stopArchived(session)) return;
      const read5 = ctx.session.get({ sessionID: session }).then(
        (info) => {
          if (known.get(session) !== read5) return;
          known.set(session, true);
          if (archivedIn(info) && !stopArchived(session)) note3(session);
        },
        () => void (known.get(session) === read5 && known.delete(session))
      );
      known.set(session, read5);
      return read5;
    },
    /** The directory a root seats in; an archived or reading session has none (rootseat.ts). */
    async directoryOf(session) {
      if (readers.has(session)) return null;
      const info = await ctx.session.get({ sessionID: session }).catch(() => null);
      if (info) known.set(session, true);
      if (archivedIn(info)) {
        note3(session);
        return null;
      }
      if (readers.has(session)) return null;
      const dir = info?.location?.directory ?? info?.data?.location?.directory;
      return typeof dir === "string" && dir.trim() ? dir : null;
    },
    onEvent(ev) {
      const session = ev?.data?.sessionID;
      if (typeof session !== "string") return;
      if (ev.type === "session.archived") return enter(session);
      if (ev.type === "session.unarchived") return leave(session, true);
      const of = ev.type === "session.created" || ev.type === "session.updated";
      if (of && (ev.data?.info || archivedIn(ev.data))) known.set(session, true);
      if (ev.type === "session.created" && archivedIn(ev.data)) return note3(session);
      if (ev.type !== "session.updated") return;
      if (archivedIn(ev.data)) enter(session);
      else leave(session, false);
    },
    forget(session) {
      for (const s of [archived, born, readers]) s.delete(session);
      ends.delete(session);
      known.delete(session);
    }
  };
}

// js/shared/api/channel.ts
var WS = "/channel/ws/";
function statusUrl(socketUrl) {
  return socketUrl.replace(/^wss:/, "https:").replace(/^ws:/, "http:").replace(WS, "/channel/status/");
}
function secretOf(url) {
  try {
    const m = /\/channel\/(?:ws|status)\/([^/?#]+)$/.exec(new URL(url).pathname);
    return m ? decodeURIComponent(m[1]) : null;
  } catch {
    return null;
  }
}
var STATUS_RE = /https?:\/\/[^\s"'`<>)\]]+\/channel\/status\/[^\s"'`<>)\]]+/;
var muxUrlOf = (socketUrl) => `${areaRoot(apiBase(socketUrl), "places").replace(/^http/, "ws")}/channel/mux`;

// js/bridge/bbrun.ts
var BB_THREAD_ENV = "BB_THREAD_ID";
var BB_CLI_ENV = "BB_CLI";
var BB_SERVER_URL_ENV = "BB_SERVER_URL";
var BB_HOST_DAEMON_PORT_ENV = "BB_HOST_DAEMON_PORT";
var bbThread = () => envOf(BB_THREAD_ENV)?.trim() || null;
var T3 = scoped(() => ({ turned: false }));

// js/shared/dev-oracle.ts
import { existsSync as existsSync8, mkdirSync as mkdirSync8, readFileSync as readFileSync16, rmSync as rmSync2, statSync as statSync4, writeFileSync as writeFileSync10 } from "node:fs";
import { homedir as homedir9 } from "node:os";
import { dirname as dirname7, join as join20, resolve as resolve10 } from "node:path";

// js/shared/binding.ts
import { writeFileSync as writeFileSync8 } from "node:fs";
import { join as join17 } from "node:path";

// js/shared/binding-read.ts
import { existsSync as existsSync5, readFileSync as readFileSync12 } from "node:fs";
import { homedir as homedir7 } from "node:os";
import { dirname as dirname6, join as join15, relative as relative2, resolve as resolve9, sep as sep3 } from "node:path";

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
function fences(text5) {
  const lines = text5.replace(/^\uFEFF/, "").split(/\r?\n/);
  if (lines[0]?.trim() !== "---") return null;
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  return end < 0 ? null : { lines, end };
}
function frontMatter(text5) {
  const f = fences(text5);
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
function coverBlocks(text5) {
  const blocks = /* @__PURE__ */ new Map();
  const f = fences(text5);
  let open = null;
  for (const line of f ? f.lines.slice(1, f.end) : []) {
    if (/^\s*(#|$)/.test(line)) continue;
    const top = TOP.exec(line);
    const child = open && CHILD.exec(line);
    if (top) blocks.set(unquote(top[1]), open = /* @__PURE__ */ new Map());
    else if (open && child) open.set(unquote(child[1]), bare(child[2] ?? ""));
    else open = null;
  }
  return blocks;
}
function repeatedKeys(text5) {
  const f = fences(text5);
  const [seen2, twice] = [/* @__PURE__ */ new Set(), /* @__PURE__ */ new Set()];
  let block = null;
  for (const line of f ? f.lines.slice(1, f.end) : []) {
    const kv = PAIR.exec(line);
    const at4 = line.search(/\S/);
    if (!kv || line[at4] === "-") continue;
    const name = unquote(kv[1]);
    if (at4 === 0) block = TOP.test(line) ? { root: name, at: -1 } : null;
    else if (!block || block.at >= 0 && block.at !== at4) continue;
    else block.at = at4;
    const key3 = at4 === 0 ? name : `${block?.root}.${name}`;
    (seen2.has(key3) ? twice : seen2).add(key3);
  }
  return [...twice];
}
var coverBlock = (text5, root) => coverBlocks(text5).get(root) ?? null;
var stamped = (block) => /^\d+$/.test(block.get("contract") ?? "") && !!block.get("stamp");
var foreignBlock = (text5, root) => [...coverBlocks(text5)].some(([k, b]) => k !== root && b.has("contract"));
var RITUALS2 = ["start", "push", "merge", "guard", "turn"];
function ritualsOf(block) {
  const field = block?.get("rituals");
  if (field === void 0) return { on: new Set(RITUALS2), unknown: [] };
  const names2 = field.split(/\s+/).filter(Boolean);
  const known = (n2) => RITUALS2.includes(n2);
  return { on: new Set(names2.filter(known)), unknown: names2.filter((n2) => !known(n2)) };
}

// js/shared/folderreg.ts
import { existsSync as existsSync4, mkdirSync as mkdirSync6, readFileSync as readFileSync11, realpathSync as realpathSync4, writeFileSync as writeFileSync6 } from "node:fs";
import { dirname as dirname5, join as join14, resolve as resolve8 } from "node:path";
function canonFolder(dir) {
  try {
    return realpathSync4(dir);
  } catch {
    return resolve8(dir);
  }
}
function registryPath(authDir2 = authDirFromEnv(), file4 = COVER.registryFile) {
  return join14(authDir2, file4);
}
function loadStore(authDir2 = authDirFromEnv(), file4 = COVER.registryFile) {
  const path2 = registryPath(authDir2, file4);
  if (!existsSync4(path2)) return {};
  try {
    const parsed = JSON.parse(readFileSync11(path2, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
function saveStore(store, authDir2 = authDirFromEnv(), file4 = COVER.registryFile) {
  const path2 = registryPath(authDir2, file4);
  mkdirSync6(dirname5(path2), { recursive: true, mode: 448 });
  writeFileSync6(path2, `${JSON.stringify(store, null, 2)}
`, { mode: 384 });
}
function readRegistryBinding(dir, authDir2 = authDirFromEnv(), file4 = COVER.registryFile) {
  const key3 = canonFolder(dir);
  const hit = loadStore(authDir2, file4).bindings?.[key3];
  return hit && typeof hit === "object" ? { ...hit } : null;
}
function writeRegistryBinding(dir, data, authDir2 = authDirFromEnv(), file4 = COVER.registryFile) {
  const store = loadStore(authDir2, file4);
  const key3 = canonFolder(dir);
  store.bindings = { ...store.bindings ?? {}, [key3]: { ...data } };
  saveStore(store, authDir2, file4);
}
function isOnboardMuted(dir, authDir2 = authDirFromEnv(), file4 = COVER.registryFile) {
  const store = loadStore(authDir2, file4);
  if (store.muteAll === true) return true;
  const muted = store.muted;
  if (!muted) return false;
  let at4 = canonFolder(dir);
  for (; ; ) {
    if (muted[at4] === true) return true;
    const up = dirname5(at4);
    if (up === at4) return false;
    at4 = up;
  }
}
function recordCoverMigrationNotice(dir, dropped, authDir2 = authDirFromEnv(), file4 = COVER.registryFile) {
  const store = loadStore(authDir2, file4);
  store.migratedCover = { ...store.migratedCover ?? {}, [canonFolder(dir)]: { dropped } };
  saveStore(store, authDir2, file4);
}
function consumeCoverMigrationNotice(dir, authDir2 = authDirFromEnv(), file4 = COVER.registryFile) {
  const store = loadStore(authDir2, file4);
  const key3 = canonFolder(dir);
  const hit = store.migratedCover?.[key3];
  if (!hit) return null;
  const next = { ...store.migratedCover ?? {} };
  delete next[key3];
  store.migratedCover = Object.keys(next).length ? next : void 0;
  saveStore(store, authDir2, file4);
  return { dropped: Array.isArray(hit.dropped) ? hit.dropped : [] };
}

// js/shared/binding-read.ts
var PAIR_RE = /^\s*('(?:[^']|'')*'|"(?:[^"\\]|\\.)*"|[^\s'"#][^:]*?)\s*:(?:\s+(.*))?$/;
var stripComment = (v) => unquote(
  /^['"]/.test(v.trim()) ? v.trim().replace(/^('(?:[^']|'')*'|"(?:[^"\\]|\\.)*")\s+#.*$/, "$1") : v.replace(/\s+#.*$/, "")
);
function parseBindingYaml(text5, rootKey = COVER.root) {
  const block = coverBlock(`---
${text5.replace(/^---\r?\n|\r?\n---\s*$/g, "")}
---`, rootKey);
  if (block && block.size > 0) return block;
  const map = /* @__PURE__ */ new Map();
  for (const line of text5.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t === "---" || t.startsWith("#") || /^\s/.test(line)) continue;
    const m = PAIR_RE.exec(line);
    if (!m) continue;
    const key3 = unquote(m[1]);
    if (key3) map.set(key3, stripComment(m[2] ?? ""));
  }
  return map;
}
function mapToBindingData(map) {
  const out2 = {};
  for (const k of [
    "graph",
    "repository",
    "subpath",
    "holon",
    "agent_role",
    "experimental"
  ]) {
    const v = map.get(k)?.trim();
    if (v) out2[k] = v;
  }
  const rituals = map.get("rituals");
  if (rituals !== void 0) out2.rituals = rituals;
  return out2;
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
function readDirectBindingOnly(dir, cover = COVER, authDir2) {
  if (!cover.bindingFile) return null;
  const file4 = join15(dir, cover.bindingFile);
  if (existsSync5(file4)) {
    try {
      const raw = parseBindingYaml(readFileSync12(file4, "utf8"), cover.root);
      return { source: "file", data: mapToBindingData(raw), raw };
    } catch {
      return { source: "file", data: {} };
    }
  }
  const reg = readRegistryBinding(dir, authDir2);
  return reg ? { source: "registry", data: reg, raw: bindingDataToMap(reg) } : null;
}
function findBindingUpwardOnly(dir, cover = COVER, authDir2, ceiling, beforeStep) {
  if (!cover.bindingFile) return null;
  const start = resolve9(dir);
  const stop = ceiling ? resolve9(ceiling) : null;
  const home = resolve9(homedir7());
  let at4 = start;
  for (; ; ) {
    if (!stop && at4 !== start && (at4 === home || at4 === dirname6(at4))) return null;
    beforeStep?.(at4, Boolean(stop || at4 === start));
    const hit = readDirectBindingOnly(at4, cover, authDir2);
    if (hit) {
      const rel = at4 === start ? "" : relative2(at4, start).split(sep3).join("/");
      return {
        dir: at4,
        source: hit.source,
        data: hit.data,
        ...rel ? { inheritedSubpath: rel } : {}
      };
    }
    if (stop && at4 === stop) return null;
    const up = dirname6(at4);
    if (up === at4) return null;
    at4 = up;
  }
}

// js/shared/covermigrate.ts
import { spawnSync } from "node:child_process";
import { existsSync as existsSync6, lstatSync as lstatSync3, readFileSync as readFileSync13, unlinkSync as unlinkSync3, writeFileSync as writeFileSync7 } from "node:fs";
import { join as join16 } from "node:path";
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
  const path2 = scp ? `${scp[1]}/${scp[2]}` : url.replace(/^[a-z][\w+.-]*:\/\//i, "").replace(/^[^/@]+@/, "").replace(/:\d+\//, "/");
  return path2.replace(/\.git$/, "").replace(/\/+$/, "") || null;
}
function isLinkedWorktree(dir) {
  try {
    return lstatSync3(join16(dir, ".git")).isFile();
  } catch {
    return false;
  }
}
function hasOnlySafeFlatChildren(text5, root) {
  const f = fences(text5);
  if (!f) return false;
  const inner = f.lines.slice(1, f.end);
  const seen2 = /* @__PURE__ */ new Set();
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
      const key3 = unquote(m[1]);
      const rawVal = (m[2] ?? "").trim();
      if (!SAFE_LEGACY_KEYS.has(key3) || seen2.has(key3) || /^[[\]{}|>-]/.test(rawVal)) return false;
      seen2.add(key3);
      i++;
    }
  }
  return seen2.size > 0;
}
function stripBlock(text5, root) {
  const eol = text5.includes("\r\n") ? "\r\n" : "\n";
  const bom = text5.startsWith("\uFEFF") ? "\uFEFF" : "";
  const f = fences(text5);
  if (!f) return text5;
  const inner = f.lines.slice(1, f.end);
  const kept5 = [];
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
    kept5.push(line);
  }
  const hasContent = kept5.some((l) => !/^\s*(?:#|$)/.test(l));
  const tail2 = f.lines.slice(f.end + 1);
  if (!hasContent) {
    while (tail2.length > 0 && tail2[0]?.trim() === "") tail2.shift();
    return bom + tail2.join(eol);
  }
  return bom + ["---", ...kept5, "---", ...tail2].join(eol);
}
function migrateLegacyCover(dir, cover = COVER, authDir2) {
  if (!cover.bindingFile || cover.noMigrate || !cover.allowLinkedWorktree && isLinkedWorktree(dir))
    return false;
  const target = join16(dir, cover.bindingFile);
  if (existsSync6(target)) return false;
  const agentsPath = join16(dir, cover.file);
  let text5;
  try {
    text5 = readFileSync13(agentsPath, "utf8");
  } catch {
    return false;
  }
  if (!hasOnlySafeFlatChildren(text5, cover.root) || repeatedKeys(text5).length > 0) return false;
  const block = coverBlock(text5, cover.root);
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
  const repository = existsSync6(join16(dir, ".git")) ? originRepository(dir) : null;
  if (repository && !data.repository) data.repository = repository;
  const boundSet = new Set(BINDING_FIELDS);
  const dropped = [...block.keys()].filter((k) => !boundSet.has(k));
  try {
    writeFileSync7(target, renderBindingYaml(data), { flag: "wx" });
  } catch {
    return false;
  }
  try {
    writeFileSync7(agentsPath, stripBlock(text5, cover.root));
    try {
      recordCoverMigrationNotice(dir, dropped, authDir2);
    } catch {
    }
    return true;
  } catch {
    try {
      unlinkSync3(target);
    } catch {
    }
    return false;
  }
}

// js/shared/binding.ts
function readDirectBinding(dir, cover = COVER, authDir2) {
  if (!cover.bindingFile) return null;
  migrateLegacyCover(dir, cover, authDir2);
  return readDirectBindingOnly(dir, cover, authDir2);
}
function findBindingUpward(dir, cover = COVER, authDir2, ceiling) {
  return findBindingUpwardOnly(dir, cover, authDir2, ceiling, (at4, canMigrate) => {
    if (canMigrate) migrateLegacyCover(at4, cover, authDir2);
  });
}
function writeBindingFile(dir, data, bindingFile = COVER.bindingFile) {
  const path2 = join17(dir, bindingFile);
  writeFileSync8(path2, renderBindingYaml(data));
  return path2;
}
function backfillLocalOrigin(gitRoot, authDir2) {
  const bound2 = readDirectBinding(gitRoot, COVER, authDir2);
  if (!bound2?.data.graph) return null;
  const repository = bound2.data.repository || originRepository(gitRoot);
  if (!repository) return null;
  if (!bound2.data.repository) {
    const next = { ...bound2.data, repository };
    try {
      if (bound2.source === "registry") writeRegistryBinding(gitRoot, next, authDir2);
      else writeBindingFile(gitRoot, next, COVER.bindingFile);
    } catch {
      return null;
    }
  }
  return { graph: bound2.data.graph, holon: bound2.data.holon, repository };
}

// js/shared/flow-mode.ts
import { existsSync as existsSync7, mkdirSync as mkdirSync7, readFileSync as readFileSync14, renameSync as renameSync4, writeFileSync as writeFileSync9 } from "node:fs";
import { homedir as homedir8 } from "node:os";
import { join as join18 } from "node:path";
var SERVER_FLOW_MODE_FILE = "server-flow-mode.json";
var defaultAuthDir2 = () => envOf(envName("BRIDGE_AUTH_DIR"))?.trim() || join18(homedir8(), HOME_DIR);
function normalizeServerOrigin(url) {
  try {
    if (typeof url !== "string" || !url.trim()) return null;
    const u = new URL(url.trim());
    return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, "")}`;
  } catch {
    return null;
  }
}
function readSavedServerChoice(authDir2) {
  try {
    const text5 = readFileSync14(join18(authDir2, "server"), "utf8").trim();
    return text5 || null;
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
function readServerFlowMode(authDir2 = defaultAuthDir2(), expectedServerUrl) {
  const file4 = join18(authDir2, SERVER_FLOW_MODE_FILE);
  if (!existsSync7(file4)) return void 0;
  try {
    const parsed = JSON.parse(readFileSync14(file4, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return void 0;
    const rec7 = parsed;
    if (typeof rec7.server === "string" && rec7.server.trim()) {
      const target = expectedServerUrl?.trim() || envOf(envName("BRIDGE_URL"))?.trim() || readSavedServerChoice(authDir2);
      if (target) {
        const recKey = normalizeServerOrigin(rec7.server);
        const tgtKey = normalizeServerOrigin(target);
        if (!recKey || !tgtKey || recKey !== tgtKey) return void 0;
      }
    }
    return parseServerFlowMode(rec7.flow_mode);
  } catch {
    return void 0;
  }
}

// js/shared/hook-client-caps.ts
import { readFileSync as readFileSync15 } from "node:fs";
import { join as join19 } from "node:path";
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
    const y = readFileSync15(join19(b.dir, COVER.bindingFile), "utf8");
    if (/^\s*role_tier:\s*["']?command\b/im.test(y)) return true;
    const m = /^(?:command_roles):\s*(?:\[([^\]]*)\]|\n((?:[ \t]+-[^\n]*\n?)*))/m.exec(y);
    const r = b.data.agent_role?.replace(/^#/, "");
    return !!r && (m?.[1] ?? m?.[2] ?? "").split(/[\s,[\]"']+/).some((s) => s.replace(/^#/, "") === r);
  } catch {
    return false;
  }
}

// js/shared/dev-oracle.ts
var defaultAuthDir3 = () => envOf(envName("BRIDGE_AUTH_DIR"))?.trim() || join20(homedir9(), HOME_DIR);
var DEV_FLAG_FILE = "dev-oracle.json";
function readDevOracleStore(authDir2 = defaultAuthDir3()) {
  const file4 = join20(authDir2, DEV_FLAG_FILE);
  if (!existsSync8(file4)) return {};
  try {
    const parsed = JSON.parse(readFileSync16(file4, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
function parentRepoForWorktree(candidateDir) {
  const clean = canonFolder(candidateDir);
  try {
    const dotGit = join20(clean, ".git");
    if (existsSync8(dotGit) && statSync4(dotGit).isFile()) {
      const first = readFileSync16(dotGit, "utf8").split(/\r?\n/)[0]?.trim() ?? "";
      const m = /^gitdir:\s*(.+)$/i.exec(first);
      if (m?.[1]) {
        const gitDir = resolve10(clean, m[1].trim());
        const parent = dirname7(gitDir);
        if (parent.endsWith("/worktrees") || parent.endsWith("\\worktrees")) {
          const commonGit = dirname7(parent);
          const repo = commonGit.endsWith("/.git") || commonGit.endsWith("\\.git") ? dirname7(commonGit) : commonGit;
          const canon4 = canonFolder(repo);
          if (canon4 && canon4 !== clean) return canon4;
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
function devOracleCapabilities(dir, authDir2 = defaultAuthDir3(), expectedServerUrl) {
  const envVal = parseSwitchValue(envOf(envName("DEV_ORACLE")));
  if (envVal === null) return void 0;
  try {
    const bound2 = findBindingUpward(dir, { ...COVER, noMigrate: true }, authDir2);
    const command = isCommandBinding(bound2);
    const store = readDevOracleStore(authDir2);
    const serverMode = readServerFlowMode(authDir2, expectedServerUrl);
    const folderVal = lookupFolderMode(store.folders, bound2?.dir ?? dir, dir);
    const sources = [
      envOf(envName("DEV_ORACLE")),
      bound2?.data.experimental,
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

// js/shared/server-choice.ts
import { readFileSync as readFileSync17 } from "node:fs";
import { join as join21 } from "node:path";
var serverChoicePath = (authDir2) => join21(authDir2, "server");
function readServerChoice(authDir2) {
  try {
    const text5 = readFileSync17(serverChoicePath(authDir2), "utf8").trim();
    return text5 ? new URL(text5).href : null;
  } catch {
    return null;
  }
}
function selectedServer(authDir2) {
  const env = envOf(envName("BRIDGE_URL"))?.trim();
  const file4 = env ? null : readServerChoice(authDir2);
  return {
    url: env || file4 || DEFAULT_SERVER_URL,
    source: env ? "env" : file4 ? "file" : "default"
  };
}

// js/bridge/build.ts
var BUILD = buildOf(import.meta.url);

// js/bridge/errors.ts
var NOT_SENT = "not-sent";
var UNKNOWN = "unknown";
var UpstreamError = class extends Error {
  static NOT_SENT = NOT_SENT;
  static UNKNOWN = UNKNOWN;
  kind;
  // `presented` carries the access token the refused request actually used —
  // knowledge only the caller has. The store may have moved on since, and a
  // token a sibling has already replaced must not be blamed for this refusal.
  presented;
  // `outcome` says whether the request this error ends could ALREADY have taken
  // effect upstream. NOT_SENT — it never reached the server, so a retry is free.
  // UNKNOWN — it went out and the answer was lost, so a blind retry may write a
  // second time. Nothing between those two is honest, and saying neither is what
  // made "retry the call" dangerous: under one sentence lived both outcomes, and
  // the caller could not tell them apart. Witnessed: an update reported as failed
  // had applied, and the retry advised by that sentence collided with its own
  // first write.
  outcome;
  // `retryable` marks a network failure worth another knock from the bridge
  // itself: a connection that failed outright. A timeout is not — it already
  // spent the whole deadline, and repeating it multiplies the wait.
  retryable;
  constructor(message, kind2, presented = null, outcome2 = UNKNOWN, retryable = false) {
    super(message);
    this.kind = kind2;
    this.presented = presented;
    this.outcome = outcome2;
    this.retryable = retryable;
  }
};
var DownError = class extends UpstreamError {
  /** How long before the bridge's next knock, on this machine's clock. */
  waitMs;
  constructor(cause, outcome2, retryable, waitMs2) {
    super(downMessage(cause, waitMs2), "network", null, outcome2, retryable);
    this.waitMs = waitMs2;
  }
};
var downMessage = (cause, waitMs2) => `${cause ? `${cause} — ` : "not sent — "}server unavailable — call again in about ${Math.max(1, Math.ceil(waitMs2 / 1e3))} s`;
var TokenError = class extends Error {
  oauthError;
  status;
  oauthMessage;
  constructor(message, oauthError, status, oauthMessage) {
    super(message);
    this.oauthError = oauthError;
    this.status = status;
    this.oauthMessage = oauthMessage;
  }
};
var AnswerCut = class extends Error {
};
var DEFINITIVE_OAUTH_ERRORS = /* @__PURE__ */ new Set([
  "invalid_grant",
  "invalid_token",
  "invalid_client",
  "unauthorized_client"
]);
var TokenRefused = class extends Error {
};
var utcTime = (ms) => new Date(ms).toISOString().replace("T", " ").slice(0, 19) + " UTC";
var AuthPending = class extends Error {
  authorizeUrl;
  /** The same login's page and code for another device; null — none is offered. */
  device;
  constructor(url, note3, device) {
    super(
      `authorization required — open in a browser: ${url}${note3 ? ` (${note3})` : ""}` + (typeof device === "string" ? ` — no sign-in by code: ${device}` : device ? ` — or sign in from another device: ${device.link} (code ${device.user_code}, valid until ${utcTime(device.expires_at)}; a call after that brings a new one)` : "") + ` — or give the bridge a personal access token instead (${envName("BRIDGE_TOKEN")}, or the file <auth-dir>/token)`
    );
    this.authorizeUrl = url;
    this.device = device && typeof device !== "string" ? device : null;
  }
};
var HoldOffError = class extends Error {
  // retryNow marks the one flavor where an immediate retry is the honest move:
  // the FIRST early refusal of a needed refresh. The cooldown refusal and a
  // refusal that repeats both name waits that are real.
  retryNow;
  // When the hold ends, on the server-corrected clock — the refresh token's own
  // hour; null when nobody knows. A caller sits out a short one inside the call
  // and answers a long one with the login.
  until;
  constructor(message, retryNow = false, until = null) {
    super(message);
    this.retryNow = retryNow;
    this.until = until;
  }
};
var DeadGrantError = class extends Error {
  settled;
  constructor(message, settled2 = false) {
    super(message);
    this.settled = settled2;
  }
};
var CLOSED = /* @__PURE__ */ new Set(["UND_ERR_SOCKET", "ECONNRESET", "EPIPE"]);
var closedUnder = (e) => {
  const err = e;
  return CLOSED.has(err?.code ?? "") || CLOSED.has(err?.cause?.code ?? "");
};
function errorCode(e) {
  const err = e;
  return err?.cause?.code ?? err?.code;
}
function errorMessage(e) {
  return e instanceof Error ? e.message : String(e);
}

// js/bridge/linelimit.ts
var MIB = 1024 * 1024;
var LIMIT_ENV = envName("BRIDGE_MAX_LINE_BYTES");
function lineLimit() {
  const raw = envOf(LIMIT_ENV)?.trim();
  const v = Number(raw);
  return raw && Number.isInteger(v) && v >= 0 ? v : MIB;
}
var mb = (bytes) => (bytes / MIB).toFixed(1);
function cutOf(msg) {
  if (msg.error !== void 0 && msg.error !== null) {
    const code2 = msg.error.code;
    const named3 = typeof code2 === "number" || typeof code2 === "string" && code2.length <= 32;
    return { kind: "error", code: named3 ? code2 : "?" };
  }
  return msg.result?.isError === true ? { kind: "refusal" } : { kind: "result" };
}
function harnessLine(msg, log2) {
  const line = JSON.stringify(msg);
  const limit = lineLimit();
  const size = Buffer.byteLength(line, "utf8");
  if (!limit || size <= limit) return line + "\n";
  const isResponse = msg.method === void 0 && msg.id !== void 0 && msg.id !== null;
  if (!isResponse) {
    log2(
      `a ${msg.method ?? "message"} of ${size} bytes is over the harness's line limit of ${limit} — dropped`
    );
    return null;
  }
  log2(
    `the answer to ${JSON.stringify(msg.id)} is ${size} bytes, over the harness's line limit of ${limit} — refused in its place`
  );
  const refusal = {
    jsonrpc: "2.0",
    id: msg.id,
    error: {
      code: -32001,
      message: `${BRIDGE_NAME} ${BUILD}: ${words(LINE_LIMIT).tooLong(mb(size), mb(limit), cutOf(msg))}.`
    }
  };
  return JSON.stringify(refusal) + "\n";
}

// js/bridge/streams.ts
var deadStreams = /* @__PURE__ */ new WeakSet();
var out = scoped(() => ({ stream: null }));
var sessionStream = () => out.stream ?? process.stdout;
var processLog = null;
function canWrite(s) {
  return !!s && !deadStreams.has(s) && !s.destroyed && s.writable !== false;
}
var backlogged = /* @__PURE__ */ new WeakSet();
function writeTo(s, text5) {
  if (!canWrite(s)) return false;
  try {
    const fit = s.write(text5);
    if (!fit && !backlogged.has(s)) s.once("drain", () => backlogged.delete(s));
    if (fit) backlogged.delete(s);
    else backlogged.add(s);
    return true;
  } catch {
    deadStreams.add(s);
    return false;
  }
}
function log(msg) {
  const line = `[${BRIDGE_NAME} ${(/* @__PURE__ */ new Date()).toISOString()}] ${msg}
`;
  const sink = currentScope().log ?? processLog;
  if (sink) sink(line);
  else writeTo(process.stderr, line);
}
function debug(msg) {
  if (CFG?.debug) log(`debug: ${msg}`);
}
function emit(msg) {
  if (!out.stream && processLog)
    return processLog(`emit outside of a session, dropped: ${JSON.stringify(msg).slice(0, 200)}
`);
  const s = sessionStream();
  const line = s === process.stdout ? harnessLine(msg, log) : JSON.stringify(msg) + "\n";
  if (line) writeTo(s, line);
}

// js/bridge/capabilities.ts
var CAPABILITIES_HEADER = "x-capabilities";
var SATELLITE_CAPABILITIES = "graph,case";
var directFallback = scoped(() => ({ unlocked: false }));
var CASE_TOOLS = /* @__PURE__ */ new Set([tool("case"), tool("channel")]);
var SETTINGS_TOOLS = /* @__PURE__ */ new Set([tool("realm"), tool("org"), tool("admin"), tool("me")]);
var hasSettings = () => !CFG.satellite && (CFG.capabilities ? CFG.capabilities.has("settings") || CFG.capabilities.has("graph") : true);
var hasOracle = () => Boolean(CFG.capabilities?.has("oracle") || CFG.tools?.has(tool("oracle")));
var hasSecretary = () => Boolean(CFG.capabilities?.has("secretary") || CFG.tools?.has(tool("collab")));
function upstreamCapabilities(includeMediators = true) {
  if (CFG.satellite && !CFG.capabilities) return SATELLITE_CAPABILITIES;
  if (!CFG.capabilities) return null;
  const wantMediators = includeMediators && (hasOracle() || hasSecretary());
  if (!wantMediators)
    return !CFG.satellite && (CFG.capabilities.has("settings") || CFG.capabilities.has("graph")) ? "graph,case,settings" : SATELLITE_CAPABILITIES;
  const groups = ["graph", "case"];
  if (!CFG.satellite && (CFG.capabilities.has("settings") || CFG.capabilities.has("graph")))
    groups.push("settings");
  if (hasOracle()) groups.push("oracle");
  if (hasSecretary()) groups.push("collab");
  return groups.join(",");
}
var refusedWord = (set, why, satellite) => satellite ? `the server refused the satellite's capability set ${set} on initialize: ${why}` : `the server refused capability set ${set} on initialize: ${why}`;
async function withCapabilities(msg, heard, once2) {
  const upstream = msg?.method === "initialize" ? upstreamCapabilities(true) : null;
  if (!upstream) return once2(msg, heard, null);
  const sat = CFG.satellite;
  const fallback2 = hasOracle() || hasSecretary() ? upstreamCapabilities(false) : void 0;
  let rpcRefused = null;
  const named3 = (m) => {
    if (m.id !== msg.id || !m.error) return heard(m);
    if (fallback2 !== void 0) {
      rpcRefused = m;
      return;
    }
    const message = refusedWord(upstream, String(m.error.message ?? JSON.stringify(m.error)), sat);
    log(message);
    heard({ ...m, error: { ...m.error, message } });
  };
  try {
    await once2(msg, named3, upstream);
    if (rpcRefused && fallback2 !== void 0) {
      log(`server has no ${upstream} capability yet — falling back to ${fallback2 ?? "default"}`);
      await once2(msg, heard, fallback2);
    }
  } catch (e) {
    if (!(e instanceof UpstreamError) || e.kind !== "http" || e.outcome !== UpstreamError.NOT_SENT)
      throw e;
    if (fallback2 !== void 0) {
      log(`server has no ${upstream} capability yet — falling back to ${fallback2 ?? "default"}`);
      await once2(msg, heard, fallback2);
      return;
    }
    const message = refusedWord(upstream, e.message, sat);
    log(message);
    throw new UpstreamError(message, e.kind, e.presented, e.outcome, false);
  }
}
function requestTimeoutMs(msg) {
  const called2 = msg.method === "tools/call" && typeof msg.params?.name === "string" ? String(msg.params.name) : "";
  const isMediator = called2 === tool("oracle") || called2 === tool("collab");
  return isMediator && CFG.timeoutMs === 12e4 ? 24e4 : CFG.timeoutMs;
}

// js/bridge/config.ts
var PRODUCTION_URLS = new Set(LANGS.map((l) => strip(SERVER_URLS[l])));
function strip(url) {
  return url.replace(/\/+$/, "");
}
var cfgSlot = scoped(() => ({ cfg: null }));
var CFG = new Proxy({}, {
  get: (_, k) => cfgSlot.cfg ? Reflect.get(cfgSlot.cfg, k) : void 0,
  set: (_, k, v) => cfgSlot.cfg ? Reflect.set(cfgSlot.cfg, k, v) : false,
  has: (_, k) => !!cfgSlot.cfg && Reflect.has(cfgSlot.cfg, k)
});

// js/bridge/orchestra-bb-parents.ts
import { randomUUID as randomUUID2 } from "node:crypto";
import { mkdirSync as mkdirSync11, readFileSync as readFileSync20, renameSync as renameSync6, writeFileSync as writeFileSync13 } from "node:fs";
import { join as join24 } from "node:path";

// js/shared/seam-entrance.ts
import { randomBytes } from "node:crypto";
import {
  linkSync,
  mkdirSync as mkdirSync9,
  readFileSync as readFileSync18,
  renameSync as renameSync5,
  statSync as statSync5,
  unlinkSync as unlinkSync4,
  writeFileSync as writeFileSync11
} from "node:fs";
var ownPidAlive = (pid) => {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
var readLock = (path2) => {
  try {
    return JSON.parse(readFileSync18(path2, "utf8"));
  } catch {
    return null;
  }
};
var BIRTH_MS = 1e3;
function publish(tmp, path2) {
  const taken = (e) => e.code === "EEXIST";
  try {
    linkSync(tmp, path2);
    return true;
  } catch (e) {
    if (taken(e)) return false;
  }
  const body = readFileSync18(tmp, "utf8");
  try {
    writeFileSync11(path2, body, { mode: 384, flag: "wx" });
  } catch (e) {
    if (taken(e)) return false;
    throw e;
  }
  try {
    return readFileSync18(path2, "utf8") === body;
  } catch {
    return false;
  }
}
var beingBorn = (path2) => {
  const s = statSync5(path2, { throwIfNoEntry: false });
  return s?.size === 0 && Math.abs(Date.now() - s.mtimeMs) < BIRTH_MS;
};
function takeFileLock(path2, staleMs) {
  const token = `${process.pid}-${randomBytes(8).toString("hex")}`;
  const body = JSON.stringify({ pid: process.pid, token, started_at: Date.now() });
  const owned2 = () => readLock(path2)?.token === token;
  const release2 = () => {
    if (owned2()) {
      try {
        unlinkSync4(path2);
      } catch {
      }
    }
  };
  const claim2 = () => {
    const tmp = `${path2}.${token}`;
    writeFileSync11(tmp, body, { mode: 384 });
    try {
      return publish(tmp, path2);
    } finally {
      try {
        unlinkSync4(tmp);
      } catch {
      }
    }
  };
  try {
    if (claim2()) return { held: true, release: release2, owned: owned2 };
    const newborn = beingBorn(path2);
    const held2 = readLock(path2);
    if (held2 && ownPidAlive(held2.pid) && Date.now() - held2.started_at < staleMs)
      return { held: false, fault: null, holder: { pid: held2.pid, started_at: held2.started_at } };
    if (!held2 && newborn) return { held: false, fault: null };
    const mistake = carryAwayStale(path2, held2?.token);
    if (mistake) return { held: false, fault: mistake.putBack ? null : mistake.word };
    return claim2() ? { held: true, release: release2, owned: owned2 } : { held: false, fault: null };
  } catch (e) {
    return { held: false, fault: `${path2}: ${e.message}` };
  }
}
function carryAwayStale(path2, staleToken) {
  const away = `${path2}.stale-${process.pid}-${randomBytes(6).toString("hex")}`;
  try {
    renameSync5(path2, away);
  } catch {
    return null;
  }
  if (readLock(away)?.token !== staleToken) {
    let back = false;
    try {
      back = publish(away, path2);
    } catch {
    }
    if (!back) {
      return {
        putBack: false,
        word: `a live lock was carried away by mistake and could not be put back (${path2} is taken again); it is left as ${away}`
      };
    }
    try {
      unlinkSync4(away);
    } catch {
    }
    return {
      putBack: true,
      word: `a live lock was carried away by mistake and put back — ${path2} is held`
    };
  }
  try {
    unlinkSync4(away);
  } catch {
  }
  return null;
}

// js/shared/seat.ts
var normKarta = (k) => String(k ?? "").trim().replace(/^#/, "");
function seatName(address) {
  const t = typeof address === "string" ? address.trim() : "";
  const colon = t.indexOf(":");
  if (colon >= 0) return t.slice(colon + 1);
  return t.startsWith("@") ? "" : t;
}
function sameSeat(a, b) {
  const realm = String(a.realm ?? "").trim();
  const name = String(a.name ?? "").trim();
  return realm.startsWith("@") && realm === String(b.realm ?? "").trim() && normKarta(a.karta) === normKarta(b.karta) && !!name && name === String(b.name ?? "").trim();
}

// js/shared/spawned-for.ts
var sameSpawn = (a, b) => a.invite === b.invite && a.room === b.room;
function isEmptySpawnPlaceholder(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== null && proto !== Object.prototype) return false;
  const a = value;
  if (!Object.keys(a).every((k) => k === "invite" || k === "room")) return false;
  return (a.invite === void 0 || a.invite === null || a.invite === 0 || a.invite === "") && (a.room === void 0 || a.room === null || a.room === "");
}
var invalid = () => {
  throw new Error(words(SPAWNED_FOR).invalid());
};
function parseSpawn(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return invalid();
  const a = value;
  if (Object.keys(a).length !== 2 || !Number.isSafeInteger(a.invite) || Number(a.invite) <= 0 || typeof a.room !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(a.room))
    return invalid();
  return { invite: a.invite, room: a.room.toLowerCase() };
}
function spawnJson(text5) {
  return spawnLine(text5, false).pair;
}
function spawnLine(text5, role2) {
  try {
    const keys2 = [...text5.matchAll(/("(?:\\.|[^"\\])*")\s*:/g)].map(
      (m) => JSON.parse(m[1])
    );
    if (keys2.length !== new Set(keys2).size) return invalid();
    const v = JSON.parse(text5);
    if (!role2 || !v || typeof v !== "object" || !Object.hasOwn(v, "karta"))
      return { pair: parseSpawn(v) };
    const { karta, ...pair } = v;
    if (!Number.isSafeInteger(karta) || Number(karta) <= 0) return invalid();
    return { pair: parseSpawn(pair), karta };
  } catch {
    return invalid();
  }
}
function mergeSpawn(...values) {
  const pairs = values.filter((v) => v !== void 0);
  if (pairs.some((v) => !sameSpawn(v, pairs[0]))) return invalid();
  return pairs[0];
}
function firstLineSpawn(text5) {
  const first = text5.split(/\r?\n/, 1)[0];
  if (!first.startsWith(SPAWN_LINE)) return void 0;
  const body = first.slice(SPAWN_LINE.length);
  const at4 = body.indexOf("{");
  if (at4 < 0 || body.slice(0, at4).trim() !== "") return invalid();
  let end = -1;
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let i = at4; i < body.length; i++) {
    const ch = body[i];
    if (escaped) escaped = false;
    else if (quoted && ch === "\\") escaped = true;
    else if (quoted) quoted = ch !== '"';
    else if (ch === '"') quoted = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) {
      end = i;
      break;
    }
  }
  if (end < 0) return invalid();
  const { pair, karta } = spawnLine(body.slice(at4, end + 1), true);
  const role2 = karta === void 0 ? {} : { karta };
  const below = (() => {
    if (text5.length === first.length) return "";
    return text5.slice(first.length + (text5.charCodeAt(first.length) === 10 ? 1 : 2));
  })();
  const after2 = body.slice(end + 1);
  if (after2 === "") return { pair, rest: below, ...role2 };
  if (after2[0] !== " " && after2[0] !== "	") return invalid();
  const brief = after2.replace(/^[ \t]+/, "");
  if (!brief) return invalid();
  return { pair, rest: below ? `${brief}
${below}` : brief, ...role2 };
}
function spawnReceipt(structured, expected, identity2) {
  if (!structured || typeof structured !== "object") return null;
  const s = structured;
  if (s.action !== "register" || s.incomplete === true || s.dropped !== void 0 && s.dropped !== 0 || !Array.isArray(s.seats))
    return null;
  if (!identity2.seat_id && !identity2.standing && !identity2.name) return null;
  const seats2 = s.seats;
  if (seats2.some(
    (v2) => !v2 || typeof v2 !== "object" || typeof v2.seat_id !== "string" || !v2.seat_id || typeof v2.standing !== "string" || !seatName(v2.standing)
  ))
    return null;
  const matches = seats2.filter((v2) => {
    if (identity2.seat_id) return v2.seat_id === identity2.seat_id;
    if (identity2.standing) return v2.standing === identity2.standing;
    return seatName(v2.standing) === identity2.name;
  });
  if (matches.length !== 1) return null;
  const v = matches[0];
  if (identity2.standing && v.standing !== identity2.standing) return null;
  if (identity2.name && seatName(v.standing) !== identity2.name) return null;
  try {
    const pair = parseSpawn(v.spawned_for);
    return sameSpawn(pair, expected) ? { seat_id: v.seat_id, standing: v.standing, spawned_for: pair } : null;
  } catch {
    return null;
  }
}

// js/bridge/orchestra-runs.ts
import {
  closeSync,
  fsyncSync,
  mkdirSync as mkdirSync10,
  openSync,
  readFileSync as readFileSync19,
  rmSync as rmSync3,
  writeFileSync as writeFileSync12
} from "node:fs";
import { join as join23 } from "node:path";

// js/bridge/orchestra-bin.ts
import { accessSync as accessSync2, constants as constants2, statSync as statSync6 } from "node:fs";
import { delimiter, join as join22 } from "node:path";
var runnable = (p) => {
  try {
    accessSync2(p, constants2.X_OK);
    return statSync6(p).isFile();
  } catch {
    return false;
  }
};
var binOf = (named3, name) => named3 ? runnable(named3) ? named3 : null : (process.env.PATH ?? "").split(delimiter).filter(Boolean).map((d) => join22(d, name)).find(runnable) ?? null;

// js/bridge/orchestra-window.ts
var RAISE_WINDOW_MS = Number(process.env[envName("ORCHESTRA_RAISE_WINDOW_MS")]) || 15 * 6e4;
var DORMANT_WINDOW_MS = Number(process.env[envName("ORCHESTRA_DORMANT_WINDOW_MS")]) || 3 * 60 * 6e4;

// js/bridge/orchestra-headless-bridge.ts
var AUTH_DIR_ENV = envName("BRIDGE_AUTH_DIR");
var SERVER_ENV = envName("BRIDGE_URL");
var LANG_ENV = envName("BRIDGE_LANG");
var NO_UPDATE_ENV = envName("BRIDGE_NO_UPDATE");

// js/bridge/orchestra-headless-codex.ts
var server = `mcp_servers.${PLUGIN_NAME}`;

// js/bridge/orchestra-headless-types.ts
var HEADLESS_NAMES = ["pi", "claude", "codex", "agy"];

// js/bridge/orchestra-headless.ts
var OWN_TAGS = ["dsh", ...HEADLESS_NAMES];

// js/bridge/orchestra-run-end.ts
var NO_SEAT2 = new Set(
  OWN_TAGS.flatMap((tag) => [`${tag}_no_seat_terminated`, `${tag}_no_session`])
);

// js/bridge/orchestra-runs-delta.ts
var snapshots = /* @__PURE__ */ new WeakMap();
function rememberRuns(authDir2, runs, existingOnly = false) {
  if (existingOnly && snapshots.get(runs)?.authDir !== authDir2) return runs;
  snapshots.set(runs, { authDir: authDir2, rows: structuredClone(runs) });
  return runs;
}

// js/bridge/orchestra-runs-lock.ts
var LOCK_PAUSE = new Int32Array(new SharedArrayBuffer(4));

// js/bridge/orchestra-runs.ts
var LIVE = [
  "preparing",
  "ambiguity",
  "launched",
  "raised",
  "stopping"
];
var file = (authDir2) => join23(seamRunDir(authDir2), "orchestra-runs.json");
function readFile(authDir2) {
  try {
    const f = JSON.parse(readFileSync19(file(authDir2), "utf8"));
    if (!f || !f.runs || typeof f.runs !== "object" || Array.isArray(f.runs) || f.clones !== void 0 && (!f.clones || typeof f.clones !== "object" || Array.isArray(f.clones)))
      throw new Error("registry_schema_invalid");
    const obj6 = (v) => v && typeof v === "object" ? v : {};
    return { runs: obj6(f.runs), clones: obj6(f.clones) };
  } catch (e) {
    if (e.code === "ENOENT") return { runs: {}, clones: {} };
    throw new Error("orchestra_registry_unreadable", { cause: e });
  }
}
var readRuns = (authDir2) => rememberRuns(authDir2, readFile(authDir2).runs);

// js/bridge/orchestra-bb-parents.ts
var KEEP_MS = 7 * 24 * 60 * 6e4;
var RENEW_MS = 60 * 6e4;
var file2 = (authDir2) => join24(seamRunDir(authDir2), "orchestra-bb-parents.json");
var obj3 = (v) => v && typeof v === "object" && !Array.isArray(v) ? v : {};
function read2(authDir2) {
  let f = {};
  try {
    f = obj3(JSON.parse(readFileSync20(file2(authDir2), "utf8")));
  } catch {
  }
  const since = typeof f.since === "number" ? f.since : Date.now();
  return { since, holders: obj3(f.holders), asks: obj3(f.asks), calls: obj3(f.calls) };
}
function change(authDir2, act2) {
  try {
    const k = read2(authDir2);
    const before = JSON.stringify([k.holders, k.asks, k.calls]);
    act2(k);
    if (JSON.stringify([k.holders, k.asks, k.calls]) === before) return;
    mkdirSync11(seamRunDir(authDir2), { recursive: true, mode: 448 });
    const tmp = `${file2(authDir2)}.${randomUUID2()}.tmp`;
    writeFileSync13(tmp, JSON.stringify(k) + "\n", { mode: 384 });
    renameSync6(tmp, file2(authDir2));
  } catch (e) {
    log(`the callers' bb threads are not kept: ${e.message}`);
  }
}
function sighted(h) {
  if (h.to === void 0 && Date.now() - h.seen <= RENEW_MS) return;
  delete h.to;
  h.seen = Date.now();
}
function noteHeld(authDir2, address, thread) {
  change(authDir2, (k) => {
    const all2 = k.holders[address] ??= [];
    const last = all2.at(-1);
    if (last?.thread === thread) sighted(last);
    else all2.push({ thread, from: Date.now(), seen: Date.now() });
  });
}
function noteLeft(authDir2, address, thread) {
  change(authDir2, (k) => {
    const last = k.holders[address]?.at(-1);
    if (last && last.thread === thread && last.to === void 0) last.to = last.seen = Date.now();
  });
}

// js/bridge/bbcaller.ts
var seatHeld = (address) => {
  if (address) noteHeld(CFG.authDir, address, bbThread());
};
var seatLeft = (address) => {
  if (address) noteLeft(CFG.authDir, address, bbThread());
};

// js/shared/wake.ts
import { createHash as createHash5 } from "node:crypto";

// js/shared/wakeparts.ts
function wakePartsText(parts2) {
  const frames = parts2.flatMap((p) => p.frames);
  const text5 = layoutText(frames, { maxChars: WAKE_CHARS });
  return [text5, ...parts2.flatMap((p) => p.raw)].filter(Boolean).join("\n\n");
}

// js/shared/wake.ts
var W5 = () => words(WATCHDOG);
function frameId(ev) {
  const id = ev.frame?.id;
  return typeof id === "string" && id ? id : `raw:${createHash5("sha256").update(ev.raw ?? "").digest("hex").slice(0, 16)}`;
}
var WINDOW_MS = 200;
var WakeFeed = class {
  seenPath;
  seen;
  sink;
  windowMs;
  afterFlush;
  head = false;
  // the current batch's head waits for its last frame
  fresh = false;
  // the current batch has a frame not delivered before
  block = { shown: [], ids: [] };
  folded = [];
  // ids of folded addressed words of a run, marked with its line (#6081)
  cases = /* @__PURE__ */ new Set();
  // cases already introduced in the current batch
  // A count-only batch (#6574) does not wake: its head waits for the next wake-up, its
  // ids for that marking; if the listener dies, the undelivered comes again from the ring.
  batch = [];
  // the current batch's frames, its count if it did not wake
  riders = [];
  // count-only batches, as frames until a wake-up
  riderIds = [];
  pendingGroups = [];
  pendingShown = [];
  pendingRaw = [];
  pendingIds = /* @__PURE__ */ new Set();
  /** Handed to a delivery not answered yet: a replay of it is not delivered again. */
  handed = /* @__PURE__ */ new Set();
  timer = null;
  constructor(o) {
    this.seenPath = o.seenPath;
    this.seen = o.seen;
    this.sink = o.sink;
    this.windowMs = o.windowMs ?? WINDOW_MS;
    this.afterFlush = o.afterFlush;
  }
  has(k) {
    return this.seen.has(k) || this.pendingIds.has(k) || this.handed.has(k);
  }
  /** The batch head note came (roomstack.ts emitBatch): the frames that follow are one wake. */
  markBatchHead() {
    this.head = true;
  }
  /** One `frame` event of the door, exactly as a watchdog reads it. */
  frame(ev) {
    const type = ev.frame?.type;
    if (type !== "message") {
      if (type === "hello" && ev.frame) this.sink.note(openCardsText(ev.frame));
      return this.sink.note(W5().notWakeup(type));
    }
    const id = frameId(ev);
    const f = ev.frame ?? null;
    if (!ev.batch) {
      if (this.has(id)) return this.sink.note(W5().seenEarlier(id));
      const raw = ev.raw ?? "";
      const one = f ? [{ frame: f, text: (w) => frameToText(f, raw, w) }] : [];
      return this.deliver(this.riders.splice(0), one, [id], f ? null : raw);
    }
    if (ev.batch.at === 1) {
      this.batch = [];
      this.cases.clear();
      this.block = { shown: [], ids: [] };
      this.fresh = false;
    }
    if (f) this.batch.push(f);
    if (this.has(id)) this.sink.note(W5().seenEarlier(id));
    else {
      this.fresh = true;
      if (ev.batch.folded) this.folded.push(id);
      else if (!f || !addressedToMine(f)) this.riderIds.push(id, ...this.folded.splice(0));
      else {
        const first = !this.cases.has(caseKey(f));
        this.cases.add(caseKey(f));
        const fold = ev.batch.fold;
        this.block.shown.push({ frame: f, text: (w) => batchLine(f, fold, first, w) });
        this.block.ids.push(id, ...this.folded.splice(0));
      }
    }
    if (ev.batch.at < ev.batch.of) return;
    if (!this.fresh) this.head = false;
    if (!this.block.shown.length) {
      this.hold();
      return this.sink.note(W5().unaddressed());
    }
    const groups = [...this.riders.splice(0), ...this.head ? [this.batch] : []];
    this.head = false;
    return this.deliver(groups, this.block.shown, this.block.ids);
  }
  /**
   * Deliver first, mark after (seen.ts deliveryKeys); the caller's delivery decides when.
   * Marking before the wake-up would lose the frame on a death in between.
   */
  deliver(groups, shown, ids2, raw = null) {
    this.pendingGroups.push(...groups);
    this.pendingShown.push(...shown);
    if (raw !== null) this.pendingRaw.push(raw);
    const keys2 = [
      ...this.riderIds.splice(0),
      ...ids2,
      ...shown.flatMap((s) => deliveryKeys(s.frame))
    ];
    for (const k of keys2) this.pendingIds.add(k);
    this.timer ??= setTimeout(() => {
      this.timer = null;
      this.flush();
      this.afterFlush?.();
    }, this.windowMs);
    this.timer.unref?.();
  }
  hold() {
    if (this.head) this.riders.push(this.batch);
    this.riders.splice(0, Math.max(0, this.riders.length - 100));
    this.head = false;
  }
  /** Hand the collected burst to the sink; the ids are marked only when it is delivered. */
  flush() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const byCase2 = /* @__PURE__ */ new Map();
    for (const { frame } of this.pendingShown) {
      const room = frame.room;
      const number2 = room?.seq ?? room?.id;
      if (number2 == null) continue;
      const key3 = JSON.stringify([room?.realm ?? frame.realm ?? "", number2]);
      const group = byCase2.get(key3) ?? [];
      group.push(frame);
      byCase2.set(key3, group);
    }
    const counted = new Set(this.pendingGroups.flat());
    for (const group of byCase2.values())
      if (group.length > 1) this.pendingGroups.push(group.filter((frame) => !counted.has(frame)));
    const shown = this.pendingShown.map((s) => s.frame);
    const waiting2 = this.pendingGroups.flat().filter((f) => shown.includes(f) || !eventIn(f, (k) => this.seen.has(k)));
    const parts2 = { frames: [.../* @__PURE__ */ new Set([...waiting2, ...shown])], raw: this.pendingRaw };
    const lines = [
      ...heldText(this.pendingGroups, (k) => this.seen.has(k), this.pendingShown),
      ...this.pendingRaw
    ];
    const ids2 = [...this.pendingIds];
    this.pendingGroups = [];
    this.pendingShown = [];
    this.pendingRaw = [];
    this.pendingIds.clear();
    if (!ids2.length) return;
    for (const id of ids2) this.handed.add(id);
    const settle2 = (ok) => {
      for (const id of ids2) this.handed.delete(id);
      if (ok) for (const id of ids2) this.mark(id);
    };
    let res;
    try {
      res = this.sink.deliver(lines, ids2, parts2);
    } catch {
      res = false;
    }
    if (typeof res === "boolean") settle2(res);
    else res.then(settle2, () => settle2(false));
  }
  /** Write one delivery mark into the seat's memory. */
  mark(id) {
    noteSeen(this.seenPath(), id, this.seen);
  }
  /**
   * End of the listener: the burst window is dropped. `deliver` hands what was collected
   * first (an own release); else nothing pending is marked.
   */
  close(deliver2 = false) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (deliver2) this.flush();
    this.pendingGroups = [];
    this.pendingShown = [];
    this.pendingRaw = [];
    this.pendingIds.clear();
    this.riders.length = 0;
    this.riderIds.length = 0;
    this.batch = [];
    this.block = { shown: [], ids: [] };
    this.folded = [];
    this.cases.clear();
    this.head = false;
    this.fresh = false;
  }
};

// js/bridge/bbcli.ts
import { isAbsolute as isAbsolute3, resolve as resolve11 } from "node:path";

// js/bridge/orchestra-bb.ts
import { spawn as spawn2 } from "node:child_process";
import { homedir as homedir10 } from "node:os";
import { isAbsolute as isAbsolute2, join as join25 } from "node:path";

// js/bridge/orchestra-told.ts
function told(child, timeoutMs, { input, signal: signal2 } = {}) {
  return new Promise((resolve18) => {
    const abort = () => void child.kill("SIGKILL");
    if (signal2?.aborted) abort();
    else signal2?.addEventListener("abort", abort, { once: true });
    let out2 = "";
    let err = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
      child.stdout?.destroy();
      child.stderr?.destroy();
    }, timeoutMs);
    timer.unref();
    child.stdout?.setEncoding("utf8").on("data", (c) => out2 += String(c));
    child.stderr?.setEncoding("utf8").on("data", (c) => err += String(c));
    const end = (code2, text5) => {
      clearTimeout(timer);
      signal2?.removeEventListener("abort", abort);
      resolve18({ code: code2, out: out2, err: text5 });
    };
    child.once("error", (e) => end(e.code ?? 1, err || e.message));
    child.once("close", (code2) => end(timedOut ? "timeout" : code2 ?? 1, err));
    if (input !== void 0 && child.stdin) {
      child.stdin.on("error", () => {
      });
      child.stdin.end(input);
    }
  });
}

// js/bridge/orchestra-birth.ts
var BIRTHS = [
  ["agent", "launch"],
  ["terminal", "create"],
  ["thread", "spawn"],
  ["thread", "create"]
];
var bears = (argv) => BIRTHS.some(([what, does]) => argv[0] === what && argv[1] === does);
var NOT_HERE = { code: "birth_without_pass", out: "", err: "" };

// js/bridge/orchestra-tree-path.ts
import path from "node:path";
function treePath(value, paths = path) {
  if (paths.sep !== "\\") return value;
  return value.replaceAll("/", "\\").replace(/^[a-z]:/, (drive) => drive.toUpperCase());
}
function sameTreePath(a, b, paths = path) {
  return treePath(a, paths) === treePath(b, paths);
}

// js/bridge/orchestra-bb.ts
var STRIP_ENV = /* @__PURE__ */ new Set([
  "BB_THREAD_ID",
  "BB_THREAD_TOKEN",
  "BB_PROJECT_ID",
  "BB_ENVIRONMENT_ID"
]);
function bbBin(named3) {
  if (named3) return binOf(named3, "bb");
  const envCli = process.env.BB_CLI?.trim();
  if (envCli && isAbsolute2(envCli) && runnable(envCli)) return envCli;
  const fromPath = binOf(null, "bb");
  if (fromPath) return fromPath;
  const rel = "Contents/Resources/app.asar.unpacked/node_modules/bb-app/host-daemon/dist/bb";
  for (const app of [
    join25(homedir10(), "Applications/bb.app", rel),
    join25("/Applications/bb.app", rel)
  ])
    if (runnable(app)) return app;
  return null;
}
var BB_RUN_TIMEOUT_MS = 2e4;
function bbEnv(extra = {}) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([k, v]) => v !== void 0 && !STRIP_ENV.has(k))
  );
  for (const [k, v] of Object.entries(extra)) if (!STRIP_ENV.has(k) && v !== void 0) env[k] = v;
  return env;
}
async function bbRun(bin, args, input, timeoutMs = BB_RUN_TIMEOUT_MS, extraEnv = {}, signal2) {
  if (bears(args)) return NOT_HERE;
  const child = spawn2(bin, args, {
    env: bbEnv(extraEnv),
    windowsHide: true,
    stdio: [input !== void 0 ? "pipe" : "ignore", "pipe", "pipe"]
  });
  return told(child, timeoutMs, { input, signal: signal2 });
}

// js/bridge/bbcli.ts
var TELL_MODE = "queue";
var threadGone = (said3) => /"code"\s*:\s*"thread_not_found"/.test(said3) || /already archived/i.test(said3);
function bbCli() {
  const named3 = envOf(BB_CLI_ENV)?.trim();
  if (named3) {
    if (isAbsolute3(named3)) return runnable(named3) ? named3 : null;
    if (named3.includes("/") || named3.includes("\\")) {
      const path2 = resolve11(sessionCwd(), named3);
      return runnable(path2) ? path2 : null;
    }
    return binOf(null, named3);
  }
  return bbBin();
}
function bbChildEnv() {
  const out2 = {};
  for (const k of [BB_SERVER_URL_ENV, BB_HOST_DAEMON_PORT_ENV]) {
    const v = envOf(k)?.trim();
    if (v) out2[k] = v;
  }
  return out2;
}

// js/shared/stalebatch.ts
var STALE_BURST_KEEP = 20;
var BODY_CAP = 800;
function staleOf(ev, has, riding = []) {
  if (!ev.unshown) return staleBatch(ev.frames ?? [], has, riding);
  const shown = (ev.frames ?? []).flatMap((f) => deliveryKeys(f));
  const named3 = ev.unshown.map((k) => /^evs?:/.test(k) ? `c${k}` : k);
  return { text: ev.text ?? "", keys: [...shown, ...named3] };
}
var shownOf = (frames, body) => body.shown.filter((i) => Number.isSafeInteger(i) && i >= 0).map((i) => frames[i]).filter((f) => f?.type === "message");
function batchBodyText(frames, body, riding = []) {
  const shown = shownOf(frames, body);
  const bodies = underCounts(
    [...riding, ...shown],
    textShown(shown, BODY_CAP),
    body.incomplete,
    frames
  );
  return [body.head, ...bodies].filter(Boolean).join("\n\n");
}
function ridesIn(riding, frames, body) {
  const cases = new Set(shownOf(frames, body).map(caseKey).filter(Boolean));
  return riding.some((f) => cases.has(caseKey(f)));
}
function staleBatch(all2, has, riding = [], headed = true) {
  const { shown: frames, kept: kept5, keys: keys2 } = splitBatch(all2, STALE_BURST_KEEP, has);
  const count = kept5.length;
  if (!count) return { text: "", keys: keys2 };
  const body = {
    // Headless or not, a batch that did not fit whole says what was left out.
    head: headed || count > frames.length ? words(STALE).head(count, frames.length) : "",
    shown: frames.map((f) => all2.indexOf(f)),
    incomplete: count > frames.length
  };
  return { text: batchBodyText(all2, body, ridingOf(riding, frames, has)), keys: keys2, body };
}
function ridingOf(riding, frames, has) {
  const own = new Set(frames.flatMap((f) => deliveryKeys(f)));
  return riding.filter((f) => !frames.includes(f) && !eventIn(f, (k) => has(k) || own.has(k)));
}

// js/bridge/door.ts
import { chmodSync, mkdirSync as mkdirSync14, unlinkSync as unlinkSync10, utimesSync } from "node:fs";
import { createServer } from "node:net";
import { dirname as dirname9 } from "node:path";

// js/bridge/batchlog.ts
var IDS_KEPT = 50;
var rec4 = (v) => v && typeof v === "object" ? v : {};
var str3 = (v) => typeof v === "number" || typeof v === "string" && v ? String(v) : "";
function frameRef(f) {
  const id = str3(f.id) || "?";
  const room = str3(rec4(f.room).id);
  const entry = str3(f.entry_id ?? rec4(f.line).entry_id);
  return room && entry ? `${id}→${room}/${entry}` : id;
}
function refsOf(frames) {
  const shown = frames.slice(0, IDS_KEPT).map(frameRef).join(", ");
  return frames.length > IDS_KEPT ? `${shown} … +${frames.length - IDS_KEPT}` : shown;
}
function logBatch(kind2, seat2, frames) {
  log(`${kind2} batch to ${seat2 || "?"}: ${frames.length} frame(s): ${refsOf(frames)}`);
}

// js/bridge/backlog.ts
var BACKLOG_MS = Number(process.env[envName("BRIDGE_BACKLOG_MS")]) || 1500;
var BACKLOG_KEEP = 20;
var at2 = (f) => typeof f.received_at === "string" ? f.received_at : "";
var Backlog = class {
  /** Shows the first BACKLOG_KEEP, marks all as given (graph @nks/nks-dev, node #5831). */
  all = [];
  pending = 0;
  timer = null;
  flush = null;
  /** The seat's marks: an event already in a turn is not repeated (seen.ts eventIn). */
  has;
  /** The seat's key, for the journal line of the batch (batchlog.ts). */
  seat;
  constructor(has, seat2 = () => "") {
    this.has = has;
    this.seat = seat2;
  }
  /** The frames the window holds (pulse.ts pending). */
  get frames() {
    return this.all;
  }
  /** An open window is not extended, only filled. */
  open(expected, emit2) {
    this.pending = Math.max(this.pending, expected);
    this.flush = emit2;
    if (this.timer) return;
    this.timer = setTimeout(() => this.close(), BACKLOG_MS).unref();
  }
  /** On releasing the standing: nothing ungiven is lost silently. */
  flushNow() {
    if (!this.timer) return;
    clearTimeout(this.timer);
    this.close();
  }
  /** On the owner's stop: what waited is not given, the stopped agent is not woken (#7439). */
  drop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.flush = null;
    this.pending = 0;
    return this.all.splice(0).length;
  }
  /**
   * false — no window, a direct word or a life check: each goes its own way whole.
   * A repeated id already in the window is not counted.
   */
  note(frame) {
    if (!this.timer || isLifeCheck(frame) || isDirectWord(frame)) return false;
    const id = typeof frame.id === "string" ? frame.id : "";
    if (id && this.all.some((f) => f.id === id)) return true;
    this.all.push(frame);
    return true;
  }
  close() {
    this.timer = null;
    const all2 = this.all.splice(0);
    const { shown, kept: kept5, keys: keys2 } = splitBatch(all2, BACKLOG_KEEP, this.has);
    const got = shown.sort((a, b) => at2(a) < at2(b) ? -1 : at2(a) > at2(b) ? 1 : 0);
    const count = kept5.length;
    const expected = this.pending;
    this.pending = 0;
    const emit2 = this.flush;
    this.flush = null;
    if (!got.length || !emit2) return;
    const incomplete2 = count > got.length;
    const head2 = incomplete2 ? words(BACKLOG).head(count, expected, got.length, 0) : "";
    const body = { head: head2, shown: got.map((_, i) => i), incomplete: incomplete2 };
    logBatch("wake-up", this.seat(), all2);
    emit2(
      {
        kind: "backlog",
        frames: got,
        marks: keys2,
        pending: expected,
        text: batchBodyText(got, body),
        body
      },
      all2
    );
  }
};

// js/bridge/doorfiles.ts
import { lstatSync as lstatSync4, renameSync as renameSync7, unlinkSync as unlinkSync5, writeFileSync as writeFileSync14 } from "node:fs";
function stampOf(path2) {
  try {
    const s = lstatSync4(path2, { bigint: true });
    return `${s.dev}:${s.ino}:${s.birthtimeNs}`;
  } catch {
    return null;
  }
}
function writeOwned(path2, content) {
  const tmp = `${path2}.${process.pid}.tmp`;
  writeFileSync14(tmp, content, { mode: 384 });
  try {
    renameSync7(tmp, path2);
  } catch (e) {
    try {
      unlinkSync5(tmp);
    } catch {
    }
    throw e;
  }
  return stampOf(path2);
}
function unlinkOwned(path2, stamp3) {
  if (!stamp3 || stampOf(path2) !== stamp3) return;
  try {
    unlinkSync5(path2);
  } catch {
  }
}
function closeServerKeeping(path2, stamp3, close) {
  const now2 = stampOf(path2);
  if (!now2 || now2 === stamp3) {
    close();
    unlinkOwned(path2, stamp3);
    return;
  }
  const aside = `${path2}.${process.pid}.aside`;
  try {
    renameSync7(path2, aside);
  } catch {
    close();
    return;
  }
  try {
    close();
  } finally {
    try {
      renameSync7(aside, path2);
    } catch {
    }
  }
}

// js/bridge/hints.ts
import { randomBytes as randomBytes2 } from "node:crypto";
import { readFileSync as readFileSync22, rmSync as rmSync4, writeFileSync as writeFileSync16 } from "node:fs";

// js/bridge/holdstate.ts
import { createHash as createHash7 } from "node:crypto";

// js/bridge/endedseats.ts
var KEEP_MS2 = 10 * 6e4;
var J = scoped(() => ({ ended: /* @__PURE__ */ new Map() }));
var endedSince = (id, since) => !!id && (J.ended.get(id) ?? -1) >= since;
var C = scoped(() => ({ cut: /* @__PURE__ */ new Map() }));
var WHOLE = "";
var marked = (key3) => Date.now() - (C.cut.get(key3) ?? -KEEP_MS2) < KEEP_MS2;
var isCut = (key3) => marked(key3) || marked(WHOLE);

// js/bridge/store.ts
import { createHash as createHash6 } from "node:crypto";
import {
  appendFileSync as appendFileSync2,
  mkdirSync as mkdirSync12,
  readFileSync as readFileSync21,
  renameSync as renameSync8,
  statSync as statSync7,
  unlinkSync as unlinkSync6,
  writeFileSync as writeFileSync15
} from "node:fs";
import { join as join26 } from "node:path";

// js/bridge/journal-fold.ts
var WINDOW_MS2 = 6e4;
var UUID2 = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
var ROOT = /\.root-[0-9a-f]{12}\b/g;
var shapeOf = (line) => line.replace(UUID2, "<id>").replace(ROOT, ".root-<id>");
function createFold(now2 = Date.now, windowMs2 = WINDOW_MS2) {
  const open = /* @__PURE__ */ new Map();
  return (line) => {
    const t = now2();
    const out2 = [];
    for (const [shape2, s2] of open)
      if (t - s2.at >= windowMs2) {
        if (s2.folded)
          out2.push(
            `repeated ${s2.folded} more time(s) within ${windowMs2 / 1e3} s, last: ${s2.last}`
          );
        open.delete(shape2);
      }
    const shape = shapeOf(line);
    const s = open.get(shape);
    if (s) {
      s.folded++;
      s.last = line;
      return out2;
    }
    open.set(shape, { at: t, folded: 0, last: line });
    out2.push(line);
    return out2;
  };
}
var folds = /* @__PURE__ */ new Map();
function foldInto(path2, line) {
  let fold = folds.get(path2);
  if (!fold) folds.set(path2, fold = createFold());
  return fold(line);
}

// js/bridge/store.ts
var tokenListeners = /* @__PURE__ */ new Set();
var b64url = (buf) => Buffer.from(buf).toString("base64url");
var sha256 = (s) => createHash6("sha256").update(s).digest();
var sleep3 = (ms) => new Promise((r) => setTimeout(r, ms));
function storePath() {
  const u = new URL(CFG.serverUrl);
  const h = b64url(sha256(u.origin + u.pathname)).slice(0, 10);
  return join26(CFG.authDir, `${u.hostname}_${h}.json`);
}
function loadStore2() {
  try {
    return JSON.parse(readFileSync21(storePath(), "utf8"));
  } catch {
    return {};
  }
}
function saveStore2(patch2) {
  mkdirSync12(CFG.authDir, { recursive: true, mode: 448 });
  const next = {
    ...loadStore2(),
    ...patch2,
    server_url: CFG.serverUrl,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  };
  const tmp = `${storePath()}.tmp-${process.pid}`;
  try {
    writeFileSync15(tmp, JSON.stringify(next, null, 2), { mode: 384 });
    renameSync8(tmp, storePath());
  } catch (e) {
    try {
      unlinkSync6(tmp);
    } catch {
    }
    throw e;
  }
  if (patch2.tokens) {
    for (const fn of tokenListeners) fn(patch2.tokens);
  }
  return next;
}
function serverCachePath() {
  const caps = upstreamCapabilities(true);
  const suffix = caps ? `.${caps.replace(/,/g, "-")}` : hasSettings() ? "" : ".graph-case";
  return storePath() + ".server-answers" + suffix;
}
function loadServerCache() {
  try {
    return JSON.parse(readFileSync21(serverCachePath(), "utf8"));
  } catch {
    return {};
  }
}
function saveServerCache(patch2) {
  try {
    mkdirSync12(CFG.authDir, { recursive: true, mode: 448 });
    const tmp = `${serverCachePath()}.tmp-${process.pid}`;
    writeFileSync15(tmp, JSON.stringify({ ...loadServerCache(), ...patch2 }), { mode: 384 });
    renameSync8(tmp, serverCachePath());
  } catch {
  }
}
function grantLogPath() {
  return join26(CFG.authDir, "grant.log");
}
function grantLog(msg) {
  appendJournal(grantLogPath(), msg);
}
function rotateJournal(path2, max) {
  try {
    if (statSync7(path2).size > max) renameSync8(path2, `${path2}.1`);
  } catch {
  }
}
function appendJournal(path2, msg) {
  try {
    const lines = foldInto(path2, msg);
    if (!lines.length) return;
    mkdirSync12(CFG.authDir, { recursive: true, mode: 448 });
    rotateJournal(path2, 128e3);
    const at4 = `${(/* @__PURE__ */ new Date()).toISOString()} pid=${process.pid} ${BUILD}`;
    appendFileSync2(path2, lines.map((l) => `${at4} ${l}
`).join(""), { mode: 384 });
  } catch {
  }
}
function standingsLogPath() {
  return join26(CFG.authDir, "standings.log");
}
function standingLog(msg) {
  appendJournal(standingsLogPath(), msg);
}
function grantStatePath() {
  return storePath() + ".grant-state";
}
function loadGrantState() {
  try {
    return JSON.parse(readFileSync21(grantStatePath(), "utf8"));
  } catch {
    return {};
  }
}
function saveGrantState(patch2) {
  try {
    mkdirSync12(CFG.authDir, { recursive: true, mode: 448 });
    const next = { ...loadGrantState(), ...patch2 };
    const tmp = `${grantStatePath()}.tmp-${process.pid}`;
    writeFileSync15(tmp, JSON.stringify(next), { mode: 384 });
    renameSync8(tmp, grantStatePath());
  } catch {
  }
}
function clearGrantState() {
  try {
    unlinkSync6(grantStatePath());
  } catch {
  }
}
function downPath() {
  return storePath() + ".down";
}
function downProbeLockPath() {
  return storePath() + ".down.probe";
}
function loadDown() {
  try {
    const rec7 = JSON.parse(readFileSync21(downPath(), "utf8"));
    return Number.isFinite(rec7?.step) && Number.isFinite(rec7?.notBefore) ? rec7 : null;
  } catch {
    return null;
  }
}
function saveDown(rec7) {
  try {
    mkdirSync12(CFG.authDir, { recursive: true, mode: 448 });
    const tmp = `${downPath()}.tmp-${process.pid}`;
    writeFileSync15(tmp, JSON.stringify(rec7), { mode: 384 });
    renameSync8(tmp, downPath());
  } catch {
  }
}
function clearDown() {
  try {
    unlinkSync6(downPath());
  } catch {
  }
}

// js/bridge/ordergate.ts
var G = scoped(() => ({
  open: true,
  /** each drop and hello begins an epoch: only the read of the latest one opens the gate */
  epoch: 0,
  held: [],
  draining: false,
  retry: null
}));
function closeOnDrop() {
  G.epoch++;
  G.open = false;
}
function cutFor(door, frame) {
  if (frame?.type === "hello" || !(door.closed || isCut(door.key))) return false;
  const id = typeof frame?.id === "string" ? frame.id : "?";
  const why = door.closed ? "its seat is gone" : "its stop order is heard";
  standingLog(`frame ${id} for ${door.key} not given: ${why}`);
  return true;
}
function giveOut(door, frame, give, raws = [], batch = false) {
  if (frame?.type === "hello") return false;
  if (door && cutFor(door, frame)) return true;
  if (G.draining || G.open && !G.held.length) return false;
  G.held.push({ door, frame, give, raws, batch });
  return true;
}
function spillHeld(put) {
  let n2 = 0;
  for (const h of G.held.splice(0)) {
    if (h.door && (isCut(h.door.key) || h.door.closed && !h.door.handedOver)) continue;
    for (const raw of h.raws) {
      put(raw);
      n2++;
    }
  }
  return n2;
}
function heldIds() {
  const ids2 = /* @__PURE__ */ new Set();
  for (const h of G.held.filter((x) => x.batch))
    for (const raw of h.raws) {
      try {
        const id = JSON.parse(raw).id;
        if (typeof id === "string") ids2.add(id);
      } catch {
      }
    }
  return ids2;
}
function whenOrdersRead(then) {
  if (G.draining || G.open && !G.held.length) return then();
  G.held.unshift({ door: null, frame: null, give: then, raws: [], batch: false });
}

// js/bridge/holdstate.ts
var H = scoped(() => ({
  personSaidAt: null,
  /** session dir the place is taken from (stand cwd), kept in the hold record for cwd resume (resume.ts) */
  standCwd: null,
  holder: null,
  /** last service sign of a socket released by parkStanding; the record lifetime counts from it (holdkeep.ts) */
  heardAt: 0,
  /** door of the primary place, the one the socket was taken for */
  door: null,
  currentKey: null,
  currentUrl: null,
  lastGenUrl: null,
  holderSeq: 0,
  currentStatusUrl: null,
  /** key of the place taken from this bridge by close 4000 */
  evictedKey: null,
  /** told to a client attaching later */
  evictedEvent: null,
  /** left the place: service socket closed, key and addresses kept (leave.ts) */
  parked: false,
  /** socket reopened on the same address without this opening's hello yet: another may have rotated it (deaf.ts) */
  unheard: false,
  /** this opening's hello came: hearing is proven until the socket drops, is left or reopened — the ring may forget the hello (RING) */
  proven: false,
  /** key of a place whose socket was released but binding remembered, until hello proves hearing (deaf.ts) */
  deafKey: null,
  /** places of other graphs on the channel at the 4001: the server remembers the binding, no hearing (deaf.ts) */
  deadPlaces: [],
  attachHooks: [],
  helloWaiters: /* @__PURE__ */ new Set(),
  /** disk resumes in flight: a dead token during one is a stale record, not an alarm */
  resuming: 0,
  /** a return from disk brings the seats beside back: the handover spool waits for them (#7602) */
  spoolHeld: 0,
  spoolLater: null,
  /** live frames of a seat beside not back yet, judged after the spool once the return ends */
  liveLater: [],
  /** own revoke in flight (absorb.ts): close 4001 outruns the revoke answer */
  revokingOwn: false,
  /** own channel close in flight (absorb.ts): close 4001 outruns the answer, as with revoke (#6634) */
  closingOwn: false,
  /** keys of seats beside whose own revoke is in flight (absorb.ts): standing_ended outruns the answer */
  revokingBeside: /* @__PURE__ */ new Set(),
  /** the daemon goes down while this session's thin bridge lives and restores the place (daemon.ts, #6485) */
  handingOver: null,
  /** the last owner's stop of this session (stophold.ts, #7439): `n` counts stops, a move compares it before and after */
  stopped: { n: 0, key: "", text: "" },
  /** a stand call in flight since this stop count (standundo.ts): a stop meanwhile — its connect answers are not held */
  moveSince: null,
  /** seats a stand call in flight took or bound again (connect, register answered): a stop meanwhile takes them off */
  taken: null
}));
var holderGenOf = (url) => url ? createHash7("sha256").update(url).digest("hex").slice(0, 16) : null;
function noteTaken(a) {
  if (!H.taken || a.action !== "connect" && a.action !== "register") return;
  const seat2 = {
    realm: String(a.realm ?? ""),
    karta: String(a.karta ?? ""),
    name: String(a.name ?? "")
  };
  if (!H.taken.some((s) => s.realm === seat2.realm && s.karta === seat2.karta && s.name === seat2.name))
    H.taken.push(seat2);
}
var stoppedDuring = (before) => H.stopped.n !== before ? H.stopped.text : null;
var stoppedInMove = () => H.moveSince !== null && stoppedDuring(H.moveSince) !== null;
var E = {
  next: null,
  stop: null,
  order: null,
  pulse: null,
  life: null
};
function whenEvicted(fn) {
  E.next = fn;
}
function drainWhenFree(drain2) {
  if (H.spoolHeld > 0) H.spoolLater = drain2;
  else drain2();
}
function liveWhenFree(judge) {
  if (H.spoolHeld === 0) return false;
  H.liveLater.push(judge);
  return true;
}
var handingOver = null;
var handoverReason = () => handingOver ?? H.handingOver;

// js/bridge/hints.ts
var WAIT_MS = Number(process.env[envName("BRIDGE_HINTS_WAIT_MS")]) || 3e5;
var SEALS_KEEP = 200;
var S2 = scoped(() => ({
  open: /* @__PURE__ */ new Map(),
  seals: /* @__PURE__ */ new Map(),
  // a block's seal → the occurrences it showed
  files: /* @__PURE__ */ new Set()
  // beside the seat's hold record: the debt outlives the bridge
}));
var occs = 0;
var opened = (hint, sent = 0) => ({ hint, sent, at: Date.now(), occ: ++occs });
function restoreHints(authDir2, key3, url) {
  const gen = holderGenOf(url);
  if (!gen) return;
  const path2 = `${holdFilePathOf(authDir2, key3)}.${gen}.hints`;
  S2.files.add(path2);
  let kept5 = [];
  try {
    kept5 = JSON.parse(readFileSync22(path2, "utf8"));
  } catch {
  }
  for (const k of Array.isArray(kept5) ? kept5 : []) {
    const [hint] = hintsOf([k?.hint]);
    if (hint && !S2.open.has(hint.id)) S2.open.set(hint.id, opened(hint, Number(k.sent) || 0));
  }
  keep();
}
function keep() {
  const open = [...S2.open.values()].map(({ hint, sent }) => ({ hint, sent }));
  for (const p of S2.files)
    try {
      if (open.length) writeFileSync16(p, JSON.stringify(open), { mode: 384 });
      else rmSync4(p, { force: true });
    } catch {
    }
}
function withHintsAsked(initParams) {
  const p = withAsked(initParams, HINTS_KEY);
  const caps = p.capabilities;
  const { [HINTS_WAKE_KEY]: _local, ...experimental } = caps.experimental;
  return { ...p, capabilities: { ...caps, experimental } };
}
function blockNow() {
  const open = [...S2.open.values()];
  if (!open.length) return "";
  const block = hintsText(
    open.map((o) => o.hint),
    new Set(open.filter((o) => o.sent > 0).map((o) => o.hint.id)),
    randomBytes2(3).toString("hex")
  );
  for (const o of open) o.sent++;
  const seal2 = sealOf(block);
  if (seal2)
    S2.seals.set(
      seal2,
      open.map((o) => [o.hint.id, o.occ])
    );
  for (const k of S2.seals.keys()) if (S2.seals.size > SEALS_KEEP) S2.seals.delete(k);
  keep();
  return block;
}
function ackHints(seal2) {
  const shown = S2.seals.get(seal2);
  if (!shown) return;
  S2.seals.delete(seal2);
  for (const [id, occ] of shown) if (S2.open.get(id)?.occ === occ) S2.open.delete(id);
  keep();
}
var isWake = (ev) => ev.kind === "frame" && ev.frame?.type === "message" || ev.kind === "backlog" || ev.kind === "stale";
var stamped2 = /* @__PURE__ */ new WeakMap();
function stampHints(ev) {
  if (!isWake(ev)) return ev;
  const of = ev.frame ?? ev.frames ?? ev;
  const block = stamped2.get(of) ?? blockNow();
  stamped2.set(of, block);
  const { hints: _, ...rest } = ev;
  return block ? { ...rest, hints: block } : "hints" in ev ? rest : ev;
}

// js/bridge/doorhints.ts
var HintAsks = class {
  /** Clients that said they close their wakes with the missed hints. */
  clients = /* @__PURE__ */ new Set();
  /** The client's own lines: its word that it shows the block, its acks of what it showed. */
  listen(sock) {
    let said3 = "";
    sock.on(
      "data",
      bindScope((c) => {
        const lines = (said3 + c.toString("utf8")).split("\n");
        said3 = lines.pop()?.slice(-4096) ?? "";
        if (sock.destroyed) return;
        if (lines.some(takesHints)) this.clients.add(sock);
        for (const l of lines) {
          const seal2 = shownIn(l);
          if (seal2) ackHints(seal2);
        }
      })
    );
  }
  /** Asks the client whether it shows the block. */
  ask(sock) {
    sock.write(JSON.stringify({ kind: "asks", hintsAsked: true }) + "\n");
  }
  gone(sock) {
    this.clients.delete(sock);
  }
  clear() {
    this.clients.clear();
  }
};

// js/bridge/fanout.ts
import { statSync as statSync8 } from "node:fs";

// js/bridge/realms.ts
var aliases = scoped(() => /* @__PURE__ */ new Map());
var R = scoped(() => ({ listing: null }));
var CANON_RE = /@[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+/;
var trimmed = (r) => String(r ?? "").trim();
function canonRealm(r) {
  const t = trimmed(r);
  if (t.startsWith("@")) return t;
  return aliases.get(t) ?? t;
}
var resolvedRealm = (r) => canonRealm(r).startsWith("@");
function realmRelation(a, b) {
  const x = trimmed(a);
  const y = trimmed(b);
  if (x && x === y) return "same";
  if (!resolvedRealm(x) || !resolvedRealm(y)) return "unknown";
  return canonRealm(x) === canonRealm(y) ? "same" : "other";
}
var sameRealm2 = (a, b) => realmRelation(a, b) === "same";
var otherRealm = (a, b) => !!trimmed(a) && !!trimmed(b) && realmRelation(a, b) === "other";
function learnRealm(alias, canonical2) {
  const t = trimmed(alias);
  if (t && !t.startsWith("@") && CANON_RE.test(canonical2)) aliases.set(t, canonical2);
}
function apiRealm(r) {
  const c = canonRealm(r);
  return c.startsWith("@") ? c : /^r(\d+)$/i.exec(c)?.[1] ?? c;
}

// js/bridge/cardanswered.ts
var S3 = scoped(() => ({ answered: /* @__PURE__ */ new Set() }));
var digits = (v) => {
  const m = /\d+/.exec(String(v ?? ""));
  return typeof v === "number" || typeof v === "string" ? m?.[0] ?? "" : "";
};
var text3 = (v) => typeof v === "string" ? v.trim() : "";
var obj4 = (v) => v && typeof v === "object" ? v : {};
var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var casesOf2 = (realm, room, id) => {
  const uuid = text3(id);
  const r = canonRealm(realm);
  const n2 = digits(room);
  return [...uuid && UUID_RE.test(uuid) ? [`id:${uuid}`] : [], ...r && n2 ? [`${r}#${n2}`] : []];
};
function answeredRepeat(frame) {
  if (frame?.type !== "message" || frame.repeat !== true || !S3.answered.size) return false;
  const f = frame;
  const r = obj4(f.room);
  const cases = casesOf2(r.realm ?? f.realm, r.seq ?? r.number, r.id);
  const entry = digits(f.entry_id ?? obj4(f.line).entry_id);
  const hit = !!entry && cases.some((c) => S3.answered.has(`${c}|e:${entry}`));
  if (hit)
    log(`card repeat ${String(frame.id ?? "?")} of a card this session answered — not raised`);
  return hit;
}

// js/bridge/fanout.ts
var lastRead = /* @__PURE__ */ new Map();
function givenIds(seenPath) {
  let stamp3;
  try {
    const st = statSync8(seenPath);
    stamp3 = `${st.ino}:${st.size}:${st.mtimeMs}`;
  } catch {
    lastRead.delete(seenPath);
    return /* @__PURE__ */ new Set();
  }
  const hit = lastRead.get(seenPath);
  if (hit?.stamp === stamp3) return hit.ids;
  const ids2 = seenIds(seenPath);
  lastRead.set(seenPath, { stamp: stamp3, ids: ids2 });
  return ids2;
}
function isDelivered(keys2, seen2, seenPath) {
  if (!keys2.length) return false;
  if (keys2.some((k) => seen2.has(k))) return true;
  const given2 = givenIds(seenPath);
  return keys2.some((k) => given2.has(k));
}
var marksOf = (seen2, seenPath) => (k) => isDelivered([k], seen2, seenPath);
function redundantEvent(frame, d) {
  const ev = frame?.type === "message" ? eventKeyOf(frame) : "";
  if (!ev || !frame) return "";
  if (eventIn(frame, marksOf(d.seen, d.seenPath))) return ev;
  if (d.ring.some((r) => sameCopy(r.frame, frame))) return ev;
  if (frame.stale === true) return d.stale.holdsCopy(frame) ? ev : "";
  d.stale.dropCopies(frame);
  return "";
}
function redundantCopy(frame, d) {
  if (answeredRepeat(frame)) return true;
  const ev = redundantEvent(frame, d);
  const id = frame?.id;
  if (ev)
    log(`frame ${typeof id === "string" ? id : "?"} carries ${ev} already offered — not raised`);
  return !!ev;
}

// js/bridge/graph-retirement-store.ts
import { randomUUID as randomUUID3 } from "node:crypto";
import { readFileSync as readFileSync23, renameSync as renameSync9, unlinkSync as unlinkSync7, writeFileSync as writeFileSync17 } from "node:fs";
var eventKey = (v) => typeof v === "string" && /^ev:[^\r\n]+$/.test(v);
var identity = (v) => {
  if (typeof v !== "string") return false;
  try {
    const a = JSON.parse(v);
    return Array.isArray(a) && a.length === 2 && typeof a[0] === "string" && !!a[0] && Number.isSafeInteger(a[1]) && a[1] > 0;
  } catch {
    return false;
  }
};
function checkRetirements(entries2) {
  const ids2 = /* @__PURE__ */ new Set();
  let keys2 = 0;
  for (const e of entries2) {
    if (!e || !identity(e.identity) || ids2.has(e.identity) || !(e.latestVersion === null || typeof e.latestVersion === "number" && Number.isFinite(e.latestVersion)) || !eventKey(e.eventKey) || !Array.isArray(e.retiredKeys) || !e.retiredKeys.every(eventKey) || new Set(e.retiredKeys).size !== e.retiredKeys.length || e.retiredKeys.includes(e.eventKey))
      throw new Error("invalid graph retirement entry");
    ids2.add(e.identity);
    keys2 += 1 + e.retiredKeys.length;
  }
  if (keys2 > SEEN_KEEP) throw new Error("graph retirement key limit reached");
}
function readRetirements(path2) {
  let text5;
  try {
    text5 = readFileSync23(path2, "utf8");
  } catch (e) {
    if (e.code === "ENOENT") return [];
    throw e;
  }
  const data = JSON.parse(text5);
  if (!data || data.version !== 1 || !Array.isArray(data.entries))
    throw new Error("unsupported graph retirement schema");
  const entries2 = data.entries;
  checkRetirements(entries2);
  return entries2;
}
function writeRetirements(path2, entries2) {
  checkRetirements(entries2);
  const tmp = `${path2}.${randomUUID3()}.tmp`;
  try {
    writeFileSync17(tmp, JSON.stringify({ version: 1, entries: entries2 }) + "\n", { mode: 384, flag: "wx" });
    renameSync9(tmp, path2);
  } finally {
    try {
      unlinkSync7(tmp);
    } catch {
    }
  }
}

// js/bridge/graph-retirements.ts
var GraphRetirements = class {
  path;
  seenPath;
  constructor(seenPath) {
    this.seenPath = seenPath;
    this.path = `${seenPath}.graph-retirements.json`;
  }
  /** Read current client receipts, not the Door's possibly stale in-memory mark cache. */
  reconcile() {
    const entries2 = readRetirements(this.path);
    const seen2 = seenIds(this.seenPath);
    const given2 = entries2.filter((e) => seen2.has(e.eventKey));
    if (!given2.length) return entries2;
    writeRetirements(this.path, entries2);
    for (const e of given2)
      for (const key3 of e.retiredKeys) noteSeenStrict(this.seenPath, key3, seen2);
    const left2 = entries2.filter((e) => !given2.includes(e));
    writeRetirements(this.path, left2);
    return left2;
  }
  /** Persist before offering a graph frame. False means an older/already given event. */
  accept(frame) {
    const entries2 = this.reconcile();
    const identity2 = graphInboxKey(frame);
    if (!identity2 || !frame) return true;
    const eventKey2 = eventKeyOf(frame);
    if (!eventKey2) throw new Error("graph retirement needs an event key");
    const seen2 = seenIds(this.seenPath);
    if (seen2.has(eventKey2)) return false;
    const body = frame.body;
    const latestVersion = typeof body.vimarsha_version === "number" && Number.isFinite(body.vimarsha_version) ? body.vimarsha_version : null;
    const previous = entries2.find((e) => e.identity === identity2);
    const older2 = !!previous && (previous.retiredKeys.includes(eventKey2) || latestVersion !== null && previous.latestVersion !== null && latestVersion < previous.latestVersion);
    const entry = older2 ? { ...previous, retiredKeys: [.../* @__PURE__ */ new Set([...previous.retiredKeys, eventKey2])] } : {
      identity: identity2,
      latestVersion,
      eventKey: eventKey2,
      retiredKeys: [
        .../* @__PURE__ */ new Set([
          ...previous?.retiredKeys ?? [],
          ...previous && previous.eventKey !== eventKey2 ? [previous.eventKey] : []
        ])
      ]
    };
    writeRetirements(this.path, [...entries2.filter((e) => e.identity !== identity2), entry]);
    if (!older2) carryGraphMarks(frame, entry.retiredKeys);
    return !older2;
  }
  /** An explicit stop cancels pending obligations; it never manufactures a receipt. */
  clear() {
    this.reconcile();
    writeRetirements(this.path, []);
  }
};

// js/bridge/holdrecord.ts
import { mkdirSync as mkdirSync13, readdirSync as readdirSync6, readFileSync as readFileSync24, unlinkSync as unlinkSync8, writeFileSync as writeFileSync18 } from "node:fs";
import { dirname as dirname8, join as join27 } from "node:path";

// js/shared/seam.ts
import { createHash as createHash8 } from "node:crypto";

// js/shared/snapshot.ts
var record = (v) => v && typeof v === "object" && !Array.isArray(v) ? v : {};
function safeSkills(v) {
  const s = record(v);
  if (typeof s.name !== "string" || typeof s.version !== "string") return void 0;
  return {
    name: s.name,
    version: s.version,
    ...typeof s.stamp === "string" ? { stamp: s.stamp } : {}
  };
}

// js/shared/seam.ts
var REPLAY_ID_PREFIX = `${ID_PREFIX}thin-replay-`;
var DAEMON_ENV = envName("BRIDGE_DAEMON");
var NO_DAEMON_ENV = envName("BRIDGE_NO_DAEMON");
var TOKEN_ENV = envName("BRIDGE_TOKEN");
var patShaOf = (pat) => pat ? createHash8("sha256").update(pat).digest("hex").slice(0, 16) : null;
var HARNESS_SESSION_ENV = envName("HARNESS_SESSION");
var HARNESS_TRANSCRIPT_ENV = envName("HARNESS_TRANSCRIPT");
var BRIDGE_CAPABILITIES_ENV = envName("BRIDGE_CAPABILITIES");
var DEV_ORACLE_ENV = envName("DEV_ORACLE");
var SPAWNED_FOR_ENV2 = envName("SPAWNED_FOR");

// js/bridge/holdrecord.ts
var holdFilePathFor = (key3) => holdFilePathOf(CFG.authDir, key3);
function keyOf(realm, karta, name) {
  return `${name || "_"}--${karta}--${realm}`.replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 120);
}
function formerKeysIn(rec7, key3 = "") {
  const f = rec7?.formerKey;
  const all2 = Array.isArray(f) ? f : f ? [f] : [];
  return [...new Set(all2.filter((k) => typeof k === "string" && k && k !== key3))];
}
var S4 = scoped(() => /* @__PURE__ */ new Map());
function noteStoodAt(key3, at4) {
  if (typeof at4 === "number") S4.set(key3, at4);
}
var H2 = scoped(() => ({ session: null }));
var sessionOfBridge = () => H2.session ?? (envOf(HARNESS_SESSION_ENV)?.trim() || null);
var STARTED = Date.now().toString(36);
var channelSession = () => {
  const named3 = sessionOfBridge();
  if (named3 && named3.length <= 128) return named3;
  const s = currentScope();
  return s.origin ? s.id : `p${process.pid}-${STARTED}`;
};
function onDisk(key3) {
  try {
    return JSON.parse(readFileSync24(holdFilePathFor(key3), "utf8"));
  } catch {
    return null;
  }
}
var B = scoped(() => /* @__PURE__ */ new Map());
var baseOnDisk = (key3) => {
  try {
    return readFileSync24(baseFilePathOf(CFG.authDir, key3), "utf8").trim() || null;
  } catch {
    return null;
  }
};
function seatBaseOf(key3) {
  const known = B.get(key3);
  if (known) return known;
  const base = readHoldRecord(key3, true)?.base ?? baseOnDisk(key3);
  if (base) B.set(key3, base);
  return base ?? null;
}
function writeHoldRecord(key3, rec7, paused = false, at4 = Date.now()) {
  if (CFG.satellite && !paused) return;
  try {
    const was = onDisk(key3);
    const session = H2.session ?? rec7.session ?? (was?.url === rec7.url ? was.session : void 0);
    const left2 = rec7.left ?? was?.left === true;
    writeOwned(
      holdFilePathFor(key3),
      JSON.stringify({
        ...rec7,
        session: session ?? void 0,
        left: left2 || void 0,
        provisional: rec7.provisional ?? (was?.url === rec7.url && was.session === session ? was.provisional : void 0),
        base: B.get(key3) ?? rec7.base ?? was?.base ?? baseOnDisk(key3) ?? void 0,
        stoodAt: S4.get(key3) ?? rec7.stoodAt ?? was?.stoodAt,
        formerKey: rec7.formerKey ?? was?.formerKey,
        person_said_at: rec7.person_said_at ?? (was?.url === rec7.url ? was.person_said_at : void 0),
        person_said_accepted: rec7.person_said_accepted ?? (was?.url === rec7.url ? was.person_said_accepted : void 0),
        person_said_refused: rec7.person_said_refused ?? (was?.url === rec7.url ? was.person_said_refused : void 0),
        person_tracked: rec7.person_tracked ?? (was?.url === rec7.url ? was.person_tracked : void 0),
        spawned_for: rec7.spawned_for ?? (was?.url === rec7.url ? was.spawned_for : void 0),
        server: CFG.serverUrl,
        at: at4
      }) + "\n"
    );
  } catch (e) {
    log(`hold record not written: ${e.message}`);
  }
}
function readHoldRecord(key3, anyAge = false) {
  try {
    const r = JSON.parse(readFileSync24(holdFilePathFor(key3), "utf8"));
    if (!r || typeof r.url !== "string" || !r.realm || r.karta == null) return null;
    if (anyAge) return r;
    if (typeof r.at !== "number" || Date.now() - r.at > HOLD_RECORD_MAX_AGE_MS) {
      dropHoldRecord(key3);
      return null;
    }
    return r;
  } catch {
    return null;
  }
}
function formerKeysOf(key3) {
  return formerKeysIn(readHoldRecord(key3, true), key3);
}
var holdRecordsNamed = (name) => holdRecordsWhere((r) => r.name === name);
function holdRecordsWhere(keep4) {
  const dir = dirname8(holdFilePathFor("_"));
  try {
    return readdirSync6(dir).filter((f) => f.endsWith(".hold")).map((f) => {
      try {
        return JSON.parse(readFileSync24(join27(dir, f), "utf8"));
      } catch {
        return null;
      }
    }).filter((r) => !!r && r.karta != null && keep4(r));
  } catch {
    return [];
  }
}
function dropOwnHoldRecord(key3, url) {
  const r = readHoldRecord(key3, true);
  if (!r || !url || r.url === url) dropHoldRecord(key3);
}
function dropHoldRecord(key3) {
  try {
    unlinkSync8(holdFilePathFor(key3));
  } catch {
  }
}

// js/bridge/humanwords.ts
var HUMAN_WORDS_KEEP = 200;
var rec5 = (v) => v && typeof v === "object" ? v : {};
var idOf4 = (v) => typeof v === "number" || typeof v === "string" && v ? String(v) : "";
var entryOf3 = (frame) => {
  const f = rec5(frame);
  return idOf4(rec5(f.line).entry_id ?? f.entry_id);
};
var caseOf2 = (frame) => {
  const room = rec5(rec5(frame).room);
  return idOf4(room.id) || idOf4(room.seq);
};
var wordKey = (frame, entry) => entry ? numberedKey(frame, `${caseOf2(frame)}|${entry}`) : "";
var isWordOf = (held2, body, word2) => !!word2 && wordKey(held2, entryOf3(held2)) === wordKey(body, word2);
var HumanWords = class {
  words = /* @__PURE__ */ new Set();
  /** A human word in flight — by its own entry. */
  remember(said3) {
    const key3 = wordKey(said3, entryOf3(said3));
    if (!key3) return;
    this.words.add(key3);
    const oldest = this.words.values().next();
    if (this.words.size > HUMAN_WORDS_KEEP && !oldest.done) this.words.delete(oldest.value);
  }
  /** true — the body carries a human word in flight (word — its entry in the body's case); forgotten. */
  forget(body, word2) {
    const key3 = wordKey(body, word2);
    return !!key3 && this.words.delete(key3);
  }
};

// js/bridge/roomstack.ts
var ROOM_BATCH_MS = Number(process.env[envName("BRIDGE_ROOM_BATCH_MS")]) || 6e4;
var ROOM_BATCH_CAP = 20;
var rec6 = (v) => v && typeof v === "object" ? v : {};
var RoomBatch = class {
  held = [];
  timer = null;
  emit = null;
  add(raw, frame, emit2) {
    this.emit = emit2;
    this.held.push({ raw, frame });
    if (isGraphInbox(frame)) return;
    if (this.held.length >= ROOM_BATCH_CAP) return this.flushNow();
    this.timer ??= setTimeout(() => this.flushNow(), ROOM_BATCH_MS).unref();
  }
  /** Human words in flight: their body is the human's word, not a batch frame. */
  humanWords = new HumanWords();
  /** Take a word in flight out of the pending batch once its body came. */
  dropWord(body, word2, dropped) {
    for (let i = this.held.length - 1; i >= 0; i--) {
      if (!isWordOf(this.held[i].frame, body, word2)) continue;
      dropped(this.held[i].frame);
      this.held.splice(i, 1);
    }
    if (!this.held.length && this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
  /** The frames the batch holds (pulse.ts pending). */
  get frames() {
    return this.held.map((h) => h.frame);
  }
  /** A batched frame is not handed out separately by the ring (door.ts). */
  holds(frame) {
    return !!frame && this.held.some((h) => h.frame === frame);
  }
  /** Flush now; `carrier` — the interrupting frame that follows as text (seen.ts splitBatch). */
  flushNow(carrier) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const got = this.held.filter((h) => !isGraphInbox(h.frame));
    this.held.splice(0, this.held.length, ...this.held.filter((h) => isGraphInbox(h.frame)));
    const emit2 = this.emit;
    if (!got.length || !emit2) return;
    const unit = [
      ...this.held.map((h) => h.frame),
      ...got.map((h) => h.frame),
      ...carrier ? [carrier] : []
    ];
    const kept5 = new Set(splitBatch(unit, Infinity, this.has).kept);
    const out2 = got.filter((h) => kept5.has(h.frame));
    if (out2.length) emitBatch(out2, emit2);
  }
  /** Only a new watchdog arm reads the soft graph inbox, never a timer. */
  takeGraph() {
    const got = this.held.filter((h) => isGraphInbox(h.frame));
    this.held.splice(0, this.held.length, ...this.held.filter((h) => !isGraphInbox(h.frame)));
    return got;
  }
  /** On the owner's stop: the pending batch is not given (#7439). */
  drop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.emit = null;
    return this.held.splice(0).length;
  }
  /** The seat's marks: an event already in the turn is not repeated (seen.ts eventIn). */
  has;
  constructor(has) {
    this.has = has;
  }
};
function emitBatch(got, emit2) {
  const of = got.length;
  const frames = got.map((h) => h.frame);
  const fold = foldAsides(frames);
  emit2({ kind: "note", text: batchHead(frames), batch: { at: 0, of } });
  got.forEach(
    (h, i) => emit2({
      kind: "frame",
      raw: h.raw,
      frame: h.frame,
      batch: {
        at: i + 1,
        of,
        ...fold[i] === null ? { folded: true } : roomKind(h.frame)?.aside ? { fold: fold[i] ?? 1 } : {}
      }
    })
  );
}
function countOnly(frame) {
  return frame?.type === "message" && !!byKind(frame) && !addressedToMine(frame);
}
function noteRoomKind(frame) {
  const rk = roomKind(frame);
  if (rk && !rk.known)
    log(`room frame ${String(frame.id ?? "?")}: ${rk.words} — batched, not interrupting`);
}
function batchForWatchdogs(d, raw, frame, emit2) {
  if (isGraphInbox(frame)) {
    d.roomBatch.add(raw, frame, emit2);
    return true;
  }
  const rk = roomKind(frame);
  const f = rec6(frame);
  let human = (frame.origin ?? classifyOrigin(frame)) === "human" && !askFromPerson(frame) && !launchStep(frame) && !ownRecord(frame) && !(frame.addressed === false && /^room\.clos(ing|ed)$/.test(String(f.event_kind)));
  if (rk?.kind === "said" && rk.phase === "pending" && human)
    d.roomBatch.humanWords.remember(frame);
  if (rk?.kind === "body") {
    const word2 = idOf4(rec6(f.line).refers_to ?? f.in_reply_to);
    if (d.roomBatch.humanWords.forget(frame, word2) && rk.phase !== "aborted") {
      human = true;
      frame.origin = "human";
      d.roomBatch.dropWord(frame, word2, (said3) => {
        for (const k of deliveryKeys(said3)) noteSeen(d.seenPath, k, d.seen);
      });
    }
  }
  if ((!human || rk?.phase || rk?.aside) && byKind(frame) && (!addressedToMine(frame) || stackOf(frame) === "batch" && !deferredMine(frame))) {
    d.roomBatch.add(raw, frame, emit2);
    return true;
  }
  d.roomBatch.flushNow(frame);
  return false;
}

// js/bridge/stale.ts
var STALE_BURST_MS = 1500;
var StaleBurst = class {
  /** Every frame of the window; the batch shows the first STALE_BURST_KEEP, all are marked given (#5831). */
  burst = [];
  timer = null;
  /** The seat's marks: an event already in play is not repeated (seen.ts eventIn). */
  has;
  /** The seat's key, for the journal line of the batch (batchlog.ts). */
  seat;
  constructor(has, seat2 = () => "") {
    this.has = has;
    this.seat = seat2;
  }
  /** Add a stale frame; when the window ends `flush` gets one event. A repeated id is not a second frame. */
  note(frame, flush) {
    const id = typeof frame.id === "string" ? frame.id : "";
    if (!id || !this.burst.some((f) => f.id === id)) this.burst.push(frame);
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      const all2 = this.burst.splice(0);
      if (!all2.length) return;
      const { text: text5, keys: keys2, body } = staleBatch(all2, this.has, [], false);
      if (!text5) return;
      logBatch("stale", this.seat(), all2);
      flush({ kind: "stale", frames: all2, marks: keys2, text: text5, body });
    }, STALE_BURST_MS).unref();
  }
  /** The frames the window holds (pulse.ts pending). */
  get frames() {
    return this.burst;
  }
  /** Whether the pending batch holds a copy of this event of the same kind (fanout.ts). */
  holdsCopy(frame) {
    return this.burst.some((f) => sameCopy(f, frame));
  }
  /** Take stale copies of the same kind out of the batch — the live one wakes, the batch does not (fanout.ts). */
  dropCopies(frame) {
    for (let i = this.burst.length - 1; i >= 0; i--)
      if (sameCopy(this.burst[i], frame)) this.burst.splice(i, 1);
  }
  /** Forget the accumulated batch when the standing is released. */
  drop() {
    this.burst.length = 0;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
};

// js/bridge/sweep.ts
import { existsSync as existsSync9, readdirSync as readdirSync7, readFileSync as readFileSync25, statSync as statSync9, unlinkSync as unlinkSync9 } from "node:fs";
import { connect as connectLocal } from "node:net";
import { basename as basename5, join as join28 } from "node:path";
function localSocketAlive(sock) {
  return new Promise((resolve18) => {
    if (process.platform !== "win32" && !existsSync9(sock)) return resolve18(false);
    const probe = connectLocal(sock);
    const done2 = (v) => {
      probe.destroy();
      resolve18(v);
    };
    probe.once("connect", () => done2(true));
    probe.once("error", () => done2(false));
    probe.setTimeout(1e3, () => done2(false));
  });
}
var SEEN_FILE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1e3;
function sweepStale(authDir2, mine) {
  const dir = standingsDirOf(authDir2);
  if (!existsSync9(dir)) return;
  const mineHash = basename5(seenFilePathOf(authDir2, mine), ".seen");
  for (const f of readdirSync7(dir).filter((x) => x.endsWith(".seen"))) {
    const p = join28(dir, f);
    const [keyHash, serverHash] = f.split(".");
    if (keyHash === mineHash || existsSync9(join28(dir, `${keyHash}.key`))) continue;
    try {
      if (serverHash === "seen" || Date.now() - statSync9(p).mtimeMs > SEEN_FILE_MAX_AGE_MS)
        unlinkSync9(p);
    } catch {
    }
  }
  for (const f of readdirSync7(dir).filter((x) => x.endsWith(".asks"))) {
    const keyHash = f.split(".")[0];
    if (keyHash === mineHash || existsSync9(join28(dir, `${keyHash}.key`))) continue;
    if (existsSync9(join28(dir, `${basename5(f, ".asks")}.seen`))) continue;
    try {
      unlinkSync9(join28(dir, f));
    } catch {
    }
  }
  for (const f of readdirSync7(dir).filter((x) => x.endsWith(".seen.graph-retirements.json"))) {
    const keyHash = f.split(".")[0];
    if (keyHash === mineHash || existsSync9(join28(dir, `${keyHash}.key`))) continue;
    try {
      if (Date.now() - statSync9(join28(dir, f)).mtimeMs > SEEN_FILE_MAX_AGE_MS)
        unlinkSync9(join28(dir, f));
    } catch {
    }
  }
  for (const f of readdirSync7(dir).filter((x) => x.endsWith(".hold"))) {
    if (existsSync9(join28(dir, `${basename5(f, ".hold")}.key`))) continue;
    try {
      const rec7 = JSON.parse(readFileSync25(join28(dir, f), "utf8"));
      if (typeof rec7.at !== "number" || Date.now() - rec7.at > HOLD_RECORD_MAX_AGE_MS)
        unlinkSync9(join28(dir, f));
    } catch {
      try {
        unlinkSync9(join28(dir, f));
      } catch {
      }
    }
  }
  for (const f of readdirSync7(dir).filter((x) => x.endsWith(".spool"))) {
    try {
      if (Date.now() - statSync9(join28(dir, f)).mtimeMs > HOLD_RECORD_MAX_AGE_MS)
        unlinkSync9(join28(dir, f));
    } catch {
    }
  }
  if (process.platform === "win32") return;
  for (const f of readdirSync7(dir).filter((x) => x.endsWith(".key"))) {
    const keyFile = join28(dir, f);
    let key3;
    try {
      key3 = readFileSync25(keyFile, "utf8").trim();
    } catch {
      continue;
    }
    if (!key3 || key3 === mine) continue;
    const sock = socketPathOf(authDir2, key3);
    const drop2 = () => {
      for (const p of [keyFile, sock, seenFilePathOf(authDir2, key3)]) {
        try {
          unlinkSync9(p);
        } catch {
        }
      }
    };
    if (!existsSync9(sock)) {
      drop2();
      continue;
    }
    const probe = connectLocal(sock);
    probe.once("connect", () => probe.destroy());
    probe.once("error", drop2);
    probe.setTimeout(1e3, () => probe.destroy());
  }
}

// js/bridge/door.ts
var RING = 20;
var ENV_KEY = "env";
var Door = class {
  key;
  clients = /* @__PURE__ */ new Set();
  /** Called when a local client leaves (bbwake.ts takes over what it did not deliver). */
  onGone = /* @__PURE__ */ new Set();
  /**
   * In-process readers of what this door gives out (the bridge's own wake consumers, not
   * local clients): they hear every event a watchdog socket would, without a socket.
   */
  taps = /* @__PURE__ */ new Set();
  /** Its clients' word on the missed hints, and the ring's wait for it (doorhints.ts). */
  hints = new HintAsks();
  /** Clients attached while the orders read after a hello is not through: their ring waits for it (ordergate.ts). */
  attaching = /* @__PURE__ */ new Set();
  ring = [];
  /** Delivered frames — the same memory the exit watchdog reads (../shared/seen.ts). */
  seen;
  /** The bridge's memory plus the .seen file written by whoever delivered the frame. */
  marks = (k) => marksOf(this.seen, this.seenPath)(k);
  /** Stale and wake batches are per seat (#5838). */
  stale = new StaleBurst(this.marks, () => this.key);
  backlog = new Backlog(this.marks, () => this.key);
  /** Room batch for watchdogs, not notification clients (roomstack.ts, #5851). */
  roomBatch = new RoomBatch(this.marks);
  /** Platform seat id (hello standings[].standing_id): a frame finds its door by it. */
  standingId = null;
  /** Seat address @handle:name — from hello, or derived from the main seat's handle for a seat beside. */
  address = null;
  /** address derived by the bridge, not named by hello. */
  addressDerived = false;
  /** Why the local socket did not come up; null — up or still coming up. */
  listenError = null;
  /** Closed: its seat is released — a frame held for it goes to no one (ordergate.ts giveOut). */
  closed = false;
  /** Closed for a daemon handover, its seat going on at the successor: held frames are spooled. */
  handedOver = false;
  server = null;
  freshen = null;
  /** Stamps of the .key and .sock this door laid (doorfiles.ts): close removes only those. */
  stamps = { key: null, sock: null };
  hooks;
  // Captured from the opening session's scope: the door may be closed from another scope (daemon exit).
  authDir;
  serverUrl;
  /**
   * The seat's earlier keys (holdcanon.ts): an earlier build's watchdog, alive across the
   * daemon change, attaches by such a key's socket path. No .key file: a watchdog without
   * a key would read two seats.
   */
  aliases;
  aliasServers = [];
  retirements;
  blockedGraph = [];
  retirementError = false;
  constructor(key3, hooks) {
    this.key = key3;
    this.aliases = key3 === ENV_KEY ? [] : formerKeysOf(key3);
    this.hooks = {
      onAttach: bindScope(hooks.onAttach),
      lateEvent: bindScope(hooks.lateEvent),
      onError: bindScope(hooks.onError)
    };
    this.authDir = CFG.authDir;
    this.serverUrl = CFG.serverUrl;
    this.seen = seenIds(this.seenPath);
    this.retirements = new GraphRetirements(this.seenPath);
  }
  /** Receipt reconciliation precedes even a room copy of an old graph event. */
  approveGraph(raw, frame) {
    if (frame && isGraphInbox(frame) && this.blockedGraph.length) {
      if (!this.blockedGraph.some((h) => h.frame === frame)) this.blockedGraph.push({ raw, frame });
      return false;
    }
    try {
      return this.retirements.accept(frame);
    } catch (e) {
      if (!this.retirementError)
        this.hooks.onError(`graph retirement unavailable: ${e.message}`);
      this.retirementError = true;
      if (frame && isGraphInbox(frame)) {
        if (!this.blockedGraph.some((h) => h.frame === frame))
          this.blockedGraph.push({ raw, frame });
        return false;
      }
      return true;
    }
  }
  /** A seat keeps its delivered memory per server beyond the bridge; the "env" standing's memory dies with it. */
  get persistent() {
    return this.key !== ENV_KEY;
  }
  get seenPath() {
    return seenFilePathOf(this.authDir, this.key, this.persistent ? this.serverUrl : "");
  }
  get socketPath() {
    return socketPathOf(this.authDir, this.key);
  }
  /** The socket at the path is this door's, not one a successor laid over it. */
  get ownsSocket() {
    return !!this.stamps.sock && stampOf(this.socketPath) === this.stamps.sock;
  }
  push(raw, frame) {
    this.ring.push({ raw, frame });
    if (this.ring.length > RING) this.ring.shift();
  }
  /** Message debt can outlive the socket that accepted it. Do not copy its hello. */
  unmarkedMessages(excluded = /* @__PURE__ */ new Set()) {
    return this.ring.concat(this.blockedGraph).filter((entry) => {
      if (entry.frame?.type !== "message") return false;
      const id = frameId(entry);
      return !excluded.has(id) && !this.marks(id);
    });
  }
  broadcast(ev) {
    const out2 = stampHints(ev);
    for (const tap of this.taps) {
      try {
        tap(out2);
      } catch {
      }
    }
    for (const c of this.clients) {
      if (ev.kind === "frame" && this.attaching.has(c)) continue;
      try {
        c.write(JSON.stringify(out2) + "\n");
      } catch {
        this.clients.delete(c);
        for (const fn of this.onGone) fn();
      }
    }
  }
  /** A new listener gets only undelivered frames, then joins live delivery. */
  replay(put, attached2) {
    const folded = foldedTacts(this.ring.map((r) => r.frame));
    for (const f of folded) if (f.id) noteSeen(this.seenPath, String(f.id), this.seen);
    const gated2 = heldIds();
    const candidates = this.ring.filter(
      ({ frame }) => frame?.type !== "message" || !folded.has(frame) && !this.marks(String(frame.id ?? "")) && !this.roomBatch.holds(frame) && !gated2.has(String(frame.id ?? ""))
    ).concat(this.roomBatch.takeGraph(), this.blockedGraph.splice(0)).filter(({ frame }) => !cutFor(this, frame));
    let waiting2 = candidates.filter(({ raw, frame }) => this.approveGraph(raw, frame));
    if (this.blockedGraph.length) {
      for (const h of candidates)
        if (h.frame && isGraphInbox(h.frame) && !this.blockedGraph.some((b) => b.frame === h.frame))
          this.blockedGraph.push({ raw: h.raw, frame: h.frame });
      waiting2 = waiting2.filter((h) => !isGraphInbox(h.frame));
    } else this.retirementError = false;
    const msgs = waiting2.flatMap(({ frame }) => frame?.type === "message" ? [frame] : []);
    for (const f of foldedGraph(msgs)) if (f.id) noteSeen(this.seenPath, String(f.id), this.seen);
    const kept5 = new Set(splitBatch(msgs, Infinity, this.marks).kept);
    const backlog = waiting2.filter(({ frame }) => frame?.type !== "message" || kept5.has(frame));
    attached2?.(backlog.length);
    const counts = backlog.filter((h) => countOnly(h.frame));
    const send2 = (ev) => put(stampHints(ev));
    if (counts.length) emitBatch(counts, send2);
    for (const { raw, frame } of backlog) {
      if (!countOnly(frame)) send2({ kind: "frame", raw, frame, marks: deliveryKeys(frame) });
    }
  }
  open() {
    const path2 = this.socketPath;
    const key3 = this.key;
    const authDir2 = this.authDir;
    mkdirSync14(standingsDirOf(authDir2), { recursive: true, mode: 448 });
    if (process.platform !== "win32" && dirname9(path2) === shortSocketDir()) {
      const bad = privateDirProblem(dirname9(path2));
      if (bad) {
        this.listenError = bad;
        this.hooks.onError(words(DOOR).privateDir(bad));
        return;
      }
    }
    sweepStale(authDir2, key3);
    this.stamps = { key: writeOwned(keyFilePathOf(authDir2, key3), key3 + "\n"), sock: null };
    if (process.platform !== "win32") {
      try {
        unlinkSync10(path2);
      } catch {
      }
    }
    const gone = bindScope((sock) => {
      this.clients.delete(sock);
      this.attaching.delete(sock);
      this.hints.gone(sock);
      for (const fn of this.onGone) fn();
    });
    const onClient = bindScope((sock) => {
      this.clients.add(sock);
      sock.on("close", () => gone(sock));
      sock.on("error", () => gone(sock));
      this.hints.listen(sock);
      this.hooks.onAttach();
      this.hints.ask(sock);
      this.attaching.add(sock);
      whenOrdersRead(() => replay2(sock));
    });
    const replay2 = (sock) => {
      this.attaching.delete(sock);
      if (this.closed || sock.destroyed) return;
      this.replay(
        (ev) => void sock.write(JSON.stringify(ev) + "\n"),
        (buffered) => void sock.write(
          JSON.stringify({ kind: "attached", key: key3, buffered, seen: this.seenPath }) + "\n"
        )
      );
      const late2 = this.hooks.lateEvent();
      if (late2) sock.write(JSON.stringify(late2) + "\n");
    };
    const srv = createServer(onClient);
    srv.on("error", (e) => {
      this.listenError = e.message;
      this.hooks.onError(words(DOOR).listenFailed(e.message));
    });
    srv.listen(
      path2,
      bindScope(() => {
        if (process.platform !== "win32") {
          try {
            chmodSync(path2, 384);
          } catch {
          }
        }
        this.stamps.sock = stampOf(path2);
        log(`standing socket held; local listeners attach at ${path2}`);
        if (dirname9(path2) === shortSocketDir()) {
          const touch = () => {
            const now2 = /* @__PURE__ */ new Date();
            const mine = stampOf(path2) === this.stamps.sock;
            for (const p of mine ? [dirname9(path2), path2] : [dirname9(path2)])
              try {
                utimesSync(p, now2, now2);
              } catch {
              }
          };
          this.freshen = setInterval(touch, 6 * 36e5);
          this.freshen.unref?.();
        }
      })
    );
    this.server = srv;
    for (const alias of this.aliases) this.listenAlias(socketPathOf(authDir2, alias), onClient);
  }
  /** One more path to the same door: an earlier key's socket, clients and ring shared. */
  listenAlias(path2, onClient) {
    if (process.platform !== "win32") {
      if (dirname9(path2) === shortSocketDir() && privateDirProblem(dirname9(path2))) return;
      try {
        unlinkSync10(path2);
      } catch {
      }
    }
    const a = { path: path2, srv: createServer(onClient), stamp: null };
    a.srv.on("error", (e) => log(`earlier key's door ${path2} not up: ${e.message}`));
    a.srv.listen(
      path2,
      bindScope(() => {
        if (process.platform !== "win32") {
          try {
            chmodSync(path2, 384);
          } catch {
          }
        }
        a.stamp = stampOf(path2);
      })
    );
    this.aliasServers.push(a);
  }
  flushBatches() {
    this.backlog.flushNow();
    this.roomBatch.flushNow();
  }
  /** The owner's stop (stophold.ts): unsent batches are dropped, not flushed; how many frames. */
  dropBatches() {
    const blocked = this.blockedGraph.splice(0).length;
    try {
      this.retirements.clear();
    } catch (e) {
      this.hooks.onError(`graph retirement stop failed: ${e.message}`);
    }
    return this.backlog.drop() + this.roomBatch.drop() + blocked;
  }
  /**
   * Close the door: clients, server, key and socket files. Idempotent. A seat's
   * delivered memory stays: a new bridge gets the same queue again (#5831); sweep.ts
   * removes old files by age.
   */
  close() {
    this.flushBatches();
    this.closed = true;
    this.stale.drop();
    for (const c of this.clients) {
      try {
        c.end();
      } catch {
      }
    }
    this.clients.clear();
    this.taps.clear();
    this.hints.clear();
    if (this.freshen) clearInterval(this.freshen);
    const srv = this.server;
    this.server = null;
    const shut = () => {
      try {
        srv?.close();
      } catch {
      }
    };
    if (process.platform === "win32" || !this.stamps.sock) shut();
    else closeServerKeeping(this.socketPath, this.stamps.sock, shut);
    for (const a of this.aliasServers.splice(0)) {
      const end = () => {
        try {
          a.srv.close();
        } catch {
        }
      };
      if (process.platform === "win32" || !a.stamp) end();
      else closeServerKeeping(a.path, a.stamp, end);
    }
    unlinkOwned(keyFilePathOf(this.authDir, this.key), this.stamps.key);
    this.stamps = { key: null, sock: null };
    if (!this.persistent) {
      try {
        unlinkSync10(this.seenPath);
      } catch {
      }
      try {
        unlinkSync10(this.retirements.path);
      } catch {
      }
    }
    this.ring.length = 0;
  }
};

// js/bridge/bbtell.ts
var BUSY = /* @__PURE__ */ new Set(["active", "starting", "stopping", "pending"]);
var WAIT_S = 60;
var LOOK_AGAIN_MS = 1e3;
var TellQueue = class {
  items = [];
  bin;
  thread;
  running = null;
  /** Looking whether the thread is free; `free` — its answer, good for one tell. */
  looking = null;
  free = false;
  stopped = false;
  constructor(bin, thread) {
    this.bin = bin;
    this.thread = thread;
  }
  push(item) {
    if (this.stopped) return item.done(false, true);
    if (item.terminal) {
      const key3 = item.owner.door.key;
      this.dropWhere((w) => w.owner.door.key === key3 || isCut(w.owner.door.key));
      this.stopLooking();
      this.items.splice(this.items.filter((w) => w.terminal).length, 0, item);
    } else this.items.push(item);
    this.drain();
  }
  /** Includes an in-flight tell from any predecessor door of this seat. */
  pending(key3) {
    return this.running?.item.owner.door.key === key3 ? this.running.result : void 0;
  }
  cut(key3) {
    const running2 = this.running;
    if (!running2 || running2.item.terminal) return;
    const runningKey = running2.item.owner.door.key;
    if (runningKey === key3 || isCut(runningKey)) running2.abort.abort();
  }
  /** A consumer left: its waiting messages are not delivered (their frames stay unmarked). */
  drop(owner) {
    this.dropWhere((w) => w.owner === owner);
  }
  dropWhere(gone) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      if (!gone(this.items[i])) continue;
      const [item] = this.items.splice(i, 1);
      item.done(false);
    }
  }
  /** The thread is gone: a later attach (a returned seat) takes a fresh queue. */
  get dead() {
    return this.stopped;
  }
  stop(gone = false) {
    this.stopped = true;
    this.stopLooking();
    for (const item of this.items.splice(0)) item.done(false, gone);
  }
  stopLooking() {
    this.looking?.abort();
    this.looking = null;
  }
  bb(args, signal2, timeoutMs = BB_RUN_TIMEOUT_MS) {
    return bbRun(this.bin, ["thread", ...args], void 0, timeoutMs, bbChildEnv(), signal2);
  }
  /** Whether a turn runs in the thread; an unreadable answer is no turn — the tell itself says. */
  async busy(signal2) {
    const res = await this.bb(["show", this.thread, "--json"], signal2);
    if (res.code !== 0) return false;
    try {
      const status = JSON.parse(res.out)?.thread?.status;
      return BUSY.has(String(status));
    } catch {
      return false;
    }
  }
  async look() {
    const abort = new AbortController();
    this.looking = abort;
    while (this.items.length && !abort.signal.aborted && await this.busy(abort.signal)) {
      const wait = ["wait", this.thread, "--status", "idle", "--timeout", `${WAIT_S}s`, "--json"];
      await this.bb(wait, abort.signal, (WAIT_S + 10) * 1e3);
      if (!abort.signal.aborted) await sleep3(LOOK_AGAIN_MS);
    }
    if (abort.signal.aborted) return;
    this.looking = null;
    this.free = this.items.length > 0;
    this.drain();
  }
  drain() {
    if (this.running || this.stopped) return;
    if (this.items.length && !this.items[0].terminal && !this.free) {
      if (!this.looking) void this.look();
      return;
    }
    this.free = false;
    const item = this.items.shift();
    if (!item) return;
    if (!item.terminal && isCut(item.owner.door.key)) {
      item.done(false);
      return this.drain();
    }
    if (!item.text.trim()) {
      item.done(true);
      return this.drain();
    }
    const batch = [item];
    while (!item.terminal && this.items[0]?.owner === item.owner && !this.items[0].terminal)
      batch.push(this.items.shift());
    const done2 = (delivered, gone) => {
      for (const one of batch) one.done(delivered, gone);
    };
    const laid2 = batch.flatMap((one) => one.parts ?? []);
    const words4 = batch.filter((one) => laid2.length < 2 || !one.parts).map((one) => one.text);
    const text5 = [laid2.length > 1 ? wakePartsText(laid2) : "", ...words4].filter((t) => t.trim());
    const abort = new AbortController();
    const result = bbRun(
      this.bin,
      ["thread", "tell", this.thread, "--mode", TELL_MODE, "--message-file", "-", "--json"],
      text5.join("\n\n"),
      BB_RUN_TIMEOUT_MS,
      bbChildEnv(),
      abort.signal
    ).then((res) => {
      this.running = null;
      if (res.code === 0) {
        done2(true);
        return this.drain();
      }
      if (abort.signal.aborted) {
        done2(false);
        return this.drain();
      }
      const said3 = `${res.err}
${res.out}`;
      if (threadGone(said3)) {
        done2(false, true);
        log(`bb wake: thread ${this.thread} is gone or archived (${res.code}) — stopping`);
        return this.stop(true);
      }
      done2(false);
      log(
        `bb wake: bb thread tell ${this.thread} failed (${res.code}): ${said3.trim().slice(0, 300)}; frames left unmarked`
      );
      this.drain();
    });
    this.running = { item, result, abort };
  }
};
var queues = scoped(() => /* @__PURE__ */ new Map());
function queueFor(thread, bin) {
  let queue = queues.get(thread);
  if (!queue || queue.dead) {
    queue = new TellQueue(bin, thread);
    queues.set(thread, queue);
  }
  return queue;
}

// js/bridge/bbconsumer.ts
var REGAIN_MS = 2e3;
var BbWake = class {
  feed;
  tap;
  door;
  queue;
  closed = false;
  replaying = true;
  deferred = false;
  regain = null;
  /** `onStop`: the attacher forgets this consumer (bbwake.ts). */
  onStop;
  constructor(door, queue, onStop) {
    this.onStop = onStop;
    this.door = door;
    this.queue = queue;
    for (const k of seenIds(door.seenPath)) door.seen.add(k);
    this.feed = new WakeFeed({
      seenPath: () => door.seenPath,
      seen: door.seen,
      sink: {
        // A watchdog here (BB plugin or by hand) wakes by its exit: stand down, leave unmarked —
        // also in the grace after it left, where the next one re-arms and meets it in the ring.
        deliver: (lines, _ids, parts2) => {
          if (door.clients.size > 0 || this.regain) {
            log(`bb wake: a watchdog listens at ${door.key} — it delivers, no tell`);
            this.deferred = true;
            return false;
          }
          return lines.length ? this.tell(wakePartsText([parts2]), false, parts2) : true;
        },
        quiet: (ids2) => ids2.forEach((k) => noteSeen(door.seenPath, k, door.seen)),
        note: (text5) => log(text5)
      }
    });
    this.tap = (ev) => {
      if (!this.replaying || ev.kind !== "frame" || ev.frame?.type !== "message") this.event(ev);
    };
    door.taps.add(this.tap);
    door.onGone.add(this.gone);
  }
  /** A client left after a stand-down: unless it re-arms within the grace (a watchdog after
   * its wake), the bridge replays what is still unmarked (died, or a short probe). */
  gone = () => {
    if (!this.deferred || this.closed || this.door.clients.size > 0 || this.regain) return;
    this.regain = setTimeout(() => {
      this.regain = null;
      if (this.closed || this.door.clients.size > 0) return;
      this.deferred = false;
      this.door.replay(this.tap);
    }, REGAIN_MS);
    this.regain.unref?.();
  };
  arm() {
    const replay2 = () => whenOrdersRead(() => {
      if (this.closed) return;
      this.replaying = false;
      this.door.replay(this.tap);
    });
    const pending3 = this.queue.pending(this.door.key);
    if (pending3) void pending3.then(replay2);
    else replay2();
  }
  tell(text5, terminal = false, parts2) {
    return new Promise(
      (done2) => this.queue.push({
        owner: this,
        text: text5,
        ...parts2 ? { parts: parts2 } : {},
        terminal,
        done: (delivered, gone) => {
          if (gone) this.stop(false);
          done2(delivered);
        }
      })
    );
  }
  event(ev) {
    if (this.closed) return;
    carryGraphMarks(ev.frame, ev.marks);
    switch (ev.kind) {
      case "frame":
        return this.feed.frame(ev);
      case "stale": {
        const b = staleOf(ev, (k) => this.door.seen.has(k));
        if (b.text) log(b.text);
        for (const k of b.keys) noteSeen(this.door.seenPath, k, this.door.seen);
        break;
      }
      case "note":
        if (ev.batch) this.feed.markBatchHead();
        if (ev.text) log(ev.text);
        break;
      case "released":
        if (ev.own && !ev.ended && !ev.beside) {
          this.feed.close(true);
          return this.stop(true);
        }
        return this.stop(false);
      case "handover":
      case "dead":
      case "evicted":
        return this.stop(false);
      case "stopped":
        this.queue.cut(this.door.key);
        this.stop(false);
        if (ev.key === this.door.key && ev.text) void this.tell(ev.text, true);
        break;
      default:
        if (ev.kind === "alive" && ev.text) log(ev.text);
    }
  }
  /** Cancel ordinary work at the cut, keeping the tap for the terminal event. */
  discard() {
    this.feed.close(false);
    this.queue.drop(this);
  }
  /** Detach; `keepQueue` lets an already flushed tell finish (an own release). */
  stop(keepQueue = false) {
    if (this.closed) return;
    this.closed = true;
    this.onStop(this);
    this.door.taps.delete(this.tap);
    this.door.onGone.delete(this.gone);
    clearTimeout(this.regain ?? void 0);
    this.regain = null;
    if (!keepQueue) this.discard();
  }
};

// js/bridge/clock.ts
var SKEW_NOISE_MS = 5e3;
var SKEW_MATERIAL_MS = 3e4;
var clockSkewMs = null;
function skewMs() {
  if (clockSkewMs === null) {
    const s = Number(loadStore2().clock_skew_ms);
    clockSkewMs = Number.isFinite(s) ? s : 0;
  }
  return clockSkewMs;
}
function now() {
  return Date.now() + skewMs();
}
function noteServerDate(res) {
  const d = Date.parse(res?.headers?.get("date") || "");
  if (!Number.isFinite(d)) return;
  const measured = d - Date.now();
  const skew = Math.abs(measured) < SKEW_NOISE_MS ? 0 : measured;
  const prev = skewMs();
  clockSkewMs = skew;
  if (Math.abs(skew - prev) >= SKEW_MATERIAL_MS) {
    try {
      saveStore2({ clock_skew_ms: skew });
    } catch {
    }
    grantLog(
      skew === 0 ? "machine clock is back in step with the server" : `machine clock is ${Math.round(Math.abs(skew) / 1e3)}s ${skew > 0 ? "behind" : "ahead of"} the server — token hours are judged by the server's clock (fix NTP to stop paying a 401 per rotation)`
    );
  }
}

// js/bridge/downwindow.ts
var NET_BACKOFF_MS = (process.env[envName("BRIDGE_NET_BACKOFF_MS")] || "1000,2000,4000").split(",").map(Number).filter((n2) => Number.isFinite(n2) && n2 >= 0);
var DOWN_CAP_MS = 6e4;
function downStepMs(failures) {
  const last = NET_BACKOFF_MS.length - 1;
  if (last < 0) return DOWN_CAP_MS;
  const doubling = 2 ** Math.min(600, Math.max(0, failures - last));
  return Math.min(DOWN_CAP_MS, NET_BACKOFF_MS[Math.min(failures, last)] * doubling);
}
var PROBE_WAIT_MS = 2e3;
var FREE = {
  probe: false,
  release: () => {
  }
};
function admit() {
  const rec7 = loadDown();
  if (!rec7) return { refused: false, knock: FREE };
  const left2 = rec7.notBefore - Date.now();
  if (left2 > 0) return { refused: true, waitMs: left2 };
  const lock = takeFileLock(downProbeLockPath(), 2 * CFG.timeoutMs + 5e3);
  if (!lock.held) {
    if (lock.fault === null) return { refused: true, waitMs: PROBE_WAIT_MS };
    log(`down window: the probe lock is out of reach (${lock.fault}) — knocking anyway`);
  } else {
    const now2 = loadDown();
    const wait = now2 ? now2.notBefore - Date.now() : 0;
    if (!now2 || wait > 0) {
      lock.release();
      return now2 ? { refused: true, waitMs: wait } : { refused: false, knock: FREE };
    }
    log("down window: its time is up — this knock is the machine's one probe");
  }
  return {
    refused: false,
    knock: { probe: true, release: lock.held ? lock.release : FREE.release }
  };
}
var afterAnswer = [];
var onAnswered = (f) => void afterAnswer.push(f);
function answered(knock) {
  try {
    if (knock.probe && loadDown()) {
      log("the server answers again — the down window is closed");
      clearDown();
    }
  } finally {
    knock.release();
  }
  for (const f of afterAnswer) f();
}
function failed(knock, retryAfterMs2) {
  try {
    const now2 = Date.now();
    const rec7 = loadDown();
    if (rec7 && !knock.probe) {
      const notBefore = Math.max(rec7.notBefore, now2 + retryAfterMs2);
      if (notBefore > rec7.notBefore) saveDown({ ...rec7, notBefore });
      return Math.max(0, notBefore - now2);
    }
    const pause3 = Math.max(Math.random() * downStepMs(rec7?.step ?? 0), retryAfterMs2);
    saveDown({ step: (rec7?.step ?? 0) + 1, notBefore: now2 + pause3, since: rec7?.since ?? now2 });
    log(`the server is down for the machine — no bridge knocks for ${Math.round(pause3)}ms`);
    return pause3;
  } finally {
    knock.release();
  }
}
var DOWN_HTTP = /* @__PURE__ */ new Set([502, 503, 504]);
var NEVER_LEFT = /* @__PURE__ */ new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ERR_SOCKET_BAD_PORT",
  "ConnectionRefused"
]);
function retryAfterMs(header, body) {
  const h = (header ?? "").trim();
  const fromHeader = /^\d+(?:\.\d+)?$/.test(h) ? Number(h) * 1e3 : (Date.parse(h) || 0) - Date.now();
  let inner = 0;
  try {
    const view = JSON.parse(body);
    const secs = Number(view?.errors?.[0]?.data?.retry_after_secs);
    inner = Number.isFinite(secs) ? secs * 1e3 : 0;
  } catch {
  }
  return Math.max(0, fromHeader, inner);
}
function downHttp(knock, status, body, retryAfter) {
  return new DownError(
    `upstream HTTP ${status}: ${body}`,
    UpstreamError.UNKNOWN,
    false,
    failed(knock, retryAfter)
  );
}

// js/bridge/handshake.ts
var boundByHandshake = (answer2) => {
  const sign = (answer2?.result?.capabilities?.experimental ?? {})[STANDING_CAPABILITY];
  return sign?.bound === true && sign.opened !== true;
};

// js/bridge/oauth/flow.ts
import { randomBytes as randomBytes3 } from "node:crypto";

// js/bridge/oauth/authlock.ts
import {
  mkdirSync as mkdirSync15,
  readdirSync as readdirSync8,
  readFileSync as readFileSync26,
  renameSync as renameSync10,
  unlinkSync as unlinkSync11,
  writeFileSync as writeFileSync19
} from "node:fs";
import { connect } from "node:net";
import { basename as basename6, dirname as dirname10, join as join29 } from "node:path";

// js/bridge/oauth/devicecode.ts
var DEVICE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";
var DeviceRefusal = class extends Error {
  error;
  status;
  constructor(message, error, status) {
    super(message);
    this.error = error;
    this.status = status;
  }
};
function deviceOffered(meta) {
  const endpoint = meta.as.device_authorization_endpoint;
  const grants = meta.as.grant_types_supported;
  return typeof endpoint === "string" && !!endpoint && (!Array.isArray(grants) || grants.includes(DEVICE_GRANT));
}
async function post(url, type, body) {
  const res = await namedFetch(url, {
    method: "POST",
    headers: {
      "content-type": type === "json" ? "application/json" : "application/x-www-form-urlencoded"
    },
    body: type === "json" ? JSON.stringify(body) : new URLSearchParams(body).toString(),
    signal: AbortSignal.timeout(15e3)
  });
  noteServerDate(res);
  const answer2 = await res.json().catch(() => null) ?? {};
  if (!res.ok) {
    const error = typeof answer2.error === "string" ? answer2.error : void 0;
    const said3 = answer2.error_description ?? answer2.message ?? "";
    throw new DeviceRefusal(
      `POST ${url} -> ${res.status} ${error ?? ""} ${said3}`.trim(),
      error,
      res.status
    );
  }
  return answer2;
}
async function issueDeviceCode(meta, clientId) {
  const form = { client_id: clientId };
  if (meta.scope) form.scope = meta.scope;
  const a = await post(String(meta.as.device_authorization_endpoint), "form", form);
  const complete = a.verification_uri_complete ?? a.verification_uri;
  if (typeof a.device_code !== "string" || typeof complete !== "string") {
    throw new DeviceRefusal("the device code answer carries no code or no page", void 0);
  }
  const code2 = {
    client_id: clientId,
    device_code: a.device_code,
    user_code: String(a.user_code ?? ""),
    link: complete,
    expires_at: Date.now() + (Number(a.expires_in) || 300) * 1e3,
    // RFC 8628 §3.2: five seconds when the server names no interval.
    interval_ms: (Number.isFinite(Number(a.interval)) ? Number(a.interval) : 5) * 1e3
  };
  log(
    `sign in from another device: ${code2.link} (code ${code2.user_code}, valid until ${utcTime(code2.expires_at)})`
  );
  return code2;
}

// js/bridge/oauth/authlock.ts
function authLockPath() {
  return storePath() + ".auth-pending";
}
function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === "EPERM";
  }
}
function portListening(port, timeoutMs = 700) {
  return new Promise((resolve18) => {
    if (!Number.isInteger(port)) return resolve18(false);
    const sock = connect({ host: "127.0.0.1", port });
    const done2 = (v) => {
      sock.destroy();
      resolve18(v);
    };
    sock.setTimeout(timeoutMs, () => done2(false));
    sock.once("connect", () => done2(true));
    sock.once("error", () => done2(false));
  });
}
function readAuthLock() {
  try {
    return JSON.parse(readFileSync26(authLockPath(), "utf8"));
  } catch {
    return null;
  }
}
function writeAuthLock(fields) {
  mkdirSync15(CFG.authDir, { recursive: true, mode: 448 });
  const tmp = `${authLockPath()}.tmp-${process.pid}`;
  const body = JSON.stringify({
    ...fields,
    pid: fields.pid ?? process.pid,
    started_at: fields.started_at ?? Date.now()
  });
  try {
    writeFileSync19(tmp, body, { mode: 384 });
    renameSync10(tmp, authLockPath());
  } catch {
    try {
      unlinkSync11(tmp);
    } catch {
    }
    writeFileSync19(authLockPath(), body, { mode: 384 });
  }
}
function releaseAuthLock(owns) {
  try {
    const l = readAuthLock();
    if (owns && (!l || !owns(l))) return;
    unlinkSync11(authLockPath());
  } catch {
  }
}
var tabMarkPath = (state4) => `${authLockPath()}.tab-${state4}`;
function claimTab(state4) {
  try {
    mkdirSync15(CFG.authDir, { recursive: true, mode: 448 });
    writeFileSync19(tabMarkPath(state4), "", { flag: "wx", mode: 384 });
    return true;
  } catch {
    return false;
  }
}
function sweepTabMarks() {
  const prefix = `${basename6(authLockPath())}.tab-`;
  try {
    for (const f of readdirSync8(dirname10(authLockPath()))) {
      if (f.startsWith(prefix)) unlinkSync11(join29(dirname10(authLockPath()), f));
    }
  } catch {
  }
}

// js/bridge/oauth/callback.ts
import { createServer as createServer2 } from "node:http";
var PAGE_HOLD_MS = 2e4;
function bindCallback(port) {
  return new Promise((resolve18, reject) => {
    let handOff = null;
    let received = null;
    let browser = null;
    let mint = null;
    let loginKey = "";
    const deliver2 = (v) => {
      if (handOff) handOff(v);
      else received = v;
    };
    const esc5 = (s) => String(s).replace(
      /[<>&"]/g,
      (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]
    );
    const tellBrowser = (line) => {
      if (!browser) return;
      const res = browser;
      browser = null;
      try {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(`<h3>${line}</h3>`);
      } catch {
      }
    };
    const server3 = createServer2((req, res) => {
      const u = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);
      if (u.pathname === "/login" && mint && loginKey && u.searchParams.get("k") === loginKey) {
        mint().then(
          (to) => {
            res.writeHead(302, { location: to, "cache-control": "no-store" });
            res.end();
          },
          (e) => {
            res.writeHead(502, { "content-type": "text/html; charset=utf-8" });
            res.end(words(CALLBACK).loginUnreachable(esc5(errorMessage(e))));
          }
        );
        return;
      }
      if (u.pathname !== "/callback") {
        res.writeHead(404);
        res.end();
        return;
      }
      const err = u.searchParams.get("error");
      if (browser) tellBrowser(words(CALLBACK).anotherTab());
      browser = res;
      if (err) tellBrowser(words(CALLBACK).refused(esc5(err)));
      else setTimeout(() => tellBrowser(words(CALLBACK).stillRunning()), PAGE_HOLD_MS).unref();
      deliver2({ code: u.searchParams.get("code"), state: u.searchParams.get("state"), err });
    });
    server3.once("error", reject);
    server3.listen(port, "127.0.0.1", () => {
      server3.removeListener("error", reject);
      server3.on("error", (e) => log(`callback server: ${e.message}`));
      resolve18({
        port,
        report: (failure2) => tellBrowser(
          failure2 ? words(CALLBACK).failed(esc5(failure2)) : words(CALLBACK).authenticated()
        ),
        close: () => {
          tellBrowser(words(CALLBACK).abandoned());
          server3.close();
        },
        serveLogin: (key3, fn) => {
          loginKey = key3;
          mint = fn;
        },
        // No deadline by default: the login lives as long as the bridge holding
        // it, so a human who comes back to the tab late still lands it (graph
        // @nks/nks-dev, node #4721). A bridge left by its harness bounds the wait itself.
        waitForCode: (expectedState, timeoutMs = 0) => new Promise((res, rej) => {
          const timer = timeoutMs > 0 ? setTimeout(
            () => rej(new Error("timed out waiting for the browser authorization")),
            timeoutMs
          ) : null;
          const settle2 = (v) => {
            if (v.state !== expectedState) {
              tellBrowser(words(CALLBACK).loginOver());
              return false;
            }
            if (timer) clearTimeout(timer);
            handOff = null;
            if (v.err) rej(new Error(`authorization refused: ${v.err}`));
            else if (!v.code) rej(new Error("callback missing code"));
            else res(v.code);
            return true;
          };
          if (received && settle2(received)) return;
          received = null;
          handOff = settle2;
        })
      });
    });
  });
}

// js/bridge/oauth/deviceclient.ts
var DEVICE_CLIENT_ID = BRIDGE_NAME;
var clientRefused = (e) => e instanceof DeviceRefusal && /^(invalid_client|unauthorized_client)$/.test(e.error ?? "");
var bareRefusal = (e) => e instanceof DeviceRefusal && e.error === void 0 && (e.status === 400 || e.status === 401);
var DeviceUnset = class extends DeviceRefusal {
};
async function codeThrough(meta, redirectUri, clientId) {
  const named3 = CFG.deviceClientId || DEVICE_CLIENT_ID;
  const id = clientId ?? named3;
  try {
    return await issueDeviceCode(meta, id);
  } catch (e) {
    if (bareRefusal(e)) {
      throw new DeviceUnset(words(DEVICE_CLIENT).bareRefusal(id, e.status), void 0, e.status);
    }
    if (!clientRefused(e)) throw e;
    const word2 = e.error;
    if (id === CFG.deviceClientId) {
      throw new DeviceUnset(words(DEVICE_CLIENT).namedRefused(id, String(word2)), word2);
    }
    if (id !== named3) return await codeThrough(meta, redirectUri, void 0);
    if (CFG.deviceRegister) {
      log(`device client ${id} refused (${errorMessage(e)}) — registering one`);
      return await issueDeviceCode(meta, await registerDeviceClient(meta, redirectUri));
    }
    throw new DeviceUnset(words(DEVICE_CLIENT).unset(id), word2);
  }
}
async function registerDeviceClient(meta, redirectUri) {
  if (CFG.staticClientId) return CFG.staticClientId;
  if (!meta.as.registration_endpoint) {
    throw new DeviceRefusal("server offers no dynamic client registration", void 0);
  }
  const reg = await post(meta.as.registration_endpoint, "json", {
    client_name: CFG.clientName,
    redirect_uris: [redirectUri],
    grant_types: [DEVICE_GRANT, "refresh_token"],
    token_endpoint_auth_method: "none"
  });
  if (typeof reg.client_id !== "string") {
    throw new DeviceRefusal("registration answered without a client_id", void 0);
  }
  log(`registered OAuth client ${reg.client_id} for sign-in from another device`);
  return reg.client_id;
}

// js/bridge/oauth/devicehandout.ts
import { readFileSync as readFileSync27, renameSync as renameSync11, writeFileSync as writeFileSync20 } from "node:fs";
var freshPath = () => `${authLockPath()}.device`;
function callerCode(state4) {
  try {
    const f = JSON.parse(readFileSync27(freshPath(), "utf8"));
    return state4 && f.state === state4 ? f.code : void 0;
  } catch {
    return void 0;
  }
}
var later = (a, b) => !a || b && b.expires_at > a.expires_at ? b : a;
async function joinedPending(meta, l, note3) {
  const stale = later(l.device, callerCode(l.state));
  const device = stale && stale.expires_at <= Date.now() ? await renewed(meta, l, stale) : stale;
  return new AuthPending(l.authorize_url, note3, device ?? l.device_unset);
}
async function renewed(meta, l, stale) {
  const alive2 = (c) => c && c.expires_at > Date.now() ? c : void 0;
  let code2;
  try {
    code2 = await issueDeviceCode(meta, stale.client_id);
  } catch (e) {
    log(`no fresh code for sign-in from another device: ${errorMessage(e)}`);
    return alive2(stale);
  }
  const other = callerCode(l.state);
  if (other && other.device_code !== stale.device_code) return alive2(other);
  const fresh = { ...code2, interval_ms: Math.max(code2.interval_ms, stale.interval_ms) };
  return keepCallerCode(l.state, fresh) ? fresh : alive2(stale);
}
function keepCallerCode(state4, code2) {
  const tmp = `${freshPath()}.tmp-${process.pid}`;
  try {
    writeFileSync20(tmp, JSON.stringify({ state: state4, code: code2 }), { mode: 384 });
    renameSync11(tmp, freshPath());
    return true;
  } catch (e) {
    log(`code for sign-in from another device not kept: ${errorMessage(e)}`);
    return false;
  }
}
function callerCodeDead(state4, dead) {
  if (callerCode(state4)?.device_code === dead.device_code) keepCallerCode(state4, dead);
}

// js/bridge/oauth/discovery.ts
import { spawn as spawn3 } from "node:child_process";
import { join as join30 } from "node:path";
async function fetchJson(url, opts = {}, timeoutMs = 15e3) {
  const res = await namedFetch(url, { ...opts, signal: AbortSignal.timeout(timeoutMs) });
  noteServerDate(res);
  if (!res.ok) throw new Error(`${opts.method || "GET"} ${url} -> ${res.status}`);
  return res.json();
}
async function discover(wwwAuthenticate) {
  const meta = await discoverMeta(wwwAuthenticate);
  saveStore2({ meta });
  return meta;
}
async function discoverMeta(wwwAuthenticate) {
  const u = new URL(CFG.serverUrl);
  const candidates = [];
  const m = /resource_metadata="?([^",\s]+)"?/.exec(wwwAuthenticate || "");
  if (m) candidates.push(m[1]);
  const path2 = u.pathname === "/" ? "" : u.pathname;
  candidates.push(`${u.origin}/.well-known/oauth-protected-resource${path2}`);
  candidates.push(`${u.origin}/.well-known/oauth-protected-resource`);
  let prm = null;
  for (const c of candidates) {
    try {
      prm = await fetchJson(c);
      debug(`protected-resource metadata: ${c}`);
      break;
    } catch (e) {
      debug(`no PRM at ${c}: ${errorMessage(e)}`);
    }
  }
  const asBase = prm?.authorization_servers?.[0] || u.origin;
  const asUrl = new URL(asBase);
  const asPath = asUrl.pathname === "/" ? "" : asUrl.pathname;
  const asCandidates = [
    `${asUrl.origin}/.well-known/oauth-authorization-server${asPath}`,
    `${asUrl.origin}${asPath}/.well-known/oauth-authorization-server`,
    `${asUrl.origin}/.well-known/openid-configuration${asPath}`,
    `${asUrl.origin}${asPath}/.well-known/openid-configuration`
  ];
  let as = null;
  for (const c of asCandidates) {
    try {
      as = await fetchJson(c);
      debug(`AS metadata: ${c}`);
      break;
    } catch (e) {
      debug(`no AS metadata at ${c}: ${errorMessage(e)}`);
    }
  }
  if (!as?.authorization_endpoint || !as?.token_endpoint) {
    throw new Error(
      `OAuth discovery failed for ${CFG.serverUrl}: no authorization server metadata reachable`
    );
  }
  const scope = CFG.scope || (prm?.scopes_supported?.length ? prm.scopes_supported.join(" ") : null);
  return { as, resource: CFG.resource || prm?.resource || CFG.serverUrl, scope };
}
var resourceOf = (meta) => CFG.resource || meta.resource;
var CALLBACK_PORT_RUNGS = 3;
function callbackPort(rung = 0) {
  const d = sha256(new URL(CFG.serverUrl).origin);
  return 42e3 + (d[0] * 256 + d[1] + rung * 613) % 2e3;
}
var REGISTRATION_REUSE_MS = 45 * 6e4;
function registrationReusable(client, redirectUri) {
  if (!client?.client_id || client.redirect_uri !== redirectUri) return false;
  return !!client.registered_at && now() - client.registered_at < REGISTRATION_REUSE_MS;
}
async function ensureClient(meta, redirectUri) {
  if (CFG.staticClientId) return { client_id: CFG.staticClientId };
  const store = loadStore2();
  const stored = store.client;
  const proven = stored?.proven || store.tokens?.client_id === stored?.client_id;
  if (registrationReusable(stored, redirectUri) && (proven || stored?.sign_in_pending === false)) {
    const client2 = { ...stored, sign_in_pending: true };
    saveStore2({ client: client2 });
    return client2;
  }
  if (stored?.client_id && stored.redirect_uri === redirectUri) {
    log(
      registrationReusable(stored, redirectUri) ? "the previous sign-in under this unproven client did not return — registering anew" : stored.registered_at ? "the dynamic client registration is older than the server's cleanup horizon — registering anew for this login" : "the dynamic client registration carries no timestamp (an earlier build wrote it) — registering anew for this login"
    );
  }
  if (!meta.as.registration_endpoint) {
    throw new Error(
      `server offers no dynamic client registration; pass ${envName("BRIDGE_CLIENT_ID")}`
    );
  }
  const reg = await fetchJson(meta.as.registration_endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_name: CFG.clientName,
      redirect_uris: [redirectUri],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none"
    })
  });
  const client = {
    client_id: reg.client_id,
    redirect_uri: redirectUri,
    registered_at: now(),
    sign_in_pending: true
  };
  saveStore2({ client });
  log(`registered OAuth client ${reg.client_id}`);
  return client;
}
function openBrowser(url) {
  log(`authorize in the browser:
  ${url}`);
  if (CFG.noBrowser) return;
  const [cmd2, args] = process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? windowsOpener(url) : ["xdg-open", [url]];
  const manually = (e) => log(`could not open a browser (${errorMessage(e)}) — open the URL above manually`);
  try {
    const child = spawn3(cmd2, args, { stdio: "ignore", detached: true });
    child.on("error", manually);
    child.unref();
  } catch (e) {
    manually(e);
  }
}
function windowsOpener(url) {
  const powershell = join30(
    process.env.SystemRoot || "C:\\Windows",
    "System32",
    "WindowsPowerShell",
    "v1.0",
    "powershell.exe"
  );
  const command = `Start-Process -FilePath '${url.replace(/'/g, "''")}'`;
  return [
    powershell,
    [
      "-NoProfile",
      "-NonInteractive",
      "-WindowStyle",
      "Hidden",
      "-EncodedCommand",
      Buffer.from(command, "utf16le").toString("base64")
    ]
  ];
}

// js/bridge/oauth/pacing.ts
var pauses = (v, fallback2) => (v || fallback2).split(",").map(Number).filter((n2) => Number.isFinite(n2) && n2 >= 0);
var DEAD_RECHECK_MS = pauses(process.env[envName("BRIDGE_DEAD_RECHECK_MS")], "1000,2000");
var LOST_RETRY_MS = Number(process.env[envName("BRIDGE_LOST_RETRY_MS")]) || 1e3;
var KEEPALIVE_MS = Number(process.env[envName("BRIDGE_KEEPALIVE_MS")]) || 6e4;
var IN_CALL_WAIT_MS = Number(process.env[envName("BRIDGE_IN_CALL_WAIT_MS")]) || 1e4;
var ORPHAN_FLOW_MS = Number(process.env[envName("BRIDGE_ORPHAN_FLOW_MS")]) || 5 * 6e4;
var pauseUntil = (signal2, ms) => new Promise((r) => {
  const done2 = () => {
    clearTimeout(t);
    signal2.removeEventListener("abort", done2);
    r();
  };
  const t = setTimeout(done2, ms);
  signal2.addEventListener("abort", done2, { once: true });
});

// js/bridge/tokens.ts
function jwtClaims(token) {
  try {
    return JSON.parse(Buffer.from(String(token).split(".")[1], "base64url").toString());
  } catch {
    return null;
  }
}
var CLOCK_SKEW_MS = 6e4;
function tokenSchedule(body, refresh) {
  const a = jwtClaims(body.access_token);
  const r = jwtClaims(refresh);
  const accessExp = Number.isFinite(a?.exp) ? a.exp * 1e3 : body.expires_in ? now() + body.expires_in * 1e3 : null;
  const skew = accessExp ? Math.min(CLOCK_SKEW_MS, Math.max(0, (accessExp - now()) / 2)) : 0;
  return {
    expires_at: accessExp ? accessExp - skew : null,
    refresh_not_before: Number.isFinite(r?.nbf) ? r.nbf * 1e3 : null,
    refresh_expires_at: Number.isFinite(r?.exp) ? r.exp * 1e3 : null
  };
}
function refreshHours(t) {
  const c = jwtClaims(t?.refresh_token);
  return {
    nbf: Number.isFinite(t?.refresh_not_before) ? t.refresh_not_before : Number.isFinite(c?.nbf) ? c.nbf * 1e3 : null,
    exp: Number.isFinite(t?.refresh_expires_at) ? t.refresh_expires_at : Number.isFinite(c?.exp) ? c.exp * 1e3 : null
  };
}
function tokenUsable(t, { rejected = null, marginMs = 0 } = {}) {
  if (!t?.access_token) return false;
  if (rejected && t.access_token === rejected) return false;
  if (t.expires_at && t.expires_at - now() <= marginMs) return false;
  return true;
}
function usableTokens(opts) {
  const t = loadStore2().tokens;
  return tokenUsable(t, opts) ? t : null;
}

// js/bridge/oauth/tokenrequest.ts
async function grantIn(res) {
  let body;
  try {
    body = await res.json();
  } catch (e) {
    throw new AnswerCut(`token endpoint ${res.status}, its body cut (${errorMessage(e)})`, {
      cause: e
    });
  }
  if (!body?.access_token) {
    throw new AnswerCut(`token endpoint ${res.status} with no access token in its body`);
  }
  return body;
}
async function tokenRequestOnce(meta, params) {
  const res = await namedFetch(meta.as.token_endpoint, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params).toString(),
    signal: AbortSignal.timeout(3e4)
  });
  noteServerDate(res);
  if (!res.ok) {
    const body2 = await res.json().catch(() => null) ?? {};
    throw new TokenError(
      `token endpoint ${res.status}: ${body2.error || ""} ${body2.error_description || body2.message || ""}`.trim(),
      body2.error,
      res.status,
      body2.message
    );
  }
  const body = await grantIn(res);
  const before = loadStore2().tokens;
  const refresh = body.refresh_token ?? before?.refresh_token;
  const byCode = params.grant_type === DEVICE_GRANT || params.grant_type === "refresh_token" && !!before?.by_code && before.client_id === params.client_id;
  const tokens = {
    access_token: body.access_token,
    refresh_token: refresh,
    ...tokenSchedule(body, refresh),
    ...params.client_id ? { client_id: params.client_id } : {},
    ...byCode ? { by_code: true } : {}
  };
  const client = loadStore2().client;
  saveStore2({
    tokens,
    ...params.grant_type === "authorization_code" && client?.client_id === params.client_id ? { client: { ...client, proven: true, sign_in_pending: false } } : {}
  });
  clearGrantState();
  grantLog(
    `tokens stored (${params.grant_type}); access good for ${tokens.expires_at ? Math.round((tokens.expires_at - now()) / 1e3) + "s" : "an unstated time"}${tokens.refresh_not_before ? `, refresh usable in ${Math.round((tokens.refresh_not_before - now()) / 1e3)}s` : ""}`
  );
  return tokens;
}
var tokenRequestsInFlight = /* @__PURE__ */ new Set();
async function tokenRequest(meta, params) {
  const p = tokenRequestOnce(meta, params);
  tokenRequestsInFlight.add(p);
  try {
    return await p;
  } finally {
    tokenRequestsInFlight.delete(p);
  }
}

// js/bridge/oauth/device.ts
var SLOW_DOWN_MS = Number(process.env[envName("BRIDGE_DEVICE_SLOW_DOWN_MS")]) || 5e3;
var REISSUE_PAUSE_MS = Number(process.env[envName("BRIDGE_DEVICE_REISSUE_MS")]) || 3e4;
var never = new Promise(() => {
});
function deviceSide(meta, redirectUri, resume, onCode, caller, renew = true) {
  const halt = new AbortController();
  let tellFirst = () => {
  };
  const first = new Promise((r) => tellFirst = r);
  let unset2;
  const pause3 = (ms) => pauseUntil(halt.signal, ms);
  const fresh = async (clientId) => {
    try {
      const code2 = await codeThrough(meta, redirectUri, clientId);
      return halt.signal.aborted ? null : code2;
    } catch (e) {
      if (e instanceof DeviceUnset) unset2 = e.message;
      log(`sign-in from another device not offered: ${errorMessage(e)}`);
      return null;
    }
  };
  const giveUp = () => {
    onCode(null, unset2);
    return never;
  };
  const newer = (code2) => {
    const r = caller.latest();
    return r && r.device_code !== code2.device_code && r.expires_at > code2.expires_at ? r : null;
  };
  const dies = (code2) => {
    const dead = { ...code2, expires_at: Date.now() };
    onCode(dead);
    caller.dead(dead);
    return dead;
  };
  const run2 = async () => {
    if (!deviceOffered(meta)) {
      tellFirst(null);
      return never;
    }
    let code2 = resume && (!renew || resume.expires_at > Date.now()) ? resume : await fresh(resume?.client_id);
    tellFirst(code2 ?? unset2 ?? null);
    if (unset2) return giveUp();
    onCode(code2);
    let clientId = code2?.client_id ?? resume?.client_id;
    for (; ; ) {
      while (!code2) {
        await pause3(REISSUE_PAUSE_MS);
        if (halt.signal.aborted) return never;
        code2 = await fresh(clientId);
        if (unset2) return giveUp();
        if (code2) onCode(code2);
      }
      clientId = code2.client_id;
      await pause3(code2.interval_ms);
      if (halt.signal.aborted) return never;
      const taken = newer(code2);
      if (taken) {
        debug(`device poll: taking the code ${taken.user_code} a caller issued`);
        code2 = { ...taken, interval_ms: Math.max(taken.interval_ms, code2.interval_ms) };
        onCode(code2);
        continue;
      }
      if (Date.now() < code2.expires_at) {
        try {
          await tokenRequest(meta, {
            grant_type: DEVICE_GRANT,
            device_code: code2.device_code,
            client_id: code2.client_id,
            resource: resourceOf(meta)
          });
          return;
        } catch (e) {
          const word2 = e instanceof TokenError ? e.oauthError : void 0;
          if (word2 === "access_denied") {
            throw new Error("authorization refused on the other device", { cause: e });
          }
          if (word2 === "slow_down") {
            code2 = { ...code2, interval_ms: code2.interval_ms + SLOW_DOWN_MS };
            onCode(code2);
          } else if (word2 && word2 !== "authorization_pending") {
            code2 = dies(code2);
          } else if (!word2) debug(`device poll: ${errorMessage(e)} — asking again`);
        }
      }
    }
  };
  const landed = run2();
  landed.catch(() => {
  });
  return {
    first,
    landed,
    stop: () => {
      halt.abort();
      tellFirst(null);
    }
  };
}

// js/bridge/oauth/flow.ts
var CLAIM_WAIT_MS = Number(process.env[envName("BRIDGE_CLAIM_WAIT_MS")]) || 15e3;
var CLAIM_GLANCE_MS = 1e3;
var LANDED_POLL_MS = Number(process.env[envName("BRIDGE_LANDED_POLL_MS")]) || 2e3;
var RELEASE_GAP_MS = Number(process.env[envName("BRIDGE_RELEASE_GAP_MS")]) || 0;
var DEVICE_FIRST_WAIT_MS = 1e4;
var flows = /* @__PURE__ */ new Set();
var clicked = /* @__PURE__ */ new Set();
var loginLink = (port, key3) => `http://127.0.0.1:${port}/login?k=${key3}`;
var linkPrefix = (port) => `http://127.0.0.1:${port}/login?k=`;
var redirectFor = (port) => `http://127.0.0.1:${port}/callback`;
var grantPrint = (t) => {
  const both = [t?.refresh_token, t?.access_token].filter(Boolean).join("|");
  return both ? b64url(sha256(both)).slice(0, 16) : "";
};
var grantBack = (judged) => {
  const now2 = loadStore2().tokens;
  return now2?.access_token && grantPrint(now2) !== judged ? now2 : null;
};
function published(l) {
  if (!l?.authorize_url || !l.state || !l.verifier) return false;
  if (!l.authorize_url.startsWith(linkPrefix(l.callback_port))) return false;
  return l.grant === void 0 || grantPrint(loadStore2().tokens) === l.grant;
}
function older(l) {
  return !!l?.authorize_url && !l.state;
}
var firstCode = (first) => new Promise((resolve18) => {
  const t = setTimeout(() => resolve18(void 0), DEVICE_FIRST_WAIT_MS);
  t.unref?.();
  void first.then((c) => {
    clearTimeout(t);
    resolve18(c ?? void 0);
  });
});
function loginPublished() {
  return published(readAuthLock());
}
function openTabOnce(l) {
  if (!CFG.noBrowser && claimTab(l.state)) openBrowser(l.authorize_url);
}
function showTab(l) {
  const current = readAuthLock();
  if (!published(current)) return l;
  openTabOnce(current);
  return current;
}
function handOut(l, wantTab) {
  return wantTab && published(l) ? showTab(l) : l;
}
async function mootFreed(port) {
  const l = readAuthLock();
  if (!l || l.callback_port !== port || !l.state || published(l) || !pidAlive(l.pid)) return;
  const deadline = Date.now() + LANDED_POLL_MS * 2 + 1e3;
  while (Date.now() < deadline && await portListening(port)) await sleep3(100);
}
async function bindOrNull(port) {
  try {
    return await bindCallback(port);
  } catch (e) {
    if (errorCode(e) !== "EADDRINUSE") throw e;
    return null;
  }
}
async function linkOn(port) {
  const glance = Date.now() + CLAIM_GLANCE_MS;
  const deadline = Date.now() + CLAIM_WAIT_MS;
  for (; ; ) {
    const l = readAuthLock();
    const ours = !!l && l.callback_port === port && pidAlive(l.pid);
    if (ours && (published(l) || older(l))) return l;
    const claimed = ours && !l?.authorize_url;
    if (!claimed && Date.now() > glance || Date.now() > deadline) return null;
    await sleep3(100);
  }
}
async function interactiveFlow(meta, judged, note3, wantTab = true, renew = true) {
  const over = grantPrint(judged);
  const back = grantBack(over);
  if (back) return back;
  const standing3 = readAuthLock();
  if ((published(standing3) || older(standing3)) && pidAlive(standing3.pid) && await portListening(standing3.callback_port)) {
    debug(`joining the login held by pid ${standing3.pid}`);
    throw await joinedPending(meta, handOut(standing3, wantTab), note3);
  }
  let callback = null;
  if (published(standing3)) {
    const cb = await bindOrNull(standing3.callback_port);
    const still = cb ? readAuthLock() : null;
    if (cb && published(still) && still.state === standing3.state) {
      try {
        writeAuthLock({ ...still, pid: process.pid });
      } catch (e) {
        cb.close();
        throw e;
      }
      log(
        `the bridge that published this login (pid ${standing3.pid}) is gone — listening on its link, so the tab the human has still lands:
  ${still.authorize_url}`
      );
      grantLog(
        `authorization flow of pid ${standing3.pid} (gone) taken over on the same link — waiting for the human`
      );
      const first = runFlow(meta, cb, still, wantTab, renew);
      throw new AuthPending(still.authorize_url, note3, await firstCode(first));
    }
    if (cb && published(still)) {
      cb.close();
      return interactiveFlow(meta, judged, note3, wantTab, renew);
    }
    callback = cb;
  }
  if (published(standing3) && !callback) {
    const taken = readAuthLock();
    if (published(taken) && taken.state === standing3.state && pidAlive(taken.pid) && await portListening(taken.callback_port)) {
      throw await joinedPending(meta, handOut(taken, wantTab), note3);
    }
    debug(
      `the published login's port ${standing3.callback_port} is held by a foreign process — its link can land nowhere; publishing a new login`
    );
  } else if (standing3 && !standing3.authorize_url && pidAlive(standing3.pid) && await portListening(standing3.callback_port)) {
    const found = await linkOn(standing3.callback_port);
    if (found) throw await joinedPending(meta, handOut(found, wantTab), note3);
  }
  for (let rung = 0; rung < CALLBACK_PORT_RUNGS && !callback; rung++) {
    callback = await bindOrNull(callbackPort(rung));
    if (callback) break;
    const found = await linkOn(callbackPort(rung));
    if (found) throw await joinedPending(meta, handOut(found, wantTab), note3);
    await mootFreed(callbackPort(rung));
    callback = await bindOrNull(callbackPort(rung));
    if (callback) break;
    debug(
      `callback port ${callbackPort(rung)} is held by a foreign process — trying the next rung`
    );
  }
  if (!callback) {
    const rungs = Array.from({ length: CALLBACK_PORT_RUNGS }, (_, k) => callbackPort(k)).join(", ");
    throw new Error(
      `all candidate callback ports (${rungs}) are held by other processes — free one, then retry`
    );
  }
  const landed = grantBack(over);
  if (landed) {
    callback.close();
    return landed;
  }
  let started = false;
  try {
    const login = {
      pid: process.pid,
      started_at: Date.now(),
      callback_port: callback.port,
      authorize_url: loginLink(callback.port, b64url(randomBytes3(18))),
      state: b64url(randomBytes3(24)),
      verifier: b64url(randomBytes3(48)),
      grant: over
    };
    sweepTabMarks();
    writeAuthLock(login);
    grantLog("authorization flow published — waiting for the human");
    const first = runFlow(meta, callback, login, wantTab);
    started = true;
    throw new AuthPending(login.authorize_url, note3, await firstCode(first));
  } catch (e) {
    if (!started) {
      callback.close();
      releaseAuthLock((l) => l.pid === process.pid);
    }
    throw e;
  }
}
function runFlow(meta, cb, login, openTab, renew = true) {
  const ours = (l) => l.pid === process.pid && l.state === login.state;
  const redirectUri = redirectFor(login.callback_port);
  const key3 = login.authorize_url.slice(linkPrefix(login.callback_port).length);
  const answered3 = () => {
    const record3 = readAuthLock();
    const client = loadStore2().client;
    if (record3?.state === login.state && client && client.client_id === record3.client_id)
      saveStore2({ client: { ...client, sign_in_pending: false } });
  };
  cb.serveLogin(key3, async () => {
    if (flow) clicked.add(flow);
    const client = await ensureClient(meta, redirectUri);
    const current = readAuthLock();
    if (current && ours(current)) writeAuthLock({ ...current, client_id: client.client_id });
    const u = new URL(meta.as.authorization_endpoint);
    u.searchParams.set("response_type", "code");
    u.searchParams.set("client_id", client.client_id);
    u.searchParams.set("redirect_uri", redirectUri);
    u.searchParams.set("state", login.state);
    u.searchParams.set("code_challenge", b64url(sha256(login.verifier)));
    u.searchParams.set("code_challenge_method", "S256");
    u.searchParams.set("resource", resourceOf(meta));
    if (meta.scope) u.searchParams.set("scope", meta.scope);
    return u.toString();
  });
  let watch;
  const cameBack = new Promise((_, reject) => {
    watch = setInterval(() => {
      if (login.grant !== void 0 && grantPrint(loadStore2().tokens) !== login.grant) {
        reject(new Error("the grant came back by itself — this login is no longer needed"));
      }
    }, LANDED_POLL_MS);
    watch.unref?.();
  });
  cameBack.catch(() => {
  });
  const device = deviceSide(
    meta,
    redirectUri,
    login.device,
    (code2, unset2) => {
      const current = readAuthLock();
      if (current && ours(current)) {
        writeAuthLock({ ...current, device: code2 ?? void 0, device_unset: unset2 });
      }
    },
    {
      latest: () => callerCode(login.state),
      dead: (code2) => callerCodeDead(login.state, code2)
    },
    renew
  );
  let flow = null;
  flow = (async () => {
    try {
      const codePromise = cb.waitForCode(login.state);
      if (openTab) openTabOnce(login);
      const code2 = await Promise.race([codePromise, cameBack, device.landed.then(() => null)]);
      if (code2 === null) {
        releaseAuthLock(ours);
        log("signed in from another device — tokens saved for every local agent");
        grantLog("authorization complete (another device)");
        return;
      }
      answered3();
      device.stop();
      const record3 = readAuthLock();
      const clientId = (record3?.state === login.state ? record3.client_id : void 0) || CFG.staticClientId || loadStore2().client?.client_id || "";
      log("authorization code received — exchanging for tokens");
      await tokenRequest(meta, {
        grant_type: "authorization_code",
        code: code2,
        redirect_uri: redirectUri,
        client_id: clientId,
        code_verifier: login.verifier,
        resource: resourceOf(meta)
      });
      releaseAuthLock(ours);
      log("authorization complete — tokens saved for every local agent");
      grantLog("authorization complete");
      cb.report(null);
    } catch (e) {
      const message = errorMessage(e);
      if (message.startsWith("authorization refused:")) answered3();
      const record3 = readAuthLock();
      const clientId = record3?.state === login.state ? record3.client_id : void 0;
      const refused3 = e instanceof TokenError && [400, 401, 403].includes(e.status) || message.startsWith("authorization refused:");
      if (refused3 && /invalid_client|unknown[\s_-]+client(?:[\s_-]*id)?/i.test(message) && clientId && loadStore2().client?.client_id === clientId) {
        saveStore2({ client: null });
        grantLog("server rejected the client — registration dropped");
      }
      cb.report(message);
      log(`authorization flow failed: ${message}`);
      grantLog(
        `authorization not completed (${message}) — the next call that needs the graph offers a new login`
      );
    } finally {
      clearInterval(watch);
      device.stop();
      releaseAuthLock(ours);
      if (RELEASE_GAP_MS) await sleep3(RELEASE_GAP_MS);
      cb.close();
      if (flow) {
        flows.delete(flow);
        clicked.delete(flow);
      }
    }
  })();
  flows.add(flow);
  return device.first;
}

// js/bridge/gatestay.ts
var LIMIT_MS = ((v) => Number.isFinite(v) && v > 0 ? v : 2e4)(
  Number(process.env[envName("BRIDGE_RETURN_LIMIT_MS")])
);
var S5 = scoped(() => ({
  stay: null,
  /** When the current stay began, and the time at the gate before it. */
  from: 0,
  spent: 0,
  asking: /* @__PURE__ */ new Set()
}));
var tell = () => {
  for (const ask3 of [...S5.asking]) ask3();
};
function stayAt(left2) {
  const now2 = Date.now();
  if (S5.stay) S5.spent += now2 - S5.from;
  const me = { left: left2 };
  S5.stay = me;
  S5.from = now2;
  tell();
  return () => {
    if (S5.stay !== me) return;
    S5.spent += Date.now() - S5.from;
    S5.stay = null;
    tell();
  };
}

// js/bridge/oracle-engine-cancel.ts
var state = scoped(() => ({
  calls: /* @__PURE__ */ new Map(),
  upstream: /* @__PURE__ */ new Map(),
  callers: /* @__PURE__ */ new Map(),
  dispatched: /* @__PURE__ */ new Set(),
  pending: /* @__PURE__ */ new Map(),
  // A mediator call sent upstream under the bridge's id: its wait, and whether it left (#13545).
  sent: /* @__PURE__ */ new Map(),
  left: /* @__PURE__ */ new WeakSet()
}));
var OracleCancelled = class extends Error {
};
var isOracleCancelled = (id) => id != null && !!state.pending.get(id)?.cancelled;
function checkOracleCancellation(id) {
  if (isOracleCancelled(id)) throw new OracleCancelled();
}
function guardOracleDispatch(id) {
  if (typeof id !== "string") return;
  const sent = state.sent.get(id);
  const caller = state.callers.get(id);
  if (caller != null) {
    checkOracleCancellation(caller);
    state.dispatched.add(id);
  }
  if (sent) state.left.add(sent);
}

// js/bridge/preinitialize.ts
var g = scoped(() => ({
  phase: "inactive",
  arrived: false,
  waiters: [],
  timer: null
}));
var WAIT_MS2 = Number(process.env[envName("BRIDGE_PRE_INIT_WAIT_MS")]) || 1e4;
var LIMIT = 256;
var failure = (reason2) => new UpstreamError(reason2, "http", null, UpstreamError.NOT_SENT);
function finish(reason2) {
  if (g.timer) clearTimeout(g.timer);
  g.timer = null;
  for (const waiter of g.waiters.splice(0)) {
    if (reason2) waiter.reject(failure(reason2));
    else waiter.resolve();
  }
}
async function awaitPreinitialize() {
  if (g.phase === "inactive" || g.phase === "open" || g.phase === "failed") return;
  if (g.phase === "expired") throw failure("initialize did not arrive");
  if (g.phase === "closed") throw failure("session closed before initialize");
  if (g.waiters.length >= LIMIT) throw failure("initialize queue full");
  await new Promise((resolve18, reject) => {
    g.waiters.push({ resolve: resolve18, reject });
    if (!g.arrived)
      g.timer ??= setTimeout(() => {
        g.phase = "expired";
        finish("initialize did not arrive");
      }, WAIT_MS2);
  });
}

// js/bridge/repeat.ts
var OWN_CALL_PREFIX = `${ID_PREFIX}bridge-call-`;
var READ_TOOLS = new Set(["look", "orient", "search", "semantic_search"].map(tool));
var SAFE_ACTIONS = {
  [tool("channel")]: /* @__PURE__ */ new Set(["list"]),
  [tool("realm")]: /* @__PURE__ */ new Set(["list"])
};
function repeatable(msg) {
  if (msg?.id === void 0 || msg?.id === null) return true;
  if (msg.method === "initialize" || msg.method === "tools/list") return true;
  if (msg.method !== "tools/call") return false;
  const name = String(msg.params?.name ?? "");
  if (READ_TOOLS.has(name)) return true;
  const action = String(msg.params?.arguments?.action ?? "");
  if (ownPlaceEnd(msg, name, action)) return true;
  return !!SAFE_ACTIONS[name]?.has(action);
}
function ownPlaceEnd(msg, name, action) {
  return name === tool("channel") && (action === "revoke" || action === "close") && String(msg.id ?? "").startsWith(OWN_CALL_PREFIX);
}

// js/bridge/restoredmark.ts
var state2 = scoped(() => ({ pending: 0, serial: 0, active: null }));
async function withRestoredCarrier(run2, request) {
  let serial = 0;
  let sent = false;
  let release2;
  const deadline = Date.now() + CFG.timeoutMs;
  while (state2.active) {
    const remaining = deadline - Date.now();
    if (remaining <= 0)
      throw new UpstreamError(
        "restored context carrier timed out",
        "network",
        null,
        UpstreamError.NOT_SENT
      );
    let timer;
    try {
      await Promise.race([
        state2.active,
        new Promise((_, reject) => {
          timer = setTimeout(
            () => reject(
              new UpstreamError(
                "restored context carrier timed out",
                "network",
                null,
                UpstreamError.NOT_SENT
              )
            ),
            remaining
          );
        })
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  if (state2.pending) {
    serial = state2.pending;
    state2.active = new Promise((resolve18) => {
      release2 = resolve18;
    });
  }
  try {
    const carrier = {
      carry() {
        sent = !!serial;
        return !!serial;
      },
      answer(message) {
        if (sent && request.id !== void 0 && message.id === request.id && (message.result !== void 0 || message.error !== void 0) && state2.pending === serial)
          state2.pending = 0;
      }
    };
    for (; ; ) {
      try {
        await run2(carrier);
        break;
      } catch (e) {
        if (!(serial && !sent && e instanceof DownError && e.outcome === UpstreamError.NOT_SENT))
          throw e;
        const remaining = deadline - Date.now();
        if (remaining <= e.waitMs) throw e;
        await new Promise((resolve18) => setTimeout(resolve18, Math.max(1, e.waitMs)));
      }
    }
  } finally {
    if (serial) {
      state2.active = null;
      release2?.();
    }
  }
}

// js/bridge/giveway.ts
var Unsent = class extends Error {
  answer;
  constructor(answer2 = null) {
    super("the knock left the return gate unsent");
    this.answer = answer2;
  }
};

// js/bridge/returngate.ts
var envMs = (name, dflt) => {
  const v = Number(process.env[envName(name)]);
  return Number.isFinite(v) && v > 0 ? v : dflt;
};
var STEP_MS = envMs("BRIDGE_RETURN_STEP_MS", 1e3);
var CAP_MS = envMs("BRIDGE_RETURN_CAP_MS", 6e4);
var AT_ONCE = 2;
var FIXED = ((v) => v && Number(v) >= 0 && Number(v) < 1 ? Number(v) : null)(
  process.env[envName("BRIDGE_RETURN_DRAW")]
);
var draw = () => FIXED ?? Math.random();
var drawnLater = (g2) => Math.min(CAP_MS, STEP_MS * g2.waiting) * (FIXED ?? 0.5);
async function probeOutcome(g2) {
  for (let p = g2.probe; p; p = g2.probe) {
    const down = await p;
    if (down instanceof DownError) throw down;
  }
}
var gates = /* @__PURE__ */ new Map();
var gateOf = (server3) => {
  let g2 = gates.get(server3);
  if (!g2) {
    g2 = { probe: null, vacant: false, waiting: 0, returns: 0, out: 0, turns: [] };
    gates.set(server3, g2);
  }
  return g2;
};
async function turn(g2) {
  if (g2.out < AT_ONCE && !g2.turns.length) return void g2.out++;
  await new Promise((r) => g2.turns.push(r));
}
async function slot(g2) {
  const end = stayAt(() => 0);
  try {
    await turn(g2);
  } finally {
    end();
  }
}
function done(g2) {
  const next = g2.turns.shift();
  if (next)
    next();
  else g2.out--;
}
async function knocked(g2, knock) {
  try {
    return await knock();
  } finally {
    done(g2);
  }
}
async function asProbe(g2, knock) {
  log("return gate: this session is the machine's probe");
  g2.vacant = false;
  const run2 = slot(g2).then(() => knocked(g2, knock));
  const over = (e) => {
    g2.probe = null;
    g2.vacant = e instanceof Unsent;
    return e instanceof DownError ? e : null;
  };
  const outcome2 = g2.probe = run2.then(() => over(null), over);
  try {
    return await run2;
  } finally {
    await outcome2;
  }
}
async function throughGate(server3, knock, kind2 = "return") {
  const g2 = gateOf(server3);
  if (kind2 === "tail") {
    const end = stayAt(() => 0);
    try {
      while (g2.probe) await probeOutcome(g2);
      if (g2.vacant) return await asProbe(g2, knock);
      await turn(g2);
    } finally {
      end();
    }
    return knocked(g2, knock);
  }
  if (kind2 === "open" && !g2.probe && !g2.vacant && g2.waiting === 0 && g2.out < AT_ONCE) {
    g2.out++;
    return knocked(g2, knock);
  }
  const first = kind2 === "return" && !g2.probe && g2.returns === 0;
  if (kind2 === "return") g2.returns++;
  const came = Date.now();
  try {
    if (first) return await asProbe(g2, knock);
    g2.waiting++;
    let waits = true;
    try {
      const forProbe = stayAt(() => kind2 === "return" ? drawnLater(g2) : 0);
      try {
        while (g2.probe) await probeOutcome(g2);
      } finally {
        forProbe();
      }
      if (g2.vacant) {
        g2.waiting--;
        waits = false;
        return await asProbe(g2, knock);
      }
      if (kind2 === "return" || g2.waiting > AT_ONCE) {
        const window = Math.min(CAP_MS, STEP_MS * g2.waiting);
        const wait = Math.floor(draw() * window);
        log(
          `return gate: ${g2.waiting} waiting — this one goes in ${wait} ms (window ${window} ms)`
        );
        const until = Date.now() + wait;
        const delayed = stayAt(() => until - Date.now());
        try {
          await sleep3(wait);
        } finally {
          delayed();
        }
      }
      const from = Date.now();
      await slot(g2);
      const now2 = Date.now();
      log(`return gate: admitted after ${now2 - came} ms (waited for slot ${now2 - from} ms)`);
    } finally {
      if (waits) g2.waiting--;
    }
    return await knocked(g2, knock);
  } finally {
    if (kind2 === "return") g2.returns--;
  }
}

// js/bridge/seatsession.ts
var bound = /* @__PURE__ */ new Map();
var mainSeat = () => null;
var mainSeatIdBy = (read5) => {
  mainSeat = read5;
};
var boundHearers = [];
var onSeatBound = (hear) => {
  boundHearers.push(hear);
};
function seatBoundIn(session, seat2 = mainSeat()) {
  if (!session || !seat2) return;
  bound.set(seat2, session);
  for (const hear of boundHearers) hear(seat2);
}
function boundByHeaderSign(s) {
  s.standingSession = s.sessionId;
  seatBoundIn(s.sessionId);
  log(
    `standing bound by the handshake header (${s.standing?.name ?? "unnamed"}) — no register replay`
  );
}
function sessionEnded(session) {
  for (const [seat2, s] of bound) if (s === session) bound.delete(seat2);
}

// js/bridge/fields.ts
var isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
var is = {
  str: (v) => v === void 0 || typeof v === "string",
  num: (v) => v === void 0 || typeof v === "number" && Number.isFinite(v),
  bool: (v) => v === void 0 || typeof v === "boolean",
  strOrNull: (v) => v === void 0 || v === null || typeof v === "string"
};
var SEAT_KEYS = {
  seat_id: is.str,
  karta_seq: is.num,
  karta_name: is.str,
  standing: is.str,
  listening: is.bool,
  state: is.str,
  pending: is.num,
  inbound: is.strOrNull,
  locale: is.str,
  satellite_of: is.strOrNull,
  realm: is.str,
  doing: is.str,
  opened: is.bool,
  secretary: is.strOrNull
};
var structuredOf = (reply) => reply?.result?.structuredContent;
var incomplete = (sc) => isObj(sc) && (sc.incomplete === true || sc.dropped !== void 0 && sc.dropped !== 0);
var said = /* @__PURE__ */ new Set();
function fallback(what, sc) {
  const why = sc === void 0 ? "no field — the prose template" : incomplete(sc) ? "fields incomplete — the prose template" : "field off its form — the prose template";
  if (!said.has(`${what}|${why}`)) {
    said.add(`${what}|${why}`);
    log(`structuredContent ${what}: ${why}`);
  }
  return null;
}
var seat = (v) => isObj(v) && Object.entries(SEAT_KEYS).every(([k, ok]) => ok(v[k])) ? v : null;
function seats(sc, action) {
  const what = `${tool("channel")} ${action}`;
  if (!isObj(sc) || incomplete(sc) || sc.action !== action || !Array.isArray(sc.seats))
    return fallback(what, sc);
  const out2 = sc.seats.map(seat);
  return out2.every((s) => s) ? out2 : fallback(what, sc);
}
function seatField(sc, action) {
  const list = seats(sc, action);
  if (!list) return null;
  return list.length === 1 ? list[0] : fallback(`${tool("channel")} ${action}`, sc);
}

// js/bridge/secretary-seat.ts
var REGISTER_HELLO_GRACE_MS = 3e3;
var S6 = scoped(() => ({
  refused: false,
  screenedBySeat: /* @__PURE__ */ new Map()
}));
var seatKey = (p) => typeof p === "string" ? p : keyOf(String(p.realm ?? ""), normKarta(p.karta), String(p.name ?? ""));
function needsSecretarySync(place) {
  if (!place || CFG.satellite || S6.refused) return false;
  return hasSecretary() !== isServerScreened(place);
}
function noteServerSecretary(place, rawSecretary, fromHello = false) {
  const key3 = seatKey(place);
  if (typeof rawSecretary === "string" && rawSecretary.trim()) {
    S6.screenedBySeat.set(key3, {
      id: rawSecretary.trim(),
      ...fromHello ? {} : { registerAt: Date.now() }
    });
  } else if (rawSecretary === null) {
    const prev = S6.screenedBySeat.get(key3);
    if (fromHello && prev?.id && prev.registerAt !== void 0 && Date.now() - prev.registerAt <= REGISTER_HELLO_GRACE_MS) {
      S6.screenedBySeat.set(key3, { id: prev.id });
      return;
    }
    S6.screenedBySeat.set(key3, { id: null });
  }
}
function isServerScreened(place) {
  if (place) return Boolean(S6.screenedBySeat.get(seatKey(place))?.id);
  for (const entry of S6.screenedBySeat.values()) {
    if (entry.id) return true;
  }
  return false;
}

// js/bridge/windowfetch.ts
async function throughWindow(send2) {
  const gate = admit();
  if (gate.refused) throw new DownError(null, UpstreamError.NOT_SENT, false, gate.waitMs);
  let res;
  try {
    res = await send2();
  } catch (e) {
    if (!NEVER_LEFT.has(errorCode(e) ?? "")) {
      gate.knock.release();
      throw e;
    }
    const why = `upstream unreachable: ${errorMessage(e)}`;
    throw new DownError(why, UpstreamError.NOT_SENT, true, failed(gate.knock, 0));
  }
  if (DOWN_HTTP.has(res.status)) {
    const body = await res.text().catch(() => "");
    const pause3 = retryAfterMs(res.headers.get("retry-after"), body);
    throw downHttp(gate.knock, res.status, body.slice(0, 300), pause3);
  }
  answered(gate.knock);
  return res;
}

// js/bridge/sessionclose.ts
var CLOSE_MS = Number(process.env[envName("BRIDGE_SESSION_CLOSE_MS")]) || 3e3;
var flying = scoped(() => /* @__PURE__ */ new Set());
var kept2 = /* @__PURE__ */ new Map();
var keyOf2 = (c) => `${c.server}
${c.s.id}`;
var note = (line) => {
  log(line);
  grantLog(line);
};
function noteOpened(id) {
  note(`opened upstream session ${id}`);
}
function closeSession(s, why) {
  sessionEnded(s.id);
  const p = gated({ s, why, server: CFG.serverUrl, scope: currentScope() });
  flying.add(p);
  void p.finally(() => flying.delete(p));
  return p;
}
var gated = (c) => runIn(c.scope, () => {
  if (CFG.serverUrl !== c.server)
    return Promise.resolve(unsent(c.s.id, "its session's scope is gone"));
  return throughGate(c.server, () => send(c), "open").catch(
    (e) => e instanceof DownError ? keep2(c) : note(`closing upstream session ${c.s.id}: ${errorMessage(e)}`)
  );
});
function keep2(c) {
  if (!kept2.size) process.once("exit", leftUnsent);
  kept2.set(keyOf2(c), c);
  note(`closing upstream session ${c.s.id} (${c.why}): kept — the server is down for the machine`);
}
var unsent = (id, why) => note(`closing upstream session ${id}: not sent (${why}) — the server ends it by its own term`);
function leftUnsent() {
  for (const c of kept2.values()) unsent(c.s.id, "the process ended");
}
onAnswered(() => {
  const server3 = CFG.serverUrl;
  const mine = [...kept2.values()].filter((c) => c.server === server3);
  if (!mine.length || loadDown()) return;
  for (const c of mine) kept2.delete(keyOf2(c));
  if (!kept2.size) process.removeListener("exit", leftUnsent);
  for (const c of mine) void gated(c);
});
async function send(c) {
  const { s, why } = c;
  if (loadDown()) return keep2(c);
  const headers2 = { "mcp-session-id": s.id };
  if (s.token) headers2.authorization = `Bearer ${s.token}`;
  if (s.protocolVersion) headers2["mcp-protocol-version"] = s.protocolVersion;
  let outcome2;
  try {
    const res = await throughWindow(
      () => namedFetch(c.server, {
        method: "DELETE",
        headers: headers2,
        signal: AbortSignal.timeout(CLOSE_MS)
      })
    );
    res.body?.cancel?.().catch(() => {
    });
    outcome2 = `HTTP ${res.status}`;
  } catch (e) {
    if (e instanceof DownError) return keep2(c);
    const timedOut = e?.name === "TimeoutError";
    outcome2 = timedOut ? `no answer within ${CLOSE_MS}ms` : errorMessage(e);
  }
  note(`closing upstream session ${s.id} (${why}): ${outcome2}`);
}

// js/bridge/statusheard.ts
var S7 = scoped(() => ({ told: /* @__PURE__ */ new Set(), later: [] }));
var MAX = 8;
var str4 = (v) => typeof v === "string" ? v.trim() : "";
function hearLater(text5) {
  S7.later = [...S7.later, text5];
}
function toldTrim(doing) {
  const told2 = S7.told;
  told2.add(doing);
  for (const d of told2) if (told2.size > MAX) told2.delete(d);
}
function heardStatus(f) {
  const W9 = words(STATUS_POST);
  const doing = str4(f.doing);
  const message = str4(f.message) || str4(f.reason);
  let text5;
  if (f.type === "status_trimmed") {
    if (doing && S7.told.delete(doing)) return;
    const max = typeof f.max === "number" && f.max > 0 ? f.max : null;
    text5 = W9.serverTrimmed(doing, max, message);
  } else text5 = W9.serverRejected(str4(f.code), message);
  S7.later = [...S7.later.filter((t) => t !== text5), text5].slice(-MAX);
}

// js/bridge/tls-refusals.ts
var TLS_REFUSALS = /* @__PURE__ */ new Set([
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "UNABLE_TO_GET_ISSUER_CERT",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
  "CERT_HAS_EXPIRED",
  "CERT_NOT_YET_VALID",
  "CERT_UNTRUSTED",
  "CERT_REVOKED",
  "ERR_TLS_CERT_ALTNAME_INVALID"
]);

// js/shared/toolreads.ts
var READ_TOOLS2 = new Set(["look", "orient", "search", "semantic_search"].map(tool));
var READ_ACTIONS = {
  [tool("case")]: /* @__PURE__ */ new Set(["read", "history", "mine", "at"]),
  [tool("channel")]: /* @__PURE__ */ new Set(["list", "sessions", "history"]),
  [tool("realm")]: /* @__PURE__ */ new Set(["list"]),
  [tool("org")]: /* @__PURE__ */ new Set(["list", "get", "realms", "list_members", "list_grants"]),
  [tool("me")]: /* @__PURE__ */ new Set(["whoami", "orgs", "kartas", "usage", "readiness"]),
  [tool("history")]: /* @__PURE__ */ new Set(["realm", "node", "delta"]),
  [tool("admin")]: /* @__PURE__ */ new Set([
    "list_members",
    "access",
    "search_users",
    "list_webhooks",
    "user_webhooks",
    "version"
  ])
};
var declaresAction = (schema) => {
  const props = schema?.properties;
  return !!props && typeof props === "object" && Object.hasOwn(props, "action");
};
var readsOnly = (name, args, asks) => {
  const action = String(args.action ?? "");
  return READ_TOOLS2.has(name) || asks && action === "?" || !!READ_ACTIONS[name]?.has(action);
};

// js/bridge/toolsync.ts
var LIST_CHANGED = "notifications/tools/list_changed";
var T4 = scoped(() => ({
  served: null,
  // each harness session has its own list
  told: false,
  // list_changed said, and the harness has not reread yet
  inFlight: 0,
  // the harness's tools/list in flight (any page)
  listing: /* @__PURE__ */ new WeakSet(),
  // the harness's tools/list (first page) in flight
  heldBack: /* @__PURE__ */ new WeakSet(),
  // …in whose answer the server said list_changed
  live: /* @__PURE__ */ new WeakSet(),
  // …answered to the harness with the server's live list
  actions: /* @__PURE__ */ new Set(),
  // known schemas in this session, never a process-wide help list
  schemas: /* @__PURE__ */ new Map()
  // upstream tool schemas before narrowing
}));
var isListChanged = (m) => m?.method === LIST_CHANGED && (m.id === void 0 || m.id === null);
function tell2(emit2, why, again = false) {
  if (T4.told && !again) return;
  T4.told = true;
  log(`${why} — telling the harness (tools/list_changed)`);
  emit2({ jsonrpc: "2.0", method: LIST_CHANGED });
}
function heardListChanged(sent, emit2) {
  T4.actions.clear();
  if (T4.listing.has(sent)) return void T4.heldBack.add(sent);
  tell2(emit2, `the server said its tool list changed (answering ${sent?.method})`);
}

// js/shared/satname.ts
var NAME_MAX = 48;
var SUB_RE = /\.sub-([1-9]\d*)$/;
var satelliteName = (base, n2) => base.slice(0, NAME_MAX - `.sub-${n2}`.length).replace(/[-._]+$/, "") + `.sub-${n2}`;
function isSatelliteOf(base, name) {
  const m = SUB_RE.exec(name);
  return !!m && satelliteName(base, Number(m[1])) === name;
}

// js/bridge/names.ts
var normName = (n2) => typeof n2 === "string" ? n2.trim() : "";

// js/bridge/unnamed.ts
var SEAT_MOVES = /* @__PURE__ */ new Set(["connect", "mint", "register"]);
var HUMAN = /* @__PURE__ */ new Set(["me", "realm-owner"]);
function unnamedSeatRefusal(msg) {
  if (msg?.method !== "tools/call" || msg.params?.name !== tool("channel")) return null;
  const a = msg.params.arguments ?? {};
  const action = String(a.action);
  if (!SEAT_MOVES.has(action) || normName(a.name)) return null;
  if (envOf(envName("BRIDGE_OWNER_ROLE"))?.trim() === "1" && HUMAN.has(normKarta(a.karta)))
    return null;
  return {
    jsonrpc: "2.0",
    id: msg.id,
    result: { isError: true, content: [{ type: "text", text: words(UNNAMED).refused(action) }] }
  };
}

// js/bridge/transport.ts
var state3 = scoped(() => ({
  sessionId: null,
  confirmedSession: null,
  // survives a failed reopen
  protocolVersion: null,
  initParams: null,
  // params of the harness's initialize, for transparent replay
  reinitCounter: 0,
  // The standing this session registered, and the session it was confirmed in.
  // Why the bridge owns re-registration, what was observed to go wrong, and the
  // falsifier that closes it: graph @nks/nks-dev, nodes #3919 (the breakdown),
  // #3454 (the falsifier), #3800 (the header form the surface binds with).
  // The server correlates a writer BY THE MCP SESSION ID (its holder's word):
  // a new session is a different writer, and the surface's own self-repair has
  // nothing to repeat there, because its memory is keyed by that same id and is
  // collected with it. Sessions die silently in three ways — idle past the
  // threshold, eviction by the session ceiling, transport close — and the
  // bridge is the ONLY party that sees the change and still remembers the name
  // the agent derived for itself. So re-registering is the bridge's duty, and
  // it hangs on the change of id, never on a timer.
  standing: null,
  // {realm, karta, name} of the last register that succeeded
  // Places in OTHER graphs on the same channel (#5838): register on the channel
  // in another graph adds a place, and a write is signed by the place of its
  // own graph. `standing` stays the place the socket was taken for; these ride
  // it and are replayed with it after every session turnover.
  places: [],
  standingSession: null,
  // the session id that registration is known to hold in
  // The bearer last associated with the session; refresh alone does not end it.
  sessionToken: null,
  // The last session id the server answered 404 for: it is gone there, closing it is moot (#9174).
  goneSession: null,
  // The session that came back through the machine's return gate: its further returns are its tail (#11413).
  returned: null
}));
function noteSessionChange(oldId, newId) {
  if (oldId && oldId !== newId)
    hearLater(words(SESSION_CHANGE).changed(oldId.slice(-8), newId?.slice(-8) ?? "?"));
}
async function throughReturn(knock, opens = false) {
  const back = !opens && !!state3.sessionId && state3.returned === state3.sessionId;
  const got = await throughGate(CFG.serverUrl, knock, back ? "tail" : "return");
  state3.returned = state3.sessionId === state3.goneSession ? null : state3.sessionId;
  return got;
}
function letGo(why) {
  const id = state3.sessionId;
  state3.sessionId = null;
  state3.sessionToken = null;
  state3.returned = null;
  if (!id || id === state3.goneSession) return Promise.resolve();
  return closeSession({ id, token: bearer(), protocolVersion: state3.protocolVersion }, why);
}
function standingHeader() {
  const s = state3.standing;
  if (!s?.realm || s.karta == null || !s.name) return null;
  const h = `${s.realm} ${s.karta} ${s.name}`;
  if (!/^[\x21-\x7e]+ [\x21-\x7e]+ [\x21-\x7e]+$/.test(h)) return null;
  return h;
}
async function* sseEvents(body) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  while (true) {
    const { done: done2, value } = await reader.read();
    if (done2) break;
    buf += decoder.decode(value, { stream: true });
    let m;
    while ((m = /\r?\n\r?\n/.exec(buf)) !== null) {
      const raw = buf.slice(0, m.index);
      buf = buf.slice(m.index + m[0].length);
      const data = raw.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).replace(/^ /, "")).join("\n");
      if (data) yield data;
    }
  }
}
var bearer = () => CFG.pat ?? loadStore2().tokens?.access_token ?? null;
var seatLeft2 = () => false;
var seatLeftJudgedBy = (judge) => {
  seatLeft2 = judge;
};
var NO_CARRIER = { carry: () => false, answer: () => {
} };
var post2 = async (msg, heard, internal = false, requestHeaders, signal2) => {
  if (msg.method !== "initialize" && !unnamedSeatRefusal(msg)) await awaitPreinitialize();
  return withCapabilities(
    msg,
    heard,
    (m, h, caps) => internal ? postOnceInner(m, h, caps, NO_CARRIER, requestHeaders, signal2) : postOnce(m, h, caps, requestHeaders, signal2)
  );
};
async function postOnce(msg, heard, caps, requestHeaders, signal2) {
  await withRestoredCarrier(
    (carrier) => postOnceInner(msg, heard, caps, carrier, requestHeaders, signal2),
    msg
  );
}
async function postOnceInner(msg, heard, caps, carrier, requestHeaders, signal2) {
  let answered3 = false;
  let boundByHeader = null;
  let answerSession = null;
  const noteBinding = (answer2) => {
    if (!boundByHeader || !boundByHandshake(answer2)) return;
    if (standingHeader() !== boundByHeader || state3.places.length > 0) return;
    if (seatLeft2() || needsSecretarySync(state3.standing)) return;
    if (!answerSession || state3.sessionId !== answerSession) return;
    boundByHeaderSign(state3);
  };
  const onMessage = (m) => {
    carrier.answer(m);
    if (msg.method && msg.id !== void 0 && m.id === msg.id) answered3 = true;
    if (answerSession && answerSession === state3.sessionId && msg.id !== void 0 && m.id === msg.id && (msg.method !== "initialize" || !!m.result && !m.error)) {
      noteSessionChange(state3.confirmedSession, answerSession);
      state3.confirmedSession = answerSession;
    }
    if (boundByHeader && msg.id !== void 0 && m.id === msg.id) noteBinding(m);
    if (isListChanged(m)) heardListChanged(msg, emit);
    else heard(m);
  };
  const requireAnswer = () => {
    if (msg.method && msg.id !== void 0 && !answered3)
      throw new UpstreamError(
        "upstream ended the response without an answer",
        "network",
        null,
        UpstreamError.UNKNOWN,
        true
      );
  };
  const unnamed = unnamedSeatRefusal(msg);
  if (unnamed) return void onMessage(unnamed);
  const headers2 = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    ...requestHeaders
  };
  const locale = SERVER_LOCALE[lang()];
  if (locale) headers2["accept-language"] = locale;
  const token = bearer();
  if (token) headers2.authorization = `Bearer ${token}`;
  else if (loginPublished())
    throw new UpstreamError("unauthorized (login pending)", "auth", null, UpstreamError.NOT_SENT);
  const gate = admit();
  if (gate.refused) throw new DownError(null, UpstreamError.NOT_SENT, false, gate.waitMs);
  const isInit = msg?.method === "initialize";
  if (isInit && state3.sessionId) {
    log(`initialize under a held session id (${state3.sessionId}) — sent without it`);
    void letGo("the harness re-initialized");
  }
  const sentSession = state3.sessionId;
  if (sentSession) headers2["mcp-session-id"] = sentSession;
  if (state3.protocolVersion) headers2["mcp-protocol-version"] = state3.protocolVersion;
  boundByHeader = isInit ? standingHeader() : null;
  if (boundByHeader) headers2["x-nks-standing"] = boundByHeader;
  if (caps) headers2[CAPABILITIES_HEADER] = caps;
  const sent = isInit ? { ...msg, params: withHintsAsked(withFieldsAsked(msg.params)) } : msg;
  const reqTimeoutMs = requestTimeoutMs(msg);
  const send2 = () => {
    guardOracleDispatch(msg.id);
    return namedFetch(CFG.serverUrl, {
      method: "POST",
      headers: carrier.carry() ? { ...headers2, "x-context-restored": "1" } : headers2,
      body: JSON.stringify(sent),
      signal: signal2 ? AbortSignal.any([signal2, AbortSignal.timeout(reqTimeoutMs)]) : AbortSignal.timeout(reqTimeoutMs)
    });
  };
  let res;
  try {
    res = await send2().catch((e) => {
      if (!closedUnder(e) || !repeatable(msg)) throw e;
      log(
        `upstream connection closed under ${msg?.method} before the answer — sending it once more`
      );
      return send2();
    });
  } catch (e) {
    if (e instanceof OracleCancelled || signal2?.aborted) {
      gate.knock.release();
      throw e;
    }
    const err = e;
    const timedOut = err.name === "TimeoutError";
    const code2 = errorCode(e);
    const message = errorMessage(e);
    const tls = TLS_REFUSALS.has(code2 ?? "");
    const reason2 = timedOut ? `no answer within ${reqTimeoutMs}ms` : (code2 && !message.includes(code2) ? `${message} (${code2})` : message) + (tls ? " — the server's certificate is not trusted on this machine (a corporate TLS inspection?); give the bridge the organisation's CA in NODE_EXTRA_CA_CERTS" : "");
    const neverLeft = !timedOut && (tls || NEVER_LEFT.has(code2 ?? ""));
    const outcome2 = neverLeft ? UpstreamError.NOT_SENT : UpstreamError.UNKNOWN;
    const again = !timedOut && !tls;
    const down = neverLeft && !tls;
    if (!down) {
      gate.knock.release();
      throw new UpstreamError(`upstream unreachable: ${reason2}`, "network", null, outcome2, again);
    }
    throw new DownError(`upstream unreachable: ${reason2}`, outcome2, again, failed(gate.knock, 0));
  }
  noteServerDate(res);
  if (DOWN_HTTP.has(res.status)) {
    const body = await res.text().catch(() => "");
    const pause3 = retryAfterMs(res.headers.get("retry-after"), body);
    throw downHttp(gate.knock, res.status, body.slice(0, 300), pause3);
  }
  answered(gate.knock);
  if (res.status === 401) {
    const challenge = res.headers.get("www-authenticate") || "";
    const body = await res.text().catch(() => "");
    if (sentSession && /credential_mismatch/i.test(`${challenge} ${body}`))
      throw new UpstreamError(
        "session credential mismatch",
        "session",
        null,
        UpstreamError.NOT_SENT
      );
    throw new UpstreamError(challenge || "unauthorized", "auth", token, UpstreamError.NOT_SENT);
  }
  if (res.status === 404 && sentSession) {
    res.body?.cancel?.();
    state3.goneSession = sentSession;
    if (state3.returned === sentSession) state3.returned = null;
    throw new UpstreamError("session expired upstream", "session", null, UpstreamError.NOT_SENT);
  }
  const sid = res.headers.get("mcp-session-id");
  if (sid && (isInit || sentSession === state3.sessionId)) {
    if (sid !== state3.sessionId && !isInit) {
      log(
        `upstream replaced the session mid-call (${state3.sessionId} -> ${sid}) — this call may have gone unattributed`
      );
    }
    if (sid !== state3.sessionId) {
      noteOpened(sid);
    }
    state3.sessionId = sid;
    state3.sessionToken = token;
  }
  answerSession = sid ?? sentSession ?? state3.sessionId;
  if (res.status === 202 || res.status === 204) {
    requireAnswer();
    return;
  }
  if (!res.ok) {
    const text6 = (await res.text().catch(() => "")).slice(0, 300);
    throw new UpstreamError(
      `upstream HTTP ${res.status}: ${text6}`,
      "http",
      null,
      res.status < 500 ? UpstreamError.NOT_SENT : UpstreamError.UNKNOWN
    );
  }
  const ctype = res.headers.get("content-type") || "";
  if (ctype.includes("text/event-stream")) {
    try {
      for await (const data of res.body ? sseEvents(res.body) : []) {
        try {
          onMessage(JSON.parse(data));
        } catch {
          debug(`unparseable SSE data: ${data.slice(0, 120)}`);
        }
      }
    } catch (e) {
      throw new UpstreamError(
        `upstream stream broke mid-response: ${errorMessage(e)}`,
        "network",
        null,
        UpstreamError.UNKNOWN,
        true
      );
    }
    requireAnswer();
    return;
  }
  const text5 = await res.text();
  if (text5.trim()) {
    try {
      onMessage(JSON.parse(text5));
    } catch {
      throw new UpstreamError(`upstream sent unparseable JSON: ${text5.slice(0, 200)}`, "http");
    }
  }
  requireAnswer();
}
var reinit = scoped(() => ({ inFlight: null }));
var reinitHooks = [];
async function reinitialize() {
  if (reinit.inFlight) return reinit.inFlight;
  reinit.inFlight = (async () => {
    try {
      if (!state3.initParams) throw new UpstreamError("session lost before initialize", "session");
      log("upstream session lost — re-initializing transparently");
      void letGo("re-initialize");
      const id = `${ID_PREFIX}bridge-reinit-${++state3.reinitCounter}`;
      let result = null;
      await throughReturn(
        () => post2({ jsonrpc: "2.0", id, method: "initialize", params: state3.initParams }, (m) => {
          if (m.id === id) result = m;
        }),
        true
      );
      const got = result;
      if (!got || got.error) {
        throw new UpstreamError(
          `re-initialize refused: ${JSON.stringify(got?.error ?? null)}`,
          "session"
        );
      }
      if (got.result?.protocolVersion) state3.protocolVersion = got.result.protocolVersion;
      if (got.result) saveServerCache({ init: got.result });
      await post2({ jsonrpc: "2.0", method: "notifications/initialized" }, () => {
      });
      log(`session re-established (${state3.sessionId || "no session id"})`);
      for (const hook2 of reinitHooks) void hook2();
    } finally {
      reinit.inFlight = null;
    }
  })();
  return reinit.inFlight;
}

// js/bridge/client.ts
var clientInfo = () => state3.initParams?.clientInfo;
function harnessName() {
  const info = clientInfo();
  return typeof info?.name === "string" ? info.name : "";
}
var notifiedClient = () => NOTIFIED_CLIENTS.has(harnessName());

// js/bridge/claimseat.ts
var key = (a) => keyOf(canonRealm(a.realm), normKarta(a.karta), String(a.name ?? ""));
var S8 = scoped(() => ({
  identities: /* @__PURE__ */ new Map(),
  receipts: /* @__PURE__ */ new Map(),
  /** The seats behind the receipts, as asked. */
  claimed: /* @__PURE__ */ new Map()
}));
function noteClaimSeat(a, structured) {
  const seat2 = seatField(structured, "connect");
  if (!seat2) return;
  S8.identities.set(key(a), {
    ...seat2.seat_id ? { seat_id: seat2.seat_id } : {},
    ...seat2.standing ? { standing: seat2.standing } : {},
    name: String(a.name ?? "")
  });
}
function claimIdentity(a) {
  const known = S8.identities.get(key(a));
  if (known?.seat_id || known?.standing) return known;
  const id = holdsStanding(canonRealm(a.realm), normKarta(a.karta), String(a.name ?? "")) ? standingIdIn(canonRealm(a.realm)) : null;
  return id ? { seat_id: id, name: String(a.name ?? "") } : {};
}
var noteClaimReceipt = (a, receipt2) => {
  S8.receipts.set(key(a), receipt2);
  S8.claimed.set(key(a), a);
};
var claimReceipt = (a) => S8.receipts.get(key(a));
var launchSeatHeld = () => !!state3.sessionId && state3.standingSession === state3.sessionId && [...S8.claimed.values()].some(
  (a) => holdsStanding(canonRealm(a.realm), normKarta(a.karta), String(a.name ?? ""))
);

// js/bridge/spawned-for.ts
var S9 = scoped(() => ({
  target: null,
  pair: void 0,
  refused: null
}));
var refuseClaim = (text5) => {
  S9.refused = text5;
};
var targetOf = (a) => `${canonRealm(a.realm)}#${String(a.karta).replace(/^#/, "")}`;
function matchLiveBbRun(a) {
  if (CFG.satellite) return void 0;
  const thr = bbThread();
  const cwd = typeof a.cwd === "string" && a.cwd ? a.cwd : sessionCwd();
  if (!thr && !cwd) return void 0;
  let runs;
  try {
    runs = readRuns(CFG.authDir);
  } catch {
    return void 0;
  }
  const candidates = Object.values(runs).filter(
    (r2) => r2.bb !== void 0 && LIVE.includes(r2.state) && (thr && r2.bb.thread === thr || cwd && sameTreePath(cwd, r2.worktree))
  );
  if (candidates.length !== 1) return void 0;
  const r = candidates[0];
  if (a.realm !== void 0 && a.realm !== null && String(a.realm).trim() !== "") {
    const cr = canonRealm(a.realm);
    if (cr === "mind" && r.realm !== "mind") return void 0;
    if (cr.startsWith("@") && cr !== r.realm) return void 0;
    if (!cr.startsWith("@") && !/^r\d+$/i.test(cr) && !sameRealm2(a.realm, r.realm) && cr !== r.realm.split("/")[1])
      return void 0;
  }
  return r;
}
function bbLaunchBasis(a) {
  const r = matchLiveBbRun(a);
  if (!r) return void 0;
  const askKarta = a.karta != null ? Number(String(a.karta).replace(/^#/, "")) : NaN;
  if (Number.isFinite(askKarta) && askKarta !== r.karta) return void 0;
  return { invite: r.pair ?? r.invite, room: r.room };
}
function launchBasis(a) {
  const target = targetOf(a);
  const raw = a.spawned_for;
  const explicit = raw === void 0 || raw === null || isEmptySpawnPlaceholder(raw) ? void 0 : parseSpawn(raw);
  const env = CFG.satellite ? void 0 : envOf(SPAWNED_FOR_ENV);
  const inherited = S9.target === null || S9.target === target;
  const bbPair = inherited && env === void 0 ? bbLaunchBasis(a) : void 0;
  const pair = mergeSpawn(
    explicit,
    inherited && env !== void 0 ? spawnJson(env) : bbPair,
    S9.target === target ? S9.pair : void 0
  );
  return pair;
}
function launchPairOf(a) {
  try {
    return launchBasis(a);
  } catch {
    return void 0;
  }
}
function rememberBasis(a, pair) {
  if (pair && S9.target === null) {
    S9.target = targetOf(a);
    S9.pair = pair;
  }
}
var hasRememberedSpawn = () => Boolean(S9.pair);

// js/bridge/orchestra-launch.ts
function isOrchestraLaunch(key3) {
  if (CFG.satellite) return false;
  return Boolean(envOf(SPAWNED_FOR_ENV)?.trim()) || hasRememberedSpawn() || launchSeatHeld() || Boolean(key3 && readHoldRecord(key3, true)?.spawned_for);
}

// js/bridge/bbwake.ts
var attached = /* @__PURE__ */ new WeakMap();
function attachBbWake(door) {
  if (attached.has(door)) return;
  const thread = bbThread();
  const bin = bbCli();
  if (!thread || !bin || !bbWakePossible(door.key, bin)) return;
  const wake2 = new BbWake(door, queueFor(thread, bin), (w) => {
    if (attached.get(w.door) === w) attached.delete(w.door);
  });
  attached.set(door, wake2);
  wake2.arm();
}
function bbWakePossible(key3, bin = bbCli()) {
  return !!bin && !!bbThread() && !notifiedClient() && !(key3 && isOrchestraLaunch(key3));
}
function detachBbWake(door) {
  attached.get(door)?.stop(false);
}
function bbHandover(doors3) {
  const thread = bbThread();
  const queue = thread ? queues.get(thread) : void 0;
  const gated2 = heldIds();
  const debt = doors3.filter((door) => attached.has(door) && !isCut(door.key)).map((door) => ({
    door,
    frames: door.unmarkedMessages(gated2),
    pending: queue?.pending(door.key)
  }));
  return async (put) => {
    for (const { door, frames, pending: pending3 } of debt) {
      if (pending3) await pending3;
      for (const entry of frames) {
        if (!door.marks(frameId(entry))) put(entry.raw);
      }
    }
  };
}
var bbWakeHeld = (door) => !!door && attached.has(door);

// js/bridge/askdisk.ts
import { appendFileSync as appendFileSync3, readFileSync as readFileSync28, renameSync as renameSync12, unlinkSync as unlinkSync12, writeFileSync as writeFileSync21 } from "node:fs";
var asksPathOf = (seenPath) => seenPath.replace(/\.seen$/, "") + ".asks";
var kept3 = () => Number(process.env[envName("BRIDGE_ASKS_KEPT")]) || 2048;
var DECIDED = /^(hit|closes):/;
var loaded = /* @__PURE__ */ new Map();
function note2(m, k) {
  const at4 = k.indexOf("=");
  if (at4 > 0) m.index.set(k.slice(0, at4), k.slice(at4 + 1));
}
function load(path2) {
  const m = { set: /* @__PURE__ */ new Set(), index: /* @__PURE__ */ new Map(), room: 0 };
  try {
    for (const k of readFileSync28(path2, "utf8").split("\n").filter(Boolean)) {
      m.set.add(k);
      note2(m, k);
    }
  } catch {
  }
  return m;
}
function trim(path2, m) {
  const drop2 = (k) => {
    m.set.delete(k);
    const at4 = k.indexOf("=");
    if (at4 > 0) m.index.delete(k.slice(0, at4));
  };
  const decided = [...m.set].filter((k) => DECIDED.test(k));
  const closed = [...m.set].filter((k) => k.startsWith("off:"));
  const max = kept3();
  if (decided.length <= max && closed.length <= max) return;
  for (const k of decided.slice(0, Math.max(0, decided.length - max))) drop2(k);
  for (const k of closed.slice(0, Math.max(0, closed.length - max))) {
    drop2(k);
    drop2(k.slice(4));
  }
  const tmp = `${path2}.${process.pid}.tmp`;
  try {
    writeFileSync21(tmp, [...m.set].map((k) => `${k}
`).join(""));
    renameSync12(tmp, path2);
  } catch {
    try {
      unlinkSync12(tmp);
    } catch {
    }
  }
}
function diskAsks(seenPath) {
  const path2 = asksPathOf(seenPath);
  let m = loaded.get(path2);
  if (!m) loaded.set(path2, m = load(path2));
  const mem = m;
  return {
    has: (k) => mem.set.has(k),
    add: (k) => {
      if (mem.set.has(k)) return;
      mem.set.add(k);
      note2(mem, k);
      try {
        appendFileSync3(path2, `${k}
`);
      } catch {
      }
      if (++mem.room > kept3() / 4) {
        mem.room = 0;
        trim(path2, mem);
      }
    },
    keys: () => mem.set,
    get: (k) => mem.index.get(k)
  };
}

// js/bridge/addressmark.ts
var markOf = (frame) => `word:${wordKeyOf(frame)}`;
function markAddressed(frame, seenPath, seen2) {
  const rk = roomKind(frame);
  if (rk?.kind === "said" && rk.aside && frame.body_pending === true) {
    noteSeen(seenPath, asideKeyOf(frame), seen2);
  } else if (rk?.kind === "said" && rk.phase === "pending") {
    if (addressedToMine(frame)) noteSeen(seenPath, markOf(frame), seen2);
  } else if (rk?.kind === "body" && !rk.aside) {
    if (seen2.has(asideKeyOf(frame))) frame.addressed = false;
    else if (seen2.has(markOf(frame)) || addressedToMine(frame)) frame.addressed = true;
  } else if (rk && (ASK_KINDS.has(rk.kind) || rk.kind === "progress")) {
    const id = typeof frame.id === "string" ? frame.id : "";
    const hit = `hit:${id}`;
    const store = diskAsks(seenPath);
    const n2 = id && store.get?.(`closes:${id}`) || closesMine(store, frame);
    if (store.has(hit) || n2 && rk.kind === "progress") {
      frame.addressed = true;
      if (id) store.add(hit);
    } else if (n2 && !namedMine(frame, rk.kind)) {
      Object.assign(frame, { addressed: false, closes_mine: n2 });
      if (id) store.add(`closes:${id}=${n2}`);
    }
    noteAsk(store, frame);
    frame.asks_decided = true;
  }
}

// js/bridge/board.ts
var FORM = BOARD_FORM;

// js/shared/mindslice.ts
var C2 = scoped(() => ({
  entries: /* @__PURE__ */ new WeakMap(),
  listing: null,
  realms: /* @__PURE__ */ new Map()
}));
function rememberListedRealms(text5) {
  const shorts = [];
  const slugs = /* @__PURE__ */ new Map();
  for (const [, canon4, short3] of text5.matchAll(
    /^\s{4}(@[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\s{2}(r\d+)\s{2}/gm
  )) {
    shorts.push([short3, canon4]);
    const slug2 = canon4.replace(/^@[^/]+\//, "");
    slugs.set(slug2, [.../* @__PURE__ */ new Set([...slugs.get(slug2) ?? [], canon4])]);
  }
  if (!shorts.length) return;
  C2.realms.clear();
  for (const [short3, canon4] of shorts) C2.realms.set(short3, canon4);
  for (const [slug2, cs] of slugs) if (cs.length === 1) C2.realms.set(slug2, cs[0]);
}
function resolveMindListedRealm(r) {
  const t = r.trim();
  if (!t || t.startsWith("@")) return t;
  return C2.realms.get(t) ?? t;
}
function rememberMindRealmList(text5, structured) {
  rememberListedRealms(text5);
  C2.listing = { text: text5, structured, at: Date.now() };
}
function sliceIn(text5) {
  let best = -1;
  for (const lang2 of LANGS) {
    const mark = AGENT_RECORDS[lang2].mark();
    if (text5.startsWith(mark)) return text5;
    const at4 = text5.indexOf(`
${mark}`);
    if (at4 >= 0 && (best < 0 || at4 < best)) best = at4;
  }
  return best >= 0 ? text5.slice(best + 1) : null;
}

// js/bridge/channelnamed.ts
var named2 = /* @__PURE__ */ new Map();
function noteChannelSession(secret, session) {
  if (session) named2.set(secret, session);
  else named2.delete(secret);
}

// js/bridge/places.ts
var extras = scoped(() => /* @__PURE__ */ new Map());
var keyOfPlace = (s) => keyOf(s.realm, s.karta, s.name ?? "");
var extraPlaces = () => [...extras.values()];
var extraIn = (realm) => extraPlaces().find((p) => sameRealm2(p.standing.realm, realm));
function extraOf(realm, karta, name) {
  const p = extraIn(realm);
  return p && String(p.standing.karta) === normKarta(karta) && (p.standing.name ?? "") === normName(name) ? p : void 0;
}
function rememberPlace(s) {
  state3.places = state3.places.filter((p) => !sameRealm2(p.realm, s.realm));
  state3.places.push(s);
}
function writeRecord(p, ch, status) {
  const s = p.standing;
  writeHoldRecord(p.door.key, {
    realm: s.realm,
    karta: s.karta,
    name: s.name ?? "",
    url: ch.url,
    statusUrl: ch.statusUrl,
    status: status ?? readHoldRecord(p.door.key)?.status,
    cwd: ch.cwd ?? readHoldRecord(p.door.key)?.cwd,
    client: harnessName(),
    key: p.door.key
  });
}
function deriveAddress(p, primaryAddress) {
  if (!primaryAddress || !p.standing.name) return;
  const handle = primaryAddress.match(/^(.*):/)?.[1];
  if (!handle && primaryAddress.startsWith("@")) return;
  p.door.address = handle ? `${handle}:${p.standing.name}` : p.standing.name;
  p.door.addressDerived = true;
}
function addExtra(s, ch, hooks, primaryAddress = null) {
  const key3 = keyOfPlace(s);
  const have = extras.get(key3);
  if (have) return key3;
  for (const p of extraPlaces())
    if (sameRealm2(p.standing.realm, s.realm))
      dropExtra(p.door.key, words(PLACES).anotherSeat(), true);
  const door = new Door(key3, hooks);
  const place = { standing: s, door };
  deriveAddress(place, primaryAddress);
  door.open();
  attachBbWake(door);
  extras.set(key3, place);
  writeRecord(place, ch);
  standingLog(`held ${key3} beside the channel`);
  const seat2 = { realm: s.realm, karta: String(s.karta), name: s.name ?? "" };
  for (const k of [key3, ...formerKeysOf(key3)]) besideWord({ kind: "beside", key: k, place: seat2 });
  return key3;
}
var besideWord = (data) => emit({
  jsonrpc: "2.0",
  method: "notifications/message",
  params: { level: "info", logger: LOGGERS.channel, data }
});
function repointExtras(ch) {
  for (const p of extraPlaces()) writeRecord(p, ch);
}
function dropExtra(key3, reason2, forget3, as, ended3 = false) {
  const p = extras.get(key3);
  if (!p) return;
  extras.delete(key3);
  seatLeft(p.door.address);
  const former = formerKeysOf(key3);
  const handover = !forget3 && !as ? handoverReason() : null;
  if (handover) {
    p.door.broadcast({ kind: "handover", key: key3, text: handover });
    detachBbWake(p.door);
    p.door.handedOver = true;
    p.door.close();
    return standingLog(`handed over ${key3} beside the channel: ${handover}`);
  }
  if (as === "own") {
    if (ended3) p.door.dropBatches();
    else p.door.flushBatches();
    p.door.broadcast({ kind: "released", key: key3, text: reason2, own: true, ...ended3 && { ended: ended3 } });
  } else if (as === "beside")
    p.door.broadcast({ kind: "released", key: key3, text: reason2, beside: true });
  detachBbWake(p.door);
  p.door.close();
  if (forget3) {
    dropHoldRecord(key3);
    state3.places = state3.places.filter((s) => keyOfPlace(s) !== key3);
  }
  standingLog(`released ${key3}: ${reason2}${forget3 ? " (record dropped)" : ""}`);
  if (!handoverReason())
    for (const k of [key3, ...former]) besideWord({ kind: "beside-gone", key: k, text: reason2 });
}
function dropAllExtras(reason2, forget3, own = false, ended3 = false) {
  for (const k of [...extras.keys()])
    dropExtra(k, reason2, forget3, own || ended3 ? "own" : void 0, ended3);
  if (forget3) state3.places = [];
}
var nameOfAddress = (a) => typeof a === "string" ? a.replace(/^.*:/, "") : "";
var all = (primary) => [...primary ? [primary] : [], ...extraPlaces()];
var unresolved = (realm) => !canonRealm(realm).startsWith("@");
function learnFromHello(hello, primary) {
  const listed = Array.isArray(hello?.standings) ? hello.standings : [];
  for (const p of all(primary)) {
    const same2 = listed.filter(
      (e2) => nameOfAddress(e2.standing) === (p.standing.name ?? "") && (e2.karta_seq == null || String(e2.karta_seq) === String(p.standing.karta))
    );
    const mine = same2.filter((e2) => sameRealm2(e2.realm, p.standing.realm));
    const e = mine.length === 1 ? mine[0] : unresolved(p.standing.realm) && same2.length === 1 ? same2[0] : null;
    if (!e) continue;
    if (e.realm && unresolved(p.standing.realm)) learnRealm(p.standing.realm, e.realm);
    if (typeof e.standing_id === "string" && e.standing_id) p.door.standingId = e.standing_id;
    if (typeof e.standing === "string" && e.standing) {
      p.door.address = e.standing;
      p.door.addressDerived = false;
    }
    noteServerSecretary(p.standing, typeof e.secretary === "string" ? e.secretary : null, true);
  }
  for (const p of all(primary)) seatHeld(p.door.address);
}
function fitsOf(frame, places) {
  const id = typeof frame.to_standing_id === "string" ? frame.to_standing_id : "";
  const byId = id ? places.find((p) => p.door.standingId === id) : void 0;
  if (byId) return [byId];
  const to = nameOfAddress(frame.to_standing);
  if (!id && !to && frame.realm == null && frame.karta_seq == null) return null;
  const fits = places.filter(
    (p) => (frame.realm == null || sameRealm2(frame.realm, p.standing.realm)) && (!to || to === (p.standing.name ?? "")) && (frame.karta_seq == null || String(frame.karta_seq) === String(p.standing.karta))
  );
  if (fits.length === 1 && id && !fits[0].door.standingId) fits[0].door.standingId = id;
  return fits;
}
function strayOf(frame, primary) {
  if (frame?.type !== "message" || fitsOf(frame, all(primary))?.length !== 0) return null;
  const back = state3.places.find((s) => frame.realm != null && sameRealm2(s.realm, frame.realm));
  return back ? keyOfPlace(back) : `${String(frame.to_standing ?? "—")}, ${words(PLACES).graph()} ${String(frame.realm ?? "—")}`;
}
function routeFrame(frame, primary) {
  const to = typeof frame?.to_standing_id === "string" ? frame.to_standing_id : "";
  if (to && to !== primary.door.standingId && endedSince(to, 0)) {
    standingLog(`frame ${String(frame?.id ?? "?")} for ended seat ${to} not given`);
    return { door: null };
  }
  if (!frame || !extras.size) return { door: primary.door };
  const fits = fitsOf(frame, all(primary));
  if (!fits) return { door: primary.door };
  if (fits.length === 1) return { door: fits[0].door };
  const id = typeof frame.to_standing_id === "string" ? frame.to_standing_id : "";
  return {
    door: primary.door,
    note: words(PLACES).unmatched(
      String(frame.id ?? "?"),
      id || "—",
      frame.to_standing ?? "—",
      frame.realm ?? "—",
      fits.length > 0,
      primary.door.key
    )
  };
}

// js/bridge/refusal.ts
function refusalOf(reply) {
  const r = reply?.result?._meta?.[serverProtocol.refusal];
  if (!isObj(r) || !is.str(r.rule) || !is.num(r.status)) return null;
  return {
    ...typeof r.rule === "string" ? { rule: r.rule } : {},
    ...typeof r.status === "number" ? { status: r.status } : {},
    ...isObj(r.data) ? { data: r.data } : {}
  };
}
var SEAT_GONE_RULES = /* @__PURE__ */ new Set([
  "standing_already_ended",
  "standing_not_found",
  "standing_not_held"
]);
var seatAlreadyOff = (r) => !!r && (!!r.rule && SEAT_GONE_RULES.has(r.rule) || r.status === 410 || r.status === 404 && !r.rule);

// js/bridge/caseexit.ts
var LEAVE_CAP_MS = Number(process.env[envName("CASE_LEAVE_MS")]) || 1500;
var joined = scoped(() => /* @__PURE__ */ new Map());

// js/bridge/muxmarks.ts
var MARKS_MAX = 64;
function createMarks(subOf) {
  const marks = /* @__PURE__ */ new Map();
  const seats2 = /* @__PURE__ */ new Map();
  const subKey = (channel2, sub) => `${channel2}
${sub ?? ""}`;
  const ofChannel = (m, channel2, has) => [...m].filter(([k, v]) => k.startsWith(`${channel2}
`) && has(k, v));
  return {
    sent(e, key3) {
      const { pulse: _p, person_said_at: mark, person_tracked: _t, ...row } = e;
      const was = seats2.get(key3);
      if (!mark) {
        if (was && typeof e.status === "string") delete was.row.status;
        if (was && e.usage) delete was.row.usage;
        return;
      }
      const sub = subKey(e.channel_id, subOf(e.channel_id));
      const list = [...marks.get(sub) ?? [], { mark, seat: key3 }].slice(-MARKS_MAX);
      marks.set(sub, list);
      seats2.set(key3, { row: { ...was?.row, ...row }, subs: /* @__PURE__ */ new Set([...was?.subs ?? [], sub]) });
    },
    refused(channel2, sub, seat2) {
      const named3 = sub === void 0 ? null : subKey(channel2, sub);
      const known = !!named3 && marks.has(named3);
      const hit = ofChannel(marks, channel2, (k) => !known || k === named3);
      const ours = (s) => seat2 === void 0 || s === seat2;
      const back = [];
      for (const [k, list] of hit) {
        back.push(...list.filter((x) => ours(x.seat)).map((x) => x.mark));
        marks.set(
          k,
          list.filter((x) => !ours(x.seat))
        );
      }
      const subs = new Set(hit.map(([k]) => k));
      const went = ofChannel(
        seats2,
        channel2,
        (k, s) => ours(k) && [...s.subs].some((x) => subs.has(x))
      );
      for (const [k] of went) seats2.delete(k);
      return { marks: back, rows: went.map(([k, s]) => [k, s.row]) };
    },
    drop(channel2) {
      for (const [k] of ofChannel(marks, channel2, () => true)) marks.delete(k);
      for (const [k] of ofChannel(seats2, channel2, () => true)) seats2.delete(k);
    }
  };
}

// js/bridge/muxtick.ts
var GAP_MS = Number(process.env[envName("PULSE_GAP_MS")]) || 3e4;
function createTicker(send2, subOf = () => null) {
  const waiting2 = /* @__PURE__ */ new Map();
  const losts = /* @__PURE__ */ new Map();
  const receipts2 = /* @__PURE__ */ new Map();
  const marked3 = createMarks(subOf);
  let lastAt = 0;
  let timer = null;
  const keyOf5 = (e) => `${e.channel_id}
${e.standing_id ?? ""}`;
  function schedule() {
    if (timer || !waiting2.size) return;
    timer = setTimeout(tact, Math.min(GAP_MS, Math.max(0, lastAt + GAP_MS - Date.now())));
    timer.unref?.();
  }
  function tact() {
    timer = null;
    if (!waiting2.size) return;
    const entries2 = [...waiting2.values()];
    lastAt = Date.now();
    if (send2({ type: "tick", entries: entries2 })) confirm(entries2);
    schedule();
  }
  const ofChannel = (channel2) => [...waiting2].filter(([, e]) => e.channel_id === channel2);
  const forget3 = (k) => void (waiting2.delete(k), losts.delete(k), receipts2.delete(k));
  function confirm(entries2) {
    const at4 = Date.now();
    for (const e of entries2) marked3.sent(e, keyOf5(e));
    for (const e of entries2) {
      const k = keyOf5(e);
      const receipt2 = receipts2.get(k);
      forget3(k);
      try {
        receipt2?.(at4);
      } catch {
      }
    }
  }
  const take = (channel2) => ofChannel(channel2).map(([k, e]) => {
    const lost = losts.get(k);
    forget3(k);
    return [e, lost];
  });
  return {
    put(e, lost, pulseSent) {
      const k = keyOf5(e);
      waiting2.set(k, { ...waiting2.get(k), ...e });
      if (lost) losts.set(k, lost);
      if (e.pulse) {
        receipts2.delete(k);
        if (pulseSent) receipts2.set(k, pulseSent);
      }
      schedule();
    },
    flushChannel(channel2) {
      const mine = ofChannel(channel2);
      if (!mine.length) return;
      const entries2 = mine.map(([, e]) => e);
      if (send2({ type: "tick", entries: entries2 })) confirm(entries2);
    },
    drop(channel2) {
      take(channel2);
      marked3.drop(channel2);
    },
    take,
    markRefused(channel2, sub, standing3) {
      const seat2 = standing3 === void 0 ? void 0 : keyOf5({ channel_id: channel2, standing_id: standing3 });
      const { marks, rows } = marked3.refused(channel2, sub, seat2);
      for (const [key3, row] of rows)
        if (typeof row.status === "string" || row.usage)
          waiting2.set(key3, { ...row, ...waiting2.get(key3) });
      schedule();
      return marks;
    }
  };
}

// js/bridge/personmark.ts
var M = scoped(() => ({
  /** Marks the server took per seat, newest last (a refusal arriving later withdraws one). */
  accepted: /* @__PURE__ */ new Map(),
  /** Marks queued for the tact, not on the wire yet: memory only, never written as accepted. */
  handed: /* @__PURE__ */ new Map(),
  refused: /* @__PURE__ */ new Set()
}));
var seatKey2 = (p) => typeof p === "string" ? p : keyOf(String(p.realm ?? ""), normKarta(p.karta), String(p.name ?? ""));
function takenOf(key3) {
  let v = M.accepted.get(key3);
  if (!v) {
    const rec7 = readHoldRecord(key3, true);
    M.accepted.set(key3, v = rec7?.person_said_accepted ? [rec7.person_said_accepted] : []);
    if (rec7?.person_said_refused) M.refused.add(rec7.person_said_refused);
  }
  return v;
}
var acceptedOf = (key3) => takenOf(key3).at(-1) ?? "";
function keep3(key3, said3) {
  const rec7 = readHoldRecord(key3, true);
  if (rec7) writeHoldRecord(key3, { ...rec7, ...said3 }, false, rec7.at);
}
var T5 = scoped(() => ({ handed: /* @__PURE__ */ new Set(), taken: /* @__PURE__ */ new Set(), refused: false }));
var trackedTaken = (key3) => T5.taken.has(key3) || !!readHoldRecord(key3, true)?.person_tracked;
function noteTrackedTaken(key3) {
  T5.handed.delete(key3);
  if (trackedTaken(key3)) return;
  T5.taken.add(key3);
  keep3(key3, { person_tracked: true });
}
var barOf = (key3) => {
  const taken = acceptedOf(key3);
  return taken > (/* @__PURE__ */ new Date()).toISOString() ? "" : taken;
};
function noteMarkAccepted(p, mark) {
  const key3 = seatKey2(p);
  if (typeof mark !== "string" || !mark || mark <= barOf(key3)) return;
  const taken = takenOf(key3);
  if (taken.includes(mark)) return;
  taken.push(mark);
  if (taken.length > 8) taken.shift();
  keep3(key3, { person_said_accepted: mark });
}
function noteMarkSent(mark) {
  for (const [key3, m] of [...M.handed]) {
    if (m !== mark) continue;
    M.handed.delete(key3);
    noteMarkAccepted(key3, mark);
    if (T5.handed.has(key3)) noteTrackedTaken(key3);
  }
}
function withdraw(key3, mark) {
  for (const [k, m] of [...M.handed]) if (m === mark) M.handed.delete(k);
  const taken = takenOf(key3);
  const at4 = taken.indexOf(mark);
  if (at4 >= 0) taken.splice(at4, 1);
  return acceptedOf(key3);
}
function noteMarksPending(marks, why, key3 = H.currentKey) {
  if (!key3 || !marks.length) return;
  let accepted = acceptedOf(key3);
  for (const mark of marks) accepted = withdraw(key3, mark);
  keep3(key3, { person_said_accepted: accepted });
  log(`person_said_at: a tick line refused (${why}) — ${marks.length} mark(s) pending again`);
}
var namesMark = (...said3) => said3.some((x) => typeof x === "string" && x.includes("person_said_at"));
var notStored = (...said3) => said3.some((x) => typeof x === "string" && x.includes("not_stored"));

// js/bridge/muxsub.ts
var SEEN_MAX = 1e3;
var EVERY = /* @__PURE__ */ Symbol("every seat");
var kindOf2 = (e) => "status" in e.fields ? "status" : "usage" in e.fields ? "usage" : "person_said_at";
function holdEarly(s, e) {
  const covered = (x) => kindOf2(x) === kindOf2(e) && (typeof e.scope !== "string" || x.scope === e.scope);
  s.early = s.early.filter((x) => !covered(x)).concat(e);
}
function seatsFor(s, scope) {
  if (typeof scope === "string") return [scope];
  if (scope === EVERY && s.standings.length) return s.standings;
  if (s.standings.length === 1) return s.standings;
  return s.seats <= 1 && !s.standings.length ? [null] : [];
}
var entryOf4 = (channel2, id, fields) => ({
  channel_id: channel2,
  ...id ? { standing_id: id } : {},
  ...fields
});
function newSub(secret, o) {
  return {
    secret,
    scope: currentScope().id,
    heard: bindScope(heardStatus),
    markSent: bindScope(noteMarkSent),
    markPending: bindScope((marks, why) => noteMarksPending(marks, why)),
    sessionId: bindScope(sessionOfBridge),
    harness: bindScope(channelSession),
    o,
    ref: null,
    channel: null,
    sub: null,
    live: false,
    closed: false,
    standings: [],
    seats: 0,
    resubscribed: false,
    helloAt: 0,
    handing: null,
    fallback: null,
    heardAt: 0,
    tries: 0,
    retry: null,
    seen: /* @__PURE__ */ new Set(),
    early: []
  };
}
function firstSeen(s, id) {
  if (s.seen.has(id)) return false;
  s.seen.add(id);
  if (s.seen.size > SEEN_MAX) s.seen.delete(s.seen.values().next().value);
  return true;
}
function deliver(s, f) {
  s.heardAt = Date.now();
  const id = typeof f.id === "string" ? f.id : "";
  if (!id || firstSeen(s, id)) {
    const seat2 = asSeatFrame(f);
    if (s.handing) s.handing.onFrame(seat2.raw);
    else s.o.onFrame(seat2.raw, seat2.frame);
  }
  return typeof f.seq === "number";
}
function earlyLines(s, channel2) {
  return s.early.splice(0).flatMap(
    ({ scope, fields, lost }) => seatsFor(s, scope).map((id) => [entryOf4(channel2, id, fields), lost])
  );
}
function asSeatFrame(f) {
  const { channel_id: _c, sub: _s, seq: _q, ref: _r, ...rest } = f;
  if (f.type === "life_check") Object.assign(rest, { ref: f.ref });
  return { raw: JSON.stringify(rest), frame: rest };
}

// js/bridge/muxends.ts
var DEAD_SECRET = /* @__PURE__ */ new Set(["secret_invalid", "secret_dead"]);
var REVOKED = 4004;
var EXPIRED = 4002;
function refusedBy(e, s, code2) {
  if (s.closed) return e.end(s);
  if (DEAD_SECRET.has(code2)) return e.end(s, () => s.o.onDeadToken(4002));
  if (code2 === "limit_subscriptions") return e.toSocket(s);
  log(`dispatcher: subscription refused (${code2}) — again later`);
  e.again(s);
}
function closedBy(e, s, code2, reason2) {
  if (s.closed) return e.end(s);
  if (s.handing) return e.end(s, () => s.handing?.onGone(code2));
  if (code2 === 4e3) return e.end(s, () => (s.o.onEvicted ?? s.o.onDeadToken)(code2));
  if (code2 === REVOKED) return e.end(s, () => s.o.onStopped(code2, reason2));
  if (code2 === EXPIRED) {
    log(`dispatcher: ${s.channel} expired — subscribed again`);
    return e.again(s);
  }
  log(`dispatcher: ${s.channel} closed with ${code2} (${reason2}) — a server defect`);
  if (code2 === 1e3) {
    const lived = s.helloAt > 0 && Date.now() - s.helloAt >= GAP_MS;
    if (s.resubscribed && !lived) return e.end(s, () => s.o.onDeadToken(code2));
    Object.assign(s, { resubscribed: true, helloAt: 0 });
  }
  e.again(s);
}

// js/bridge/muxframe.ts
function routeFrame2(raw, r) {
  let f = null;
  try {
    f = JSON.parse(raw);
  } catch {
  }
  if (!f || typeof f !== "object") return log("dispatcher: a frame that is not JSON — dropped");
  const ref = typeof f.ref === "string" ? f.ref : "";
  if (ref && (f.type === "hello" || f.type === "error")) {
    const asked = r.byRef.get(ref);
    r.byRef.delete(ref);
    if (!asked) return log(`dispatcher: ${f.type} for an unknown ref ${ref}`);
    return f.type === "hello" ? r.hello(asked, f) : r.refused(asked, String(f.code ?? ""));
  }
  const channel2 = typeof f.channel_id === "string" ? f.channel_id : "";
  if (!channel2) return log(`dispatcher: a ${String(f.type)} frame without a channel — dropped`);
  if (f.type === "error") {
    log(`dispatcher: ${channel2} refused a frame: ${String(f.code)}`);
    return r.rowRefused(channel2, f);
  }
  const s = r.byChannel.get(channel2);
  if (f.type === "status_trimmed" || f.type === "status_rejected") {
    log(`dispatcher: ${channel2} ${f.type}: ${String(f.code ?? f.reason ?? "")}`);
    return s && !s.closed ? s.heard(f) : void 0;
  }
  if (f.type === "channel_closed")
    return s ? r.closed(s, Number(f.code), String(f.reason ?? "")) : void 0;
  if ((!s || s.closed) && f.type === "life_check") return r.life(channel2, f);
  if (!s || s.closed) return log(`dispatcher: a frame of ${channel2} held by no session`);
  r.frame(s, f, channel2);
}

// js/bridge/muxprobe.ts
import * as diagnostics2 from "node:diagnostics_channel";
var HEADERS = "undici:request:headers";
var watched = /* @__PURE__ */ new Set();
var answered2 = /* @__PURE__ */ new Map();
var listening = false;
function listen() {
  if (listening) return;
  listening = true;
  diagnostics2.subscribe?.(HEADERS, (m) => {
    const r = m;
    const at4 = `${String(r?.request?.origin ?? "")}${String(r?.request?.path ?? "")}`;
    if (watched.has(at4)) answered2.set(at4, Number(r?.response?.statusCode));
  });
}
function watchAnswer(wsUrl) {
  const at4 = wsUrl.replace(/^ws/, "http");
  listen();
  answered2.delete(at4);
  watched.add(at4);
  return () => {
    watched.delete(at4);
    const status = answered2.get(at4);
    answered2.delete(at4);
    return status;
  };
}
async function askAnswer(wsUrl) {
  try {
    const r = await namedFetch(wsUrl.replace(/^ws/, "http"), { signal: AbortSignal.timeout(5e3) });
    void r.body?.cancel().catch(() => {
    });
    return r.status;
  } catch {
    return void 0;
  }
}
async function verdictOf(wsUrl, e) {
  if (e.status === 404 || e.status === 405)
    return { none: true, why: `the upgrade answered ${e.status}` };
  const plain = e.status === void 0 && !e.timedOut ? await askAnswer(wsUrl) : void 0;
  if (plain === 404) return { none: true, why: "the plain GET answered 404" };
  const seen2 = [e.timedOut ? "timeout" : `refused (${e.code})`, e.status, plain && `GET ${plain}`];
  return { none: false, why: `not reached (${seen2.filter(Boolean).join(", ")})` };
}
function pauseOf(n2) {
  const step = FLAP_PAUSES_MS[Math.min(n2, FLAP_PAUSES_MS.length - 1)] ?? 6e4;
  return Math.round(step * (0.8 + 0.2 * Math.random()));
}

// js/bridge/muxattempt.ts
var CONNECT_MS = 1e4;
function attempt(url, h) {
  const answer2 = watchAnswer(url);
  const sock = namedSocket(url);
  let over = false;
  let opened2 = false;
  let timedOut = false;
  const end = (code2) => {
    if (over) return;
    over = true;
    clearTimeout(limit);
    const status = answer2();
    try {
      sock.close();
    } catch {
    }
    h.onEnd({ code: code2, status, timedOut, opened: opened2 });
  };
  const limit = setTimeout(() => (timedOut = true, end(1006)), CONNECT_MS);
  sock.addEventListener("open", () => {
    clearTimeout(limit);
    if (over) return;
    opened2 = true;
    answer2();
    h.onOpen();
  });
  sock.addEventListener("ping", () => !over && h.onPing());
  sock.addEventListener("message", (e) => {
    if (!over) h.onMessage(typeof e.data === "string" ? e.data : "");
  });
  sock.addEventListener("error", () => setTimeout(() => end(1006), 500));
  sock.addEventListener("close", (e) => end(e.code));
  return { sock, end };
}

// js/bridge/muxlife.ts
import * as diagnostics3 from "node:diagnostics_channel";
function watchSilence(current, hung) {
  let lastLife = 0;
  let pingMs = 0;
  let seesPings = false;
  let lastTick = 0;
  let timer = null;
  const ping = () => {
    lastLife = Date.now();
    seesPings = true;
  };
  diagnostics3.subscribe?.(PING_CHANNEL, (m) => {
    const from = m?.websocket;
    const ws = current();
    if (ws && (from === void 0 || from === ws)) ping();
  });
  const stop = () => {
    if (timer) clearInterval(timer);
    timer = null;
  };
  return {
    life: () => void (lastLife = Date.now()),
    ping,
    arm(ms) {
      if (!(ms > 0) || timer && ms === pingMs) return;
      stop();
      pingMs = ms;
      const every = Math.max(pingMs, 250);
      lastTick = Date.now();
      timer = setInterval(() => {
        const now2 = Date.now();
        if (now2 - lastTick > 2 * every + 1e3) lastLife = now2;
        lastTick = now2;
        if (!current() || !seesPings) return;
        const silent = now2 - lastLife;
        if (silent <= Math.max(SILENT_INTERVALS * pingMs + 1e3, SILENT_FLOOR_MS)) return;
        stop();
        hung(Math.round(silent / 1e3), pingMs / 1e3);
      }, every);
      timer.unref?.();
    },
    stop
  };
}

// js/bridge/muxlink.ts
var IDLE_MS = 1e3;
function createLink(url, h) {
  let mode = "probing";
  let now2 = null;
  let open = false;
  let asking = false;
  let tries = 0;
  let retry = null;
  let idler = null;
  const silence = watchSilence(
    () => open ? now2?.sock ?? null : null,
    (silentS, pingS) => {
      h.onHung(words(CHANNEL).hung(silentS, pingS));
      now2?.end(1006);
    }
  );
  const later2 = () => {
    if (!h.wanted() || retry) return;
    retry = setTimeout(() => {
      retry = null;
      connect2();
    }, pauseOf(tries++));
  };
  function ended3(a, e) {
    if (now2 !== a) return;
    now2 = null;
    silence.stop();
    if (e.opened) {
      open = false;
      h.onDrop(e.code);
      return later2();
    }
    asking = true;
    void verdictOf(url, e).then((v) => {
      asking = false;
      if (v.none) return fallBack(v.why);
      log(`dispatcher ${url}: ${v.why}`);
      later2();
    });
  }
  function fallBack(why) {
    mode = "fallback";
    log(`dispatcher ${url}: ${why} — a socket per seat until the daemon restarts`);
    h.onFallback(why);
  }
  function connect2() {
    if (idler) clearTimeout(idler);
    idler = null;
    if (mode === "fallback" || now2 || retry || asking) return;
    try {
      const a = attempt(url, {
        onOpen: () => {
          if (now2 !== a) return a.end(1e3);
          [open, mode] = [true, "mux"];
          silence.life();
          h.onOpen();
        },
        onPing: () => silence.ping(),
        onMessage: (raw) => {
          if (now2 !== a) return;
          silence.life();
          h.onMessage(raw);
        },
        onEnd: (e) => ended3(a, e)
      });
      now2 = a;
    } catch (e) {
      fallBack(`not opened: ${e.message}`);
    }
  }
  function shut() {
    idler = null;
    if (h.wanted()) return;
    if (retry) clearTimeout(retry);
    retry = null;
    const [a, was] = [now2, open];
    [now2, open] = [null, false];
    silence.stop();
    a?.end(1e3);
    if (was) h.onDrop(1e3);
  }
  return {
    get open() {
      return open;
    },
    get mode() {
      return mode;
    },
    connect: connect2,
    send(frame) {
      try {
        return !!(open && now2) && (now2.sock.send(JSON.stringify(frame)), true);
      } catch {
        return false;
      }
    },
    proven(pingMs) {
      tries = 0;
      silence.arm(pingMs);
    },
    idle() {
      if (idler || h.wanted()) return;
      idler = setTimeout(shut, IDLE_MS);
      idler.unref?.();
    }
  };
}

// js/bridge/muxlifecheck.ts
var ended = /* @__PURE__ */ new Set();
var seatEnded = (id) => !!id && ended.has(id);
function lifeOfLetGo(link, channel2, f) {
  const ref = typeof f.ref === "string" ? f.ref : null;
  if (ref === null) return log(`dispatcher: a life_check of ${channel2} without a string ref`);
  const standing_id = typeof f.standing_id === "string" ? f.standing_id : "";
  const state4 = seatEnded(standing_id) ? "gone" : "unknown";
  link.send({ type: "life", channel_id: channel2, standing_id, ref, state: state4 });
  log(`dispatcher: life_check ${ref} of ${channel2}: ${state4}`);
}

// js/bridge/muxtable.ts
function createTable() {
  const subs = /* @__PURE__ */ new Set();
  const active = () => [...subs].filter((s) => !s.closed && !s.fallback);
  return {
    subs,
    byRef: /* @__PURE__ */ new Map(),
    byChannel: /* @__PURE__ */ new Map(),
    onSockets: /* @__PURE__ */ new Set(),
    active,
    liveOf: (secret) => active().find((s) => s.live && s.secret === secret) ?? null,
    heldOf: (secret) => active().find((s) => s.secret === secret) ?? null,
    async settled(ms) {
      for (const until = Date.now() + ms; Date.now() < until; ) {
        if (![...subs].some((s) => s.closed)) return;
        await new Promise((r) => setTimeout(r, 20));
      }
    }
  };
}

// js/bridge/muxroute.ts
function createMux(url, onSocket) {
  const table2 = createTable();
  const { subs, byRef, byChannel, onSockets, active } = table2;
  let refs = 0;
  const asked = /* @__PURE__ */ new Map();
  const link = createLink(url, {
    wanted: () => active().length > 0,
    onOpen: () => active().forEach(subscribe4),
    onMessage: (raw) => routeFrame2(raw, routes),
    onDrop,
    onHung: (text5) => active().forEach((s) => (s.o.onHung ?? s.o.onNote)?.(text5)),
    onFallback: () => [...subs].forEach(toSocket)
  });
  const ticker = createTicker(
    (tick) => {
      if (!link.send(tick)) return false;
      for (const e of tick.entries)
        if (e.person_said_at) byChannel.get(e.channel_id)?.markSent(e.person_said_at);
      return true;
    },
    (channel2) => byChannel.get(channel2)?.sub ?? null
  );
  function subscribe4(s) {
    if (s.retry) clearTimeout(s.retry);
    s.retry = null;
    if (s.closed || s.fallback) return;
    if (!link.open) return link.connect();
    s.ref = `r${++refs}`;
    byRef.set(s.ref, s);
    const session = s.harness();
    asked.set(s.ref, session);
    link.send({
      type: "subscribe",
      secret: s.secret,
      ref: s.ref,
      ...session ? { session_id: session } : {}
    });
  }
  function toSocket(s) {
    subs.delete(s);
    if (s.handing) return end(s, () => s.handing?.onGone(0));
    onSockets.add(s.secret);
    if (s.closed) return;
    s.fallback = holdSocket(s.o);
    onSocket?.(s);
  }
  function end(s, word2) {
    Object.assign(s, { closed: true, live: false });
    subs.delete(s);
    if (s.channel && byChannel.get(s.channel) === s) byChannel.delete(s.channel);
    if (s.retry) clearTimeout(s.retry);
    if (s.channel) ticker.drop(s.channel);
    word2?.();
    s.handing = null;
    if (!active().length) link.idle();
  }
  function holdBack(s) {
    if (!s.channel) return;
    const url2 = statusUrl(s.o.url);
    for (const [
      { standing_id: id, status, usage, person_said_at, person_tracked },
      lost
    ] of ticker.take(s.channel)) {
      if (typeof status === "string") holdEarly(s, { url: url2, scope: id ?? null, fields: { status } });
      if (usage) holdEarly(s, { url: url2, scope: id ?? null, fields: { usage }, lost });
      const tracked = person_tracked ? { person_tracked } : {};
      if (person_said_at)
        holdEarly(s, { url: url2, scope: id ?? null, fields: { person_said_at, ...tracked }, lost });
    }
  }
  function again(s) {
    s.live = false;
    holdBack(s);
    s.o.onDropped?.();
    s.retry = setTimeout(() => subscribe4(s), pauseOf(s.tries++));
  }
  function onDrop() {
    byRef.clear();
    asked.clear();
    byChannel.clear();
    for (const s of [...subs]) {
      if (s.handing) end(s, () => s.handing?.onGone(1006));
      else if (s.closed) subs.delete(s);
      else {
        if (s.live) s.o.onDropped?.();
        Object.assign(s, { live: false, ref: null });
        holdBack(s);
      }
    }
  }
  function hello(s, f) {
    const channel2 = String(f.channel_id);
    const ref = typeof f.ref === "string" ? f.ref : s.ref;
    if (ref && asked.has(ref)) noteChannelSession(s.secret, asked.get(ref) ?? null);
    if (ref) asked.delete(ref);
    Object.assign(s, { channel: channel2, sub: String(f.sub), heardAt: Date.now() });
    byChannel.set(channel2, s);
    if (s.closed) return void link.send({ type: "unsubscribe", channel_id: channel2 });
    const named3 = f.standings ?? [];
    const standings = named3.map((x) => x.standing_id ?? "").filter(Boolean);
    Object.assign(s, { live: true, tries: 0, standings, seats: named3.length, helloAt: Date.now() });
    for (const [e, lost] of earlyLines(s, channel2)) ticker.put(e, lost);
    link.proven(Number(f.ping_interval_seconds) * 1e3);
    const seat2 = asSeatFrame(f);
    s.o.onFrame(seat2.raw, seat2.frame);
  }
  function frame(s, f, channel2) {
    if (deliver(s, f)) link.send({ type: "ack", channel_id: channel2, sub: f.sub, seq: f.seq });
  }
  const ends = { end, again, toSocket };
  const refused3 = (s, code2) => {
    if (s.ref) asked.delete(s.ref);
    refusedBy(ends, s, code2);
  };
  const closed = (s, code2, why) => closedBy(ends, s, code2, why);
  const life = (channel2, f) => lifeOfLetGo(link, channel2, f);
  function rowRefused(channel2, f) {
    if (!notStored(f.code, f.reason) && !namesMark(f.code, f.reason, f.message)) return;
    const sub = typeof f.sub === "string" ? f.sub : void 0;
    const seat2 = typeof f.standing_id === "string" && f.standing_id ? f.standing_id : void 0;
    const marks = ticker.markRefused(channel2, sub, seat2);
    byChannel.get(channel2)?.markPending(marks, String(f.code ?? ""));
  }
  const routes = { byRef, byChannel, hello, refused: refused3, closed, frame, life, rowRefused };
  function refuseTwice(s, held2) {
    const sid = held2.sessionId();
    const text5 = words(CHANNEL).twice(sid ? `${held2.scope} (${sid})` : held2.scope);
    log(`dispatcher: ${text5}`);
    Object.assign(s, { closed: true, live: false });
    queueMicrotask(() => {
      s.o.onNote?.(text5);
      (s.o.onEvicted ?? s.o.onDeadToken)(4e3);
    });
  }
  return {
    link,
    ticker,
    add(s) {
      onSockets.delete(s.secret);
      const held2 = active().find((x) => x.secret === s.secret && x.scope !== s.scope && !x.handing);
      if (held2) return refuseTwice(s, held2);
      subs.add(s);
      subscribe4(s);
    },
    release(s) {
      if (s.closed) return;
      s.closed = true;
      if (s.live && s.channel) {
        ticker.flushChannel(s.channel);
        link.send({ type: "unsubscribe", channel_id: s.channel });
      }
      if (!s.live && !(s.ref && byRef.has(s.ref))) end(s);
      else if (!active().length) link.idle();
    },
    liveOf: table2.liveOf,
    heldOf: table2.heldOf,
    settled: table2.settled,
    carries: (secret) => link.mode !== "fallback" && !onSockets.has(secret)
  };
}

// js/bridge/muxhold.ts
var muxes = /* @__PURE__ */ new Map();
var replay = null;
var onFellBack = (fn) => void (replay = fn);
function fell(s) {
  const held2 = s.early.splice(0);
  for (const e of held2)
    if (typeof e.fields.status === "string") void replay?.(e.url, e.fields.status, e.scope);
  for (const e of held2) e.lost?.();
}
function muxOf(url) {
  let m = muxes.get(url);
  if (!m) muxes.set(url, m = createMux(url, fell));
  return m;
}
function pulseFrom(m, s, text5, sent) {
  if (!s.live || !s.channel) return false;
  let f;
  try {
    f = JSON.parse(text5);
  } catch {
    return false;
  }
  if (f?.type === "life") return m.link.send({ ...f, channel_id: s.channel });
  if (f?.type !== "pulse") return false;
  const { type: _t, ...pulse } = f;
  m.ticker.put({ channel_id: s.channel, pulse }, void 0, sent);
  return true;
}
function holdChannel(o) {
  const secret = secretOf(o.url);
  const m = secret ? muxOf(muxUrlOf(o.url)) : null;
  if (!secret || !m || m.link.mode === "fallback") return holdSocket(o);
  const s = newSub(secret, o);
  m.add(s);
  return {
    close: (reason2) => s.fallback ? s.fallback.close(reason2) : m.release(s),
    handOff(onFrame, onGone) {
      if (s.fallback) return s.fallback.handOff(onFrame, onGone);
      if (s.live && !s.closed) return void (s.handing = { onFrame, onGone });
      m.release(s);
      onGone(0);
    },
    send: (text5, sent) => s.fallback ? s.fallback.send(text5, sent) : pulseFrom(m, s, text5, sent),
    get alive() {
      return s.fallback ? s.fallback.alive : !s.closed;
    },
    get heardAt() {
      return s.fallback ? s.fallback.heardAt : s.heardAt;
    }
  };
}
var at3 = (url) => {
  const secret = url ? secretOf(url) : null;
  const m = url && secret ? muxes.get(muxUrlOf(url)) : void 0;
  return m && secret ? { m, secret } : null;
};
function tickFor(url, scope, fields, lost) {
  const h = at3(url);
  const s = h?.m.heldOf(h.secret);
  if (!h || !s || !h.m.carries(h.secret)) return false;
  if (!s.live || !s.channel) return holdEarly(s, { url: url ?? "", scope, fields, lost }), true;
  const seats2 = seatsFor(s, scope);
  for (const id of seats2) h.m.ticker.put(entryOf4(s.channel, id, fields), lost);
  return seats2.length > 0;
}
var onDispatcher = (url) => {
  const h = at3(url);
  return !!h && h.m.carries(h.secret);
};
var liveOnDispatcher = (url) => {
  const h = at3(url);
  return !!h && h.m.carries(h.secret) && !!h.m.liveOf(h.secret);
};

// js/bridge/statusturn.ts
var tails = /* @__PURE__ */ new Map();
function inTurn(url, fn, open = false) {
  const prev = tails.get(url) ?? (open ? Promise.resolve() : null);
  if (!prev) return fn();
  const next = prev.then(fn, fn);
  const tail2 = next.catch(() => {
  });
  tails.set(url, tail2);
  void tail2.then(() => {
    if (tails.get(url) === tail2) tails.delete(url);
  });
  return next;
}
function inTurnWithin(url, ms, fn, late2) {
  const until = Date.now() + ms;
  let timer;
  const expired = new Promise((resolve18) => {
    timer = setTimeout(() => resolve18(late2()), ms);
    timer.unref?.();
  });
  return Promise.race([inTurn(url, () => fn(until)), expired]).finally(() => clearTimeout(timer));
}

// js/bridge/statuspost.ts
function cutOf2(sent, doing) {
  const head2 = doing.replace(/…$/, "").trimEnd();
  return sent.startsWith(head2) ? sent.slice(head2.length).trim() : "";
}
var trimOf = (sent, doing, message) => ({
  doing,
  message,
  cut: cutOf2(sent, doing)
});
var TRIMMED = "trimmed_to_limit";
var LIMIT2 = 64;
var obj5 = (v) => v && typeof v === "object" ? v : {};
function trimToWord(text5, max) {
  const chars = [...text5];
  const head2 = chars.slice(0, max - 1).join("");
  const cut = chars[max - 1] === " " ? head2.length : head2.lastIndexOf(" ");
  return (cut > 0 ? head2.slice(0, cut) : head2).trimEnd() + "…";
}
function acceptedIn(body, sent) {
  let parsed = {};
  try {
    parsed = obj5(JSON.parse(body));
  } catch {
  }
  const warnings = Array.isArray(parsed.warnings) ? parsed.warnings : [];
  const w = obj5(warnings.find((x) => obj5(x).code === TRIMMED));
  const told2 = typeof parsed.doing === "string" ? parsed.doing : null;
  if (!w.code) return told2 === null ? {} : { doing: told2 };
  const doing = told2 ?? trimToWord(sent, LIMIT2);
  const message = typeof w.message === "string" ? w.message.trim() : "";
  return { doing, trimmed: trimOf(sent, doing, message) };
}
function byTick(url, text5, scope) {
  if (!tickFor(url, scope, { status: text5 })) return null;
  if ([...text5].length <= LIMIT2) return { ok: true, body: "", doing: text5 };
  const doing = trimToWord(text5, LIMIT2);
  toldTrim(doing);
  return { ok: true, body: "", doing, trimmed: trimOf(text5, doing, "") };
}
async function publishStatusTo(url, text5, timeoutMs = 5e3, standingId = null) {
  const ticked = byTick(url, text5, standingId);
  if (ticked) return ticked;
  const w = words(STATUS_POST);
  if (onDispatcher(url))
    return { ok: false, body: liveOnDispatcher(url) ? w.seatUnnamed() : w.notSubscribed() };
  return inTurnWithin(
    url,
    timeoutMs,
    (until) => postStatus(url, text5, until, standingId),
    () => ({ ok: false, body: late() })
  );
}
var late = () => words(STATUS_POST).noAnswer(words(STATUS_POST).late());
async function postStatus(url, text5, until, standingId) {
  const left2 = until - Date.now();
  if (left2 <= 0) return { ok: false, body: late() };
  const signal2 = AbortSignal.timeout(left2);
  const post3 = () => namedFetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(
      typeof standingId === "string" ? { text: text5, standing_id: standingId } : { text: text5 }
    ),
    signal: signal2
  });
  let res;
  try {
    res = await post3().catch((e) => {
      if (!closedUnder(e) || signal2.aborted) throw e;
      return post3();
    });
  } catch (e) {
    return { ok: false, body: words(STATUS_POST).noAnswer(e.message) };
  }
  const body = (await res.text().catch(() => "")).trim();
  if (res.status === 404) return { ok: false, code: 404, body: words(STATUS_POST).gone(body) };
  if (!res.ok)
    return { ok: false, code: res.status, body: words(STATUS_POST).refused(res.status, body) };
  return { ok: true, body, ...acceptedIn(body, text5) };
}
onFellBack(
  (url, text5, standingId) => inTurn(url, () => postStatus(url, text5, Date.now() + 5e3, standingId), true).then((st) => {
    if (!st.ok) log(`busy line held for the dispatcher not posted: ${st.body}`);
  })
);

// js/bridge/deadseat.ts
var seatKeyOf = (s) => keyOf(s.realm, s.karta, s.name ?? "");
var recordAt = (key3) => readHoldRecord(key3, true)?.at ?? null;

// js/bridge/holdwords.ts
var holdWords = () => words(HOLD);
var deadWord = (code2) => holdWords().dead(deadTokenAdvice(code2));

// js/bridge/listen.ts
import { fileURLToPath as fileURLToPath3 } from "node:url";
function clientName() {
  const info = state3.initParams?.clientInfo;
  return typeof info?.name === "string" ? info.name : "";
}
function listenBlock(realm) {
  const key3 = heldKey(realm);
  if (!key3) return null;
  return words(LISTEN).block(listenLine(key3));
}
var doorOf = (key3) => doors().find((d) => d.key === key3);
function listenLine(key3) {
  const W9 = words(LISTEN);
  const self = fileURLToPath3(import.meta.url);
  const authArg = CFG.authDir === defaultAuthDir() ? "" : ` --auth-dir "${CFG.authDir}"`;
  const where = `${authArg} --lang ${lang()}`;
  const client = clientName();
  const monitor = W9.monitor(self, key3, where);
  const exit = W9.exit(self, key3, where);
  const codex = W9.codex(self, key3, where);
  const agy = W9.agy(self, key3, where);
  if (NOTIFIED_CLIENTS.has(client)) return W9.self(client === PI_CLIENT);
  if (isOrchestraLaunch(key3)) return W9.orchestra();
  if (bbWakeHeld(doorOf(key3))) return W9.bbWake();
  if (bbThread()) return W9.bbPlugin(key3);
  if (client === "claude-code") return W9.claude(monitor, exit);
  if (isCodexClient(client)) return W9.codexLine(codex, exit);
  if (/antigravity|\bagy\b/i.test(client)) return W9.agyLine(agy);
  return W9.any(monitor, exit, codex, agy);
}

// js/bridge/away.ts
var A = scoped(() => ({ away: false }));

// js/bridge/dshparkhand.ts
var handed = /* @__PURE__ */ new Map();
onSeatBound((seat2) => handed.delete(seat2));

// js/bridge/orderjournal.ts
var KEEP_MS3 = 24 * 36e5;

// js/bridge/orderack.ts
var TIMEOUT_MS = 5e3;
var RETRY_MS = (process.env[envName("ORDER_RETRY_MS")] || "1000,2000,5000,15000,30000,60000").split(",").map(Number).filter((n2) => Number.isFinite(n2) && n2 > 0);
function headers() {
  const h = { "content-type": "application/json" };
  const token = bearer();
  if (token) h.authorization = `Bearer ${token}`;
  return h;
}
var P = scoped(() => ({ timer: null, step: 0 }));

// js/bridge/spool.ts
import { appendFileSync as appendFileSync4, mkdirSync as mkdirSync16, readFileSync as readFileSync29, unlinkSync as unlinkSync13 } from "node:fs";
import { dirname as dirname11 } from "node:path";
var HANDOFF_MS = Number(process.env[envName("BRIDGE_DAEMON_HANDOFF_MS")]) || 12e3;
var DRAIN_MS = Math.max(HANDOFF_MS, BB_RUN_TIMEOUT_MS) + 5e3;
var DRAIN_TICK_MS = 200;
var SPOOL_LIVE_MS = HANDOFF_MS + 5e3;
function append(path2, entry) {
  try {
    appendFileSync4(path2, JSON.stringify(entry) + "\n", { mode: 384 });
  } catch (e) {
    const id = entry.frame === void 0 ? "" : `, frame ${String(parseFrame(entry.frame)?.id ?? "?")}`;
    log(`handover spool not written (${path2}${id}): ${e.message}`);
  }
}
function openSpool(path2) {
  try {
    mkdirSync16(dirname11(path2), { recursive: true, mode: 448 });
  } catch {
  }
  append(path2, { open: Date.now() });
}
var spoolFrame = (path2, raw) => append(path2, { frame: raw, at: Date.now() });
var closeSpool = (path2) => append(path2, { done: Date.now() });
var draining = /* @__PURE__ */ new Set();
function parseFrame(raw) {
  try {
    const f = JSON.parse(raw);
    return f && typeof f === "object" ? f : null;
  } catch {
    return null;
  }
}
function entries(path2) {
  let text5;
  try {
    text5 = readFileSync29(path2, "utf8");
  } catch {
    return null;
  }
  return text5.slice(0, text5.lastIndexOf("\n") + 1).split("\n").filter(Boolean).map((line) => {
    try {
      return JSON.parse(line);
    } catch {
      return {};
    }
  });
}
function aged(raw, at4) {
  const frame = parseFrame(raw);
  if (Date.now() - at4 <= SPOOL_LIVE_MS || frame?.type !== "message") return [raw, frame];
  const stale = { ...frame, stale: true };
  return [JSON.stringify(stale), stale];
}
function drainSpool(path2, feed) {
  if (draining.has(path2)) return;
  const give = bindScope((raw, at4) => feed(...aged(raw, at4)));
  const until = Date.now() + DRAIN_MS;
  let taken = 0;
  let openedAt = 0;
  const tick = () => {
    const all2 = entries(path2);
    if (!all2) return void draining.delete(path2);
    const fresh = [];
    for (const e of all2.slice(taken)) {
      if (e.open) openedAt = e.open;
      if (typeof e.frame === "string") fresh.push([e.frame, e.at ?? openedAt]);
    }
    if (fresh.length) log(`handover spool: ${fresh.length} frame(s) of the outgoing daemon`);
    for (const [raw, at4] of fresh) give(raw, at4);
    taken = all2.length;
    const opened2 = all2.filter((e) => e.open).length;
    const done2 = all2.filter((e) => e.done).length;
    if (done2 < opened2 && Date.now() < until) {
      setTimeout(tick, DRAIN_TICK_MS).unref?.();
      return;
    }
    draining.delete(path2);
    try {
      unlinkSync13(path2);
    } catch {
    }
  };
  draining.add(path2);
  tick();
}

// js/bridge/dshpark.ts
var TOUCH_MS = 60 * 6e4;

// js/shared/api/places.ts
var standing = (base, id) => `${areaRoot(base, "places")}/standings/${encodeURIComponent(id)}`;
function standingViewOf(v) {
  const x = rowOf(v);
  if (typeof x?.id !== "string" || typeof x.status !== "string") return null;
  return { id: x.id, status: x.status, model: typeof x.model === "string" ? x.model : null };
}
function patchStanding(base, id, body, init) {
  return read(standing(base, id), "PATCH", init, standingViewOf, body);
}

// js/bridge/orchestra-session.ts
import { randomUUID as randomUUID4 } from "node:crypto";
var ORCHESTRA_SESSION_ID = randomUUID4();

// js/bridge/holdkeep.ts
var FRESHEN_MS = Number(process.env[envName("HOLD_FRESHEN_MS")]) || HOLD_RECORD_MAX_AGE_MS / 12;

// js/bridge/pauserecord.ts
var P2 = scoped(() => ({
  kind: null,
  /** the pause answer for a repeated request (already paused, seat released) */
  answer: null,
  /** the address turned by the re-arm connect (a lost ceiling too) */
  turned: null,
  /** the address last written into the pause record */
  written: "",
  write: null,
  connect: null
}));
var suspended = () => P2.kind !== null;

// js/bridge/latehold.ts
function holdLate(seat2, url, statusUrl2) {
  const key3 = keyOf(seat2.realm, seat2.karta, seat2.name ?? "");
  if (suspended()) {
    P2.turned = { url, statusUrl: statusUrl2 };
    P2.write?.();
  } else {
    const was = readHoldRecord(key3, true);
    writeHoldRecord(key3, {
      status: was?.status,
      realm: seat2.realm,
      karta: seat2.karta,
      name: seat2.name ?? "",
      url,
      statusUrl: statusUrl2,
      cwd: H.standCwd ?? was?.cwd,
      client: harnessName(),
      key: key3,
      left: false
    });
  }
  log(
    `${key3}: connect answered after the run's end — no socket opened, the seat waits in its hold record`
  );
}

// js/bridge/orderhalt.ts
var HALT_WAIT_MS = Number(process.env[envName("ORDER_HALT_MS")]) || 2e4;
var hookHalt = scoped(() => ({
  active: false,
  stopped: null
}));

// js/bridge/skillset.ts
import { dirname as dirname12, join as join31, resolve as resolve12 } from "node:path";
var BRIDGE_IN_SET = join31(BRIDGE_SKILL, "scripts", BRIDGE_FILE);
var R2 = scoped(() => ({ identity: "", root: null, missing: "" }));

// js/bridge/skillwatch.ts
var W6 = scoped(() => ({
  announced: /* @__PURE__ */ new Map(),
  checkedAt: 0,
  disk: "",
  installed: void 0,
  pending: false,
  missingSince: null,
  unsettled: false
}));
var key2 = (p) => `${p.realm ?? ""}|${normKarta(p.karta)}|${normName(p.name)}`;
function noteSkills(p, skills) {
  const s = safeSkills(skills);
  if (s) W6.announced.set(key2(p), s);
}

// js/bridge/placefields.ts
var P3 = scoped(() => ({
  model: "",
  /** Session usage (usage.ts, #6271): the last snapshot rides in every register. */
  usage: null,
  satelliteOf: "",
  satelliteOfId: "",
  localeWarned: false
}));
var extras2 = scoped(() => /* @__PURE__ */ new Map());
var seatModelOf = (m) => typeof m === "string" && m.trim() ? m.trim().replace(/^[^/]*\//, "") : "";
var PLACE_ACTIONS = /* @__PURE__ */ new Set(["connect", "mint", "register"]);
function noteLocaleEcho(args, text5, structured) {
  const asked = args.locale;
  if (typeof asked !== "string" || P3.localeWarned) return;
  const action = String(args.action);
  const field = PLACE_ACTIONS.has(action) ? seatField(structured, action)?.locale : void 0;
  const echo = (field ?? /\blocale\b["']?\s*[:=]\s*["']?([a-z]{2})\b/i.exec(text5)?.[1])?.toLowerCase();
  if (!echo || echo === asked) return;
  P3.localeWarned = true;
  log(`locale: asked ${asked}, the server answered ${echo} — its prose stays in ${echo}`);
}

// js/bridge/realmapi.ts
import { readFileSync as readFileSync30 } from "node:fs";
import { join as join32 } from "node:path";
var LIST_MS = Number(process.env[envName("BRIDGE_REALMS_MS")]) || 15e3;
var seen = scoped(() => ({ url: null }));
var keptFile = () => join32(CFG.authDir, "api-base.json");
var kept4 = scoped(() => ({ api: null }));
function keptApi() {
  try {
    const k = JSON.parse(readFileSync30(keptFile(), "utf8"));
    return sameServer(k.server) && typeof k.api === "string" ? k.api : null;
  } catch {
    return null;
  }
}
var serverOf = (url) => {
  try {
    if (typeof url !== "string") return null;
    const u = new URL(url);
    return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, "")}`;
  } catch {
    return null;
  }
};
var sameServer = (server3) => serverOf(server3) !== null && serverOf(server3) === serverOf(CFG.serverUrl);
function apisOf() {
  const out2 = [];
  if (H.currentUrl) out2.push(apiBase(H.currentUrl));
  if (seen.url) out2.push(apiBase(seen.url));
  const known = keptApi();
  if (known) out2.push(known);
  const records = holdRecordsWhere((r) => !!r.url && sameServer(r.server));
  const freshest = records.reduce(
    (best, r) => !best || (r.at ?? 0) > (best.at ?? 0) ? r : best,
    null
  );
  if (freshest) out2.push(apiBase(freshest.url));
  return [...new Set(out2)];
}

// js/bridge/satellite.ts
var SATELLITE_TTL_S = Number(process.env[envName("BRIDGE_SATELLITE_TTL")]) || 300;
var claims = scoped(() => /* @__PURE__ */ new Set());

// js/shared/busyargs.ts
var STATUS_ONLY_ARGS = /* @__PURE__ */ new Set([
  "realm",
  "karta",
  "name",
  "cwd",
  "status",
  "satellite_of"
]);
var unset = (v) => v == null || v === false || v === "" || isEmptySpawnPlaceholder(v);
var isStrictEmptyStatusSeating = (a) => a.status === "" && !unset(a.karta) && (Object.hasOwn(a, "repeat_knock") || Object.hasOwn(a, "mute_siblings") || !unset(a.model));
var takingArgs = (args) => Object.keys(args).filter((k) => !STATUS_ONLY_ARGS.has(k) && !unset(args[k]));

// js/bridge/status.ts
var S10 = scoped(() => ({
  lastPublished: "",
  /** The last accepted line per seat (address key): sent, landed (the answer's doing) and trim. */
  accepted: /* @__PURE__ */ new Map()
}));

// js/bridge/context-state.ts
var S11 = scoped(() => ({ pending: null, fault: null }));

// js/shared/agentstore.ts
var TTL_MS = 10 * 6e4;
var STALE_MS = 60 * 6e4;

// js/shared/realitymigrate.ts
var C3 = scoped(() => ({ populated: /* @__PURE__ */ new Map() }));

// js/shared/reposigns-read.ts
import { readFileSync as readFileSync31, statSync as statSync10 } from "node:fs";
import { dirname as dirname13, join as join33, resolve as resolve13 } from "node:path";

// js/shared/cover-stamp.ts
var formsIn = (pairs, cover) => Object.entries(cover.forms).filter(([, f]) => pairs.has(f.graph) || pairs.has(f.role));
function stampOf2(text5, cover = COVER) {
  const block = coverBlock(text5, cover.root);
  if (block && stamped(block) || Object.values(cover.forms).some((f) => f.stamp.test(text5)))
    return "own";
  if (block) return null;
  return foreignBlock(text5, cover.root) || cover.stampShape.test(text5) ? "foreign" : null;
}
function hasCover(text5, cover = COVER) {
  if (coverBlock(text5, cover.root)) return true;
  const pairs = frontMatter(text5);
  return !!pairs && formsIn(pairs, cover).length > 0;
}

// js/shared/reposigns-read.ts
var exists = (path2) => {
  try {
    statSync10(path2);
    return true;
  } catch {
    return false;
  }
};
var text4 = (path2) => {
  try {
    return readFileSync31(path2, "utf8");
  } catch {
    return null;
  }
};
function repoRoot(dir) {
  let at4 = resolve13(dir);
  for (; ; ) {
    if (exists(join33(at4, ".git"))) return at4;
    const up = dirname13(at4);
    if (up === at4) return null;
    at4 = up;
  }
}
function startHook(settings, mark) {
  if (settings === null) return false;
  try {
    const entries2 = JSON.parse(settings)?.hooks?.SessionStart;
    if (!Array.isArray(entries2)) return false;
    return entries2.some(
      (e) => Array.isArray(e?.hooks) && e.hooks.some((h) => {
        const command = h?.command;
        return typeof command === "string" && mark.test(command);
      })
    );
  } catch {
    return false;
  }
}
function readRepoSigns(dir, harness, keys2 = REPO_SIGNS, cover = COVER, authDir2, findBinding = findBindingUpwardOnly) {
  const root = repoRoot(dir);
  const hooks = { "claude-code": false, opencode: false };
  const bound2 = cover.bindingFile ? findBinding(dir, cover, authDir2, root) : null;
  if (bound2) {
    const base = root ?? bound2.dir;
    const hooked2 = {
      "claude-code": startHook(text4(join33(base, keys2.settings)), keys2.startMark),
      opencode: exists(join33(base, keys2.rituals))
    };
    const hasGraph = !!bound2.data.graph;
    const full = hasGraph && !!bound2.data.holon && !!bound2.data.agent_role;
    return {
      root: base,
      cover: hasGraph,
      stamp: full,
      hooks: hooked2,
      verdict: full ? "aligned" : hasGraph ? "partial" : root ? "invite" : "outside"
    };
  }
  if (root === null) return { root, cover: false, stamp: false, hooks, verdict: "outside" };
  const agents = text4(join33(root, cover.file));
  const stamped3 = agents === null ? null : stampOf2(agents, cover);
  const signs = {
    cover: agents !== null && stamped3 !== "foreign" && hasCover(agents, cover),
    stamp: stamped3 === "own",
    hooks: {
      "claude-code": startHook(text4(join33(root, keys2.settings)), keys2.startMark),
      opencode: exists(join33(root, keys2.rituals))
    }
  };
  const hooked = signs.hooks["claude-code"] || signs.hooks.opencode;
  const any = signs.cover || signs.stamp || hooked;
  const block = agents === null ? null : coverBlock(agents, cover.root);
  const carried = !!block?.get("graph") && !!block.get("holon") && !!block.get("agent_role");
  const complete = signs.cover && signs.stamp && (harness === null || harness === "dsh" || harness === "antigravity" || harness === "pi" || harness === "codex" || carried || signs.hooks[harness]);
  const verdict2 = stamped3 === "foreign" && !hooked ? "foreign" : !any ? cover.bindingFile && isOnboardMuted(dir, authDir2) ? "outside" : "invite" : complete ? "aligned" : "partial";
  return { root, ...signs, verdict: verdict2 };
}

// js/shared/reposigns.ts
function repoSigns(dir, harness, keys2 = REPO_SIGNS, cover = COVER, authDir2) {
  return readRepoSigns(dir, harness, keys2, cover, authDir2, (d, c, a, ceiling) => {
    if (ceiling) migrateLegacyCover(ceiling, c, a);
    return findBindingUpward(d, c, a, ceiling);
  });
}

// js/shared/transient.ts
var TRANSIENT = /ECONNRESET|EPIPE|socket hang up|stream broke/i;
var isTransient = (text5) => TRANSIENT.test(text5);
function retryingReads(call2, tries = 3, pauseMs = 300) {
  return async (name, args) => {
    for (let i = 1; ; i++) {
      try {
        const got = await call2(name, args);
        if (!got.isError || !isTransient(got.text) || i >= tries) return got;
      } catch (e) {
        if (!isTransient(String(e?.message ?? e)) || i >= tries) throw e;
      }
      await new Promise((r) => setTimeout(r, pauseMs * i));
    }
  };
}

// js/bridge/seatorigin.ts
import { AsyncLocalStorage as AsyncLocalStorage2 } from "node:async_hooks";
var origin = new AsyncLocalStorage2();
var automaticSeat = () => origin.getStore() ?? true;

// js/shared/agentfeed.ts
var CHAIN_MS = 10 * 6e4;

// js/shared/agentgiven.ts
var keyOf3 = (r) => `${r.realm}#${r.seq}`;
function createGiven() {
  const versions = /* @__PURE__ */ new Map();
  return {
    fresh: (records) => records.filter((r) => (versions.get(keyOf3(r)) ?? 0) < r.version),
    note(records) {
      for (const r of records)
        versions.set(keyOf3(r), Math.max(r.version, versions.get(keyOf3(r)) ?? 0));
    },
    forget: () => versions.clear()
  };
}

// js/bridge/oauth/grantmarks.ts
var printOf = (t) => b64url(sha256(t.refresh_token ?? "")).slice(0, 16);
var about2 = (print, t) => !!print && !!t?.refresh_token && printOf(t) === print;
function noteDead(t) {
  saveGrantState({ dead_refresh: printOf(t), lost_refresh: void 0, lost_at: void 0 });
}
var judgedDead = (t) => about2(loadGrantState().dead_refresh, t);
var LOST2 = /* @__PURE__ */ new Set(["UND_ERR_SOCKET", "ECONNRESET", "EPIPE", "UND_ERR_HEADERS_TIMEOUT"]);
function answerLost(e) {
  const err = e;
  return e instanceof AnswerCut || err?.name === "TimeoutError" || err?.cause?.name === "TimeoutError" || LOST2.has(err?.code ?? "") || LOST2.has(err?.cause?.code ?? "");
}
function noteLost(t, why) {
  const st = loadGrantState();
  const first = !about2(st.lost_refresh, t);
  saveGrantState({ lost_refresh: printOf(t), lost_at: first ? Date.now() : st.lost_at });
  if (first) {
    grantLog(
      `refresh answer lost (${why}) — rotation outcome unknown; the same refresh goes out again as soon as the token endpoint answers`
    );
  }
}
function forgetLost() {
  if (loadGrantState().lost_refresh)
    saveGrantState({ lost_refresh: void 0, lost_at: void 0 });
}

// js/bridge/oauth/refreshlock.ts
import { linkSync as linkSync2, mkdirSync as mkdirSync17, readFileSync as readFileSync32, unlinkSync as unlinkSync14, writeFileSync as writeFileSync22 } from "node:fs";
var REFRESH_LOCK_STALE_MS = 45e3;
function refreshLockPath() {
  return storePath() + ".refreshing";
}
function acquireRefreshLock() {
  const claim2 = () => {
    const tmp = `${refreshLockPath()}.${process.pid}`;
    writeFileSync22(tmp, JSON.stringify({ pid: process.pid, started_at: Date.now() }), {
      mode: 384
    });
    try {
      linkSync2(tmp, refreshLockPath());
      return true;
    } finally {
      try {
        unlinkSync14(tmp);
      } catch {
      }
    }
  };
  const notHeld = (e) => {
    if (errorCode(e) !== "EEXIST") {
      throw new Error(`cannot take the refresh lock: ${errorMessage(e)}`, { cause: e });
    }
  };
  try {
    mkdirSync17(CFG.authDir, { recursive: true, mode: 448 });
    return claim2();
  } catch (e) {
    notHeld(e);
  }
  let held2 = null;
  try {
    held2 = JSON.parse(readFileSync32(refreshLockPath(), "utf8"));
  } catch {
  }
  if (held2 && pidAlive(held2.pid) && Date.now() - held2.started_at < REFRESH_LOCK_STALE_MS) {
    return false;
  }
  debug("breaking a refresh lock nobody is holding");
  try {
    unlinkSync14(refreshLockPath());
  } catch {
  }
  try {
    return claim2();
  } catch (e) {
    notHeld(e);
    return false;
  }
}
function releaseRefreshLock() {
  try {
    const l = JSON.parse(readFileSync32(refreshLockPath(), "utf8"));
    if (l.pid === process.pid) unlinkSync14(refreshLockPath());
  } catch {
  }
}

// js/bridge/oauth/refresh.ts
var REFRESH_WAIT_MS = 6e4;
var REFRESH_POLL_MS = 120;
var EARLY_REFUSAL_COOLDOWN_MS = 15e3;
var REFUSED_KNOCK_MS = 5 * 6e4;
async function refreshOnce(meta, cur, proactive) {
  const hours = refreshHours(cur);
  const inTheWindow = hours.nbf && now() < hours.nbf;
  const cooling = inTheWindow && loadGrantState().early_refused_until;
  if (cooling && now() < cooling) {
    const left2 = Math.round((cooling - now()) / 1e3);
    throw new HoldOffError(
      `the token endpoint refused this grant as too early moments ago — not knocking again for ${left2}s; grant kept, will retry`,
      false,
      hours.nbf
    );
  }
  const clientId = CFG.staticClientId || cur.client_id || loadStore2().client?.client_id || "";
  debug("refreshing access token");
  try {
    return await tokenRequest(meta, {
      grant_type: "refresh_token",
      refresh_token: cur.refresh_token ?? "",
      client_id: clientId,
      resource: resourceOf(meta)
    });
  } catch (e) {
    const message = errorMessage(e);
    const deadRefresh = e instanceof TokenError && e.status === 404 && e.oauthError === "NotFound" && e.oauthMessage === "Refresh Token does not exist";
    const gone = e instanceof TokenError ? !deadRefresh && [404, 405, 410].includes(e.status) : ["ENOTFOUND", "ECONNREFUSED"].includes(errorCode(e) ?? "");
    if (gone && e instanceof TokenError && e.status === 404 && !await tokenEndpointMoved(meta)) {
      log(
        "the token endpoint answers NotFound while discovery still names it — the server no longer knows this client; dropping the registration"
      );
      grantLog(
        `refresh refused by an endpoint discovery still names (${message}) — registration dropped`
      );
      dropRegistration(clientId);
      noteDead(cur);
      throw new DeadGrantError(message, true);
    }
    if (gone) {
      saveStore2({ meta: null });
      grantLog(
        `token endpoint is gone (${message}) — cached discovery dropped, rediscovering on the next attempt`
      );
      throw new Error(
        `the token endpoint is gone (${message}) — rediscovering on the next attempt; grant kept, will retry`,
        { cause: e }
      );
    }
    const definitive = e instanceof TokenError && e.oauthError !== "temporarily_unavailable" && (deadRefresh || DEFINITIVE_OAUTH_ERRORS.has(e.oauthError ?? "") || e.status === 400 || e.status === 401);
    if (!(e instanceof TokenError) && answerLost(e)) {
      noteLost(cur, message);
      throw new Error(`token refresh answer lost (${message}) — presenting it again at once`, {
        cause: e
      });
    }
    if (!definitive) {
      throw new Error(`token refresh failed transiently (${message}) — grant kept, will retry`, {
        cause: e
      });
    }
    const expired = hours.exp && now() >= hours.exp;
    const notYet = hours.nbf && now() < hours.nbf;
    const speculative = proactive && tokenUsable(cur);
    if (!expired && !deadRefresh && (notYet || speculative)) {
      const stamp3 = loadGrantState().early_refused_until;
      const repeated = !!notYet && !!stamp3 && stamp3 > now() - 12e4;
      const why = notYet ? `the refresh token's own hour is another ${Math.round((hours.nbf - now()) / 1e3)}s away on the server's clock` : "the access token in hand still works";
      let until = null;
      if (notYet) {
        until = Math.min(now() + EARLY_REFUSAL_COOLDOWN_MS, hours.nbf);
        saveGrantState({ early_refused_until: until });
      }
      grantLog(
        `refresh refused early — ${why}; grant kept` + (until ? `, not knocking again for ${Math.round((until - now()) / 1e3)}s` : "") + ` (${message})`
      );
      throw new HoldOffError(
        repeated ? `token refresh refused too early again (${message}) — the hour is real: ${why}; grant kept` : `token refresh refused too early (${message}) — ${why}; grant kept, will retry`,
        !!notYet && !repeated,
        notYet ? hours.nbf : null
      );
    }
    if (loadStore2().tokens?.refresh_token !== cur.refresh_token) {
      debug("our refresh token was already rotated by a sibling — retrying with the stored one");
      return null;
    }
    if (e instanceof TokenError && e.oauthError === "invalid_client") {
      log("the server no longer knows this client — dropping the registration");
      grantLog("server no longer knows this client — registration dropped");
      dropRegistration(clientId);
    }
    const overdue = hours.exp && now() >= hours.exp;
    grantLog(
      `refresh refused${overdue ? " and the grant is past its own expiry" : ""}: ${message}`
    );
    throw new DeadGrantError(overdue ? `${message} (grant expired)` : message, !!overdue);
  }
}
var ENDPOINT_CHECK_BUDGET_MS = 1e4;
async function tokenEndpointMoved(meta) {
  try {
    const fresh = await Promise.race([
      discoverMeta(null),
      sleep3(ENDPOINT_CHECK_BUDGET_MS).then(() => {
        throw new Error("discovery did not answer within the budget");
      })
    ]);
    return fresh.as.token_endpoint !== meta.as.token_endpoint;
  } catch {
    return true;
  }
}
async function refreshShared(meta, rejected, proactive, interactive) {
  const deadline = Date.now() + REFRESH_WAIT_MS;
  for (; ; ) {
    const sibling = usableTokens({ rejected });
    if (sibling) {
      debug("a sibling refreshed the grant — reusing it");
      return sibling;
    }
    if (judgedDead(loadStore2().tokens)) {
      throw new DeadGrantError(
        "the server judged this grant dead at an endpoint that did not move — only a new login brings it back",
        true
      );
    }
    if (Date.now() > deadline) {
      throw new Error("the shared grant could not be refreshed in time — grant kept, will retry");
    }
    if (acquireRefreshLock()) {
      try {
        const late2 = usableTokens({ rejected });
        if (late2) {
          debug("a sibling refreshed the grant — reusing it");
          return late2;
        }
        if (!interactive && refusalStands()) {
          throw new DeadGrantError(
            "the grant stands refused on this machine — the background knock waits for the next stretch or a human's call"
          );
        }
        try {
          const cur = loadStore2().tokens;
          if (!cur?.refresh_token) throw new DeadGrantError("no refresh grant on disk");
          const fresh = await refreshOnce(meta, cur, proactive);
          if (fresh) return fresh;
        } catch (e) {
          if (e instanceof DeadGrantError) noteRefusal(e.message);
          if (e instanceof DeadGrantError || e instanceof HoldOffError) forgetLost();
          throw e;
        }
      } finally {
        releaseRefreshLock();
      }
    } else {
      await sleep3(REFRESH_POLL_MS);
    }
  }
}
function dropRegistration(clientId) {
  if (clientId && loadStore2().client?.client_id === clientId) saveStore2({ client: null });
}
function noteRefusal(reason2) {
  const local = Date.now();
  const first = !loadGrantState().refused_since;
  saveGrantState({ refused_at: local, ...first ? { refused_since: local, reason: reason2 } : {} });
  if (first) grantLog(`grant refused: ${reason2}`);
}
function refusalStands() {
  const at4 = loadGrantState().refused_at;
  return !!at4 && Date.now() - at4 < REFUSED_KNOCK_MS;
}

// js/bridge/auth.ts
var authInFlight = /* @__PURE__ */ new Map();
function heldNote(until) {
  if (until === null) return "the grant itself is whole";
  const minutes = Math.max(1, Math.round((until - now()) / 6e4));
  return `the grant itself is whole and comes back on its own in about ${minutes} min`;
}
async function ensureAuth(wwwAuthenticate, opts = {}) {
  const { force = false, interactive = true, proactive = false } = opts;
  if (CFG.pat) {
    throw new TokenRefused(
      `the personal access token from ${CFG.patSource} is refused by the server — revoked, expired or without rights to this graph; mint a new one on the graph's token page and put it in ${CFG.patSource}`
    );
  }
  const grant = storePath();
  const flight = authInFlight.get(grant);
  if (flight) {
    if (!interactive || flight.interactive) return flight.promise;
    await flight.promise.catch(() => {
    });
    const again = authInFlight.get(grant);
    if (again) return again.promise;
    const s = loadStore2();
    if (tokenUsable(s.tokens)) return s.tokens;
  }
  const promise = (async () => {
    await null;
    try {
      const s = loadStore2();
      const rejected = opts.rejected ?? (force ? s.tokens?.access_token ?? null : null);
      if (!force && tokenUsable(s.tokens)) return s.tokens;
      const meta = s.meta?.as ? s.meta : await discover(wwwAuthenticate);
      meta.resource = resourceOf(meta);
      if (interactive && s.tokens?.refresh_token && loginPublished() && refusalStands()) {
        const landed = usableTokens({ rejected });
        if (landed) return landed;
        return await interactiveFlow(meta, s.tokens);
      }
      if (s.tokens?.refresh_token) {
        let rechecks = 0;
        let waited = 0;
        for (; ; ) {
          try {
            return await refreshShared(meta, rejected, proactive, interactive);
          } catch (e) {
            if (!interactive) {
              if (e instanceof DeadGrantError && e.settled && opts.publish) {
                log(`refresh grant is dead (${e.message}) — publishing the login`);
                return await interactiveFlow(meta, s.tokens, void 0, false, false);
              }
              if (e instanceof DeadGrantError) {
                throw new Error(
                  "authorization required (refresh grant dead, browser flow deferred)",
                  { cause: e }
                );
              }
              throw e;
            }
            if (e instanceof HoldOffError) {
              if (e.retryNow) throw e;
              const left2 = e.until === null ? Infinity : e.until - now();
              if (left2 + waited <= IN_CALL_WAIT_MS) {
                const pause3 = Math.max(left2, 0) + 100;
                waited += pause3;
                debug(`${e.message} — sitting it out inside the call (${pause3}ms)`);
                await sleep3(pause3);
                continue;
              }
              log(`${e.message} — offering the login beside the wait`);
              return await interactiveFlow(meta, s.tokens, heldNote(e.until), false);
            }
            if (e instanceof DeadGrantError) {
              if (!e.settled && rechecks < DEAD_RECHECK_MS.length && !loginPublished()) {
                const pause3 = DEAD_RECHECK_MS[rechecks++] ?? 0;
                debug(`refresh refused (${e.message}) — knocking again in ${pause3}ms`);
                await sleep3(pause3);
                continue;
              }
              log(`refresh grant is dead (${e.message}) — starting a fresh authorization`);
              return await interactiveFlow(meta, s.tokens);
            }
            throw e;
          }
        }
      }
      if (!interactive)
        throw new Error(
          `authorization required (no tokens, browser flow deferred) — or give the bridge a personal access token (${envName("BRIDGE_TOKEN")}, or the file <auth-dir>/token)`
        );
      return await interactiveFlow(meta, s.tokens);
    } finally {
      authInFlight.delete(grant);
    }
  })();
  authInFlight.set(grant, { promise, interactive });
  return promise;
}
var REFRESH_MARGIN_MS = 3 * 6e4;

// js/bridge/ownmind.ts
var burst = scoped(() => ({
  session: null,
  opening: null,
  timer: null,
  inflight: 0
}));

// js/bridge/stageword.ts
var call = retryingReads((name, args) => callTool(name, args));
var S12 = scoped(() => ({
  given: createGiven(),
  halted: /* @__PURE__ */ new Set(),
  /** Stages with records that wait for the next answer, and the folder they were asked for. */
  waiting: /* @__PURE__ */ new Map(),
  /** The start was given to this session. */
  started: false,
  /** A narrow session's first oracle answer has asked for the start. */
  oracled: false,
  /** The human's own graph as the start established it; null — the human has none; undefined — not established. */
  mind: void 0,
  /** The harness's own number of the session, by its last call. */
  session: null
}));

// js/shared/caller.ts
var PERSON_MARK = envName("CLI");
var called = { byPerson: process.env[PERSON_MARK] === "1" };
delete process.env[PERSON_MARK];

// js/bridge/homewriter.ts
var STALE_MS2 = 5 * 6e4;

// js/bridge/releases.ts
var RELEASES_URL = process.env[envName("BRIDGE_RELEASES_URL")]?.trim() || `https://api.github.com/repos/${SKILL_SET}/releases/latest`;
var RELEASES_PAGE_URL = process.env[envName("BRIDGE_RELEASES_PAGE_URL")]?.trim() || (process.env[envName("BRIDGE_RELEASES_URL")]?.trim() ? null : `https://github.com/${SKILL_SET}/releases/latest`);
var RAW_URL = process.env[envName("BRIDGE_RAW_URL")]?.trim() || `https://raw.githubusercontent.com/${SKILL_SET}`;
var TAG_TTL_MS = 60 * 60 * 1e3;

// js/bridge/update.ts
var envMs2 = (name, dflt) => {
  const v = Number(process.env[name]);
  return process.env[name]?.trim() && Number.isFinite(v) && v >= 0 ? v : dflt;
};
var CHECK_INTERVAL_MS = envMs2(envName("BRIDGE_CHECK_INTERVAL_MS"), 6 * 60 * 60 * 1e3);
var FAILED_RETRY_MS = 15 * 60 * 1e3;
var CHECK_SPREAD_MS = CHECK_INTERVAL_MS / 10;
var FIRST_SPREAD_MS = 10 * 60 * 1e3;
var RETRY_FLOOR_MS = envMs2(envName("BRIDGE_RETRY_FLOOR_MS"), 6e4);
var RETRY_JITTER_MS = envMs2(envName("BRIDGE_RETRY_JITTER_MS"), 6e4);
var N = scoped(() => ({ pending: null }));

// js/bridge/standtail.ts
var callTool2 = retryingReads((name, args) => callTool(name, args));
var given = scoped(() => ({ gen: null, realityHolons: /* @__PURE__ */ new Set() }));

// js/bridge/context-gate.ts
var S13 = scoped(() => ({ last: null }));

// js/bridge/passportmodel.ts
var S14 = scoped(() => /* @__PURE__ */ new Map());
var seatOf2 = (id) => {
  let s = S14.get(id);
  if (!s) S14.set(id, s = { want: "", confirmed: "", owed: false, busy: false });
  return s;
};
async function patch(id, url, realm, model) {
  try {
    const res = await patchStanding(
      apiBase(url),
      id,
      { model },
      {
        headers: { ...headers(), "x-nks-realm": apiRealm(realm) },
        signal: AbortSignal.timeout(TIMEOUT_MS)
      }
    );
    if (!res.ok) log(`seat model ${model} not set: ${res.status}`);
    return res.ok;
  } catch (e) {
    log(`seat model ${model} not set: ${e.message}`);
    return false;
  }
}
async function drain(id, realm) {
  const s = seatOf2(id);
  const url = H.currentUrl;
  if (s.busy || !url) return;
  s.busy = true;
  try {
    while (s.want && (s.owed || s.want !== s.confirmed)) {
      const m = s.want;
      s.owed = false;
      if (!await patch(id, url, realm, m)) break;
      s.confirmed = m;
    }
  } finally {
    s.busy = false;
  }
}
var SEAT_CALLS = /* @__PURE__ */ new Set(["register", "connect", "mint"]);
function heldSeatOf(args, reply) {
  const held2 = heldPlaces().map((p) => ({ id: standingIdIn(p.realm), realm: p.realm })).filter((h) => !!h.id);
  const named3 = standingIdOf(reply);
  if (named3) return held2.find((h) => h.id === named3) ?? null;
  const want = rememberedPlace(args.realm, args.karta, args.name);
  const seat2 = [state3.standing, ...state3.places].find(
    (p) => !!p && sameRealm2(p.realm, want.realm) && String(p.karta) === want.karta && (p.name ?? "") === (want.name ?? "")
  );
  return (seat2 && held2.find((h) => h.realm === seat2.realm)) ?? null;
}
function seatCallModel(args, reply) {
  const sent = seatModelOf(args.model);
  const seat2 = sent ? heldSeatOf(args, reply) : null;
  if (!seat2) return;
  const { id, realm } = seat2;
  const s = seatOf2(id);
  s.confirmed = sent;
  if (!s.want || sent === s.want) return;
  s.owed = true;
  void drain(id, realm).catch(() => {
  });
}

// js/shared/ratelimit.ts
var RATE_LIMIT_WAIT_S = 60;
var RESUME_MARGIN_S = 15;
var RESUME_ANSWER_MS = (RATE_LIMIT_WAIT_S + RESUME_MARGIN_S) * 1e3;

// js/bridge/usage.ts
var MIN_GAP_MS = Number(process.env[envName("USAGE_GAP_MS")] || 6e4);
var FLUSH_CAP_MS = Number(process.env[envName("CASE_LEAVE_MS")]) || 1500;
var U = scoped(() => ({
  published: null,
  latest: null,
  at: 0
}));
var USAGE_MAX = Math.min(Number(process.env[envName("USAGE_MAX_BYTES")]) || 2048, 2048);

// js/bridge/runend.ts
var R3 = scoped(() => ({
  run: null,
  /** the run's seats and busy address while a handover pause lasts */
  held: null,
  /**
   * the session's own seats left on the board at its end, their platform ids by key, the status
   * address of their socket, and its address when the main seat is among them: the death
   * window's; `now` — a satellite's, it has no window
   */
  dead: null,
  /**
   * how a seat answered after the run's end goes — never by a socket: with the death window
   * (the run ended closing its seats), at once (a satellite's end), or into the hold record
   * for the return (a handover, a pause or an announced absence: latehold.ts)
   */
  late: null,
  /** the platform ids of the seats this run's end covered — the plugin's `end` answers them */
  ids: []
}));
function lateSeat(seat2, socket, status, id) {
  if (!R3.run || !R3.late) return false;
  if (R3.late === "hold") {
    holdLate(seat2, socket, status);
    return true;
  }
  const key3 = seatKeyOf(seat2);
  const others = R3.dead?.places.filter((s) => seatKeyOf(s) !== key3) ?? [];
  const ids2 = new Map(R3.dead?.ids ?? []).set(key3, id);
  const eras = new Map(R3.dead?.eras ?? []).set(key3, recordAt(key3));
  const mainKey = R3.dead?.mainKey ?? null;
  R3.dead = { places: [seat2, ...others], ids: ids2, eras, status, socket, now: R3.late === "now", mainKey };
  log(
    `${key3}: connect answered after the run's end — no socket opened, it ends ${R3.late === "now" ? "at once" : "with the window"}`
  );
  return true;
}

// js/bridge/absorb.ts
var SOCKET_RE = /wss:\/\/[^\s"'`<>)\]]+|ws:\/\/(?:127\.0\.0\.1|\[?::1\]?|localhost)(?::\d+)?\/[^\s"'`<>)\]]+/;
var trim2 = (s) => s.replace(/[.,;:!?»"')\]]+$/, "");
var hideAddresses = (text5) => text5.replace(new RegExp(SOCKET_RE.source, "g"), words(ABSORB).socketHidden()).replace(new RegExp(STATUS_RE.source, "g"), words(ABSORB).statusHidden());
function absorbChannelReply(msg, reply) {
  const a = msg?.params?.arguments;
  if (msg?.params?.name !== tool("channel")) return reply;
  if (a?.action !== "connect" && a?.action !== "mint") return reply;
  if (reply?.error || reply?.result?.isError) return reply;
  if (stoppedInMove()) return reply;
  const text5 = replyText(reply);
  const socket = SOCKET_RE.exec(text5)?.[0];
  if (!socket) return reply;
  const status = STATUS_RE.exec(text5)?.[0];
  if (a.realm && a.karta != null) {
    state3.standing = rememberedPlace(a.realm, a.karta, a.name);
  }
  const url = trim2(socket);
  const statusUrl2 = status ? trim2(status) : statusUrl(url);
  const late2 = !!state3.standing && lateSeat(
    state3.standing,
    url,
    statusUrl2,
    seatField(structuredOf(reply), a.action)?.seat_id ?? null
  );
  if (!late2) {
    const s = state3.standing;
    if (s && keyOf(s.realm, s.karta, s.name ?? "") !== H.currentKey)
      noteStoodAt(keyOf(s.realm, s.karta, s.name ?? ""), Date.now());
    holdStanding(url, statusUrl2);
  }
  const content = reply.result?.content;
  if (Array.isArray(content)) {
    for (const c of content) if (typeof c?.text === "string") c.text = hideAddresses(c.text);
    if (!late2) content.push({ type: "text", text: (listenBlock() ?? "").trim() });
  }
  return reply;
}

// js/bridge/claimdelivery.ts
var refused = (id, text5) => ({
  jsonrpc: "2.0",
  id,
  result: { isError: true, content: [{ type: "text", text: text5 }] }
});
function claimReply(msg, reply) {
  const a = msg.params?.arguments;
  if (reply.id !== msg.id || msg.params?.name !== tool("channel")) return reply;
  if (a?.action === "connect" && !reply.error && !reply.result?.isError)
    noteClaimSeat(a, structuredOf(reply));
  return claimResult(a ?? {}, reply);
}
var BUSY_RULES = /* @__PURE__ */ new Set(["db_pool_busy", "db_unreachable", "realm_busy"]);
function passing(reply) {
  const r = refusalOf(reply);
  const status = r?.status ?? 0;
  const server3 = status >= 500 && status < 600;
  if (r?.rule)
    return BUSY_RULES.has(r.rule) && (server3 || status === 429) || r.rule === "rate_limited" && status === 429;
  return (!status || server3) && !seatIsGone(reply);
}
function claimResult(a, reply, replay2 = false) {
  if (a.action !== "register" || !a.spawned_for) return reply;
  let m = reply;
  if (!m.error && !m.result?.isError) {
    const receipt2 = spawnReceipt(structuredOf(m), parseSpawn(a.spawned_for), claimIdentity(a));
    if (receipt2) noteClaimReceipt(a, receipt2);
    else m = refused(reply.id, words(SPAWNED_FOR).echo());
  } else if (replay2 && claimReceipt(a) && passing(m)) return m;
  if ((m.error || m.result?.isError) && !launchSeatHeld()) refuseClaim(replyText(m));
  return m;
}

// js/bridge/taking.ts
import { mkdirSync as mkdirSync18, readFileSync as readFileSync33, unlinkSync as unlinkSync15, writeFileSync as writeFileSync23 } from "node:fs";
import { dirname as dirname14 } from "node:path";
var pathOf = (key3) => takingFilePathOf(CFG.authDir, key3);
var alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === "EPERM";
  }
};
function takerOf(key3) {
  try {
    const t = JSON.parse(readFileSync33(pathOf(key3), "utf8"));
    return typeof t.session === "string" && alive(t.pid) ? t.session : null;
  } catch {
    return null;
  }
}
var OWN = scoped(() => /* @__PURE__ */ new Map());
var ownTaking = (key3) => OWN.get(key3) ?? null;
function writeIntent(key3) {
  const session = sessionOfBridge();
  if (!session || CFG.satellite) return () => {
  };
  const path2 = pathOf(key3);
  try {
    mkdirSync18(dirname14(path2), { recursive: true, mode: 448 });
    writeFileSync23(path2, JSON.stringify({ session, pid: process.pid }) + "\n", { mode: 384 });
  } catch {
    return () => {
    };
  }
  return () => {
    try {
      unlinkSync15(path2);
    } catch {
    }
  };
}
function beginTaking(args) {
  const action = String(args.action);
  const realm = typeof args.realm === "string" ? args.realm.trim() : "";
  if (!realm || action !== "connect" && action !== "mint") return () => {
  };
  const name = normName(args.name);
  const key3 = keyOf(realm, seatKarta(realm, args.karta, name), name);
  let settle2 = () => {
  };
  const done2 = new Promise((res) => settle2 = res);
  OWN.set(key3, done2);
  const unfile = writeIntent(key3);
  let ended3 = false;
  return () => {
    if (ended3) return;
    ended3 = true;
    if (OWN.get(key3) === done2) OWN.delete(key3);
    unfile();
    settle2();
  };
}
async function takingSeat(args, fn) {
  const end = beginTaking(args);
  try {
    return await fn();
  } finally {
    end();
  }
}

// js/bridge/seatmoves.ts
import { AsyncLocalStorage as AsyncLocalStorage3 } from "node:async_hooks";
var Q = scoped(() => ({ chain: Promise.resolve() }));
var inMove = new AsyncLocalStorage3();

// js/bridge/call.ts
var seq = 0;
async function ask2(name, args, requestHeaders, signal2) {
  const id = `${OWN_CALL_PREFIX}${++seq}`;
  const msg = {
    jsonrpc: "2.0",
    id,
    method: "tools/call",
    params: { name, arguments: args }
  };
  let reply = null;
  await post2(
    msg,
    (m) => {
      if (m.id === id) reply = m;
    },
    false,
    requestHeaders,
    signal2
  );
  return { msg, got: reply };
}
var callTool = async (name, args, requestHeaders, signal2) => {
  if (args.spawned_for === null || isEmptySpawnPlaceholder(args.spawned_for)) {
    const clean = { ...args };
    delete clean.spawned_for;
    args = clean;
  }
  if (name === tool("channel") && args.action === "register") {
    const basis = launchBasis(args);
    rememberBasis(args, basis);
    if (basis) args = { ...args, spawned_for: basis };
  }
  try {
    return await (name === tool("channel") ? takingSeat(args, () => answer(name, args, requestHeaders, signal2)) : answer(name, args, requestHeaders, signal2));
  } catch (e) {
    if (name === tool("channel") && args.action === "register" && args.spawned_for) {
      const text5 = `${words(SPAWNED_FOR).echo()} ${errorMessage(e)}`;
      if (!launchSeatHeld()) refuseClaim(text5);
      return { text: text5, isError: true };
    }
    throw e;
  }
};
async function answer(name, args, requestHeaders, signal2) {
  const { msg, got: reply } = await ask2(name, args, requestHeaders, signal2);
  let got = reply;
  if (!got) {
    if (args.spawned_for && !launchSeatHeld()) refuseClaim(words(SPAWNED_FOR).echo());
    return { text: words(CALL).noReply(), isError: true };
  }
  got = claimReply(msg, got);
  const structured = structuredOf(got);
  const refusal = refusalOf(got);
  const wholeList = name === tool("realm") && args.action === "list" && Object.keys(args).length === 1;
  if (wholeList && !got.error && !got.result?.isError)
    rememberMindRealmList(replyText(got), structured);
  if (name === tool("channel")) {
    noteLocaleEcho(args, replyText(got), structured);
    const ok = !got.error && !got.result?.isError;
    if (ok) noteTaken(args);
    if (args.action === "register") noteStanding(msg, got);
    if (args.action === "connect") got = absorbChannelReply(msg, got);
    if (ok && SEAT_CALLS.has(String(args.action))) seatCallModel(args, got);
  }
  return {
    text: replyText(got),
    isError: !!got.error || !!got.result?.isError,
    ...structured !== void 0 ? { structured } : {},
    ...refusal ? { refusal } : {}
  };
}

// js/bridge/holdcanon.ts
var unsaid = scoped(() => /* @__PURE__ */ new Set());

// js/bridge/hearing.ts
function seatKarta(realm, karta, name = "") {
  const k = normKarta(karta);
  if (k !== "agent") return k;
  const r = String(realm ?? "").trim();
  const here = (x) => x === r || sameRealm2(r, x);
  const led = [state3.standing, ...state3.places].find((p) => p && here(p.realm));
  if (led) return String(led.karta);
  const me = sessionOfBridge();
  const rec7 = me && name ? holdRecordsNamed(name).find((x) => x.session === me && here(x.realm)) : null;
  return rec7 ? normKarta(rec7.karta) : k;
}

// js/bridge/leave.ts
var K = scoped(() => ({
  /** Busy line cleared by the leave — restored with the seat. */
  status: "",
  /** Busy lines of seats in other graphs cleared by the same leave — each to its seat (#5838). */
  beside: []
}));

// js/bridge/registergate.ts
var MAIN_SEAT = Object.freeze({ id: null, main: true });

// js/bridge/lostplaces.ts
var THIN_RESUME_ID = `${ID_PREFIX}thin-resume-`;

// js/bridge/resumewords.ts
var resumeWords = new Proxy({}, {
  get: (_, k) => words(RESUME)[k]
});

// js/bridge/seatproof.ts
function seatProof(key3) {
  const r = key3 ? readHoldRecord(key3, true) : null;
  if (!r) return {};
  return {
    key: key3 ?? void 0,
    place: { realm: r.realm, karta: String(r.karta), name: r.name },
    provisional: r.provisional === true && !!r.session && r.session === sessionOfBridge()
  };
}
var heldProof = (key3, place) => ({
  kind: "held",
  key: key3,
  ...place ? { place } : {},
  ...seatProof(key3),
  automatic: automaticSeat()
});

// js/bridge/skillrefresh.ts
var S15 = scoped(() => ({ refreshing: null }));

// js/bridge/suspend.ts
var PAUSE_TTL_S = Math.floor(HOLD_RECORD_MAX_AGE_MS / 1e3);

// js/bridge/resume.ts
var RJ = scoped(() => ({ lapsed: false }));
var D = scoped(() => ({ reopens: 0, said: false }));

// js/bridge/separate.ts
var baseOf2 = (realm, karta, name) => seatBaseOf(keyOf(realm, karta, name)) ?? name;

// js/bridge/evicted.ts
var LOOK_MS = 100;
var RETRY_MS2 = 2e3;
function announceEvicted(code2, text5) {
  log(text5);
  const ev = { kind: "evicted", code: code2, text: text5 };
  H.evictedEvent = ev;
  broadcast(ev);
  notify("warning", ev);
}
async function takenBySession(key3, url) {
  const me = sessionOfBridge();
  const ours = (r) => me ? r.session === me : !!r.session && r.client === harnessName() && sameDir(r.cwd, H.standCwd ?? void 0);
  const changed = () => {
    const r = readHoldRecord(key3, true);
    return r && r.url !== url ? ours(r) : null;
  };
  for (; ; ) {
    const got = changed();
    if (got !== null) return got;
    const taker = takerOf(key3);
    if (me ? taker !== me : !taker) return changed() ?? false;
    await new Promise((res) => setTimeout(res, LOOK_MS));
  }
}
async function standBeside(key3, s, name, beside, once2 = false) {
  let moved2 = false;
  let reopened = false;
  let retry = once2;
  for (; ; ) {
    if (!moved2 && !wasEvicted(s.realm, s.karta, name)) return null;
    try {
      return await beside(s, H.standCwd);
    } catch (e) {
      moved2 ||= ledKey() !== key3;
      if (e instanceof UpstreamError && e.kind === "session" && !reopened) {
        reopened = true;
        const back = await reinitialize().then(
          () => true,
          () => false
        );
        if (back) continue;
      }
      const why = e instanceof Error ? e.message : String(e);
      standingLog(`evicted ${key3}: standing beside failed (${why})${retry ? "" : " — one retry"}`);
      if (retry) return { ok: false, text: why };
      retry = true;
      await new Promise((res) => setTimeout(res, RETRY_MS2));
    }
  }
}
async function yieldPlace(key3, url, code2) {
  const own = ownTaking(key3);
  if (own) {
    await own;
    if (H.currentUrl !== url) return;
  }
  const s = state3.standing;
  const beside = B2.beside;
  if (await takenBySession(key3, url)) {
    if (ledKey() !== key3) return;
    standingLog(`evicted ${key3} by this session's new bridge — released quietly`);
    releaseStanding(holdWords().takenBySession(), false, false, true);
    return;
  }
  const name = s?.name ?? "";
  if (CFG.satellite || !s || !name || !beside)
    return announceEvicted(code2, holdWords().evicted(code2));
  const base = baseOf2(s.realm, s.karta, name);
  announceEvicted(code2, holdWords().evictedBeside(code2, name, base));
  F.failed = null;
  await besideAndSay(key3, s, name, base, beside, [...state3.places]);
}
async function besideAndSay(key3, s, name, base, beside, extras3, once2 = false) {
  const r = await standBeside(key3, s, name, beside, once2);
  if (!r) return;
  const others = [];
  if (r.ok)
    for (const x of extras3) {
      const again = await beside(x, H.standCwd).catch((e) => ({
        ok: false,
        text: e instanceof Error ? e.message : String(e)
      }));
      others.push(
        holdWords().besideOther(`${x.name ?? ""} (${x.realm})`, !!again?.ok, again?.text ?? "")
      );
    }
  F.failed = r.ok ? null : { key: key3, s, name, base, extras: extras3 };
  const text5 = [
    r.ok ? holdWords().besideDone(name, r.text) : holdWords().besideFailed(name, base, r.text),
    ...others
  ].join("\n");
  log(text5);
  standingLog(`evicted ${key3}: ${r.ok ? "stood beside" : "could not stand beside"}`);
  notify("warning", { kind: "resumed", text: text5 });
}
var F = scoped(() => ({
  failed: null,
  again: null,
  /** The post-eviction move in flight — a harness call awaits it. */
  pending: null
}));
var B2 = { beside: null };
whenEvicted((key3, url, code2) => {
  F.pending = yieldPlace(key3, url, code2).finally(() => {
    F.pending = null;
  });
});

// js/bridge/register-hook.ts
var hook = null;
var registered = (r) => {
  hook?.(r);
};

// js/bridge/standing.ts
var seatLeft3 = () => {
  const s = state3.standing;
  return !!s && isParked(s.realm, s.karta, s.name ?? "");
};
seatLeftJudgedBy(seatLeft3);
mainSeatIdBy(() => state3.standing ? standingIdIn(state3.standing.realm) : null);
function noteStanding(msg, reply) {
  const a = msg?.params?.arguments;
  if (msg?.params?.name !== tool("channel") || a?.action !== "register") return;
  if (reply?.error || reply?.result?.isError) return;
  const place = rememberedPlace(a.realm, a.karta, a.name);
  noteSkills(place, a.attrs?.skills);
  const prim = state3.standing;
  if (prim && otherRealm(prim.realm, place.realm)) {
    rememberPlace(place);
    addPlace(place);
  } else state3.standing = place;
  const seatId = standingIdOf(reply);
  noteStandingId(place.realm, seatId);
  state3.standingSession = state3.sessionId;
  seatBoundIn(state3.sessionId, seatId);
  const pair = inSessionScope() ? launchPairOf(a) : void 0;
  if (seatId && pair)
    registered({
      realm: place.realm,
      seat: seatId,
      pair,
      pid: sessionPid(),
      session: currentScope().id
    });
  debug(`standing remembered: ${a.name ?? "(unnamed)"} at karta ${a.karta} in ${a.realm}`);
}
function rememberedPlace(realm, karta, name) {
  const k = normKarta(karta);
  const prev = [state3.standing, ...state3.places].find((p) => p && !otherRealm(p.realm, realm));
  const n2 = typeof name === "string" ? normName(name) : void 0;
  return {
    realm: String(realm ?? ""),
    karta: k === "agent" && prev ? String(prev.karta) : k,
    ...n2 !== void 0 ? { name: n2 } : {}
  };
}
var R4 = scoped(() => ({ inFlight: null }));
function standingIdOf(reply) {
  return seatField(structuredOf(reply), "register")?.seat_id ?? FORM.seatId.exec(replyText(reply))?.[1] ?? null;
}
var replyText = (reply) => {
  if (!reply) return "";
  if (reply.error) return JSON.stringify(reply.error);
  const content = reply.result?.content;
  return Array.isArray(content) ? content.map((c) => c?.text ?? "").join("\n") : JSON.stringify(reply.result ?? "");
};
var seatIsGone = (reply) => {
  const rule = refusalOf(reply)?.rule;
  if (rule) return rule === "standing_not_held";
  return SEAT_GONE_RE.test(replyText(reply));
};

// js/bridge/caseleft.ts
var left = /* @__PURE__ */ new Map();
var sameGraph = (a, b) => !a || !b || canonRealm(a) === canonRealm(b);
var sameCase = (x, y) => x.room === y.room && sameGraph(x.realm, y.realm);
var forget2 = (path2, c) => void left.set(
  path2,
  (left.get(path2) ?? []).filter((x) => !sameCase(x, c))
);
function remember(path2, c) {
  forget2(path2, c);
  left.get(path2)?.push(c);
}
function casesOf3(frame) {
  const r = obj(frame.room);
  const realm = str(r.realm) || str(frame.realm);
  return [str(r.seq), str(r.id)].filter(Boolean).map((room) => ({ realm, room }));
}
var kindOf3 = (frame) => str(frame.event_kind);
var ownMove = (frame) => byMe(frame) || seatIs(frame, obj(obj(frame.line).fields).standing) === true;
function quietLeftClosing(frame, seenPath) {
  const kind2 = kindOf3(frame);
  const cases = casesOf3(frame);
  if (!cases.length) return;
  if ((kind2 === "room.left" || kind2 === "room.joined") && ownMove(frame)) {
    if (kind2 === "room.left") remember(seenPath, cases[0]);
    else for (const c of cases) forget2(seenPath, c);
    return;
  }
  if (kind2 !== "room.closing" && kind2 !== "room.closed") return;
  const mem = left.get(seenPath) ?? [];
  if (cases.some((c) => mem.some((x) => sameCase(x, c)))) frame.addressed = false;
}

// js/bridge/caseseen.ts
function givenRecord(frame, seen2, seenPath) {
  if (!frame || frame.type !== "message" || addressedToMine(frame)) return false;
  if (isDirectWord(frame) || isLifeCheck(frame) || isGraphInbox(frame)) return false;
  const rec7 = recordKeyOf(frame);
  return !!rec7 && (seen2.has(rec7) || givenIds(seenPath).has(rec7));
}
function countedBefore(frame, d) {
  const { seen: seen2, seenPath } = d;
  if (frame?.type === "message") markAddressed(frame, seenPath, seen2);
  if (frame?.type === "message") quietLeftClosing(frame, seenPath);
  if (!frame || !givenRecord(frame, seen2, seenPath)) return false;
  const id = typeof frame.id === "string" ? frame.id : "";
  if (id) noteSeen(seenPath, id, seen2);
  log(`dropped as given to ${d.key || "?"}: ${frameRef(frame)} — counts a record not raised`);
  return true;
}

// js/bridge/complete.ts
function stampOrigin(frame) {
  frame = cardFrame(frame);
  if (!frame || frame.type !== "message") return frame;
  return { ...frame, origin: classifyOrigin(frame, state3.standing?.karta) };
}

// js/bridge/oracle-context.ts
import { execFileSync as execFileSync3 } from "node:child_process";
import { createHash as createHash9 } from "node:crypto";
import {
  closeSync as closeSync2,
  existsSync as existsSync10,
  mkdirSync as mkdirSync19,
  openSync as openSync2,
  readdirSync as readdirSync9,
  readFileSync as readFileSync34,
  readSync,
  renameSync as renameSync13,
  statSync as statSync11,
  writeFileSync as writeFileSync24
} from "node:fs";
import { homedir as homedir11 } from "node:os";
import { basename as basename7, join as join34 } from "node:path";

// js/bridge/memory-turn-ledger.ts
var CLOSED_KEEP_MS = 7 * 24 * 36e5;
var LOCK_WAIT = new Int32Array(new SharedArrayBuffer(4));

// js/shared/api/models.ts
var str5 = (v) => typeof v === "string" ? v : void 0;
var num = (v) => typeof v === "number" ? v : void 0;
function modelsListOf(v) {
  const row = rowOf(v);
  const raw = Array.isArray(v) ? v : row?.data;
  if (!Array.isArray(raw)) return null;
  const data = [];
  for (const item of raw) {
    const x = rowOf(item);
    const id = str5(x?.id);
    if (id) data.push({ id, ...str5(x?.owned_by) ? { owned_by: str5(x?.owned_by) } : {} });
  }
  return { data };
}
function toolCallOf(v) {
  const x = rowOf(v);
  const fn = rowOf(x?.function);
  const id = str5(x?.id);
  const name = str5(fn?.name);
  const args = typeof fn?.arguments === "string" ? fn.arguments : null;
  if (!id || !name || args === null) return null;
  return { id, type: "function", function: { name, arguments: args } };
}
function chatCompletionOf(v) {
  const x = rowOf(v);
  if (!Array.isArray(x?.choices)) return null;
  const choices = [];
  for (const c of x.choices) {
    const cr = rowOf(c);
    const mr = rowOf(cr?.message);
    if (!mr) continue;
    const calls = Array.isArray(mr.tool_calls) ? mr.tool_calls.map(toolCallOf).filter((tc) => tc !== null) : void 0;
    choices.push({
      finish_reason: cr?.finish_reason === null ? null : str5(cr?.finish_reason),
      message: {
        role: str5(mr.role) ?? "assistant",
        content: mr.content === null ? null : str5(mr.content) ?? null,
        ...calls?.length ? { tool_calls: calls } : {}
      }
    });
  }
  const ur = rowOf(x.usage);
  return {
    id: str5(x.id),
    model: str5(x.model),
    choices,
    ...ur ? {
      usage: {
        prompt_tokens: num(ur.prompt_tokens),
        completion_tokens: num(ur.completion_tokens),
        total_tokens: num(ur.total_tokens)
      }
    } : {}
  };
}
var COMPANION_SLOT_NAMES = [
  "companion",
  "summary",
  "subagent",
  "classifier",
  "oracle_read",
  "oracle",
  "secretary"
];
var nullableStr = (v) => v === null ? null : typeof v === "string" && v.trim() ? v.trim() : void 0;
function slotOf(v) {
  const x = rowOf(v);
  if (!x) return void 0;
  const model = nullableStr(x.model);
  const backup = nullableStr(x.backup_model);
  if (model === void 0 && backup === void 0) return void 0;
  return {
    ...model !== void 0 ? { model } : {},
    ...backup !== void 0 ? { backup_model: backup } : {}
  };
}
function slotMapOf(raw) {
  const map = rowOf(raw);
  if (!map) return void 0;
  const parsed = {};
  for (const key3 of COMPANION_SLOT_NAMES) {
    const s = slotOf(map[key3]);
    if (s) parsed[key3] = s;
  }
  return parsed;
}
function companionProfileOf(v) {
  const x = rowOf(v);
  if (!x || Array.isArray(x.choices)) return null;
  const inner = rowOf(x.companion) ?? rowOf(x.data) ?? x;
  const fm = str5(inner.flow_mode);
  const rootModel = nullableStr(inner.model);
  const slots = slotMapOf(inner.slots);
  const defaults = slotMapOf(inner.defaults);
  return {
    ...fm === "mediated" || fm === "classic" ? { flow_mode: fm } : {},
    ...rootModel !== void 0 ? { model: rootModel } : {},
    ...slots ? { slots } : {},
    ...defaults ? { defaults } : {}
  };
}
function myCompanion(base, init) {
  return read(`${areaRoot(base, "models")}/me/companion`, "GET", init, companionProfileOf);
}
function listModels(base, init) {
  return read(`${areaRoot(base, "models")}/models`, "GET", init, modelsListOf);
}
function completeChat(base, body, init) {
  return read(`${areaRoot(base, "models")}/chat/completions`, "POST", init, chatCompletionOf, body);
}

// js/bridge/oracle-slots.ts
function personalByokOf(slot2) {
  if (slot2?.model && isPersonalByokModel(slot2.model)) return slot2.model;
  if (slot2?.backup_model && isPersonalByokModel(slot2.backup_model)) return slot2.backup_model;
  return null;
}
function slotPairFor(profile, tier, usageSource) {
  const slots = profile?.slots;
  const isClassify = usageSource === "oracle.classify" || usageSource === "secretary.triage" || tier === "decision";
  if (isClassify) {
    const cls = slots?.classifier;
    const parentByok = usageSource?.startsWith("secretary.") ? personalByokOf(slots?.secretary) : personalByokOf(slots?.oracle_read) ?? personalByokOf(slots?.oracle);
    return {
      primary: cls?.model || null,
      backup: cls?.backup_model || parentByok || null
    };
  }
  if (usageSource?.startsWith("secretary.")) {
    const sec = slots?.secretary;
    return { primary: sec?.model || null, backup: sec?.backup_model || null };
  }
  if (usageSource === "oracle.read") {
    const rd = slots?.oracle_read;
    const wr = slots?.oracle;
    if (rd?.model || rd?.backup_model) {
      return {
        primary: rd.model || null,
        backup: rd.backup_model || personalByokOf(wr) || null
      };
    }
  }
  const ora = slots?.oracle;
  const legacyRoot = slots === void 0 ? profile?.model ?? null : null;
  return { primary: ora?.model || legacyRoot || null, backup: ora?.backup_model || null };
}
function extractErrorDetail(rawText) {
  const trimmed2 = rawText.trim();
  if (!trimmed2) return "empty response";
  try {
    const parsed = JSON.parse(trimmed2);
    const err = parsed?.error;
    if (typeof err === "string" && err.trim()) return err.trim().slice(0, 220);
    if (err && typeof err === "object") {
      const obj6 = err;
      const msg = typeof obj6.message === "string" ? obj6.message.trim() : "";
      const code2 = typeof obj6.code === "string" ? obj6.code.trim() : typeof obj6.type === "string" ? obj6.type.trim() : "";
      if (msg && code2 && !msg.toLowerCase().includes(code2.toLowerCase()))
        return `${code2}: ${msg}`.slice(0, 220);
      if (msg || code2) return (msg || code2).slice(0, 220);
    }
    if (Array.isArray(parsed?.errors) && parsed.errors[0] && typeof parsed.errors[0] === "object") {
      const first = parsed.errors[0];
      const msg = typeof first.message === "string" ? first.message.trim() : "";
      const rule = typeof first.rule === "string" ? first.rule.trim() : "";
      if (msg && rule && !msg.toLowerCase().includes(rule.toLowerCase()))
        return `${rule}: ${msg}`.slice(0, 220);
      if (msg || rule) return (msg || rule).slice(0, 220);
    }
    if (typeof parsed?.message === "string" && parsed.message.trim()) {
      return parsed.message.trim().slice(0, 220);
    }
  } catch {
  }
  return trimmed2.replace(/\s+/g, " ").slice(0, 220);
}

// js/bridge/oracle-router.ts
var QuotaExhaustedError = class extends Error {
  status = 402;
  byokErrors;
  constructor(message = "usage_quota_exhausted", byokErrors = []) {
    super(message);
    this.name = "QuotaExhaustedError";
    this.byokErrors = byokErrors;
  }
};
var ModelFallbackExhaustedError = class extends Error {
  tierEnvVar;
  failures;
  constructor(tierEnvVar, failures) {
    super(words(ORACLE_WORDS).modelFallbackExhausted(tierEnvVar, failures));
    this.name = "ModelFallbackExhaustedError";
    this.tierEnvVar = tierEnvVar;
    this.failures = failures;
  }
};
function isPersonalByokModel(id) {
  return /^@[^/\s]+\/\S+/.test(id.trim());
}
var DEFAULT_FAST_FLASH = [
  "qwen3.7-flash",
  "qwen4-35b-a3b-noreason",
  "deepseek-v4.1-flash",
  "deepseek-4.1-flash",
  "glm-5.3-flash"
];
var TIER_PREFERENCES = {
  decision: [...DEFAULT_FAST_FLASH],
  flash: [...DEFAULT_FAST_FLASH],
  craft: [...DEFAULT_FAST_FLASH, "gpt-6.1-terra", "claude-sonnet-5-5"],
  critique: [...DEFAULT_FAST_FLASH, "claude-sonnet-5-5", "gpt-6.1-sol", "gemini-4-carbon-medium"],
  architect: [...DEFAULT_FAST_FLASH, "claude-opus-5-5", "claude-sonnet-5-5", "gpt-6.1-sol"]
};
var TIER_ENV = {
  decision: "ORACLE_MODEL_DECISION",
  flash: "ORACLE_MODEL_FLASH",
  craft: "ORACLE_MODEL_CRAFT",
  critique: "ORACLE_MODEL_CRITIQUE",
  architect: "ORACLE_MODEL_ARCHITECT"
};
var catalogCache = /* @__PURE__ */ new Map();
var companionCache = /* @__PURE__ */ new Map();
var deadChatModels = /* @__PURE__ */ new Map();
var CATALOG_TTL_MS = 5 * 6e4;
var COMPANION_TTL_MS = 6e4;
var DEAD_HTTP_STATUSES = /* @__PURE__ */ new Set([400, 401, 403, 404, 410]);
var LIMIT_REFUSAL_RE = /weekly\/monthly limit exhausted|limit exhausted|insufficient_quota|subscription_expired|quota_exceeded|rate_limit/i;
var DEAD_LIMIT_RE = /weekly\/monthly limit exhausted|subscription_expired|insufficient_quota/i;
var tokenCacheKey = (token) => patShaOf(token) ?? "anon";
function modelOriginLabel(model, trippedLimit) {
  const m = /^(@[^/\s]+)\/\S+/.exec(model.trim());
  return words(ORACLE_WORDS).modelOriginLabel(m ? m[1] : null, trippedLimit);
}
function parseJson(raw) {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function oracleApiBases() {
  const out2 = [];
  const explicit = envOf(envName("ORACLE_API_BASE"))?.trim();
  if (explicit) out2.push(explicit.replace(/\/+$/, ""));
  for (const b of apisOf()) out2.push(b);
  if (CFG.serverUrl.includes("://mcp.")) {
    out2.push(apiBase(CFG.serverUrl.replace("://mcp.", "://app.")));
  }
  out2.push(apiBase(CFG.serverUrl));
  return [...new Set(out2)];
}
async function resolveBearer() {
  const cur = bearer();
  if (cur) return cur;
  const refreshed = await ensureAuth(null, { interactive: false }).catch(() => null);
  return refreshed?.access_token ?? bearer();
}
async function catalogFor(base, token) {
  const cacheKey = `${base}::${tokenCacheKey(token)}`;
  const cached = catalogCache.get(cacheKey);
  if (cached && Date.now() - cached.at < CATALOG_TTL_MS) return cached.ids;
  const res = await listModels(base, {
    headers: {
      authorization: `Bearer ${token}`,
      "user-agent": `${CFG.clientName}/${BUILD}`
    },
    signal: AbortSignal.timeout(8e3)
  }).catch(() => null);
  if (!res?.ok) return null;
  const list = await res.json();
  if (!list?.data.length) return null;
  const ids2 = new Set(list.data.map((m) => m.id));
  catalogCache.set(cacheKey, { at: Date.now(), ids: ids2 });
  return ids2;
}
async function companionFor(base, token) {
  const cacheKey = `${base}::${tokenCacheKey(token)}`;
  const cached = companionCache.get(cacheKey);
  if (cached && Date.now() - cached.at < COMPANION_TTL_MS) {
    return { profile: cached.profile };
  }
  const res = await myCompanion(base, {
    headers: {
      authorization: `Bearer ${token}`,
      "user-agent": `${CFG.clientName}/${BUILD}`
    },
    signal: AbortSignal.timeout(4e3)
  }).catch(() => null);
  if (!res?.ok) {
    return { profile: null };
  }
  const profile = await res.json().catch(() => null);
  companionCache.set(cacheKey, { at: Date.now(), profile });
  return { profile };
}
function orderedTierFallbacks(tier, available) {
  const prefs = TIER_PREFERENCES[tier];
  const platformPrefs = prefs.filter((id) => !isPersonalByokModel(id));
  if (!available || !available.size)
    return (platformPrefs.length ? platformPrefs : prefs).slice(0, 3);
  const matchedPlatform = platformPrefs.filter((id) => available.has(id));
  return matchedPlatform.length ? matchedPlatform : platformPrefs.slice(0, 2);
}
function candidatesForTier(tier, available, opts) {
  const pinned = envOf(envName(TIER_ENV[tier]))?.trim();
  const ordered = orderedTierFallbacks(tier, available);
  const slot2 = opts?.slot;
  const head2 = [];
  if (pinned) head2.push(pinned);
  if (slot2?.primary) head2.push(slot2.primary);
  else if (slot2?.backup && ordered.length > 0 && !isPersonalByokModel(ordered[0])) {
    head2.push(ordered[0]);
  }
  if (slot2?.backup) head2.push(slot2.backup);
  return [.../* @__PURE__ */ new Set([...head2, ...ordered])];
}
async function completeWithTier(tier, messages, opts) {
  const token = await resolveBearer();
  if (!token) throw new Error("no active authorization token");
  const tokenKey = tokenCacheKey(token);
  const bases = oracleApiBases();
  const errors = [];
  const byokErrors = [];
  let sawPlatform402 = false;
  for (const base of bases) {
    const [available, companion] = await Promise.all([
      catalogFor(base, token),
      companionFor(base, token)
    ]);
    const slot2 = slotPairFor(companion.profile, tier, opts.usageSource);
    const allCandidates = candidatesForTier(tier, available, { slot: slot2 });
    const skippedErrors = [];
    const skippedByokErrors = [];
    const liveCandidates = [];
    for (const m of allCandidates) {
      const dead = deadChatModels.get(`${base}::${tokenKey}::${m}`);
      if (dead && Date.now() - dead.at <= CATALOG_TTL_MS) {
        skippedErrors.push(dead.error);
        if (dead.byokError) skippedByokErrors.push(dead.byokError);
      } else {
        liveCandidates.push(m);
      }
    }
    const models = liveCandidates.length ? liveCandidates : allCandidates;
    if (liveCandidates.length) {
      errors.push(...skippedErrors);
      byokErrors.push(...skippedByokErrors);
    }
    let basePlatform402 = false;
    let baseSawPlatform402 = false;
    const effectiveMaxTokens = opts.maxTokens ? Math.max(opts.maxTokens, 1024) : void 0;
    const disableThinking = (tier === "decision" || tier === "flash" || opts.usageSource === "oracle.classify" || opts.usageSource === "secretary.triage") && !opts.tools?.length;
    for (const model of models) {
      const personal = isPersonalByokModel(model);
      const deadKey = `${base}::${tokenKey}::${model}`;
      if (basePlatform402 && !personal) continue;
      const headers2 = {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        "user-agent": `${CFG.clientName}/${BUILD}`,
        "x-session-id": opts.sessionKey,
        ...opts.usageSource ? {
          "x-nks-usage-source": opts.usageSource,
          "x-nks-usage-surface": opts.usageSurface ?? "mcp"
        } : {}
      };
      const baseReq = {
        model,
        messages,
        ...opts.tools?.length ? { tools: opts.tools, tool_choice: "auto" } : {},
        temperature: opts.temperature ?? 0.1,
        ...effectiveMaxTokens ? { max_tokens: effectiveMaxTokens } : {}
      };
      const sendReq = (withThinkingOff) => completeChat(
        base,
        withThinkingOff ? { ...baseReq, reasoning: { enabled: false } } : baseReq,
        {
          headers: headers2,
          signal: AbortSignal.timeout(Math.min(CFG.timeoutMs, 9e4))
        }
      );
      let res = await sendReq(disableThinking).catch((e) => {
        const detail2 = e.message || "network error";
        const entry2 = `${model} (${modelOriginLabel(model, LIMIT_REFUSAL_RE.test(detail2))}, ${base}: ${detail2})`;
        errors.push(entry2);
        if (personal) byokErrors.push(entry2);
        return null;
      });
      if (disableThinking && res && !res.ok && res.status === 400) {
        res = await sendReq(false).catch((e) => {
          const detail2 = e.message || "network error";
          const entry2 = `${model} (${modelOriginLabel(model, LIMIT_REFUSAL_RE.test(detail2))}, ${base}: ${detail2})`;
          errors.push(entry2);
          if (personal) byokErrors.push(entry2);
          return null;
        });
      }
      if (!res) continue;
      if (!res.ok) {
        const rawBody2 = await res.text().catch(() => "");
        const detail2 = extractErrorDetail(rawBody2);
        const trippedLimit2 = res.status === 402 || res.status === 429 || LIMIT_REFUSAL_RE.test(rawBody2) || LIMIT_REFUSAL_RE.test(detail2);
        const entry2 = `${model} (${modelOriginLabel(model, trippedLimit2)}, HTTP ${res.status}: ${detail2})`;
        errors.push(entry2);
        if (personal) byokErrors.push(entry2);
        if (res.status === 402 && !personal) {
          sawPlatform402 = true;
          baseSawPlatform402 = true;
          basePlatform402 = true;
          continue;
        }
        if (DEAD_HTTP_STATUSES.has(res.status) || personal && res.status === 402 || DEAD_LIMIT_RE.test(rawBody2) || DEAD_LIMIT_RE.test(detail2)) {
          deadChatModels.set(deadKey, {
            at: Date.now(),
            error: entry2,
            ...personal ? { byokError: entry2 } : {}
          });
        }
        continue;
      }
      const rawBody = await res.text().catch(() => "");
      const rawJson = parseJson(rawBody);
      const parsed = chatCompletionOf(rawJson);
      const nonStarved = parsed?.choices?.some(
        (c) => !(c.finish_reason === "length" && !c.message.content?.trim() && !c.message.tool_calls?.length)
      );
      if (parsed?.choices?.length && nonStarved) {
        deadChatModels.delete(deadKey);
        return { completion: parsed, model: parsed.model || model, base };
      }
      const hasJsonError = Boolean(
        rawJson && typeof rawJson === "object" && ("error" in rawJson || "errors" in rawJson)
      );
      const emptyLabel = words(ORACLE_WORDS).modelEmptyChoices();
      const detail = hasJsonError ? extractErrorDetail(rawBody) : emptyLabel;
      const trippedLimit = LIMIT_REFUSAL_RE.test(rawBody) || LIMIT_REFUSAL_RE.test(detail);
      const entry = hasJsonError ? `${model} (${modelOriginLabel(model, trippedLimit)}, HTTP ${res.status}: ${detail})` : `${model} (${modelOriginLabel(model, false)}: ${emptyLabel})`;
      if (DEAD_LIMIT_RE.test(rawBody) || DEAD_LIMIT_RE.test(detail)) {
        deadChatModels.set(deadKey, {
          at: Date.now(),
          error: entry,
          ...personal ? { byokError: entry } : {}
        });
      }
      errors.push(entry);
      if (personal) byokErrors.push(entry);
    }
    if (baseSawPlatform402) break;
  }
  if (sawPlatform402) {
    throw new QuotaExhaustedError(errors.join("; ") || "usage_quota_exhausted", byokErrors);
  }
  const summary = errors.join("; ") || words(ORACLE_WORDS).noRoutableModel();
  throw new ModelFallbackExhaustedError(envName(TIER_ENV[tier]), summary);
}

// js/bridge/oracle-context.ts
var MAX_TURNS = 10;
var TAIL_BYTES = 48e3;
function oracleSessionKey(dir) {
  const raw = envOf(envName("HARNESS_SESSION"))?.trim() || envOf("BB_THREAD_ID")?.trim() || `cwd:${dir}:${sessionParentPid()}`;
  return createHash9("sha256").update(raw).digest("hex").slice(0, 24);
}
var ledgerPath = (key3) => join34(CFG.authDir, "oracle-sessions", `${key3}.json`);
function loadOracleHistory(key3) {
  try {
    const parsed = JSON.parse(readFileSync34(ledgerPath(key3), "utf8"));
    return Array.isArray(parsed?.turns) ? parsed.turns.slice(-MAX_TURNS) : [];
  } catch {
    return [];
  }
}
function readGitSummary(dir) {
  try {
    const status = execFileSync3("git", ["status", "--short", "-b"], {
      cwd: dir,
      encoding: "utf8",
      timeout: 800,
      windowsHide: true,
      stdio: ["ignore", "pipe", "ignore"]
    }).trim().split("\n").slice(0, 16).join("\n");
    return status ? status.slice(0, 900) : "";
  } catch {
    return "";
  }
}
function discoverClaudeProjectTranscript(dir, sess) {
  const slug2 = dir.replace(/[^a-zA-Z0-9]/g, "-");
  const folder = join34(homedir11(), ".claude", "projects", slug2);
  try {
    if (!existsSync10(folder)) return null;
    if (sess) {
      const exact = join34(folder, `${sess}.jsonl`);
      if (existsSync10(exact)) return exact;
    }
    let newestPath = null;
    let newestMtime = -1;
    for (const f of readdirSync9(folder)) {
      if (!f.endsWith(".jsonl") || f.startsWith("agent-")) continue;
      const full = join34(folder, f);
      const st = statSync11(full);
      if (st.mtimeMs > newestMtime) {
        newestMtime = st.mtimeMs;
        newestPath = full;
      }
    }
    return newestPath;
  } catch {
    return null;
  }
}
function discoverTranscriptFile(explicitPath, dir) {
  const fromArg = explicitPath?.trim();
  if (fromArg && existsSync10(fromArg)) return fromArg;
  const explicit = envOf(envName("HARNESS_TRANSCRIPT"))?.trim();
  if (explicit && existsSync10(explicit)) return explicit;
  const sess = envOf(envName("HARNESS_SESSION"))?.trim();
  if (sess) {
    const piRoot = join34(homedir11(), ".pi", "agent", "sessions");
    try {
      for (const sub of readdirSync9(piRoot, { withFileTypes: true })) {
        if (!sub.isDirectory()) continue;
        const folder = join34(piRoot, sub.name);
        const hit = readdirSync9(folder).find((f) => f.includes(sess) && f.endsWith(".jsonl"));
        if (hit) return join34(folder, hit);
      }
    } catch {
    }
  }
  return dir ? discoverClaudeProjectTranscript(dir, sess) : null;
}
function readTranscriptTailBytes(path2, maxBytes = TAIL_BYTES) {
  try {
    const size = statSync11(path2).size;
    if (size <= 0) return "";
    const start = Math.max(0, size - maxBytes);
    const buf = Buffer.alloc(size - start);
    const fd = openSync2(path2, "r");
    try {
      readSync(fd, buf, 0, buf.length, start);
    } finally {
      closeSync2(fd);
    }
    const text5 = buf.toString("utf8");
    return start > 0 ? text5.slice(text5.indexOf("\n") + 1) : text5;
  } catch {
    return "";
  }
}
var INLINE_THINKING_RE = /<(?:thinking|reasoning)>[\s\S]*?<\/(?:thinking|reasoning)>/gi;
var isOracleToolName = (name) => typeof name === "string" && (name === tool("oracle") || name.endsWith(`__${tool("oracle")}`));
function extractVisibleSpokenEntry(line) {
  try {
    const row = JSON.parse(line);
    if (row.isMeta || row.isSidechain || row.isCompactSummary || row.isApiErrorMessage) return null;
    const msg = row.message ?? row;
    const roleRaw = String(msg.role ?? row.type ?? "");
    if (roleRaw !== "user" && roleRaw !== "assistant") return null;
    const content = msg.content;
    let calledOracle = false;
    const oracleCallIds = [];
    let rawText = "";
    if (typeof content === "string") {
      rawText = content;
    } else if (Array.isArray(content)) {
      if (roleRaw === "user" && content.some((b) => b?.type === "tool_result")) {
        return null;
      }
      const chunks = [];
      for (const item of content) {
        const c = item;
        if ((c.type === "tool_use" || c.type === "toolCall") && isOracleToolName(c.name)) {
          calledOracle = true;
          if (typeof c.id === "string" && c.id) oracleCallIds.push(c.id);
        }
        if (c.type === "text" && typeof c.text === "string") chunks.push(c.text);
      }
      rawText = chunks.join("\n");
    }
    const clean = rawText.replace(INLINE_THINKING_RE, "").trim();
    if (roleRaw === "user" && /^\s*<task-notification>/.test(clean)) return null;
    if (!clean && !calledOracle) return null;
    return {
      role: roleRaw,
      text: clean,
      calledOracle,
      ...oracleCallIds.length ? { oracleCallIds } : {}
    };
  } catch {
    return null;
  }
}
function summarizeMessageEntry(line) {
  const spoken = extractVisibleSpokenEntry(line);
  if (spoken?.text) return `[${spoken.role}] ${spoken.text.slice(0, 380)}`;
  try {
    const row = JSON.parse(line);
    const msg = row.message ?? row;
    if (String(msg.role ?? "") !== "assistant" || !Array.isArray(msg.content)) return null;
    const calls = msg.content.map((i) => i).filter(
      (c) => (c.type === "toolCall" || c.type === "tool_use") && typeof c.name === "string" && !isOracleToolName(c.name)
    ).map((c) => `call:${c.name}(${JSON.stringify(c.arguments ?? c.input ?? {}).slice(0, 90)})`);
    return calls.length ? `[assistant] ${calls.join(" | ").slice(0, 400)}` : null;
  } catch {
    return null;
  }
}
var EXEC_TOOL_RE = /"name"\s*:\s*"(?:bash|sh|zsh|run_command|execute_command|terminal|shell|exec)"/i;
function readHarnessTranscriptWindow(explicitTranscript, dir) {
  const file4 = discoverTranscriptFile(explicitTranscript, dir);
  if (!file4) return { tail: "", present: false, sawExec: false, hasUserTurn: false };
  const raw = readTranscriptTailBytes(file4);
  if (!raw) return { tail: "", present: true, sawExec: false, hasUserTurn: false };
  const sawExec = EXEC_TOOL_RE.test(raw);
  const rawLines = raw.split(/\r?\n/).filter(Boolean);
  const hasUserTurn = rawLines.some((l) => extractVisibleSpokenEntry(l)?.role === "user");
  const lines = rawLines.map(summarizeMessageEntry).filter((s) => Boolean(s));
  return {
    tail: lines.slice(-6).join("\n").slice(-2400),
    present: true,
    sawExec,
    hasUserTurn
  };
}
function sameOracleRealm(a, b) {
  const ra = a.trim().toLowerCase();
  const rb = b.trim().toLowerCase();
  if (/^r\d+$/.test(ra) && /^r\d+$/.test(rb) && ra !== rb) return false;
  const isMind = (r) => r === "mind" || /^@[^/]+\/mind$/i.test(r);
  const na = resolveMindListedRealm(canonRealm(a) || a.trim());
  const nb = resolveMindListedRealm(canonRealm(b) || b.trim());
  if (!na || !nb) return false;
  if (isMind(na) !== isMind(nb)) return false;
  if (isMind(na)) return na === nb || na === "mind" || nb === "mind";
  if (na === nb) return true;
  if (na.startsWith("@") && nb.startsWith("@")) return false;
  if (/^r\d+$/.test(na) && nb.startsWith("@")) return true;
  if (/^r\d+$/.test(nb) && na.startsWith("@")) return true;
  if (!na.startsWith("@") && nb.endsWith(`/${na}`)) return true;
  if (!nb.startsWith("@") && na.endsWith(`/${nb}`)) return true;
  return false;
}
function buildOracleContext(argRealm, argCwd, explicitTranscript) {
  const dir = typeof argCwd === "string" && argCwd.trim() ? argCwd.trim() : sessionCwd();
  const sessionKey = oracleSessionKey(dir);
  const bound2 = findBindingUpward(dir, COVER, CFG.authDir);
  const binding = bound2?.data ?? {};
  const explicitRealm = typeof argRealm === "string" && argRealm.trim() ? argRealm.trim() : null;
  const realm = explicitRealm ?? binding.graph ?? state3.standing?.realm ?? null;
  const matchesBinding = !explicitRealm || Boolean(binding.graph && sameOracleRealm(explicitRealm, binding.graph));
  const matchesStanding = Boolean(
    state3.standing?.realm && realm && sameOracleRealm(realm, state3.standing.realm)
  );
  const holon = matchesBinding ? binding.holon ?? null : null;
  const role2 = (matchesBinding ? binding.agent_role : void 0) ?? (matchesStanding && state3.standing?.karta != null ? String(state3.standing.karta) : null);
  const seat2 = matchesStanding && state3.standing?.name ? `${state3.standing.realm} #${state3.standing.karta} ${state3.standing.name}` : null;
  const tw = readHarnessTranscriptWindow(explicitTranscript, dir);
  const claudeTranscript = !sessionOfBridge() ? discoverClaudeProjectTranscript(dir, envOf(envName("HARNESS_SESSION"))?.trim()) : null;
  const harnessSessionId = sessionOfBridge() || (claudeTranscript ? basename7(claudeTranscript, ".jsonl") : null);
  return {
    sessionKey,
    harnessSessionId,
    dir,
    binding,
    realm,
    holon,
    role: role2,
    seat: seat2,
    history: loadOracleHistory(sessionKey),
    gitSummary: readGitSummary(dir),
    transcriptTail: tw.tail,
    transcriptPresent: tw.present,
    transcriptSawExec: tw.sawExec,
    transcriptHasUserTurn: tw.hasUserTurn
  };
}

// js/bridge/oracle-schemas.ts
import { appendFileSync as appendFileSync5, mkdirSync as mkdirSync20 } from "node:fs";
import { join as join35 } from "node:path";

// js/bridge/mediator-outcome.ts
var META = method("mediator");

// js/shared/regex.ts
var escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// js/bridge/standtool.ts
var STAND_TOOL_NAME = tool("stand");

// js/bridge/moment.ts
var WRITE_TOOL = new RegExp(`^${escapeRe(TOOL_PREFIX)}(add_[a-z_]+|batch)$`);
var FORMER_MOMENTS = Object.values(MOMENT).flatMap((w) => w.formerMoments());

// js/bridge/oracle-schemas.ts
var READ_ONLY_ACTION_ENUMS = {
  [tool("history")]: ["realm", "node", "delta", "invert"],
  [tool("case")]: ["read", "history", "mine", "at"],
  [tool("channel")]: ["list"]
};
function recordOracleTrace(row) {
  try {
    mkdirSync20(CFG.authDir, { recursive: true, mode: 448 });
    appendFileSync5(join35(CFG.authDir, "oracle-traces.jsonl"), JSON.stringify(row) + "\n", {
      mode: 384
    });
  } catch {
  }
}

// js/bridge/secretary-inbound.ts
var MAX_INBOX = 30;
var inbound = scoped(() => ({
  inboxRing: [],
  pendingBatch: null,
  pendingTimer: null
}));
function windowMs() {
  const n2 = Number(envOf(envName("SECRETARY_WINDOW_MS")));
  return Number.isFinite(n2) && n2 >= 10 ? n2 : 900;
}
function directMetaText(it) {
  if (it.room || !it.messageId) return "";
  return ` msg_id=${it.messageId}${it.realm ? ` realm=${it.realm}` : ""}${it.karta ? ` role=#${it.karta}` : ""}`;
}
function toDirectReply(it) {
  if (it.room || !it.messageId || !it.hasReplySeat) return void 0;
  return {
    messageId: it.messageId,
    author: it.author,
    ...it.karta ? { karta: it.karta } : {},
    ...it.realm ? { realm: it.realm } : {}
  };
}
function shouldFilterThroughSecretary(data) {
  if (!hasSecretary() || CFG.capabilities?.has("case")) return false;
  const targetSeat = data.kind === "frame" && typeof data.frame?.realm === "string" ? {
    realm: data.frame.realm,
    karta: data.frame.karta_seq ?? state3.standing?.karta,
    name: typeof data.frame.to_standing === "string" ? data.frame.to_standing.replace(/^.*:/, "") : state3.standing?.name
  } : state3.standing;
  if (isServerScreened(targetSeat)) return false;
  if (data.secretaryDelivery) return false;
  if (data.kind === "frame") {
    const f = data.frame;
    if (f?.order) return false;
    const t = data.frame?.type;
    if (t === "hello" || t === "status" || t === "life_check") return false;
    if (isGraphInbox(data.frame ?? null)) return false;
    return true;
  }
  return data.kind === "backlog" || data.kind === "stale";
}
function nonEmpty(v) {
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  if (typeof v === "string" && v.trim()) return v.trim();
  return void 0;
}
function summarizeFrame(f, fallbackText) {
  if (!f && !fallbackText.trim()) return null;
  const rec7 = f ?? {};
  const roomObj = rec7.room && typeof rec7.room === "object" ? rec7.room : null;
  const room = String(roomObj?.seq ?? roomObj?.id ?? rec7.room ?? "").replace(/^[^\d]+/, "");
  const prov = rec7.provenance && typeof rec7.provenance === "object" ? rec7.provenance : null;
  const line = rec7.line && typeof rec7.line === "object" ? rec7.line : null;
  const lineAuthor = line?.author && typeof line.author === "object" ? line.author : null;
  const fromPerson = Boolean(prov?.from_person || lineAuthor?.person || rec7.person);
  const replySeat = nonEmpty(prov?.from_standing) ?? nonEmpty(lineAuthor?.standing);
  const author = replySeat ?? nonEmpty(lineAuthor?.name) ?? nonEmpty(rec7.from) ?? (fromPerson ? "human" : "peer");
  const messageId = !room ? nonEmpty(rec7.id) : void 0;
  const realm = !room ? nonEmpty(rec7.realm ?? roomObj?.realm) : void 0;
  const rawKarta = !room ? nonEmpty(prov?.from_karta_seq) ?? (fromPerson ? nonEmpty(prov?.user_karta_seq) : void 0) : void 0;
  const karta = rawKarta ? rawKarta.replace(/^#/, "") : void 0;
  const kind2 = String(rec7.event_kind ?? rec7.kind ?? rec7.type ?? "message");
  const body = String(rec7.body ?? rec7.text ?? line?.done ?? fallbackText ?? "").replace(/\s+/g, " ").trim().slice(0, 500);
  const joinedOrLeft = !body && (kind2 === "room.joined" || kind2 === "room.left");
  return {
    at: (/* @__PURE__ */ new Date()).toISOString(),
    room,
    author,
    ...replySeat ? { hasReplySeat: true } : {},
    fromPerson,
    addressed: joinedOrLeft ? false : f ? addressedToMine(f) : false,
    kind: kind2,
    text: joinedOrLeft ? `${kind2} (${author})` : body || kind2,
    ...messageId ? { messageId } : {},
    ...realm ? { realm } : {},
    ...karta ? { karta } : {}
  };
}
function extractItems(ev) {
  if (Array.isArray(ev.frames) && ev.frames.length) {
    return ev.frames.map((f) => summarizeFrame(f, "")).filter((x) => Boolean(x));
  }
  const single = summarizeFrame(ev.frame, ev.text ?? ev.raw ?? "");
  return single ? [single] : [];
}
function parseDecisionJson(raw) {
  const cleaned = raw.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  const s = cleaned.indexOf("{");
  const e = cleaned.lastIndexOf("}");
  if (s < 0 || e <= s) return null;
  try {
    return JSON.parse(cleaned.slice(s, e + 1));
  } catch {
    return null;
  }
}
async function flushInboundBatch() {
  const st = inbound;
  st.pendingTimer = null;
  const current = st.pendingBatch;
  st.pendingBatch = null;
  if (!current || !current.items.length) return;
  const started = Date.now();
  const P4 = words(SECRETARY_PROMPTS);
  const mySeat = state3.standing?.name ?? "";
  const active = current.items.filter((it) => !(mySeat && it.author === mySeat && !it.fromPerson));
  if (!active.length) return;
  const hasHuman = active.some((it) => it.fromPerson);
  const hasClosing = active.some((it) => /closing|closed/i.test(it.kind));
  const hasDirectAsk = active.some((it) => it.addressed && /ask|question|answer/i.test(it.kind));
  const hasDirectAnswer = active.some((it) => it.addressed && /\banswer\b/i.test(it.kind));
  const onlyBarePeerAck = !hasHuman && !hasClosing && active.every(
    (it) => /\back\b/i.test(it.kind) && (!it.text || it.text.toLowerCase() === it.kind.toLowerCase())
  );
  if (onlyBarePeerAck) {
    for (const it of active) {
      st.inboxRing.push({ ...it, posture: "silent" });
      while (st.inboxRing.length > MAX_INBOX) st.inboxRing.shift();
    }
    return;
  }
  const ctx = buildOracleContext(void 0, void 0);
  const eventLines = active.map(
    (it, idx) => `${idx + 1}. [case=${it.room || "-"}${directMetaText(it)} kind=${it.kind} from=${it.author} from_person=${it.fromPerson} addressed_to_me=${it.addressed}] ${it.text}`
  ).join("\n");
  const userMsg = [
    `Held seat: ${mySeat || "none"} (role #${ctx.role ?? "?"})`,
    ctx.gitSummary ? `Active git worktree:
${ctx.gitSummary}` : "",
    ctx.transcriptTail ? `Main session recent activity:
${ctx.transcriptTail.slice(-900)}` : "",
    ctx.history.length ? `Recent graph nodes in focus: ${ctx.history.slice(-2).flatMap((h) => [...h.readNodes, ...h.writtenNodes]).map((n2) => `#${n2}`).join(", ")}` : "",
    `--- Incoming channel events (${active.length}) ---
${eventLines}`
  ].filter(Boolean).join("\n\n");
  let posture = hasHuman || hasClosing || hasDirectAsk ? "steer" : "silent";
  let summary = "";
  const models = [];
  let tokens = 0;
  try {
    const res = await completeWithTier(
      "decision",
      [
        { role: "system", content: P4.inboundTriage() },
        { role: "user", content: userMsg }
      ],
      {
        sessionKey: ctx.sessionKey,
        maxTokens: 320,
        temperature: 0,
        usageSource: "secretary.triage",
        usageSurface: "background"
      }
    );
    models.push(res.model);
    tokens = res.completion.usage?.total_tokens ?? 0;
    const parsed = parseDecisionJson(res.completion.choices[0]?.message.content ?? "");
    if (parsed?.posture === "silent" || parsed?.posture === "follow_up" || parsed?.posture === "steer") {
      posture = parsed.posture;
    }
    summary = sanitizeMediatorProse(String(parsed?.summary ?? "").trim());
  } catch {
  }
  if (hasDirectAnswer && posture !== "steer") posture = "steer";
  if ((hasHuman || hasClosing || hasDirectAsk) && posture === "silent") posture = "steer";
  if (posture !== "silent" && !summary) {
    const first = active.find((x) => x.fromPerson) ?? active.find((x) => x.addressed) ?? active[0];
    summary = P4.fallbackHumanSteer(first.room, first.author, first.text, toDirectReply(first));
  }
  if (posture !== "silent") {
    for (const it of active) {
      const rep = toDirectReply(it);
      if (!rep) continue;
      const hasAll = summary.includes(`in_reply_to=${rep.messageId}`) && summary.includes(rep.author) && (!rep.karta || summary.includes(`#${rep.karta}`)) && (!rep.realm || summary.includes(rep.realm));
      if (!hasAll) {
        summary = `${summary} ${P4.directReplyTag(rep)}`.trim();
      }
    }
  }
  for (const it of active) {
    st.inboxRing.push({ ...it, posture });
    while (st.inboxRing.length > MAX_INBOX) st.inboxRing.shift();
  }
  recordOracleTrace({
    at: (/* @__PURE__ */ new Date()).toISOString(),
    session: ctx.sessionKey,
    branch: `secretary:inbound:${posture}`,
    models,
    steps: 0,
    tokens,
    ms: Date.now() - started
  });
  if (posture === "silent") return;
  if (posture === "steer") {
    const prefix2 = P4.steerPrefix();
    const raw = summary.startsWith("[") ? summary : `${prefix2} ${summary}`;
    current.deliver({ kind: "frame", frame: null, raw, secretaryDelivery: "steer" });
    return;
  }
  const prefix = P4.followUpPrefix();
  const text5 = summary.startsWith("[") ? summary : `${prefix} ${summary}`;
  current.deliver({ kind: "backlog", text: text5, secretaryDelivery: "followUp" });
}
function enqueueSecretaryInbound(data, deliver2) {
  const st = inbound;
  const items = extractItems(data);
  if (!items.length) return;
  if (!st.pendingBatch) st.pendingBatch = { items: [], deliver: deliver2 };
  st.pendingBatch.items.push(...items);
  st.pendingBatch.deliver = deliver2;
  if (!st.pendingTimer) {
    st.pendingTimer = setTimeout(() => void flushInboundBatch(), windowMs());
    st.pendingTimer.unref?.();
  }
}

// js/bridge/doorout.ts
function rawNotify(level, data) {
  emit({
    jsonrpc: "2.0",
    method: "notifications/message",
    // A wake takes the session's missed hints open now (hints.ts).
    params: { level, logger: LOGGERS.channel, data: stampHints(data) }
  });
}
function notify(level, data) {
  if (level === "info" && shouldFilterThroughSecretary(data)) {
    enqueueSecretaryInbound(data, (mediated) => rawNotify(level, mediated));
    return;
  }
  rawNotify(level, data);
}
var keyed = (d, ev) => d === H.door ? ev : { ...ev, key: d.key };
function frameEvent(raw, frame, seen2) {
  return {
    kind: "frame",
    raw,
    frame,
    ...isGraphInbox(frame) ? { seen: seen2, marks: deliveryKeys(frame) } : {}
  };
}
var batchOut = (d, marks, doors3) => (ev, carried) => {
  const give = () => {
    if (marks) for (const k of ev.marks ?? []) noteSeen(d.seenPath, k, d.seen);
    if (doors3) d.broadcast(ev);
    notify("info", keyed(d, ev));
  };
  const raws = ev.raw ? [ev.raw] : (carried ?? ev.frames ?? []).map((f) => JSON.stringify(f));
  if (!giveOut(d, null, give, raws, true)) give();
};

// js/bridge/frametypes.ts
var PASSED_ON = /* @__PURE__ */ new Set(["message", "hello", "status", "life_check"]);
function unknownType(frame) {
  if (typeof frame?.type !== "string" || PASSED_ON.has(frame.type)) return false;
  log(`frame of an unknown type ${frame.type} — passed to no one`);
  return true;
}

// js/bridge/handoff.ts
var pending = /* @__PURE__ */ new Set();
function keepUntilEvicted(holder, key3, statusUrl2, spillNative) {
  const path2 = spoolFilePathOf(CFG.authDir, key3);
  const door = socketPathOf(CFG.authDir, key3);
  openSpool(path2);
  const spilled = spillHeld((raw) => spoolFrame(path2, raw));
  if (spilled) log(`place ${key3}: ${spilled} frame(s) held by the gate go to the handover spool`);
  const native = spillNative?.((raw) => spoolFrame(path2, raw));
  let timer;
  let over = false;
  const done2 = new Promise((resolve18) => {
    const end = (why, after2) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      void Promise.allSettled([native, after2]).then(() => {
        closeSpool(path2);
        log(`place ${key3} handed over: ${why}`);
        resolve18();
      });
    };
    timer = setTimeout(() => {
      const cleared = statusUrl2 ? clearBusy(key3, statusUrl2, door) : void 0;
      end(`no successor took the socket in ${HANDOFF_MS / 1e3}s — closed`, cleared);
      holder.close("the successor did not take the place");
    }, HANDOFF_MS);
    holder.handOff(
      (raw) => spoolFrame(path2, raw),
      (code2) => end(
        code2 === EVICTED_CODE ? "the successor took the socket (close 4000)" : `the socket closed (${code2})`
      )
    );
  });
  pending.add(done2);
}
async function clearBusy(key3, statusUrl2, door) {
  if (onDispatcher(statusUrl2))
    return log(`place ${key3}: busy line left — the dispatcher's channel`);
  if (await localSocketAlive(door)) {
    log(`place ${key3}: busy line left — the successor's door is up`);
    return;
  }
  const st = await publishStatusTo(statusUrl2, "", 3e3);
  log(`place ${key3}: ${st.ok ? "busy line cleared" : `busy line not cleared — ${st.body}`}`);
}
function letGo2(holder, keepFor, reason2, statusUrl2 = null, spillNative) {
  if (holder && keepFor) return keepUntilEvicted(holder, keepFor, statusUrl2, spillNative);
  if (holder?.alive) E.pulse?.("last", holder);
  holder?.close(reason2);
}
function takeSpool(key3, primary, feed) {
  for (const k of [...formerKeysOf(key3), key3])
    drainSpool(spoolFilePathOf(CFG.authDir, k), (raw, frame) => {
      const p = primary();
      if (!p || !sayStray(raw, frame, p)) feed(raw, frame);
    });
}
function sayStray(raw, frame, p) {
  const to = strayOf(frame, p);
  if (!to) return false;
  const text5 = words(HANDOFF).strayFrame(String(frame?.id ?? "?"), to, p.door.key, raw);
  log(text5);
  const ev = { kind: "note", text: text5 };
  p.door.broadcast(ev);
  emit({
    jsonrpc: "2.0",
    method: "notifications/message",
    params: { level: "info", logger: LOGGERS.channel, data: ev }
  });
  return true;
}
function holdStray(raw, frame, primary, feedAgain) {
  const p = primary();
  if (!p || !strayOf(frame, p)) return false;
  return liveWhenFree(() => {
    const now2 = primary();
    if (now2 && !sayStray(raw, frame, now2)) feedAgain();
  });
}

// js/bridge/lifeseat.ts
function nameWarnedSeat(frame, primary) {
  if (!frame || !isLifeCheck(frame)) return;
  if (typeof frame.to_standing === "string" && frame.to_standing) return;
  const id = typeof frame.to_standing_id === "string" ? frame.to_standing_id : "";
  const seat2 = id ? [primary, ...extraPlaces()].find((p) => p.door.standingId === id) : void 0;
  if (seat2?.standing.name) frame.to_standing = seat2.standing.name;
}
function withSeatRealm(full, door, primary) {
  const seat2 = [primary, ...extraPlaces()].find((p) => p.door === door);
  return full?.type === "message" && full.room && !full.realm && seat2 ? { ...full, realm: seat2.standing.realm } : full;
}
function routeNamed(frame, primary) {
  nameWarnedSeat(frame, primary);
  return routeFrame(frame, primary);
}

// js/bridge/hold.ts
function keyFor() {
  const s = state3.standing;
  return s ? keyOf(s.realm, s.karta, s.name ?? "") : ENV_KEY;
}
var channel = () => H.currentUrl ? { url: H.currentUrl, statusUrl: H.currentStatusUrl, cwd: H.standCwd } : null;
var ledKey = () => H.currentKey;
var doorHooks = {
  onAttach: () => {
    for (const fn of H.attachHooks) fn();
  },
  lateEvent: () => H.evictedKey ? H.evictedEvent : null,
  onError: (text5) => {
    log(text5);
    notify("error", { kind: "note", text: text5 });
  }
};
var doors = () => [
  ...H.door ? [H.door] : [],
  ...extraPlaces().map((p) => p.door)
];
function isOwn(realm, karta, name) {
  const s = state3.standing;
  if (!H.currentKey) return false;
  if (extraOf(realm, karta, name)) return true;
  return !!s && (s.realm === realm || sameRealm2(s.realm, realm)) && String(s.karta) === String(karta) && (s.name ?? "") === name && H.currentKey === keyFor();
}
function holdsStanding(realm, karta, name) {
  return !!H.holder?.alive && !H.unheard && isOwn(realm, karta, name);
}
function wasEvicted(realm, karta, name) {
  return !!H.evictedKey && H.evictedKey === H.currentKey && isOwn(realm, karta, name);
}
var heldPlaces = () => [
  ...H.door && state3.standing ? [{ key: H.door.key, realm: state3.standing.realm, primary: true }] : [],
  ...extraPlaces().map((p) => ({ key: p.door.key, realm: p.standing.realm, primary: false }))
];
var besideKeyIn = (realm) => extraIn(realm)?.door.key ?? null;
var isParked = (realm, karta, name) => H.parked && isOwn(realm, karta, name);
var heldKey = (realm) => (realm ? besideKeyIn(realm) : null) ?? H.currentKey;
function broadcast(ev) {
  for (const d of doors()) d.broadcast(ev);
}
function addPlace(s) {
  const ch = channel();
  const primary = state3.standing;
  if (!H.holder?.alive || !ch || !primary || !otherRealm(primary.realm, s.realm)) return null;
  return addExtra(s, ch, doorHooks, H.door?.address ?? null);
}
var standingIdIn = (realm) => (extraIn(realm)?.door ?? H.door)?.standingId ?? null;
function noteStandingId(realm, id) {
  const d = extraIn(realm)?.door ?? (state3.standing && !otherRealm(realm, state3.standing.realm) ? H.door : null);
  if (d && id) d.standingId = id;
}
var held = () => H.door && state3.standing ? { standing: state3.standing, door: H.door } : null;
function releaseStanding(reason2, forget3 = false, keepBeside = false, own = false, keepBusy = false, ended3 = false) {
  if (forget3 && H.currentKey) dropOwnHoldRecord(H.currentKey, H.currentUrl);
  const handover = !forget3 ? handoverReason() : null;
  const outgoing = handover && !ended3 ? doors() : [];
  for (const d of outgoing) d.flushBatches();
  const spillNative = outgoing.length ? bbHandover(outgoing) : void 0;
  if (!keepBeside) dropAllExtras(reason2, forget3, own, ended3);
  if (!H.holder && !H.door) return;
  void (ended3 ? H.door?.dropBatches() : H.door?.flushBatches());
  const key3 = H.currentKey ?? void 0;
  if (handover) {
    standingLog(`handed over ${H.currentKey ?? "?"}: ${handover}`);
    H.door?.broadcast({ kind: "handover", key: key3, text: handover });
  } else {
    standingLog(`released ${H.currentKey ?? "?"}: ${reason2}${forget3 ? " (record dropped)" : ""}`);
    const released2 = {
      kind: "released",
      key: key3,
      text: reason2,
      ...own && { own },
      ...ended3 && { ended: ended3 }
    };
    H.door?.broadcast(released2);
    notify("info", released2);
  }
  const busy = keepBusy ? null : H.currentStatusUrl;
  letGo2(H.holder, handover ? key3 ?? null : null, reason2, busy, spillNative);
  Object.assign(H, { holder: null, proven: false });
  for (const w of [...H.helloWaiters]) w(null);
  if (H.door) detachBbWake(H.door);
  if (!keepBeside) seatLeft(H.door?.address);
  H.door?.close();
  H.door = null;
  Object.assign(H, { parked: false, unheard: false, currentKey: null, currentUrl: null });
  Object.assign(H, { currentStatusUrl: null, evictedKey: null, evictedEvent: null });
}
function holdStanding(url, statusUrl2) {
  const key3 = keyFor();
  if (url === H.currentUrl && key3 === H.currentKey && H.holder?.alive) return key3;
  const same2 = !!H.currentKey && H.currentKey === key3;
  const previous = same2 && bbWakePossible(key3) ? H.door : null;
  const replay2 = previous?.unmarkedMessages() ?? [];
  releaseStanding(holdWords().newSocket(), !!H.currentKey && H.currentKey !== key3, same2);
  const status = statusUrl2 || statusUrl(url);
  Object.assign(H, { currentKey: key3, currentUrl: url, currentStatusUrl: status });
  H.door = new Door(key3, doorHooks);
  if (previous) H.door.seen = previous.seen;
  for (const { raw, frame } of replay2) H.door.push(raw, frame);
  H.door.open();
  restoreHints(CFG.authDir, key3, url);
  const s = state3.standing;
  if (s)
    writeHoldRecord(key3, {
      status: readHoldRecord(key3)?.status,
      realm: s.realm,
      karta: s.karta,
      name: s.name ?? "",
      url,
      statusUrl: H.currentStatusUrl,
      cwd: H.standCwd ?? readHoldRecord(key3)?.cwd,
      client: harnessName(),
      key: key3,
      left: false,
      // held again: the leave mark is cleared
      spawned_for: launchPairOf(s)
    });
  const ch = channel();
  if (same2 && ch) repointExtras(ch);
  if (replay2.length) expectHello();
  openHolder(url, key3);
  for (const d of doors()) attachBbWake(d);
  standingLog(`held ${key3}${H.standCwd ? ` cwd=${H.standCwd}` : ""}`);
  const place = s ? { realm: s.realm, karta: String(s.karta), name: s.name ?? "" } : void 0;
  notify("info", heldProof(key3, place));
  return key3;
}
function expectHello() {
  closeOnDrop();
  Object.assign(H, { unheard: true, proven: false });
  for (const d of doors())
    d.ring.splice(0, d.ring.length, ...d.ring.filter((r) => r.frame?.type !== "hello"));
}
function deliverTo(d, raw, frame, full) {
  const seenPath = d.seenPath;
  const id = full?.type === "message" && typeof full.id === "string" ? full.id : "";
  if (giveOut(d, full, () => deliverTo(d, raw, frame, full), [raw])) return;
  if (!d.approveGraph(raw, full) || redundantCopy(full, d)) return;
  if (unknownType(full) || countedBefore(full, d)) return;
  const again = isDelivered(id ? [id] : [], d.seen, seenPath);
  const live2 = isDirectWord(full) || isLifeCheck(full) || isGraphInbox(full);
  if (full?.type === "message" && full.stale === true && !live2)
    return again ? log(`stale frame ${id} already delivered — dropped`) : d.stale.note(full, batchOut(d, notifiedClient(), true));
  const text5 = full === frame && full?.addressed === void 0 ? raw : JSON.stringify(full);
  const hello = full?.type === "hello";
  for (const x of hello ? doors() : [d]) x.push(text5, full);
  if (hello) Object.assign(H, { unheard: false, deafKey: null, proven: true });
  if (hello) for (const w of [...H.helloWaiters]) w(full);
  const ev = frameEvent(text5, full, seenPath);
  const msg = full?.type === "message" && !again ? full : null;
  if (msg) noteRoomKind(msg);
  const toBatch = batchOut(d, false, true);
  if (msg && !notifiedClient() && batchForWatchdogs(d, text5, msg, toBatch)) return;
  if (!again) for (const x of hello ? doors() : [d]) x.broadcast(ev);
  if (full?.type === "status") return;
  if (again) return log(`frame ${id} came again — already delivered, not raised`);
  if (notifiedClient()) {
    const flushBacklog = batchOut(d, true, false);
    if (hello && Number(full.pending) > 0) d.backlog.open(Number(full.pending), flushBacklog);
    if (full?.type === "message" && !isGraphInbox(full)) {
      if (full.origin === "platform" && !isLifeCheck(full)) d.backlog.open(0, flushBacklog);
      if (d.backlog.note(full)) return;
    }
    if (!isGraphInbox(full)) for (const k of deliveryKeys(full)) noteSeen(seenPath, k, d.seen);
  }
  notify("info", keyed(d, ev));
}
function forgetSeat2(reason2) {
  releaseStanding(reason2, true, false, true);
  state3.standing = null;
  state3.standingSession = null;
}
function releasedAsOwn(what) {
  if (H.revokingOwn) {
    log(
      `standing revoked by this session — released quietly, binding forgotten (${state3.standing?.name ?? "unnamed"}; ${what} arrived before the answer)`
    );
    forgetSeat2(holdWords().revokedOwn());
    return true;
  }
  if (H.closingOwn) {
    log(`channel closed by this session — released quietly (${what} arrived before the answer)`);
    forgetSeat2(holdWords().closedOwn());
    return true;
  }
  return false;
}
function openHolder(url, key3) {
  H.holder = holdChannel(
    bindAll({
      url,
      onDropped: expectHello,
      onFrame: function onFrame(raw, frame) {
        void Promise.resolve(stampOrigin(frame)).then((full) => {
          if (full?.type === "life_check") return E.life?.(full);
          if (full?.type === "standing_ended") return E.stop?.(key3, 0, "", full);
          if (E.order?.(url, full)) return;
          const primary = held();
          if (!primary) return H.door ? deliverTo(H.door, raw, frame, full) : void 0;
          if (full?.type === "hello") learnFromHello(full, primary);
          if (holdStray(raw, full, held, () => onFrame(raw, frame))) return;
          const { door: d, note: note3 } = routeNamed(full?.type === "hello" ? null : full, primary);
          if (!d) return E.pulse?.("frame");
          if (note3) {
            log(note3);
            d.broadcast({ kind: "note", text: note3 });
          }
          deliverTo(d, raw, frame, withSeatRealm(full, d, primary));
          E.pulse?.(full?.type === "hello" ? "hello" : "frame");
          if (full?.type === "hello") drainWhenFree(() => takeSpool(key3, held, onFrame));
        });
      },
      onEvicted: (code2) => {
        standingLog(`evicted ${key3}: close ${code2}`);
        H.evictedKey = key3;
        for (const d of doors()) seatLeft(d.address);
        dropOwnHoldRecord(key3, url);
        E.next?.(key3, url, code2);
      },
      onStopped: (code2, reason2) => {
        if (releasedAsOwn(`close ${code2}`)) return;
        if (E.stop) E.stop(key3, code2, reason2);
        else forgetSeat2(`close ${code2}`);
      },
      onDeadToken: (code2) => {
        if (H.resuming > 0) {
          log(`hold record for ${key3} is dead at the platform (close ${code2}) — dropped`);
          releaseStanding(holdWords().resumeFailed(), true);
          return;
        }
        const text5 = deadWord(code2);
        log(text5);
        standingLog(`dead ${key3}: close ${code2}`);
        const ev = { kind: "dead", code: code2, text: text5 };
        broadcast(ev);
        notify("error", ev);
        Object.assign(H, { deafKey: key3, deadPlaces: [...state3.places] });
        releaseStanding(holdWords().tokenDead(), true);
      },
      onServiceAlive: (version) => {
        const text5 = holdWords().alive(version);
        log(text5);
        const ev = { kind: "alive", version, text: text5 };
        broadcast(ev);
        notify("warning", ev);
      },
      onNote: (text5) => {
        log(text5);
        broadcast({ kind: "note", text: text5 });
      },
      // Hang: a line waking the agent for the Monitor watchdog; pi and OpenCode show the human a notification that does not wake the agent (#5380).
      onHung: (text5) => {
        log(text5);
        broadcast({ kind: "note", text: text5 });
        notify("warning", { kind: "note", text: text5 });
      }
    })
  );
}

// js/shared/graph-receipt.ts
import { lstatSync as lstatSync5, realpathSync as realpathSync5 } from "node:fs";
import { basename as basename8, dirname as dirname15, isAbsolute as isAbsolute4, resolve as resolve14 } from "node:path";
var receipts = /* @__PURE__ */ new WeakMap();
function carryGraphReceipt(frame, seen2, root) {
  if (frame && isGraphInbox(frame) && typeof seen2 === "string")
    receipts.set(frame, { path: seen2, root });
}
function receiptGraph(frames) {
  const paths = /* @__PURE__ */ new Map();
  for (const f of frames) {
    const receipt2 = receipts.get(f);
    if (!receipt2) continue;
    const { path: path2, root } = receipt2;
    if (!isAbsolute4(path2) || dirname15(resolve14(path2)) !== resolve14(standingsDirOf(root)) || !/^[a-f0-9]{16}(?:\.[a-f0-9]{8})?\.seen$/.test(basename8(path2)) || realpathSync5(dirname15(path2)) !== resolve14(realpathSync5(root), "standings"))
      throw new Error("graph receipt outside its bridge standings directory");
    try {
      if (lstatSync5(path2).isSymbolicLink()) throw new Error("graph receipt path is a link");
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
    const keys2 = paths.get(path2) ?? /* @__PURE__ */ new Set();
    for (const k of deliveryKeys(f)) keys2.add(k);
    paths.set(path2, keys2);
  }
  for (const [path2, keys2] of paths) {
    const seen2 = seenIds(path2);
    for (const k of keys2) noteSeenStrict(path2, k, seen2);
  }
}

// js/shared/softbatch.ts
function separateGraphBatch(ev) {
  const graph = ev.frames?.filter(isGraphInbox) ?? [];
  if (!graph.length) return { graph, rest: ev };
  const other = splitBatch(ev.frames ?? [], Infinity, () => false).kept.filter(
    (f) => !isGraphInbox(f)
  );
  const graphMarks2 = new Set(graph.flatMap((f) => deliveryKeys(f)));
  const text5 = !other.length ? "" : ev.kind === "stale" ? staleBatch(other, () => false, [], false).text : batchText(other);
  return {
    graph,
    rest: {
      ...ev,
      frames: other,
      marks: ev.marks?.filter((key3) => !graphMarks2.has(key3)),
      text: text5,
      body: void 0
      // its indexes point into the frames before the split
    }
  };
}

// js/opencode/childended.ts
var str6 = (v) => typeof v === "string" && v ? v : null;
function childEndedOf(frame) {
  const f = frame ?? {};
  const p = f.provenance;
  if (f.type !== "message" || p?.via !== "platform" || p.notice !== "child_ended") return null;
  const d = p.notice_data && typeof p.notice_data === "object" ? p.notice_data : {};
  const n2 = {
    standing_id: str6(d.standing_id),
    standing: str6(d.standing),
    by: str6(d.by),
    reason: str6(d.reason)
  };
  return n2.standing_id || n2.standing ? n2 : null;
}

// js/opencode/childendride.ts
var KEPT2 = 50;
var pending2 = /* @__PURE__ */ new Map();
var keys = (id) => [id, ""];
function noteEnds(session, ev) {
  const frames = ev.frames?.length ? ev.frames : ev.frame ? [ev.frame] : [];
  for (const f of frames) {
    const body = childEndedOf(f) && typeof f.body === "string" ? f.body.trim() : "";
    if (!body) continue;
    const list = pending2.get(session ?? "") ?? [];
    list.push(body);
    pending2.set(session ?? "", list.slice(-KEPT2));
  }
}
function rideEnds(id, text5) {
  const riding = keys(id).flatMap((k) => pending2.get(k) ?? []).filter((body) => !text5.includes(body));
  return riding.length ? `${text5}

${riding.join("\n\n")}` : text5;
}
function laidEnds(id, text5) {
  for (const k of keys(id)) {
    const list = pending2.get(k);
    if (!list) continue;
    const left2 = list.filter((body) => !text5.includes(body));
    if (left2.length) pending2.set(k, left2);
    else pending2.delete(k);
  }
  return text5;
}

// js/opencode/digests.ts
function digestHolds(piles, occupied, note3, send2) {
  const held2 = /* @__PURE__ */ new Map();
  function flush(id) {
    const items = held2.get(id);
    if (!items) return;
    held2.delete(id);
    for (const value of items.values()) {
      const p = piles.get(`${value.child ? "child" : "root"}:${id}`);
      if (!p) continue;
      note3(p, deliveryKeys(value.frame));
      send2(id, value, p);
    }
  }
  return {
    offer(id, child, frame, ev) {
      const key3 = `${child ? "child" : "root"}:${id}`;
      let p = piles.get(key3);
      if (!p) {
        p = {
          session: id,
          child,
          held: [],
          riders: [],
          timer: null,
          pending: null,
          marks: /* @__PURE__ */ new Set()
        };
        piles.set(key3, p);
      }
      if (eventIn(frame, (k) => p.marks.has(k))) return;
      let items = held2.get(id);
      if (!items) held2.set(id, items = /* @__PURE__ */ new Map());
      const sender = digestSender(frame);
      const old = items.get(sender);
      if (old) note3(p, deliveryKeys(old.frame));
      items.set(sender, { frame, raw: ev.raw ?? "", hints: ev.hints, child });
      if (!occupied(id)) flush(id);
    },
    flush,
    gone: (id) => held2.delete(id),
    stop: () => held2.clear()
  };
}

// js/bridge/oracle-tool.ts
var ORACLE_TOOL_NAME = tool("oracle");
var str7 = (description) => ({ type: "string", description });
var oracleTool = () => {
  const w = words(ORACLE_WORDS);
  return {
    name: ORACLE_TOOL_NAME,
    description: w.description(),
    inputSchema: {
      type: "object",
      properties: {
        what: str7(w.what()),
        why: str7(w.why()),
        provenance: str7(w.provenance()),
        realm: str7(w.realm()),
        show_refs: { type: "boolean", description: w.showRefs() }
      },
      required: ["what", "why", "provenance"]
    }
  };
};

// js/shared/session-caps.ts
import {
  closeSync as closeSync3,
  mkdirSync as mkdirSync21,
  openSync as openSync3,
  readFileSync as readFileSync35,
  renameSync as renameSync14,
  statSync as statSync12,
  unlinkSync as unlinkSync16,
  writeFileSync as writeFileSync25
} from "node:fs";
import { homedir as homedir12 } from "node:os";
import { join as join36 } from "node:path";
var cache = /* @__PURE__ */ new Map();
var auth = (dir) => dir ?? (process.env[envName("BRIDGE_AUTH_DIR")]?.trim() || join36(homedir12(), HOME_DIR));
var file3 = (dir) => join36(auth(dir), "run", "session-caps.json");
function read3(dir) {
  try {
    const data = JSON.parse(readFileSync35(file3(dir), "utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    return Object.fromEntries(Object.entries(data).filter(([, v]) => typeof v === "string"));
  } catch {
    return {};
  }
}
function latchSessionCapabilities(id, caps, dir) {
  const key3 = `${file3(dir)}:${id}`;
  cache.set(key3, caps);
  const target = file3(dir);
  const lock = `${target}.lock`;
  const token = `${process.pid}:${Date.now()}:${Math.random()}`;
  let locked2 = false;
  try {
    mkdirSync21(join36(auth(dir), "run"), { recursive: true, mode: 448 });
    const deadline = Date.now() + 5e3;
    while (!locked2) {
      try {
        const fd = openSync3(lock, "wx", 384);
        try {
          writeFileSync25(fd, token);
        } finally {
          closeSync3(fd);
        }
        locked2 = true;
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
        try {
          const age = Date.now() - statSync12(lock).mtimeMs;
          const pid = Number(readFileSync35(lock, "utf8").split(":")[0]);
          let dead = !pid;
          if (pid) {
            try {
              process.kill(pid, 0);
            } catch (e) {
              dead = e.code === "ESRCH";
            }
          }
          if (age > 3e4 || age > 2e3 && dead) unlinkSync16(lock);
        } catch {
        }
        if (Date.now() >= deadline) throw error;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
      }
    }
    const entries2 = read3(dir);
    delete entries2[id];
    entries2[id] = caps;
    const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync25(tmp, JSON.stringify(Object.fromEntries(Object.entries(entries2).slice(-200))), {
      mode: 384
    });
    renameSync14(tmp, target);
  } catch {
  } finally {
    if (locked2) {
      try {
        if (readFileSync35(lock, "utf8") === token) unlinkSync16(lock);
      } catch {
      }
    }
  }
}
function resolveSessionCapabilities(id, fallback2, dir, opts = { isStart: false }) {
  if (!id?.trim()) return fallback2();
  if (opts.isStart) {
    const caps2 = fallback2();
    latchSessionCapabilities(id, caps2 ?? "raw", dir);
    return caps2;
  }
  const value = cache.get(`${file3(dir)}:${id}`) ?? read3(dir)[id];
  if (value) return value === "raw" ? void 0 : value;
  const caps = fallback2();
  latchSessionCapabilities(id, caps ?? "raw", dir);
  return caps;
}

// js/opencode/adopt.ts
function createAdopt(d) {
  const moved2 = /* @__PURE__ */ new Map();
  function take(entries2) {
    d.keeper.hint(entries2);
    for (const e of entries2) {
      if (!e.child || !e.session) continue;
      if (!e.moved) void d.back(e);
      else {
        if (e.name) moved2.set(e.name, e.session);
        d.endKid(e.session, e.of ?? null, words(OPENCODE_KEEP).movedWhy(e.name ?? ""));
      }
    }
  }
  return {
    take,
    /**
     * A marker laid after this instance loaded — take it: a session moved here into a live
     * instance, or a previous one's stop that ended after our load.
     */
    now() {
      const lost = takeLostMarker(d.authDir(), d.home);
      if (!lost) return;
      take(lost.entries);
      void d.keeper.resumeLost(lost.entries, lost.wordFor);
    },
    /** A revoke of a child ended by the parent's move: the plugin's answer instead of a call. */
    revoked(name, args) {
      const s = String(args.standing ?? "").trim();
      if (name !== tool("channel") || args.action !== "revoke" || !s) return null;
      for (const n2 of moved2.keys())
        if (s === n2 || s.endsWith(`:${n2}`)) return words(OPENCODE_KEEP).revokedMoved(n2);
      return null;
    }
  };
}

// js/opencode/leadwords.ts
var W7 = () => words(LEAD);
var revokeArgs = (first, seats2) => {
  const s = seats2?.find((k) => k.name === first) ?? seats2?.[0];
  if (!s) return `standing="${first}"`;
  const target = s.id ? `channel="${s.id}"` : `standing="${s.name}"`;
  return `realm="${s.realm}", karta="${s.karta}", ${target}`;
};
var unrevokedWord = (who, failed2, seats2) => failed2 === null ? W7().unrevokedUnknown(who) : W7().unrevoked(who, failed2.join(", "), revokeArgs(String(failed2[0]), seats2));

// js/opencode/children.ts
var BACK_MS = Number(process.env[envName("CHILD_BACK_MS")]) || 75e3;
var BACK_PAUSE_MS = Number(process.env[envName("CHILD_BACK_PAUSE_MS")]) || 1e3;
var PAUSE_MS2 = 1500;
function createChildren(d) {
  const coming = /* @__PURE__ */ new Map();
  const narrowing = /* @__PURE__ */ new Map();
  function childSlot(sessionID, parent, back2, extraArgs = []) {
    const have = d.slots.get(sessionID);
    if (have && !have.bridge.failure) return have;
    const was = have ?? (back2 && { satelliteOf: back2.of, dir: back2.dir, key: back2.key, stood: true });
    const of = was?.satelliteOf ?? parent?.place ?? null;
    const args = have?.childArgs ?? (back2?.capabilities ? ["--capabilities", back2.capabilities] : extraArgs);
    const own = d.spawn([...of || args.length ? ["--satellite"] : [], ...args]);
    own.childArgs = args;
    const capsIndex = args.indexOf("--capabilities");
    own.capabilities = capsIndex >= 0 ? args[capsIndex + 1] : void 0;
    own.satelliteOf = of;
    own.session = sessionID;
    own.child = true;
    own.dir = was?.dir ?? null;
    own.key = was?.key ?? null;
    d.slots.set(sessionID, own);
    if (was?.stood && own.key)
      own.resume = d.keeper.resume(own, sessionID, !!back2, back2 ? BACK_MS : void 0).finally(() => own.resume = null);
    return own;
  }
  async function narrowOracle(sessionID, parent) {
    const pending3 = narrowing.get(sessionID);
    if (pending3) return pending3;
    const transition = doNarrowOracle(sessionID, parent);
    narrowing.set(sessionID, transition);
    try {
      return await transition;
    } finally {
      narrowing.delete(sessionID);
    }
  }
  async function doNarrowOracle(sessionID, parent) {
    const have = d.slots.get(sessionID);
    if (!have || have.bridge.failure)
      return childSlot(sessionID, parent, void 0, ["--capabilities", "oracle"]);
    if (have.capabilities === "oracle") return have;
    const deadline = Date.now() + 5e3;
    while (have.busy > 0 && Date.now() < deadline) await sleep(20);
    if (have.busy > 0) throw new Error("Cannot narrow a busy child bridge");
    const was = {
      satelliteOf: have.satelliteOf ?? parent?.place ?? null,
      dir: have.dir,
      key: have.key,
      stood: have.stood,
      place: have.place
    };
    if (have.holding && have.key)
      await have.bridge.request(method("suspend"), {}, { timeoutMs: PAUSE_MS2, service: true }).catch(() => {
      });
    have.ownStop = true;
    have.bridge.stop();
    d.slots.delete(sessionID);
    const own = childSlot(
      sessionID,
      parent,
      was.key ? {
        session: sessionID,
        dir: was.dir,
        key: was.key,
        child: true,
        of: was.satelliteOf,
        capabilities: "oracle"
      } : void 0,
      ["--capabilities", "oracle"]
    );
    own.stood = was.stood;
    own.place = was.place;
    return own;
  }
  async function back(e) {
    if (!e.of) return d.endRun(e.session, false);
    const until = Date.now() + BACK_MS;
    d.leads.back(e.session, e);
    const ready = (async () => {
      if (!await d.exists(e.session))
        return void await d.leads.fail(e.session, W7().reloadUnreadable());
      if (!e.key) return void await d.leads.fail(e.session, W7().reloadNoKey());
      return childSlot(e.session, null, e);
    })();
    coming.set(e.session, ready);
    const own = await ready.finally(() => coming.delete(e.session));
    if (!own) return;
    const cancelled = () => d.stopped() || d.leads.ended(e.session) || d.slots.get(e.session) !== own;
    while (!own.holding) {
      await own.resume;
      if (cancelled()) return;
      if (own.holding || own.refused?.length || Date.now() >= until) break;
      await sleep(Math.min(BACK_PAUSE_MS, until - Date.now()));
      if (cancelled()) return;
      own.resume = d.keeper.resume(own, e.session, true, Math.max(0, until - Date.now())).finally(() => own.resume = null);
    }
    if (!own.holding)
      await d.leads.fail(
        e.session,
        own.refused?.length ? W7().reloadStale(own.refused.join(", ")) : W7().reloadNotBack()
      );
  }
  async function pause3() {
    const held2 = [...d.slots.values()].filter(
      (s) => s.child && s.satelliteOf && s.holding && s.session
    );
    for (const s of held2) {
      const was = d.leads.snapshot(s.session);
      s.noted = was.noted;
      if (was.leaving) s.leaving = was.leaving;
    }
    await Promise.all(
      held2.map(
        (s) => s.bridge.request(method("suspend"), {}, { timeoutMs: PAUSE_MS2, service: true }).catch(() => {
        })
      )
    );
  }
  const settled2 = async (session) => {
    await handedOver(session);
    await narrowing.get(session)?.catch(() => {
    });
    return coming.get(session)?.catch(() => {
    });
  };
  return { childSlot, narrowOracle, back, pause: pause3, settled: settled2 };
}

// js/opencode/satellite.ts
var STAND_TOOL2 = tool("stand");
function standsBy(name, args) {
  if (name === STAND_TOOL2) return args.context_restored !== true;
  return name === tool("channel") && ["connect", "mint", "register"].includes(String(args.action));
}
var busyOnly = (args) => typeof args.status === "string" && takingArgs(args).length === 0;
function ownPlace(slot2) {
  const p = slot2?.child ? slot2.place : null;
  if (!p?.name) return null;
  const of = slot2?.satelliteOf?.name;
  return of && isSatelliteOf(of, p.name) ? null : p.name;
}
function heldPlace(data) {
  const p = data?.place;
  if (typeof p?.name !== "string" || !p.name) return null;
  return { realm: String(p.realm), karta: String(p.karta), name: p.name };
}
function asSatellite(args, of, leads = false) {
  if (args.context_restored === true) return true;
  const busy = busyOnly(args);
  if (!of) return busy;
  args.satellite_of ??= of.name;
  if (!(leads && busy) && (args.karta == null || args.karta === "")) args.karta = of.karta;
  return busy;
}

// js/opencode/keep.ts
var WATCH_MS = Number(process.env[envName("BRIDGE_WATCH_MS")] || 5 * 6e4);
var PATIENCE_MS = Number(process.env[envName("RESUME_PATIENCE_MS")] || 1e4);
var STEP_MS2 = 500;
var elsewhereWord = (keys2) => words(OPENCODE_KEEP).elsewhere(keys2.join(", "));
function createKeeper(doors3) {
  const W9 = words(OPENCODE_KEEP);
  const roots = /* @__PURE__ */ new Set();
  const hints = /* @__PURE__ */ new Map();
  const marked3 = /* @__PURE__ */ new Map();
  const retrying = /* @__PURE__ */ new Map();
  const stuckTold = /* @__PURE__ */ new Set();
  const lostSeats = /* @__PURE__ */ new Set();
  const lostTold = /* @__PURE__ */ new Set();
  let stopped = false;
  function notBack(root, mark, why) {
    const place = mark.key ?? mark.dir ?? root;
    roots.add(root);
    retrying.set(root, place);
    doors3.tell(root, W9.notBack(place, why));
  }
  function tellLost(root, text5) {
    if (lostTold.has(root)) return;
    lostTold.add(root);
    doors3.tell(root, text5);
  }
  function stillLost(root, place, why) {
    if (!lostSeats.has(root)) return;
    roots.add(root);
    tellLost(root, W9.lostNotBack(place, why));
  }
  const unlost = (root) => void (lostSeats.delete(root), lostTold.delete(root));
  function stoppedRoot(root, word2) {
    roots.delete(root);
    retrying.delete(root);
    unlost(root);
    doors3.say(typeof word2 === "string" ? word2 : W9.noWhy(), "warning");
    return "none";
  }
  function selector(slot2) {
    const session = slot2.session ? { session: slot2.session } : {};
    if (slot2.child) return slot2.key ? { key: slot2.key, ...session } : session;
    const key3 = slot2.key ?? (slot2.session ? hints.get(slot2.session) : void 0);
    return { ...key3 ? { key: key3 } : {}, ...slot2.dir ? { cwd: slot2.dir } : {}, ...session };
  }
  async function resume(slot2, root, quiet4 = false, patience = PATIENCE_MS) {
    const until = Date.now() + patience;
    for (; ; ) {
      const final = Date.now() + STEP_MS2 > until;
      const r = await once2(slot2, root, quiet4, final);
      if (r !== "elsewhere" || final || stopped) return r;
      await sleep(STEP_MS2);
    }
  }
  async function once2(slot2, root, quiet4, final, turn2 = false) {
    if (doors3.ended(root)) return "none";
    const mark = slot2.child ? void 0 : marked3.get(root);
    try {
      await doors3.ready(slot2);
      slot2.dir ??= mark?.dir ?? await doors3.directoryOf(root);
      if (stopped || doors3.ended(root)) return "none";
      if (!slot2.dir && !slot2.key || slot2.child && !slot2.key) {
        marked3.delete(root);
        if (mark) notBack(root, mark, W9.noKeyNoDir());
        return "none";
      }
      const r = await slot2.bridge.request(
        method("resume"),
        { ...selector(slot2), ...turn2 ? { turn: true } : {} },
        { timeoutMs: RESUME_ANSWER_MS }
      );
      slot2.deferred = r?.deferred === true;
      if (slot2.deferred) return "none";
      const elsewhere2 = Array.isArray(r?.elsewhere) && r.elsewhere.length ? r.elsewhere : null;
      if (slot2.child && Array.isArray(r?.refused) && r.refused.length) slot2.refused = r.refused;
      if (!r?.resumed && elsewhere2 && !final) return "elsewhere";
      marked3.delete(root);
      if (r?.stopped) return stoppedRoot(root, r.word);
      if (!r?.resumed) {
        const why = typeof r?.word === "string" ? r.word : W9.noAnswer();
        if (mark) notBack(root, mark, why);
        else if (elsewhere2) {
          if (!quiet4) doors3.tell(root, elsewhereWord(elsewhere2), slot2.child);
        } else if (Array.isArray(r?.legacy) && r.legacy.length && typeof r.word === "string")
          doors3.tell(root, W9.legacy(r.word), slot2.child);
        else stillLost(root, slot2.key ?? slot2.dir ?? root, why);
        return elsewhere2 ? "elsewhere" : "none";
      }
      slot2.holding = true;
      slot2.stood = true;
      slot2.provisional = r.provisional === true;
      if (typeof r.key === "string") slot2.key = r.key;
      roots.add(root);
      unlost(root);
      doors3.say(W9.sessionResumed(root, r.word), "info");
      return "held";
    } catch (e) {
      const why = e.message;
      marked3.delete(root);
      doors3.say(W9.resumeFailed(root, why), "warning");
      if (mark && !stopped) notBack(root, mark, why);
      else if (!stopped) stillLost(root, slot2.key ?? slot2.dir ?? root, why);
      return "none";
    }
  }
  async function check(root) {
    if (doors3.ended(root)) {
      roots.delete(root);
      unlost(root);
      return;
    }
    const slot2 = await doors3.slotFor(root, false);
    if (slot2.resume) await slot2.resume;
    if (!slot2.dir) slot2.dir = await doors3.directoryOf(root);
    await doors3.ready(slot2);
    const r = await slot2.bridge.request(method("check"), selector(slot2), {
      timeoutMs: RESUME_ANSWER_MS
    });
    if (r?.deferred) return void (slot2.deferred = true);
    if (typeof r?.key === "string") slot2.key = r.key;
    slot2.provisional = r?.provisional === true;
    if (!r?.stuck) stuckTold.delete(root);
    if (r?.stopped) {
      slot2.holding = false;
      return void stoppedRoot(root, r.word);
    }
    if (r?.holding || r?.resumed) unlost(root);
    if (r?.holding) slot2.holding = true;
    else if (r?.holding === false) {
      slot2.holding = false;
      if (!(lostSeats.has(root) && lostTold.has(root))) roots.delete(root);
      const place = retrying.get(root);
      if (place && !r?.resumed)
        doors3.tell(root, W9.retryFailed(place, r?.word ?? W9.noWhy()), slot2.child);
    }
    retrying.delete(root);
    if (r?.resumed) {
      doors3.say(W9.watchResumed(root, r.word), "info");
    } else if (r?.reopened) doors3.say(W9.watchReopened(root, r.word), "warning");
    else if (r?.stuck) {
      doors3.say(r.word, "error");
      if (!stuckTold.has(root)) {
        stuckTold.add(root);
        doors3.tell(root, r.word, slot2.child);
      }
    }
  }
  let timer;
  const schedule = (delay) => {
    timer = setTimeout(tick, delay);
    timer.unref?.();
  };
  const tick = () => {
    if (stopped) return;
    for (const root of roots)
      void check(root).catch((e) => {
        const text5 = W9.watchFailed(root, e.message);
        doors3.say(text5, "warning");
        tellLost(root, text5);
      });
    schedule(WATCH_MS * (0.8 + 0.4 * Math.random()));
  };
  schedule(WATCH_MS * Math.random());
  return {
    hint(entries2) {
      for (const e of entries2) {
        if (!e.session || e.child) continue;
        if (e.key) hints.set(e.session, e.key);
        marked3.set(e.session, e);
      }
    },
    async resumeLost(entries2, wordFor) {
      const seen2 = /* @__PURE__ */ new Set();
      for (const e of entries2) {
        if (stopped) break;
        if (e.child || !e.session || seen2.has(e.session)) continue;
        seen2.add(e.session);
        if (doors3.ended(e.session) || !await doors3.exists(e.session) || doors3.ended(e.session))
          continue;
        wordFor(e.session);
        await doors3.slotFor(e.session, false);
      }
    },
    resume,
    resumeDeferred: (slot2, root) => slot2.deferred ? once2(slot2, root, false, true, true) : Promise.resolve("none"),
    stood(slot2) {
      slot2.holding = true;
      slot2.stood = true;
      if (slot2.session) roots.add(slot2.session);
    },
    seatLost(root) {
      lostSeats.add(root);
      lostTold.delete(root);
    },
    forget(root) {
      roots.delete(root);
      retrying.delete(root);
      stuckTold.delete(root);
      unlost(root);
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
    }
  };
}

// js/opencode/slot.ts
var IDLE_MS2 = Number(process.env[envName("BRIDGE_IDLE_MS")] || 30 * 6e4);
if (IDLE_MS2 <= WATCH_MS)
  process.stderr.write(`[${PRODUCT}/warning] ${words(OPENCODE).idleShort(IDLE_MS2, WATCH_MS)}
`);
var REAP_MS = Number(process.env[envName("BRIDGE_REAP_MS")] || 6e4);

// js/opencode/firstlist.ts
function listedKind(seen2, list) {
  if (!seen2) return "none";
  const graph = list.some((t) => {
    const name = String(t?.name ?? "");
    return name.startsWith(TOOL_PREFIX) && name !== STAND_TOOL2;
  });
  return graph ? "graph" : "toolless";
}
var COLD_LIST_MS = 1e4;
async function listInBackground(o) {
  const W9 = words(OPENCODE);
  let first = o.spawn();
  o.spare.set(first);
  let [misses, deaths, unpublished] = [0, 0, 0];
  for (; ; ) {
    if (o.stopped()) return;
    try {
      await first.ready;
      const askedAt = Date.now();
      const list = await listTools(first.bridge);
      o.state.serverSeen = true;
      if (!await o.landed(list, askedAt, first)) {
        if (o.stopped()) return;
        await sleep(retryPause(unpublished++));
        continue;
      }
      o.say(W9.raised(list.length), "info");
      return;
    } catch (e) {
      if (o.stopped()) return;
      o.missed();
      if (first.bridge.failure) {
        if (first.session === null) o.say(W9.died(e.message), "warning");
        if (o.spare.get() === first) o.spare.set(null);
        first = o.spare.get() ?? o.spawn();
        o.spare.set(first);
        await sleep(retryPause(deaths++));
      } else {
        await sleep(retryPause(misses++));
        o.shake(first);
      }
    }
  }
}
async function waitListed(listed, enough, cap = COLD_LIST_MS) {
  let done2 = false;
  void listed.then(() => done2 = true);
  const until = Date.now() + cap;
  while (!done2 && !enough() && Date.now() < until) await sleep(50);
}

// js/opencode/half.ts
var idleHalf = () => ({
  forget() {
  },
  archived() {
  },
  onEvent() {
  },
  launch: async () => null,
  seatRoot: async () => ({ error: words(ROOT_SEAT).noBridge() }),
  cancelSeat() {
  },
  satellite: () => false,
  releaseSeat: async () => {
  },
  finishSeat() {
  },
  stop() {
  },
  bridgeOf: () => null,
  leadOf: () => null,
  ended: () => false,
  launcherOf: () => null,
  holders: () => [],
  owns: () => false,
  held: () => null,
  adopt() {
  },
  moved() {
  },
  children: () => [],
  halt() {
  },
  collabOnly: () => false,
  profileOf: () => void 0,
  listed: Promise.resolve("none")
});

// js/opencode/handoff.ts
var createHandoff = (d) => (session, to, home) => {
  const s = d.slots.get(session);
  if (!s?.child || !s.satelliteOf || !s.holding) return false;
  if (!home || !to?.directory || to.directory === home.directory) return false;
  const was = d.leads.handoff(session);
  s.noted = was.noted;
  handOver(
    session,
    s.bridge.request(method("suspend"), {}, { timeoutMs: PAUSE_MS2, service: true }).catch(() => {
    }).then(() => {
      writeLostMarker(authDir(), [s], to);
      d.forget(session);
      adoptIn(to);
    })
  );
  return true;
};

// js/opencode/reserve.ts
var table = () => globalThis[`${GLOBAL_PREFIX}Roots`] ??= /* @__PURE__ */ new Map();
var waitMs = () => Number(process.env[envName("ROOT_WAIT_MS")]) || 15e3;
var same = (a, b) => a.directory === b.directory && (a.workspace ?? null) === (b.workspace ?? null);
function arm(r, owner, to, ms) {
  r.owner = owner;
  r.to = to;
  r.slot = null;
  r.revive = null;
  r.until = Date.now() + ms;
  r.ready = new Promise((done2) => r.open = done2);
  return r;
}
function binds(r) {
  if (r.slot && r.owner) return r.owner.get(r.root) === r.slot;
  return Date.now() < r.until;
}
function reserveRoot(root, slots, home) {
  const r = table().get(root);
  if (r?.owner === slots) return r;
  const handedHere = !!r && !r.owner && !!r.to && !!home && same(r.to, home);
  if (r && binds(r) && !handedHere) return r;
  if (r && (handedHere || !r.slot)) {
    const until = Date.now() + waitMs();
    Object.assign(r, { owner: slots, to: null, slot: null, until, revive: null });
    return r;
  }
  const fresh = arm({ root }, slots, null, waitMs());
  table().set(root, fresh);
  return fresh;
}
function ownedElsewhere(root, slots) {
  const r = table().get(root);
  return r?.owner && r.owner !== slots && r.slot && binds(r) ? r.slot : null;
}
function setSlot(r, slot2) {
  r.slot = slot2;
  r.open();
  if (!table().has(r.root)) table().set(r.root, r);
}
function release(root, slots, slot2) {
  const r = table().get(root);
  if (r?.owner === slots && r.slot === slot2) table().delete(root);
}
var OwnedSlots = class extends Map {
  delete(key3) {
    const slot2 = this.get(key3);
    const had = super.delete(key3);
    if (slot2) release(key3, this, slot2);
    return had;
  }
  clear() {
    for (const key3 of [...this.keys()]) this.delete(key3);
  }
};
function unready(r, slots) {
  if (r.owner === slots && !r.slot && table().get(r.root) === r) table().delete(r.root);
}
function handRoot(root, slots, to, live2) {
  const r = table().get(root);
  if (r?.owner !== slots) return;
  if (!live2) return void table().delete(root);
  arm(r, null, to, 2 * waitMs());
  const untaken = () => table().get(root) === r && !r.owner && Date.now() >= r.until;
  setTimeout(() => untaken() && table().delete(root), 2 * waitMs()).unref?.();
}
async function ownerSlot(r) {
  let timer;
  const late2 = await Promise.race([
    r.ready.then(() => false),
    new Promise((done2) => {
      timer = setTimeout(() => done2(true), waitMs());
    })
  ]);
  clearTimeout(timer);
  if (late2) return null;
  return r.owner && r.slot && r.owner.get(r.root) === r.slot ? r.slot : void 0;
}
async function revived(r) {
  const door = r.revive;
  if (!door) return null;
  let timer;
  const slot2 = await Promise.race([
    door().catch(() => null),
    new Promise((done2) => {
      timer = setTimeout(() => done2(null), waitMs());
    })
  ]);
  clearTimeout(timer);
  return slot2 && !slot2.bridge.failure && r.slot === slot2 ? slot2 : null;
}

// js/shared/sameseat.ts
var short2 = (t) => /^r\d+$/.test(t.trim());
var canonical = (t) => /^@[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(t);
var slug = (t) => /^[A-Za-z0-9_.-]+$/.test(t) && !short2(t);
function sameSeat2(seat2, realm, karta) {
  if (seat2.karta.trim().replace(/^#/, "") !== karta.trim().replace(/^#/, "")) return false;
  const [x, y] = [seat2.realm.trim(), realm.trim()];
  if (short2(x) || short2(y)) return short2(x) && short2(y) && x === y;
  if (canonical(x) && canonical(y)) return x === y;
  if (canonical(x) && slug(y)) return x.slice(x.indexOf("/") + 1) === y;
  if (slug(x) && canonical(y)) return x === y.slice(y.indexOf("/") + 1);
  return slug(x) && slug(y) && x === y;
}

// js/opencode/rootseat-by.ts
function heldSeat(d, slot2, session) {
  if (slot2.place) return { ...slot2.place };
  const rec7 = d.recorded?.(slot2, session);
  if (rec7) return rec7;
  const [name = "", karta = ""] = (slot2.key ?? "").split("--");
  return { name, karta, realm: "" };
}
var REALM_MS = 1e4;
async function canonOf(slot2, realm) {
  try {
    const opts = { timeoutMs: REALM_MS, service: true };
    const r = await slot2.bridge.request(method("realm"), { realm }, opts);
    return typeof r?.realm === "string" && canonical(r.realm) ? r.realm : realm;
  } catch {
    return realm;
  }
}
async function heldAs(d, slot2, session, realm, karta) {
  const own = heldSeat(d, slot2, session);
  const mixed = !!own.realm && short2(own.realm) !== short2(realm);
  const [x, y] = mixed ? await Promise.all([own.realm, realm].map((r) => short2(r) ? canonOf(slot2, r) : r)) : [own.realm, realm];
  if (!x || short2(x) !== short2(y)) return null;
  return { own, same: sameSeat2({ ...own, realm: x }, y, karta) };
}
async function outcome(d, slot2, session, realm, karta, provisional) {
  const got = await heldAs(d, slot2, session, realm, karta);
  if (!got) return { other: heldSeat(d, slot2, session), uncompared: realm };
  return got.same ? { place: got.own.name, realm: got.own.realm, provisional } : { other: got.own };
}
var refused2 = (e) => ({
  content: e.message,
  isError: true,
  metadata: { isError: true }
});
async function seatBy(d, root, realm, karta) {
  try {
    const cancelled = () => d.cancelled?.(root) === true;
    if (cancelled()) return { cancelled: true };
    const slot2 = await d.slotFor(root);
    slot2.busy++;
    try {
      await d.awaitReady(slot2);
      if (slot2.resume) await slot2.resume;
      if (slot2.deferred && d.resumeDeferred) await d.resumeDeferred(slot2, root);
      if (cancelled()) return { cancelled: true };
      const provisional = () => d.provisional?.(slot2, root) === true;
      if (slot2.holding && !d.claiming?.(root))
        return await outcome(d, slot2, root, realm, karta, provisional());
      const model = await d.modelOf(root);
      if (cancelled()) return { cancelled: true };
      const args = { realm, karta, provisional: true, ...model ? { model } : {} };
      const out2 = await d.callThrough(slot2, STAND_TOOL2, args, root, true);
      if (cancelled()) return { cancelled: true };
      if (!slot2.holding) return { error: out2.content || words(PLUGIN).refusalNoText(STAND_TOOL2) };
      return await outcome(
        d,
        slot2,
        root,
        short2(realm) && out2.place ? out2.place.realm : realm,
        karta,
        out2.provisional === true
      );
    } finally {
      slot2.busy--;
      slot2.lastCall = Date.now();
    }
  } catch (e) {
    return { error: e.message };
  }
}

// js/opencode/holder.ts
function owned(slot2, slots) {
  slotOwners().set(slot2, slots);
}
var foreign = (slot2, slots) => slotOwners().has(slot2) && slotOwners().get(slot2) !== slots;
function handMoved(slot2, to, keeper) {
  const entries2 = writeLostMarker(authDir(), [{ ...slot2, dir: to.directory, moved: true }], to);
  if (entries2.length) keeper.hint(entries2);
  adoptIn(to);
}
function claimResume(root, slot2, slots) {
  if (!slot2.resume) return;
  const withdraw2 = seatClaim(
    root,
    slot2.resume.then(
      () => {
      },
      () => {
      }
    ),
    slots
  );
  void slot2.resume.then(withdraw2, withdraw2);
}
function foreignAnswer(result, name) {
  if (result?.isError)
    throw Object.assign(new Error(textOf2(result) || words(PLUGIN).refusalNoText(name)), { result });
  return { content: textOf2(result) };
}
async function rootSlot(root, slots, home, own, touch) {
  for (; ; ) {
    const r = reserveRoot(root, slots, home);
    if (r.owner === slots)
      try {
        r.revive = () => own(r);
        return await own(r);
      } finally {
        unready(r, slots);
      }
    const got = await ownerSlot(r);
    const slot2 = got?.bridge.failure ? await revived(r) : got;
    if (slot2 === null)
      throw new Error(words(OPENCODE_KEEP).rootElsewhere(Math.ceil(waitMs() / 1e3)));
    if (slot2) {
      await seatingElsewhere(root, slots);
      return served(slot2, touch);
    }
  }
}
async function ownerSet(r, slot2, slots, fresh) {
  setSlot(r, slot2);
  if (fresh) await seatingElsewhere(r.root, slots);
}
var keptStand = async (name, slot2, session, args, slots) => name === STAND_TOOL2 && slot2.session === session ? alreadyStands(slot2, session, args, foreign(slot2, slots)) : null;
function bridgeOf(session, slots) {
  const own = slots.get(session);
  if (own?.holding) return own.bridge;
  if (own?.child) return null;
  const other = ownedElsewhere(session, slots);
  return other?.holding && other.session === session ? other.bridge : null;
}
function served(slot2, touch) {
  if (touch) slot2.lastCall = Date.now();
  return slot2;
}
async function alreadyStands(slot2, session, args, foreign2) {
  if (!foreign2 || args.context_restored === true || args.satellite_of != null) return null;
  if (!slot2.holding || !slot2.place || slot2.bridge.failure) return null;
  if (Object.keys(args).some((k) => !["realm", "karta", "model"].includes(k))) return null;
  if (typeof args.status === "string" || takingArgs(args).some((k) => k !== "model")) return null;
  const realm = String(args.realm ?? "").trim();
  const karta = String(args.karta ?? "").trim();
  if (!realm || !karta) return null;
  const seat2 = await heldAs({}, slot2, session, realm, karta);
  return seat2?.same ? words(OPENCODE_KEEP).alreadyStanding(seat2.own.name, seat2.own.realm, seat2.own.karta) : null;
}

// js/opencode/keepalive.ts
var EVERY_MS = (() => {
  const v = process.env[envName("KEEPALIVE_MS")];
  return v === void 0 || v === "" ? 50 * 6e4 : Number(v) || 0;
})();
var DURABLE = /^session\.(execution\.(started|succeeded|failed|interrupted)|(step|text|reasoning|compaction)\.(started|ended|failed)|tool\.(called|success|failed|input\.(started|ended))|shell\.(started|ended)|skill\.activated|instructions\.updated|message\.content\.updated|usage\.recorded|retry\.scheduled)$/;
var LEFTOVER_MAX = 20;
var keepaliveTitle = () => words(OPENCODE_KEEP).keepaliveTitle();
var holdersOf = (slots) => [...slots].filter((x) => x.holding && x.session).sort((a, b) => Number(!!a.child) - Number(!!b.child)).map((x) => x.session);
function createKeepAlive(ctx, d) {
  if (EVERY_MS <= 0) return { onEvent() {
  }, stop() {
  } };
  const W9 = words(OPENCODE_KEEP);
  const title = keepaliveTitle();
  let last = Date.now();
  let busy = false;
  const leftover = /* @__PURE__ */ new Set();
  let noRemoveSaid = false;
  let capSaid = false;
  async function removeOnce(id) {
    const fn = ctx.session.remove;
    if (typeof fn !== "function") {
      if (!noRemoveSaid) d.say(W9.noRemove(title), "error");
      noRemoveSaid = true;
      return false;
    }
    try {
      await fn.call(ctx.session, { sessionID: id });
      return true;
    } catch {
      return false;
    }
  }
  function remember2(id) {
    leftover.add(id);
    if (leftover.size <= LEFTOVER_MAX) return;
    const oldest = leftover.values().next().value;
    leftover.delete(oldest);
    if (!capSaid) d.say(W9.cap(LEFTOVER_MAX, title), "error");
    capSaid = true;
  }
  async function touch(session) {
    let s;
    try {
      s = await ctx.session.create({ parentID: session, title });
    } catch (e) {
      d.say(W9.notCreated(e.message));
      return null;
    }
    const id = s?.id ?? s?.data?.id;
    if (typeof id === "string") return id;
    d.say(W9.noId(JSON.stringify(s ?? null).slice(0, 160), title), "error");
    return null;
  }
  async function tidy(fresh) {
    for (const id of [...leftover]) if (await removeOnce(id)) leftover.delete(id);
    if (!fresh) return;
    if (await removeOnce(fresh) || await removeOnce(fresh)) return;
    remember2(fresh);
    if (!noRemoveSaid) d.say(W9.notRemoved(fresh));
  }
  async function tick() {
    let fresh = null;
    const held2 = Date.now() - last >= EVERY_MS ? d.holders() : [];
    if (held2.length) {
      last = Date.now();
      fresh = await touch(held2[0]);
    }
    await tidy(fresh);
  }
  const timer = setInterval(
    () => {
      if (busy) return;
      busy = true;
      void tick().catch((e) => d.say(W9.tickFailed(e.message))).finally(() => busy = false);
    },
    Math.max(50, Math.min(6e4, EVERY_MS / 5))
  );
  timer.unref?.();
  return {
    onEvent(ev) {
      const s = ev?.data?.sessionID;
      if (typeof s === "string" && ev?.location && DURABLE.test(String(ev?.type)) && d.owns(s))
        last = Date.now();
    },
    stop: () => clearInterval(timer)
  };
}

// js/shared/launch.ts
var LINE = LAUNCH_LINE;
function parseLaunch(text5) {
  const [, realm, karta, no, of] = LINE.exec(text5) ?? [];
  return realm && karta && no ? { realm, karta, no, of: of ?? null } : null;
}
async function enterCase(l, call2, satelliteOf, placeName) {
  const W9 = words(LAUNCH);
  const room = `#${l.no}`;
  const stand = { realm: l.realm, karta: l.karta };
  if (satelliteOf) stand.satellite_of = satelliteOf;
  let rules = null;
  const said3 = (word2) => rules ? `${word2}
${rules}` : word2;
  try {
    rules = sliceIn(await call2(tool("stand"), stand));
  } catch (e) {
    const why = e.message;
    const join46 = `${tool("case")}(action="join", room="${room}")`;
    return W9.notSeated(why, l.no, join46);
  }
  const place = placeName() || W9.ownSeat();
  try {
    await call2(tool("case"), { action: "join", realm: l.realm, room });
  } catch (e) {
    return said3(W9.notEntered(place, l.no, e.message));
  }
  return said3(W9.entered(place, l.no));
}

// js/opencode/launch.ts
function createLauncher(d) {
  const prompted = /* @__PURE__ */ new Set();
  return {
    forget: (id) => void prompted.delete(id),
    async launch(sessionID, text5) {
      if (prompted.has(sessionID)) return null;
      prompted.add(sessionID);
      const l = parseLaunch(text5);
      if (!l) return null;
      const root = await d.rootOf(sessionID);
      if (root === sessionID) return null;
      let slot2 = null;
      return enterCase(
        l,
        (name, args) => d.call(slot2 ??= d.childSlot(sessionID, root), name, args, sessionID),
        null,
        () => slot2?.place?.name
      );
    }
  };
}

// js/opencode/casesleft.ts
var MINE_MS = 1e4;
async function casesLeft(bridge, realm) {
  if (!bridge) throw new Error("no bridge");
  const args = { action: "mine", relation: "participant", ...realm ? { realm } : {} };
  const got = await bridge.request(
    "tools/call",
    { name: tool("case"), arguments: args },
    { timeoutMs: MINE_MS, service: true }
  );
  const text5 = textOf2(got);
  if (got?.isError) throw new Error(text5.slice(0, 200) || "refused");
  const rows = text5.split("\n").filter((l) => MINE_ROW.test(l)).length;
  if (rows) return rows;
  if (MINE_NONE.test(text5)) return 0;
  throw new Error(`unread answer: ${text5.slice(0, 120)}`);
}

// js/opencode/leadends.ts
import { createHash as createHash10 } from "node:crypto";
import { mkdirSync as mkdirSync22, readFileSync as readFileSync36, unlinkSync as unlinkSync17, writeFileSync as writeFileSync26 } from "node:fs";
import { join as join37 } from "node:path";
var fileOf2 = (dir, session) => join37(
  dir,
  `opencode-ended.${createHash10("sha256").update(session).digest("hex").slice(0, 16)}.json`
);
var ended2 = () => globalThis[`${GLOBAL_PREFIX}Ended`] ??= /* @__PURE__ */ new Set();
var lifted2 = () => globalThis[`${GLOBAL_PREFIX}EndLiftedAt`] ??= /* @__PURE__ */ new Map();
function recorded3(file4, since) {
  try {
    const r = JSON.parse(readFileSync36(file4, "utf8"));
    return !r.lifted && !(since !== void 0 && Date.parse(r.at ?? "") <= since);
  } catch (e) {
    return e.code !== "ENOENT";
  }
}
function createEnds(dir, unwritten, unlifted) {
  return {
    end(session) {
      const key3 = `${dir()}\0${session}`;
      ended2().add(key3);
      lifted2().delete(key3);
      try {
        mkdirSync22(dir(), { recursive: true, mode: 448 });
        const record3 = JSON.stringify({ session, at: (/* @__PURE__ */ new Date()).toISOString() });
        writeFileSync26(fileOf2(dir(), session), record3, { mode: 384 });
      } catch (e) {
        unwritten(session, e.message);
      }
    },
    lift(session) {
      const key3 = `${dir()}\0${session}`;
      ended2().delete(key3);
      lifted2().set(key3, Date.now());
      const file4 = fileOf2(dir(), session);
      try {
        unlinkSync17(file4);
      } catch (e) {
        if (e.code === "ENOENT") return;
        try {
          writeFileSync26(file4, JSON.stringify({ session, lifted: (/* @__PURE__ */ new Date()).toISOString() }), {
            mode: 384
          });
        } catch {
          unlifted(session, e.message);
        }
      }
    },
    has: (session) => {
      const key3 = `${dir()}\0${session}`;
      return ended2().has(key3) || recorded3(fileOf2(dir(), session), lifted2().get(key3));
    }
  };
}
var channelEnds = (dir, say) => createEnds(
  dir,
  (id, message) => say(W7().endUnwritten(id, message), "warning"),
  (id, message) => say(W7().endUnlifted(id, message), "warning")
);

// js/opencode/stopturn.ts
import { createHash as createHash11 } from "node:crypto";
import { mkdirSync as mkdirSync23, readFileSync as readFileSync37, unlinkSync as unlinkSync18, writeFileSync as writeFileSync27 } from "node:fs";
import { join as join38 } from "node:path";

// js/opencode/hook-context.ts
var record2 = (x) => typeof x === "object" && x !== null;
function checkpoint(m) {
  if (!record2(m.metadata) || typeof m.metadata.keepID !== "string") return null;
  if (!Array.isArray(m.content) || m.content.length !== 1) return null;
  const part = m.content[0];
  return record2(part) && part.type === "text" && typeof part.text === "string" && part.text.startsWith("<conversation-checkpoint>\n") && part.text.endsWith("</conversation-checkpoint>") ? m.metadata.keepID : null;
}
function createHookContext(closed) {
  const pending3 = /* @__PURE__ */ new Map();
  const riding = /* @__PURE__ */ new Map();
  const generations = /* @__PURE__ */ new Map();
  const forgotten = /* @__PURE__ */ new Set();
  const preparedIDs = /* @__PURE__ */ new Map();
  const aliases2 = /* @__PURE__ */ new Map();
  let stopped = false;
  const clear = (s) => {
    pending3.delete(s);
    riding.delete(s);
    preparedIDs.delete(s);
    aliases2.delete(s);
    generations.delete(s);
  };
  const allowed = (s) => !stopped && !forgotten.has(s) && !closed(s);
  return {
    sweep() {
      for (const s of preparedIDs.keys()) if (closed(s)) clear(s);
    },
    prepare(s, message) {
      if (allowed(s)) {
        const ids2 = preparedIDs.get(s) ?? /* @__PURE__ */ new Set();
        ids2.add(message);
        preparedIDs.set(s, ids2);
      } else clear(s);
      const generation = generations.get(s) ?? {};
      if (allowed(s)) generations.set(s, generation);
      const current = () => {
        if (!allowed(s)) {
          clear(s);
          return false;
        }
        return generations.get(s) === generation;
      };
      return {
        put(text5) {
          if (!text5 || !current()) return;
          const byMessage = pending3.get(s) ?? /* @__PURE__ */ new Map();
          byMessage.set(message, [...byMessage.get(message) ?? [], text5]);
          pending3.set(s, byMessage);
        },
        ride() {
          if (!current()) return;
          const ids2 = riding.get(s) ?? /* @__PURE__ */ new Set();
          ids2.add(message);
          riding.set(s, ids2);
        }
      };
    },
    compact(s) {
      if (!allowed(s)) {
        clear(s);
        return;
      }
      aliases2.set(s, /* @__PURE__ */ new Set([...pending3.get(s)?.keys() ?? [], ...riding.get(s) ?? []]));
    },
    failed(s) {
      aliases2.delete(s);
      generations.delete(s);
    },
    take(s, messages) {
      const result = { words: [], ride: false };
      if (!allowed(s)) {
        clear(s);
        return result;
      }
      const ids2 = /* @__PURE__ */ new Set();
      for (const m of messages) {
        if (m.role !== "user" || typeof m.id !== "string") continue;
        ids2.add(m.id);
        const alias = !preparedIDs.get(s)?.has(m.id) ? checkpoint(m) : null;
        if (alias && aliases2.get(s)?.has(alias)) ids2.add(alias);
      }
      const queued = pending3.get(s);
      const riders = riding.get(s);
      for (const id of ids2) {
        result.words.push(...queued?.get(id) ?? []);
        queued?.delete(id);
        if (riders?.delete(id)) result.ride = true;
        aliases2.get(s)?.delete(id);
      }
      if (!queued?.size) pending3.delete(s);
      if (!riders?.size) riding.delete(s);
      return result;
    },
    forget(s) {
      forgotten.add(s);
      clear(s);
    },
    moved(s) {
      clear(s);
    },
    stop() {
      stopped = true;
      pending3.clear();
      riding.clear();
      preparedIDs.clear();
      aliases2.clear();
      generations.clear();
    }
  };
}

// js/opencode/stopturn.ts
var CHANNEL_PROMPT = `${PRODUCT}:channel`;
var observed = /* @__PURE__ */ new Map();
var pendingPerson = /* @__PURE__ */ new Map();
function seated(session, pulse, bridge) {
  pulse(session);
  void Promise.resolve().then(() => flushPersonSaid(session, bridge()));
}
async function flushPersonSaid(session, bridge) {
  const at4 = pendingPerson.get(session);
  if (!at4 || !bridge) return;
  try {
    await bridge.request(method("person_said"), { observed_at: at4 }, { timeoutMs: 1500 });
    if (pendingPerson.get(session) === at4) pendingPerson.delete(session);
  } catch {
  }
}
async function personSaid(p, launch, closed, bridge, ride) {
  ride();
  const session = String(p.sessionID);
  const key3 = `${session}
${String(p.messageID)}`;
  const at4 = observed.get(key3) ?? (/* @__PURE__ */ new Date()).toISOString();
  observed.delete(key3);
  if (launch !== p.prompt.text || p.metadata?.[CHANNEL_PROMPT] === true) return;
  pendingPerson.set(session, at4);
  if (!closed) await flushPersonSaid(session, bridge);
}
var KEPT3 = 1e3;
var laid = () => globalThis[`${GLOBAL_PREFIX}ChannelTurnsBySession`] ??= /* @__PURE__ */ new Map();
var running = () => globalThis[`${GLOBAL_PREFIX}ChannelTurnsRunning`] ??= /* @__PURE__ */ new Map();
var idsOf = (m) => [m.id, checkpoint(m)].filter((x) => typeof x === "string");
var fileOf3 = (session) => join38(
  authDir(),
  `opencode-stopped-input.${createHash11("sha256").update(session).digest("hex").slice(0, 16)}.json`
);
function loaded2(session) {
  try {
    const r = JSON.parse(readFileSync37(fileOf3(session), "utf8"));
    if (r.session !== session || !Array.isArray(r.ids)) return void 0;
    const ids2 = new Set(r.ids.filter((x) => typeof x === "string"));
    laid().set(session, ids2);
    return ids2;
  } catch {
    return void 0;
  }
}
function persistTurns(session) {
  const mine = laid().get(session);
  if (!mine?.size) return null;
  try {
    mkdirSync23(authDir(), { recursive: true, mode: 448 });
    writeFileSync27(fileOf3(session), JSON.stringify({ session, ids: [...mine] }), { mode: 384 });
    return null;
  } catch (e) {
    return e.message;
  }
}
function admitted(session, message, metadata) {
  observed.set(`${session}
${message}`, (/* @__PURE__ */ new Date()).toISOString());
  if (observed.size > 1e3) observed.delete(observed.keys().next().value);
  if (metadata?.[CHANNEL_PROMPT] !== true) return null;
  const mine = laid().get(session) ?? loaded2(session) ?? /* @__PURE__ */ new Set();
  laid().set(session, mine);
  mine.add(message);
  for (const old of mine) if (mine.size > KEPT3) mine.delete(old);
  return persistTurns(session);
}
function channelTurn(session, messages) {
  const last = [...messages ?? []].reverse().find((m) => m?.role === "user");
  const mine = laid().get(session) ?? loaded2(session);
  return !!last && !!mine && idsOf(last).some((id) => mine.has(id));
}
function turnStarted(session, messages) {
  const last = [...messages ?? []].reverse().find((m) => m?.role === "user");
  const mine = laid().get(session);
  if (!last || !mine) return;
  for (const id of idsOf(last))
    if (mine.has(id)) running().set(session, (running().get(session) ?? /* @__PURE__ */ new Set()).add(id));
}
var ENDS = /* @__PURE__ */ new Set([
  "session.execution.succeeded",
  "session.idle",
  "session.execution.failed",
  "session.execution.interrupted"
]);
function turnEnded(ev, halted) {
  const e = ev;
  const s = e?.data?.sessionID;
  if (typeof s !== "string" || !ENDS.has(e?.type)) return null;
  const ran2 = running().get(s);
  running().delete(s);
  if (!ran2?.size || halted(s)) return null;
  const mine = laid().get(s);
  for (const id of ran2) mine?.delete(id);
  if (mine?.size) return persistTurns(s);
  forgetTurns(s);
  return null;
}
function forgetTurns(session) {
  laid().delete(session);
  running().delete(session);
  try {
    unlinkSync18(fileOf3(session));
  } catch {
  }
}

// js/opencode/leaddoors.ts
var END_MS = 5e3;
function leadDoors(ctx, say, flush, end, slots, closed = () => false) {
  return {
    say,
    ownPlace: (child) => ownPlace(slots.get(child)),
    async close(child) {
      await flush(child).catch(() => {
      });
      const got = await slots.get(child)?.bridge.request(
        method("end"),
        { event: "subagent_ended" },
        { timeoutMs: END_MS, service: true }
      ).catch(() => null);
      if (!got?.ended) return null;
      const revoked = (got.revoked ?? []).filter((k) => typeof k?.name === "string");
      const seats2 = (Array.isArray(got.seats) ? got.seats : []).filter(
        (k) => typeof k?.name === "string" && typeof k?.karta === "string"
      );
      return { failed: got.failed ?? [], revoked, ...seats2.length ? { seats: seats2 } : {} };
    },
    sits: (child, realm) => casesLeft(slots.get(child)?.bridge, realm),
    seal: (child) => end(child, null),
    async end(child) {
      end(child);
    },
    parentOf: (child) => parentOf(ctx, child),
    tell: teller(ctx, say, closed),
    ends: createEnds(
      authDir,
      (s, message) => say(W7().endUnwritten(s, message), "warning"),
      (s, message) => say(W7().endUnlifted(s, message), "warning")
    )
  };
}
async function parentOf(ctx, child) {
  const s = await ctx.session.get({ sessionID: child });
  return s?.parentID ?? s?.data?.parentID ?? null;
}
function teller(ctx, say, closed = () => false) {
  return async (sessionID, text5, wake2) => {
    const s = ctx.session;
    const delivery = "steer";
    for (const seen2 = /* @__PURE__ */ new Set(); closed(sessionID) || !await live(ctx, sessionID); wake2 = false) {
      seen2.add(sessionID);
      const up = await parentOf(ctx, sessionID).catch(() => null);
      if (!up || seen2.has(up)) return say(W7().noLiveAncestor(text5), "warning");
      sessionID = up;
    }
    if (closed(sessionID)) return say(W7().noLiveAncestor(text5), "warning");
    text5 = markFrame(text5);
    const metadata = { [CHANNEL_PROMPT]: true };
    try {
      if (typeof s.synthetic === "function")
        await s.synthetic({ sessionID, text: text5, delivery, resume: wake2, metadata });
      else await s.prompt({ sessionID, text: text5, delivery, resume: wake2, metadata });
      say(W7().tellDone(sessionID), "info");
    } catch (e) {
      say(W7().tellFailed(sessionID, e.message), "error");
    }
  };
}

// js/opencode/leadframes.ts
var NO_LEADS = { ended: () => false, launcherOf: () => null };
var leadsOf = (half) => ({
  ended: (s) => half().ended(s),
  launcherOf: (s) => half().launcherOf(s),
  bridgeOf: (s) => half().bridgeOf(s)
});
function launcherSeat(up, slots, satelliteOf) {
  if (!up) return null;
  const parent = slots.get(up.id);
  if (parent?.child) return parent.place?.name ?? null;
  return up.root ? satelliteOf ?? null : null;
}
function fromLauncher(frame, launcher) {
  if (!launcher || !addressedToMine(frame) || roomKind(frame)?.phase) return false;
  const f = frame;
  const by = String(
    f.provenance?.from_standing ?? f.line?.author?.standing ?? ""
  );
  return by === launcher || by.endsWith(`:${launcher}`);
}

// js/opencode/cascade.ts
var WINDOW_MS3 = Number(process.env[envName("CASCADE_MS")]) || 3e3;
function createCascade() {
  const cut = /* @__PURE__ */ new Map();
  return {
    note(ev) {
      const s = ev?.data?.sessionID;
      if (ev?.type !== "session.execution.interrupted" || ev.data?.reason !== "user") return;
      if (typeof s !== "string") return;
      const now2 = Date.now();
      for (const [k, at4] of cut) if (now2 - at4 > 2 * WINDOW_MS3) cut.delete(k);
      cut.set(s, now2);
    },
    async byParent(parent, t) {
      const p = await parent.catch(() => null);
      if (!p) return false;
      const near = () => {
        const at4 = cut.get(p);
        return at4 !== void 0 && Math.abs(at4 - t) <= WINDOW_MS3;
      };
      while (!near() && Date.now() - t < WINDOW_MS3) await sleep(50);
      return near();
    }
  };
}

// js/opencode/leadseat.ts
import { readFileSync as readFileSync38 } from "node:fs";
function returnedSeat(was) {
  if (was.seat?.name && was.seat.realm && was.seat.karta) return was.seat;
  if (!was.key || !was.name) return null;
  try {
    const rec7 = JSON.parse(readFileSync38(holdFilePathOf(authDir(), was.key), "utf8"));
    if (rec7?.name !== was.name || !rec7.realm || rec7.karta == null) return null;
    return { realm: String(rec7.realm), karta: String(rec7.karta), name: was.name };
  } catch {
    return null;
  }
}

// js/opencode/leads.ts
var roomNo2 = (room) => String(room ?? "").replace(/^\s*[#№]\s*|\s+$/g, "");
var names = (place, child, s) => s === child || !!place?.name && (s === place.name || s.endsWith(`:${place.name}`));
function createLeads(d) {
  const leads = /* @__PURE__ */ new Map();
  const gone = /* @__PURE__ */ new Map();
  const over = d.ends;
  const cascade = createCascade();
  const who = (l, child) => l.place?.name ?? W7().sessionOf(child);
  const parentOf2 = (child) => d.parentOf(child).catch(() => null);
  async function finish2(child, why, ended3 = true, wake2 = true, kind2 = "end", own = false) {
    const l = leads.get(child);
    if (!l) return null;
    leads.delete(child);
    over.end(child);
    const kept5 = ended3 && kind2 === "end" ? d.ownPlace(child) : null;
    if (kept5) d.say(W7().keptSaid(who(l, child), kept5), "warning");
    if (ended3 && !kept5) d.seal(child);
    const parent = await l.parent;
    const tell3 = async (text5, wakes) => {
      if (parent) await d.tell(parent, text5, wakes);
      else d.say(W7().noParent(text5), "warning");
    };
    d.say(W7().endSaid(who(l, child), why), "info");
    if (kind2 === "lost") await tell3(W7().lost(who(l, child), why), wake2);
    if (!ended3 || kept5) return null;
    const run2 = await d.close(child).catch(() => null);
    await d.end(child).catch((e) => d.say(W7().notDown(who(l, child), e.message), "warning"));
    const failed3 = run2?.failed ?? null;
    if (kind2 !== "lost" && !own && (failed3 === null || failed3.length))
      await tell3(unrevokedWord(who(l, child), failed3, run2?.seats), false);
    return run2;
  }
  async function failed2(child, l, error) {
    if (l.failing) return;
    l.failing = true;
    l.noted = true;
    const e = error;
    const why = String(e?.message ?? e?.type ?? "").trim().slice(0, 400) || W7().noError();
    const p = await l.parent;
    if (p && leads.get(child) === l) await d.tell(p, W7().failed(who(l, child), why), true);
  }
  function leave(child, l, why) {
    l.leaving = why;
    if (!l.running) void finish2(child, why);
  }
  async function lastLeave(child, l, room, realm) {
    const at4 = l.moves;
    const left2 = await d.sits(child, realm).catch((e) => e);
    if (leads.get(child) !== l || l.moves !== at4 || l.leaving) return;
    if (left2 === 0) return leave(child, l, W7().leftCase(room));
    if (typeof left2 === "number") return;
    const text5 = W7().lastUnknown(who(l, child), room, left2.message);
    const parent = await l.parent;
    if (parent) await d.tell(parent, text5, false);
    else d.say(W7().noParent(text5), "warning");
  }
  function stood(child, lift = true) {
    let l = leads.get(child);
    if (!l) {
      const n2 = { parent: parentOf2(child), moves: 0 };
      void n2.parent.then(async (p) => {
        if (p) n2.up = { id: p, root: !await parentOf2(p) };
      });
      l = n2;
    }
    leads.set(child, l);
    if (lift) over.lift(child);
    return l;
  }
  function touch(l, place) {
    if (!l) return false;
    if (place) l.place = place;
    return true;
  }
  return {
    dispatched(child, name, args) {
      const l = leads.get(child);
      if (!l) return;
      l.running = true;
      const room = name === tool("case") ? roomNo2(args.room) : null;
      if (room !== null && (args.action === "join" || args.action === "leave")) l.moves++;
    },
    called(child, name, args, place) {
      if (gone.has(child)) return;
      const l = standsBy(name, args) ? stood(child) : leads.get(child);
      if (!touch(l, place)) return;
      const room = name === tool("case") ? roomNo2(args.room) : null;
      if (args.action !== "leave") return;
      if (name === tool("channel")) leave(child, l, W7().leftSeat());
      else if (room === "") leave(child, l, W7().leftCases());
      else if (room)
        void lastLeave(child, l, room, String(args.realm ?? "").trim() || l.place?.realm || "");
    },
    async release(caller, name, args, canon4) {
      const s = String(args.standing ?? "").trim();
      if (name !== tool("channel") || args.action !== "revoke" || !s) return null;
      for (const [child, l] of leads) {
        if (!names(l.place, child, s) || await l.parent !== caller) continue;
        if (d.ownPlace(child)) return null;
        gone.set(child, void 0);
        const place = l.place ?? null;
        const run2 = await finish2(child, W7().releasedByLauncher(), true, true, "end", true);
        const asked = String(args.realm ?? "").trim();
        const realm = asked && !asked.startsWith("@") && (run2?.revoked.length || run2?.seats?.length) ? await canon4(asked) : asked;
        const seat2 = place && {
          realm: realm || place.realm,
          karta: args.karta == null ? place.karta : String(args.karta),
          name: place.name
        };
        const off = !!seat2 && !!run2?.revoked.some((k) => sameSeat(k, seat2));
        const id = seat2 && run2?.seats?.find((k) => k.id && sameSeat(k, seat2))?.id || null;
        return { word: W7().release(who(l, child)), place, off, ...id ? { id } : {} };
      }
      return null;
    },
    ended: (child) => gone.has(child) || !!leads.get(child)?.leaving || over.has(child),
    released: (child) => gone.has(child),
    goneWhy: (child) => gone.get(child),
    heard(child, kind2, place) {
      const down = kind2 === "evicted" || kind2 === "dead" || kind2 === "stopped";
      if (down && leads.has(child) && !d.ownPlace(child)) {
        const evicted = kind2 === "evicted";
        gone.set(child, evicted ? W7().placeEvictedRefusal() : W7().placeClosedRefusal());
        void finish2(child, evicted ? W7().placeEvicted() : W7().placeClosed(), true, false);
        return true;
      }
      if (gone.has(child)) return true;
      if (over.has(child)) return true;
      if (kind2 === "held") {
        touch(stood(child), place);
        return false;
      }
      if (kind2 === "frame") touch(leads.get(child), place);
      return false;
    },
    back(child, was) {
      if (over.has(child)) return;
      const l = stood(child, false);
      if (was.noted) l.noted = true;
      l.place ??= returnedSeat(was) ?? void 0;
      if (was.leaving && !l.running) void finish2(child, was.leaving);
    },
    fail: async (child, why) => void await finish2(child, why, true, false, "lost"),
    snapshot: (child) => {
      const l = leads.get(child);
      return { noted: !!l?.noted, leaving: l?.leaving };
    },
    handoff(child) {
      const l = leads.get(child);
      leads.delete(child);
      return { noted: !!l?.noted, leaving: l?.leaving };
    },
    nameOf: (child) => leads.get(child)?.place?.name ?? (leads.has(child) ? child : null),
    upOf: (child) => leads.get(child)?.up ?? null,
    onEvent(ev) {
      cascade.note(ev);
      const child = ev?.data?.sessionID;
      const l = typeof child === "string" ? leads.get(child) : void 0;
      if (!l || typeof child !== "string") return;
      switch (ev.type) {
        case "session.execution.started":
          l.running = true;
          return;
        case "session.execution.interrupted":
          l.running = false;
          if (l.leaving) return void finish2(child, l.leaving);
          if (ev.data?.reason !== "user") return;
          void cascade.byParent(l.parent, Date.now()).then(async (byParent) => {
            const p = byParent && leads.has(child) ? await l.parent : null;
            if (p) await d.tell(p, W7().cascade(who(l, child)), false);
          });
          return;
        case "session.execution.succeeded":
        case "session.execution.failed":
          l.running = false;
          if (l.leaving) return void finish2(child, l.leaving);
          if (ev.type === "session.execution.failed") return void failed2(child, l, ev.data?.error);
          l.failing = false;
          if (l.noted) return;
          l.noted = true;
          void l.parent.then(async (p) => {
            if (p && leads.has(child)) await d.tell(p, W7().turn(l.place?.name ?? child), false);
          });
          return;
        case "session.deleted":
          void finish2(child, W7().deleted(), false);
          return;
      }
    }
  };
}

// js/opencode/login.ts
function elsewhere(device) {
  const W9 = words(OPENCODE_KEEP);
  return device && /^https?:/.test(device) ? W9.elsewhereDevice(device) : W9.elsewhereTunnel(device ?? "");
}
function createLogin(say) {
  const W9 = words(OPENCODE_KEEP);
  let pending3 = false;
  let url = null;
  let device = null;
  const waiters2 = /* @__PURE__ */ new Set();
  function started() {
    if (pending3) return { promise: Promise.resolve(), cancel() {
    } };
    let waiter = () => {
    };
    const promise = new Promise((r) => waiter = r);
    waiters2.add(waiter);
    return { promise, cancel: () => waiters2.delete(waiter) };
  }
  function error() {
    const O = words(OPENCODE);
    return new Error(
      W9.needLoginError(url ? O.openInBrowser(url) : O.finishInBrowser(), elsewhere(device))
    );
  }
  return {
    get pending() {
      return pending3;
    },
    get url() {
      return url;
    },
    get device() {
      return device;
    },
    on(next, nextDevice = null) {
      for (const w of waiters2) w();
      waiters2.clear();
      if (pending3 && next === url && nextDevice === device) return;
      pending3 = true;
      url = next;
      device = nextDevice;
      say(
        W9.needLogin(next ? W9.openAndFinish(next) : W9.finishItInBrowser(), elsewhere(device)),
        "warning"
      );
    },
    done() {
      pending3 = false;
      url = null;
      device = null;
    },
    async race(ready) {
      if (pending3) throw error();
      const login = started();
      try {
        await Promise.race([
          ready(),
          login.promise.then(() => {
            throw error();
          })
        ]);
      } finally {
        login.cancel();
      }
    }
  };
}

// js/shared/seatmodel.ts
function withHarnessModel(args, model, heldRealms) {
  if (!args.satellite_of) return args;
  const { model: _said, ...own } = args;
  const realm = typeof own.realm === "string" ? own.realm.trim() : "";
  const holds = !!realm && (heldRealms.includes(realm) || heldRealms.length > 0 && !own.karta);
  const busy = holds && typeof own.status === "string" && takingArgs(own).length === 0;
  return model && !busy ? { ...own, model } : own;
}
function createSeatRealms() {
  const seats2 = /* @__PURE__ */ new Map();
  let main = null;
  return {
    see(data) {
      const d = data ?? {};
      const key3 = typeof d.key === "string" && d.key ? d.key : null;
      const realm = typeof d.place?.realm === "string" ? d.place.realm.trim() : "";
      if ((d.kind === "held" || d.kind === "beside") && key3 && realm) {
        if (d.kind === "held") {
          if (main && main !== key3) seats2.delete(main);
          main = key3;
        }
        seats2.set(key3, realm);
      } else if (typeof d.kind === "string" && ["beside-gone", "released", "stopped", "dead", "evicted"].includes(d.kind)) {
        if (key3) seats2.delete(key3);
        else if (d.kind !== "beside-gone") seats2.clear();
      }
    },
    realms: () => [...new Set(seats2.values())],
    clear: () => {
      seats2.clear();
      main = null;
    }
  };
}

// js/opencode/models.ts
var idOf5 = (m) => typeof m?.id === "string" && m.id.trim() ? m.id.trim() : null;
function createModels(ctx) {
  const stepped = /* @__PURE__ */ new Map();
  const seats2 = /* @__PURE__ */ new WeakMap();
  const seatsOf3 = (of2) => {
    const s = seats2.get(of2) ?? createSeatRealms();
    seats2.set(of2, s);
    return s;
  };
  async function of(session) {
    const step = stepped.get(session);
    if (step) return step;
    try {
      const res = await ctx.session.get({ sessionID: session });
      return idOf5(res?.model ?? res?.data?.model);
    } catch {
      return null;
    }
  }
  return {
    onEvent(ev) {
      const session = ev?.data?.sessionID;
      if (typeof session !== "string") return;
      if (ev.type === "session.deleted") stepped.delete(session);
      const id = ev.type === "session.step.started" ? idOf5(ev.data?.model) : null;
      if (id) stepped.set(session, id);
    },
    seen(bridge, data) {
      seatsOf3(bridge).see(data);
      return data?.kind;
    },
    of,
    async name(args, session, bridge) {
      if (!args.satellite_of || args.context_restored === true) return;
      const next = withHarnessModel(args, await of(session), seatsOf3(bridge).realms());
      delete args.model;
      Object.assign(args, next);
    }
  };
}

// js/opencode/moves.ts
var ADOPT_MS = Number(process.env[envName("MOVE_ADOPT_MS")]) || 1e3;
function createMoves(ctx, say) {
  const W9 = words(OPENCODE_KEEP);
  const home = homeOf(ctx);
  const ends = channelEnds(authDir, say);
  const directoryOf = (sessionID) => sessionDirectory(ctx, sessionID);
  const exists2 = (sessionID) => Promise.resolve().then(() => ctx.session.get({ sessionID })).then(
    () => true,
    () => false
  );
  const ours = async (sessionID) => {
    if (!await exists2(sessionID)) return false;
    const dir = home ? await directoryOf(sessionID) : null;
    return !home || !dir || dir === home.directory;
  };
  const canReturn = async (sessionID) => {
    const s = await Promise.resolve().then(() => ctx.session.get({ sessionID })).catch(() => null);
    if (s === null) return false;
    if (archivedIn(s)) {
      ends.end(sessionID);
      return false;
    }
    return ours(sessionID);
  };
  const left2 = /* @__PURE__ */ new Map();
  function moved2(d, s, to) {
    if (!home || !to?.directory || d.slots.get(s)?.child) return;
    if (to.directory !== home.directory) {
      const root = d.slots.get(s);
      if (!root) return;
      writeLostMarker(authDir(), [{ ...root, dir: to.directory, moved: true }], to);
      d.say(W9.movedAway(s, to.directory), "info");
      left2.set(s, to);
      handRoot(s, d.slots, to, spellingUp(to));
      return d.forget(s, "away");
    }
    left2.delete(s);
    void d.rootOf(s).then((root) => root === s ? d.slotFor(s, false) : null);
    setTimeout(() => d.adopt(), ADOPT_MS).unref?.();
  }
  function relay(on, say2) {
    return (s, params, child) => {
      if (params?.data?.kind !== "evicted" || !home || !s || child) return on(s, params, child);
      void ours(s).then((mine) => mine ? on(s, params, child) : say2(W9.takenFromNew(s), "info"));
    };
  }
  function guard(root, session) {
    if (root === session || !left2.has(root)) return;
    throw new Error(W9.parentMoved());
  }
  async function farRoot(root) {
    const held2 = heldInProcess(root);
    if (held2) return held2;
    const dir = home ? await directoryOf(root) : null;
    return home && dir && dir !== home.directory ? "foreign" : null;
  }
  const farRefusal = async (root) => root && await farRoot(root) === "foreign" ? W9.farRefusal() : null;
  return {
    home,
    directoryOf,
    exists: exists2,
    ours,
    canReturn,
    moved: moved2,
    relay,
    guard,
    farRoot,
    farRefusal,
    /** The folder the root moved to; null — it is here. */
    movedTo: (s) => left2.get(s) ?? null
  };
}

// js/shared/mediator-lifecycle.ts
import { resolve as resolve15, sep as sep4 } from "node:path";

// js/shared/ritualcover-read.ts
import { readdirSync as readdirSync10, readFileSync as readFileSync39 } from "node:fs";
import { join as join39 } from "node:path";
function headings(text5) {
  const lines = text5.split("\n");
  let i = lines[0]?.trim() === "---" ? lines.findIndex((l, n2) => n2 > 0 && l.trim() === "---") + 1 : 0;
  let fenced = false;
  const out2 = [];
  for (; i < lines.length; i++) {
    const l = lines[i] ?? "";
    if (/^\s*(?:```|~~~)/.test(l)) fenced = !fenced;
    else if (!fenced && /^#{1,6}\s/.test(l)) out2.push(l.replace(/^#+\s*|\s+#+\s*$/g, "").trim());
  }
  return out2;
}
function bodyLang(text5) {
  const heads = headings(text5).map((h) => h.toLowerCase());
  return LANGS.find((l) => heads.some((h) => h.startsWith(RITES[l].lifecycle().toLowerCase())));
}
function sectionsOf(text5) {
  const heads = headings(text5);
  const out2 = {};
  for (const k of Object.keys(SECTIONS)) {
    const h = heads.find(SECTIONS[k]);
    if (h) out2[k] = h;
  }
  return out2;
}
function readRitualCover(dir, cover = COVER, authDir2, findBinding = findBindingUpwardOnly) {
  const gitTop = repoRoot(dir);
  if (cover.bindingFile) {
    const bound2 = findBinding(dir, cover, authDir2, gitTop);
    if (bound2) {
      const graph2 = bound2.data.graph;
      if (!graph2) return null;
      const holon2 = bound2.data.holon || void 0;
      const role3 = bound2.data.agent_role || void 0;
      let md = "";
      try {
        md = readFileSync39(join39(bound2.dir, cover.file), "utf8");
      } catch {
        if (gitTop && gitTop !== bound2.dir) {
          try {
            md = readFileSync39(join39(gitTop, cover.file), "utf8");
          } catch {
          }
        }
      }
      const lang3 = md ? bodyLang(md) : void 0;
      const { on: on2 } = ritualsOf(bindingDataToMap(bound2.data));
      const sections2 = md ? sectionsOf(md) : {};
      return {
        root: bound2.dir,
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
  let text5;
  try {
    text5 = readFileSync39(join39(root, cover.file), "utf8");
  } catch {
    return null;
  }
  if (stampOf2(text5, cover) === "foreign") return null;
  const block = coverBlock(text5, cover.root);
  const graph = block?.get("graph");
  if (!block || !graph) return null;
  const holon = block.get("holon") || void 0;
  const role2 = block.get("agent_role") || void 0;
  const lang2 = bodyLang(text5);
  const { on } = ritualsOf(block);
  const sections = sectionsOf(text5);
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
function ownRitualsPlugin(root) {
  try {
    return readdirSync10(join39(root, ".opencode", "plugins")).some((f) => /ritual/i.test(f));
  } catch {
    return false;
  }
}

// js/shared/ritualcover.ts
function ritualCover(dir, cover = COVER, authDir2) {
  return readRitualCover(dir, cover, authDir2, (d, c, a, ceiling) => {
    if (ceiling) migrateLegacyCover(ceiling, c, a);
    return findBindingUpward(d, c, a, ceiling);
  });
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
function isCollabOnlyCaps(raw) {
  const set = parseCapSet(raw);
  return (set.has("collab") || set.has("secretary")) && !set.has("case");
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
var withoutDoorReads = (text5) => text5.replace(DOOR_READ_RE, "/door-file");
function insideWorkspace(target, workspaceDir) {
  if (!workspaceDir) return false;
  const root = resolve15(workspaceDir);
  const abs = resolve15(root, target);
  return abs === root || abs.startsWith(`${root}${sep4}`);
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
    ).test(resolve15(workspaceDir ?? process.cwd(), p)))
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
    const root = workspaceDir ? resolve15(workspaceDir) : "";
    const cmd2 = root ? rawCmd.replaceAll(`${root}${sep4}`, "./workspace/").replaceAll(root, "./workspace") : rawCmd;
    const inspected = withoutDoorReads(cmd2);
    return pathRe.test(inspected) || shellRe.test(inspected);
  }
  return false;
}
function resolveEffectiveCaps(reqCaps, dir, authDir2) {
  if (reqCaps === "raw") return void 0;
  return reqCaps || envOf(envName("BRIDGE_CAPABILITIES")) || devOracleCapabilities(dir, authDir2);
}

// js/opencode/narrow-catalog.ts
var READ_TOOLS3 = ["look", "orient", "search", "semantic_search", "history"].map(tool);
var CASE_TOOLS2 = [tool("case"), tool("channel")];
var SETTINGS_TOOLS2 = [tool("realm"), tool("org"), tool("admin"), tool("me")];
var SATELLITE_SET = /* @__PURE__ */ new Set([...READ_TOOLS3, ...CASE_TOOLS2]);
var nameOf2 = (t) => String(t?.name ?? "");
function narrowLanding(list) {
  const names2 = new Set(list.map(nameOf2));
  return names2.has(tool("oracle")) && READ_TOOLS3.some((n2) => !names2.has(n2));
}
function profileFromListed(list) {
  const names2 = new Set(list.map(nameOf2));
  const hasOracle2 = names2.has(tool("oracle"));
  const hasCollab = names2.has(tool("collab"));
  const hasGraph = READ_TOOLS3.some((n2) => names2.has(n2));
  const hasCase = CASE_TOOLS2.some((n2) => names2.has(n2));
  const hasSettings2 = SETTINGS_TOOLS2.some((n2) => names2.has(n2));
  if (!hasOracle2 && !hasCollab) return "raw";
  if (hasOracle2 && hasGraph && hasCase) return "raw";
  const caps = [];
  if (hasOracle2) caps.push("oracle");
  if (hasCollab) caps.push("collab");
  if (hasGraph) caps.push("graph");
  if (hasCase) caps.push("case");
  if (hasSettings2) caps.push("settings");
  return caps.length ? caps.join(",") : "raw";
}
function underRoot(root, satellite) {
  const names2 = new Set(root.map(nameOf2));
  return [
    ...root,
    ...satellite.filter((t) => {
      const name = nameOf2(t);
      return SATELLITE_SET.has(name) && !names2.has(name);
    })
  ];
}
async function satellitePhase(list, satellite) {
  if (!narrowLanding(list)) return null;
  const listing2 = await satellite().catch(() => null);
  return listing2 ? { listing: listing2, full: underRoot(list, listing2) } : null;
}
var knownOf = () => globalThis[`${GLOBAL_PREFIX}SatelliteKnown`] ??= /* @__PURE__ */ new Map();
function knownSatellite(grant) {
  return knownOf().get(grant)?.tools ?? [];
}
function rememberSatellite(grant, listing2, at4) {
  const known = knownOf().get(grant);
  if (known && !listReplaces(at4, known.at)) return;
  knownOf().set(grant, { at: at4, tools: listing2.filter((t) => SATELLITE_SET.has(nameOf2(t))) });
}
var SAT_LIST_MS = 15e3;
function satelliteLister(doors3) {
  return function satelliteList() {
    if (doors3.stopped()) return Promise.resolve(null);
    const slot2 = doors3.spawn(["--satellite"]);
    slot2.child = true;
    const listing2 = (async () => {
      await doors3.ready(slot2);
      return await listTools(slot2.bridge);
    })();
    let fire = () => {
    };
    const cap = new Promise((r) => fire = () => r(null));
    const timer = setTimeout(fire, SAT_LIST_MS);
    timer.unref?.();
    return Promise.race([listing2, cap]).catch(() => null).finally(() => {
      clearTimeout(timer);
      slot2.ownStop = true;
      slot2.bridge.stop();
    });
  };
}
function profileAllows(name, caps) {
  if (name === STAND_TOOL2) return true;
  if (name === tool("oracle")) return caps.has("oracle");
  if (name === tool("collab")) return caps.has("collab") || caps.has("secretary");
  if (CASE_TOOLS2.includes(name)) return caps.has("case");
  if (SETTINGS_TOOLS2.includes(name))
    return caps.has("settings") || caps.has("graph") && (name === tool("realm") || name === tool("me"));
  return caps.has("graph");
}
function shownTools(caps) {
  const shown = [STAND_TOOL2];
  if (caps.has("oracle")) shown.push(tool("oracle"));
  if (caps.has("collab") || caps.has("secretary")) shown.push(tool("collab"));
  if (caps.has("case")) shown.push(...CASE_TOOLS2);
  if (caps.has("settings")) shown.push(...SETTINGS_TOOLS2);
  return shown.sort().join(", ");
}
function outsideProfile(name, profile) {
  if (!profile || !isNarrowMediatorCaps(profile)) return null;
  const caps = parseCapSet(profile);
  return profileAllows(name, caps) ? null : words(ORACLE_WORDS).outsideCapability(name, profile, shownTools(caps));
}
async function rootProfileRefusal(name, root, dir, auth2, live2) {
  const names2 = new Set(live2.listed.map(nameOf2));
  if (!names2.has(tool("oracle")) && !names2.has(tool("collab"))) return null;
  const byProfile = (profile2) => outsideProfile(name, profile2 === "raw" ? void 0 : profile2);
  const listed = live2.profile();
  if (listed !== void 0) {
    if (!byProfile(listed)) return null;
    await live2.refresh();
    return byProfile(live2.profile() ?? listed);
  }
  const d = await dir();
  const profile = resolveSessionCapabilities(
    root,
    () => d ? resolveEffectiveCaps(void 0, d, auth2) : void 0,
    auth2
  );
  return outsideProfile(name, profile);
}

// js/opencode/oracle-guard.ts
var listedCollabOnly = (listed) => listed.some((t) => t.name === tool("collab")) && !listed.some((t) => t.name === tool("case"));
function rootAllowsOracle(root, dir, auth2, listed, rootSlotProfile) {
  if (rootSlotProfile !== void 0) {
    return rootSlotProfile === "raw" ? listed : parseCapSet(rootSlotProfile).has("oracle");
  }
  const effective = resolveSessionCapabilities(
    root,
    () => dir ? resolveEffectiveCaps(void 0, dir, auth2) : void 0,
    auth2
  );
  if (effective === "raw") return listed;
  return effective ? parseCapSet(effective).has("oracle") : listed;
}
async function resolveOracleExecution(o) {
  let { slot: slot2 } = o;
  if (o.root !== o.caller && o.agent === "oracle-architect" && slot2.session !== o.caller && slot2.place)
    slot2 = o.children.childSlot(o.caller, slot2, void 0, ["--capabilities", "oracle"]);
  if (o.name !== tool("oracle")) return { slot: slot2 };
  const rootAllows = rootAllowsOracle(
    o.root,
    await o.rootDir(),
    o.auth,
    o.hasOracleListed,
    o.rootSlot?.listedProfile
  );
  if (o.root === o.caller)
    return rootAllows ? { slot: slot2 } : { slot: slot2, refusal: words(ORACLE_WORDS).commandRootOracle() };
  if (o.agent === "oracle-architect") {
    if (slot2.capabilities !== "oracle") slot2 = await o.children.narrowOracle(o.caller, o.rootSlot);
  } else if (!rootAllows) return { slot: slot2, refusal: words(ORACLE_WORDS).subagentOracleOnly() };
  return { slot: slot2 };
}
async function applySessionDirToCall(name, args, sessionID, slot2, directoryOf) {
  if (name === STAND_TOOL2 && args.context_restored !== true && !args.cwd) {
    const dir = slot2.dir ??= await directoryOf(slot2.session ?? sessionID);
    if (dir) args.cwd = dir;
    return;
  }
  if (name === tool("oracle")) {
    const dir = slot2.dir ??= await directoryOf(slot2.session ?? sessionID);
    const prev = args.client_context && typeof args.client_context === "object" && !Array.isArray(args.client_context) ? args.client_context : {};
    args.client_context = {
      ...prev,
      session_id: String(sessionID),
      ...dir ? { cwd: dir } : {}
    };
  }
}

// js/opencode/putdown.ts
var endWord = (event) => event === "session_closed" ? { event, kind: "archived", by: "person" } : { event, kind: "deleted" };
var SAY_MS = { end: 8e3, away: 1e3 };
function unrevoked(got) {
  if (got?.ended && !got.failed?.length) return null;
  return got?.failed?.length ? got.failed.join(", ") : got?.word ?? "—";
}
var unconfirmed = (got) => got?.ended && got.probably?.length ? got.probably.join(", ") : null;
async function putDown(slot2, word2, event = "session_deleted") {
  if (word2 && !slot2.child) {
    const seated2 = slot2.holding || !!slot2.key;
    const got = await slot2.bridge.request(method(word2), word2 === "end" ? endWord(event) : {}, {
      timeoutMs: SAY_MS[word2],
      service: true
    }).catch((e) => seated2 ? { ended: false, word: e.message } : null);
    const left2 = word2 === "end" && got ? unrevoked(got) : null;
    const maybe = word2 === "end" ? unconfirmed(got) : null;
    if (left2) process.stderr.write(`[${PRODUCT}/warning] ${words(OPENCODE).endUnrevoked(left2)}
`);
    if (maybe)
      process.stderr.write(`[${PRODUCT}/warning] ${words(OPENCODE).endUnconfirmed(maybe)}
`);
  }
  slot2.bridge.stop();
}

// js/opencode/reaper.ts
function startReaper(slots, spare, serverSeen) {
  const timer = setInterval(() => {
    const now2 = Date.now();
    for (const [session, slot2] of slots) {
      if (slot2.holding || slot2.busy > 0 || now2 - slot2.lastCall < IDLE_MS2) continue;
      slot2.ownStop = true;
      slot2.bridge.stop();
      slots.delete(session);
    }
    const idle = spare.get();
    if (idle && !idle.holding && now2 - idle.lastCall >= IDLE_MS2 && serverSeen()) {
      idle.ownStop = true;
      idle.bridge.stop();
      spare.set(null);
    }
  }, REAP_MS);
  timer.unref?.();
  return () => clearInterval(timer);
}

// js/opencode/release.ts
var seatGone = (e) => seatAlreadyOff(refusalOf({ result: e.result }));
var reason = (message) => (message.split("\n").find((s) => s.trim()) ?? "").replace(/\b\w+\([^()]*\)/g, "…").trim();
async function revokeAsLauncher(freed, args, call2) {
  if (freed.off) return freed.word;
  const p = freed.place;
  const { standing: standing3, ...rest } = args;
  const full = {
    ...freed.id ? { ...rest, channel: freed.id } : { ...rest, standing: standing3 },
    ...args.realm == null && p?.realm ? { realm: p.realm } : {},
    ...args.karta == null && p?.karta ? { karta: p.karta } : {}
  };
  try {
    await call2(full);
    return freed.word;
  } catch (e) {
    if (seatGone(e)) return freed.word;
    const why = reason(e.message);
    throw new Error(W7().unreleased(p?.name ?? String(args.standing ?? ""), why), { cause: e });
  }
}

// js/opencode/relist.ts
var REPROFILE_MS = 5e3;
function within2(work, ms) {
  let timer;
  const cap = new Promise((r) => {
    timer = setTimeout(() => r(null), ms);
    timer.unref?.();
  });
  return Promise.race([work.catch(() => null), cap]).finally(() => clearTimeout(timer));
}
var doors2 = () => globalThis[`${GLOBAL_PREFIX}CatalogDoors`] ??= /* @__PURE__ */ new Set();
function fullSlot(s, root, slots, spare) {
  if (!s.child && !s.bridge.failure) return s;
  const held2 = root ? heldInProcess(root) : null;
  if (held2 && !held2.bridge.failure) return held2;
  for (const x of slots.values()) if (!x.child && !x.bridge.failure) return x;
  return spare && !spare.bridge.failure ? spare : null;
}
async function catalogSlot(heard, slots, spare, rootOf) {
  if (!heard.child) return heard;
  void heard.bridge.request("tools/list", {}).catch(() => {
  });
  const root = heard.session ? await rootOf(heard.session).catch(() => null) : null;
  return fullSlot(heard, root, slots, spare);
}
function createRelist(d) {
  let pendingAt = 0;
  const mark = () => void (pendingAt = Date.now());
  let queue = Promise.resolve();
  const publish2 = (list, askedAt) => {
    const step = queue.then(async () => {
      if (!d.live()) return true;
      try {
        if (await applyList(d.state, list, askedAt, d.reload) === "changed")
          d.say(words(OPENCODE).serverChanged(list.length), "info");
        return true;
      } catch (e) {
        mark();
        if (d.live()) d.say(words(PLUGIN).relistFailed(e.message), "warning");
        return false;
      }
    });
    queue = step;
    return step;
  };
  const self = {
    slots: d.slots,
    grant: authDir(),
    live: d.live,
    settle(list, askedAt, always = false, hold = false) {
      const pending3 = pendingAt > 0 && listReplaces(askedAt, pendingAt);
      const settled2 = pending3 && !hold;
      if (settled2) pendingAt = 0;
      if (settled2 || always || hold && pending3) void publish2(list, askedAt);
    }
  };
  doors2().add(self);
  if (d.state.listed.length) rememberSatellite(self.grant, d.state.listed, d.state.askedAt);
  const landed = (list, askedAt, via2) => {
    if (via2 && !via2.child) {
      const profile = profileFromListed(list);
      via2.listedProfile = profile;
      if (via2.session) latchSessionCapabilities(via2.session, profile, self.grant);
    }
    const settle2 = (l, hold = false) => {
      const owner = via2 ? slotOwners().get(via2) : void 0;
      for (const o of doors2()) {
        if (o === self) continue;
        if (!o.live()) doors2().delete(o);
        else if (owner && o.slots === owner) o.settle(l, askedAt, true);
        else if (o.grant === self.grant) o.settle(l, askedAt, false, hold);
      }
    };
    const land = (l, hold = false) => {
      settle2(l, hold);
      return publish2(l, askedAt);
    };
    if (!narrowLanding(list)) return land(list);
    const published2 = land(underRoot(list, knownSatellite(self.grant)), true);
    void satellitePhase(list, d.satellite).then((phase) => {
      if (!phase) return;
      rememberSatellite(self.grant, phase.listing, askedAt);
      settle2(phase.full);
      void publish2(phase.full, askedAt);
    }).catch(() => {
    });
    return published2;
  };
  let fetching = false;
  let next = null;
  const run2 = async (s) => {
    if (fetching) return void (next = s);
    fetching = true;
    try {
      const askedAt = Date.now();
      await landed(await listTools(s.bridge), askedAt, s);
    } catch (e) {
      mark();
      if (d.live()) d.say(words(PLUGIN).relistFailed(e.message), "warning");
    } finally {
      fetching = false;
    }
    const again = next;
    next = null;
    if (again) await run2(again);
  };
  return {
    landed,
    /**
     * Before a refusal by the slot's last list: ask its bridge once more — a 402 answer opens
     * tools a moment before the relist it starts lands (#14618).
     */
    async reprofiled(s) {
      if (!s?.listedProfile || s.bridge.failure) return;
      const askedAt = Date.now();
      const list = await within2(listTools(s.bridge), REPROFILE_MS);
      if (list && profileFromListed(list) !== s.listedProfile) void landed(list, askedAt, s);
    },
    relist(s) {
      void catalogSlot(s, d.slots, d.spare(), d.rootOf).then((b) => b ? run2(b) : mark());
    },
    /**
     * After a call through `s`: a change kept pending relists by a full bridge for it — its own,
     * or a child's root's in any instance (the same lookup as at the change).
     */
    afterCall(s) {
      if (!pendingAt) return;
      const since = pendingAt;
      pendingAt = 0;
      void (async () => {
        const root = s.child && s.session ? await d.rootOf(s.session).catch(() => null) : null;
        const b = fullSlot(s, root, d.slots, d.spare());
        if (b) return run2(b);
        if (!pendingAt) pendingAt = since;
      })();
    }
  };
}

// js/opencode/rootseat-tools.ts
import { readFileSync as readFileSync40 } from "node:fs";
var explicitHeld = (slot2) => ({
  logger: LOGGERS.channel,
  data: { kind: "held", key: slot2.key, automatic: false }
});
function createSeatLife(d) {
  const deleted = /* @__PURE__ */ new Set();
  const readers = /* @__PURE__ */ new Set();
  const attempts = /* @__PURE__ */ new Map();
  const epochs = /* @__PURE__ */ new Map();
  let awaying = Promise.resolve();
  const cancelled = (s) => d.stopped() || deleted.has(s) || readers.has(s) || attempts.get(s)?.cancelledHere === true || attempts.get(s)?.cancelled() === true;
  const recorded4 = (slot2, session) => {
    if (!slot2.key) return null;
    try {
      const rec7 = JSON.parse(readFileSync40(holdFilePathOf(d.authDir(), slot2.key), "utf8"));
      return rec7.session === session && rec7.key === slot2.key && typeof rec7.realm === "string" && typeof rec7.name === "string" ? { name: rec7.name, karta: String(rec7.karta), realm: rec7.realm } : null;
    } catch {
      return null;
    }
  };
  const cancel = (s) => {
    deleted.add(s);
    const a = attempts.get(s);
    if (a) a.cancelledHere = true;
  };
  const drop2 = (s, slot2) => {
    d.forgot(s);
    if (d.slots.get(s) === slot2) d.slots.delete(s);
  };
  async function hand(s, slot2, to, a) {
    slot2.ownStop = true;
    let finished = () => {
    };
    if (a)
      a.closing = new Promise((r) => {
        finished = r;
      });
    try {
      await putDown(slot2, "away");
      if (slot2.session) d.hand(s, slot2, to);
    } finally {
      slot2.bridge.stop();
      drop2(s, slot2);
      finished();
    }
  }
  return {
    /** With the call's `name`: a launcher's archived run only reads (#11657). */
    guard(s, service = false, name, args = {}) {
      if (deleted.has(s) || d.stopped() && d.closed?.(s))
        throw new Error(words(ROOT_SEAT).cancelled());
      if (d.stopped()) throw new Error(words(RETURN_GATE).returning(1));
      if (service && cancelled(s)) throw new Error(words(ROOT_SEAT).cancelled());
      if (name !== void 0 && readers.has(s) && !readsOnly(name, args, true))
        throw new Error(words(ROOT_SEAT).archivedReads());
    },
    /** What an archived session's calls may do (archive.ts), set before anything was seated for it. */
    hold(s, how) {
      if (how === "closed") return cancel(s);
      deleted.delete(s);
      if (how === "reads") readers.add(s);
      else readers.delete(s);
    },
    reader: (s) => readers.has(s),
    epoch: (s) => epochs.get(s) ?? 0,
    async explicit(s, name, args, work) {
      const taking = standsBy(name, args) && (name !== tool("stand") || !asSatellite(args, null));
      if (taking) await attempts.get(s)?.closing;
      const a = taking ? attempts.get(s) : void 0;
      let finish2 = () => {
      };
      if (a) {
        a.cancelledHere = true;
        const done2 = new Promise((r) => {
          finish2 = r;
        });
        a.explicit = Promise.all([a.explicit, done2]).then(() => {
        });
      }
      try {
        return await work();
      } finally {
        finish2();
      }
    },
    answer(slot2, name, result, service, taking, s, epoch) {
      const r = result;
      if (r?.isError)
        throw Object.assign(new Error(textOf2(result) || words(PLUGIN).refusalNoText(name)), {
          result
        });
      const sc = r?.structuredContent;
      if (taking && epoch === (epochs.get(s) ?? 0)) {
        if (!sc?.key || sc.key === slot2.key) {
          d.stood(slot2);
          slot2.provisional = sc?.provisional === true;
        }
        if (!service && name === tool("stand")) {
          const a = attempts.get(s);
          if (a) a.adopted = true;
          d.held(s, slot2);
          epochs.set(s, epoch + 1);
        }
      }
      const place = heldPlace(sc) ?? slot2.place;
      return {
        content: textOf2(result),
        ...service && name === tool("stand") && place ? {
          place,
          provisional: sc?.provisional === true,
          key: typeof sc?.key === "string" ? sc.key : void 0,
          fresh: typeof sc?.fresh === "boolean" ? sc.fresh : void 0
        } : {}
      };
    },
    observe(slot2, kind2, data) {
      if (kind2 === "held" || kind2 === "attached" || data?.frame?.type === "hello") d.stood(slot2);
      if ((kind2 === "held" || kind2 === "released") && typeof data?.key === "string")
        slot2.key = data.key;
      if (kind2 === "held") {
        slot2.place = heldPlace(data) ?? slot2.place;
        slot2.provisional = data?.provisional === true;
        if (data?.automatic === false && slot2.session) {
          epochs.set(slot2.session, (epochs.get(slot2.session) ?? 0) + 1);
          const a = attempts.get(slot2.session);
          if (a) a.adopted = true;
        }
      }
      if (kind2 === "released" || kind2 === "dead" || kind2 === "evicted" || kind2 === "stopped")
        slot2.holding = false;
      if (kind2 === "stopped" && slot2.session)
        epochs.set(slot2.session, (epochs.get(slot2.session) ?? 0) + 1);
      return kind2 === "held" && data?.automatic === true;
    },
    cancel,
    forget(s, word2 = null, event) {
      const slot2 = d.slots.get(s);
      if (!slot2) return;
      const a = attempts.get(s);
      if (a) {
        a.cancelledHere = true;
        return;
      }
      slot2.ownStop = true;
      void putDown(slot2, word2, event);
      drop2(s, slot2);
    },
    stopSlots(home, spare) {
      const slots = [...d.slots.values()];
      const left2 = writeLostMarker(d.authDir(), slots, home);
      if (spare) {
        spare.ownStop = true;
        spare.bridge.stop();
      }
      const going = slots.filter((slot2) => !(slot2.session && attempts.get(slot2.session)?.onWire));
      for (const slot2 of going) slot2.ownStop = true;
      d.slots.clear();
      awaying = Promise.all(going.map((slot2) => putDown(slot2, "away"))).then(() => {
      });
      return left2;
    },
    /** The `away` words of the last stopSlots, answered or timed out. */
    awayed: () => awaying,
    half: {
      async seatRoot(s, realm, karta, isCancelled) {
        if (cancelled(s) || isCancelled()) return { cancelled: true };
        const attempt3 = {
          cancelled: isCancelled,
          cancelledHere: false,
          slot: void 0
        };
        attempts.set(s, attempt3);
        attempt3.withdraw = seatClaim(
          s,
          new Promise((r) => {
            attempt3.over = r;
          }),
          d.slots
        );
        return seatBy(
          {
            slotFor: async (root) => {
              const slot2 = await d.slotFor(root);
              attempt3.slot = slot2;
              attempt3.foreign = foreign(slot2, d.slots);
              return slot2;
            },
            awaitReady: d.awaitReady,
            callThrough: async (...args) => {
              attempt3.onWire = true;
              attempt3.fresh = true;
              const claim2 = d.claiming?.(args[3]) === true;
              try {
                const out2 = await d.callThrough(...args);
                if (out2.fresh === false) attempt3.returned = true;
                const fresh = out2.fresh === true || out2.fresh === void 0 && !claim2;
                if (fresh && out2.provisional === true && out2.key && out2.place)
                  attempt3.owned = { key: out2.key, place: out2.place };
                return out2;
              } catch (e) {
                attempt3.failure = e.message;
                throw e;
              } finally {
                attempt3.onWire = false;
              }
            },
            modelOf: d.modelOf,
            claiming: d.claiming,
            resumeDeferred: d.resumeDeferred,
            cancelled,
            provisional: (slot2) => slot2.provisional === true,
            recorded: recorded4
          },
          s,
          realm,
          karta
        );
      },
      cancelSeat: cancel,
      satellite: (s) => !!d.slots.get(s)?.satelliteOf,
      async releaseSeat(s) {
        const attempt3 = attempts.get(s);
        const slot2 = attempt3?.slot;
        if (!slot2) return;
        if (attempt3?.foreign) return;
        let last;
        do {
          last = attempt3?.explicit;
          await last;
        } while (attempt3?.explicit !== last);
        const to = d.movedTo?.(s);
        if (to && slot2.holding && !deleted.has(s)) return hand(s, slot2, to, attempt3);
        const owned2 = attempt3?.owned;
        if (!owned2 || attempt3?.adopted || !slot2.holding || slot2.key !== owned2.key || slot2.provisional !== true) {
          if (attempt3?.fresh && !attempt3.explicit && (slot2.holding || attempt3.failure))
            d.failed(
              attempt3.returned ? words(SPAWNED_FOR).kept(slot2.key ?? s) : words(ROOT_SEAT).cleanupFailed(
                slot2.key ?? s,
                attempt3.failure ?? words(ROOT_SEAT).unproven()
              )
            );
          if (d.stopped() || deleted.has(s) || attempt3?.fresh && !attempt3.explicit && !attempt3.returned) {
            slot2.ownStop = true;
            slot2.bridge.stop();
            drop2(s, slot2);
          }
          return;
        }
        slot2.ownStop = true;
        let finished = () => {
        };
        if (attempt3)
          attempt3.closing = new Promise((r) => {
            finished = r;
          });
        try {
          const failure2 = attempts.get(s)?.failure;
          if (!slot2.holding && failure2) throw new Error(failure2);
          if (slot2.holding) {
            const p = owned2.place;
            const result = await slot2.bridge.request(
              "tools/call",
              {
                name: tool("channel"),
                arguments: { action: "revoke", realm: p.realm, karta: p.karta, standing: p.name }
              },
              { service: true, timeoutMs: 1e4 }
            );
            if (result?.isError) throw new Error(textOf2(result));
          }
        } catch (e) {
          d.failed(words(ROOT_SEAT).cleanupFailed(slot2.key ?? s, e.message));
        } finally {
          slot2.bridge.stop();
          drop2(s, slot2);
          finished();
        }
      },
      finishSeat(s) {
        const a = attempts.get(s);
        attempts.delete(s);
        a?.over?.();
        a?.withdraw?.();
      }
    }
  };
}

// js/opencode/runends.ts
var asChildRead = (name, args) => {
  if (name === tool("case") && args.action === "history") args.keep_cursor = true;
};
var IDENTITY = {
  [tool("me")]: "all",
  [tool("admin")]: /* @__PURE__ */ new Set(["search_users", "access", "list_members", "user_webhooks"]),
  // The human's organizations and membership — by the tool's description, all its reads.
  [tool("org")]: /* @__PURE__ */ new Set(["list", "get", "realms", "list_members", "list_grants"])
};
function identityRefusal(name, args, asks) {
  const action = String(args.action ?? "");
  const of = IDENTITY[name];
  if (!of || asks && action === "?") return null;
  if (of !== "all" && !of.has(action)) return null;
  return W7().identity(name, action);
}
function childWriteRefusal(of, name, args, asks) {
  const notYours = identityRefusal(name, args, asks);
  if (notYours) return notYours;
  if (readsOnly(name, args, asks)) {
    asChildRead(name, args);
    return null;
  }
  return of ? W7().writeUnderParent(name, of) : W7().writeNoParent();
}
function createRunEnds() {
  const ended3 = /* @__PURE__ */ new Map();
  const released2 = /* @__PURE__ */ new Set();
  const whys = /* @__PURE__ */ new Map();
  const sealed2 = /* @__PURE__ */ new Set();
  return {
    end(session, of, forget3, final = false, why) {
      if (forget3) forget3(session);
      else sealed2.add(session);
      ended3.set(session, of ?? null);
      if (final) released2.add(session);
      if (why) whys.set(session, why);
    },
    clear(session, gone = false) {
      sealed2.delete(session);
      if (gone) released2.delete(session);
      if (!released2.has(session)) ended3.delete(session);
      if (!ended3.has(session)) whys.delete(session);
    },
    guard(session, name, args, asks) {
      const final = released2.has(session);
      if ((final || sealed2.has(session)) && !READ_TOOLS2.has(name) && !READ_ACTIONS[name]?.has(String(args.action ?? "")))
        throw new Error(
          W7().finalRefusal(
            whys.get(session) ?? (final ? W7().releasedChild() : W7().endedChild()),
            name
          )
        );
      if (!ended3.has(session) || name === STAND_TOOL2 || READ_TOOLS2.has(name)) return;
      const action = String(args.action ?? "");
      if (asks && action === "?" || READ_ACTIONS[name]?.has(action)) return;
      const of = ended3.get(session)?.name ?? W7().launcherSeat();
      throw new Error(
        W7().endedRefusal(whys.get(session) ?? W7().endedSatellite(), name, action, of)
      );
    }
  };
}

// js/opencode/service.ts
async function inSlot(slot2, call2) {
  slot2.busy++;
  try {
    return await call2();
  } finally {
    slot2.busy--;
    slot2.lastCall = Date.now();
  }
}

// js/opencode/spawnslot.ts
function createSpawnSlot(d) {
  const P4 = words(PLUGIN);
  const W9 = words(OPENCODE);
  return function spawn5(args = []) {
    const slot2 = {
      bridge: null,
      ready: Promise.resolve(),
      session: null,
      holding: false,
      stood: false,
      dir: null,
      key: null,
      resume: null,
      lastCall: Date.now(),
      busy: 0,
      ownStop: false
    };
    slot2.bridge = new Bridge(
      d.path,
      (line) => d.say(P4.bridgeLine(line), "info"),
      (method2, params) => {
        if (method2 === "notifications/tools/list_changed") return d.relist(slot2);
        if (method2 !== "notifications/message" || params?.logger !== LOGGERS.channel) return;
        if (slot2.ownStop) return;
        const kind2 = d.seen(slot2, params?.data);
        if (d.observe(slot2, kind2, params?.data))
          params = { ...params, data: { ...params.data, automatic: true } };
        if (kind2 === "stopped" && slot2.session) d.forget(slot2.session);
        const lead = !!slot2.child && !!slot2.satelliteOf && !!slot2.session;
        const session = slot2.session;
        if (kind2 === "stopped") {
          d.relay(slot2.session, params, !!slot2.child);
          const answered3 = answerHalt(
            slot2.bridge,
            params?.data,
            (signal2) => d.halted(slot2.session, signal2)
          );
          if (lead) void answered3.then(() => d.heard(session, kind2, slot2.place));
          return;
        }
        const over = lead && d.heard(session, kind2, slot2.place);
        if (!over) d.relay(slot2.session, params, !!slot2.child);
      },
      (e) => {
        if (slot2.ownStop || d.stopped() || !slot2.holding) return;
        slot2.holding = false;
        if (slot2.session && !slot2.child) d.seatLost(slot2.session);
        const text5 = W9.hearingLost((/* @__PURE__ */ new Date()).toTimeString().slice(0, 5), e.message);
        d.say(text5, "warning");
      },
      args
    );
    const env = {
      ...d.hostEnv,
      [SPAWNED_FOR_ENV]: void 0
    };
    if (args.includes("--satellite"))
      for (const k of [envName("BRIDGE_CAPABILITIES"), envName("DEV_ORACLE")]) env[k] = void 0;
    slot2.bridge.start(env);
    d.shake(slot2);
    return slot2;
  };
}

// js/opencode/status.ts
var STATUS_TOOL = tool("bridge");
var statusTool = (text5) => ({
  name: STATUS_TOOL,
  description: words(OPENCODE).statusDescription(),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the SDK's input schema has no type
  input: { type: "object", properties: {}, additionalProperties: false },
  async execute() {
    return { content: text5() };
  }
});
function statusLines(path2, builds, login, state4, sessions, spare) {
  const W9 = words(OPENCODE);
  return [
    W9.statusBridge(path2),
    builds,
    login.pending ? W9.statusLoginPending(
      login.url ? W9.openInBrowser(login.url) : W9.finishInBrowser(),
      elsewhere(login.device)
    ) : state4.serverSeen ? W9.statusLoginDone() : W9.statusLoginWaiting(),
    W9.statusTools(state4.listed.length, state4.source),
    W9.statusBridges(sessions + spare, sessions)
  ].join("\n");
}

// js/opencode/tools.ts
async function setupTools(ctx, say, onChannel, rootOf, flushUsage2 = async () => {
}, closed = () => false, halted = async () => null, launchBasis2 = () => void 0, claiming = () => false, verifyClaim = () => {
}) {
  const W9 = words(OPENCODE);
  const P4 = words(PLUGIN);
  const found = findBridge();
  if (!found.path) {
    say(P4.noBridge(found.tried.join(", ")), "error");
    return idleHalf();
  }
  const path2 = found.path;
  const builds = buildsLine(path2, import.meta.url);
  const hostEnv = await hostEnvOf(ctx);
  await wireNotes(ctx);
  const slots = new OwnedSlots();
  const unasked = /* @__PURE__ */ new WeakSet();
  let spare = null;
  let stopped = false;
  const login = createLogin(say);
  const { shake, readyFor } = slotReady(login);
  const spawn5 = createSpawnSlot({
    path: path2,
    hostEnv,
    say,
    shake,
    stopped: () => stopped,
    relist: (slot2) => relists.relist(slot2),
    seen: (slot2, data) => models.seen(slot2, data),
    observe: (slot2, kind2, data) => seats2.observe(slot2, kind2, data),
    forget: (session) => keeper.forget(session),
    seatLost: (session) => keeper.seatLost(session),
    heard: (session, kind2, place) => leads.heard(session, kind2, place),
    relay: (session, params, child) => relay(session, params, !!child),
    halted
  });
  const mv = createMoves(ctx, say);
  const { home, directoryOf, canReturn } = mv;
  const relay = mv.relay(onChannel, say);
  const models = createModels(ctx);
  const runEnds = createRunEnds();
  const endChild = (c, out2 = forget3) => runEnds.end(c, slots.get(c)?.satelliteOf, out2, leads.released(c), leads.goneWhy(c));
  const leads = createLeads(leadDoors(ctx, say, flushUsage2, endChild, slots, closed));
  const keeper = createKeeper({
    say,
    tell: toldAside(say),
    // no turn: the log and the next tool reply (replynotes.ts)
    slotFor: (root, touch) => slotFor(root, touch),
    ready: readyFor,
    directoryOf,
    exists: canReturn,
    ended: closed
  });
  const nothing2 = () => {
  };
  const endRun = (s, live3 = true) => live3 ? void flushUsage2(s).finally(() => runEnds.end(s, null, forget3)) : runEnds.end(s, null, nothing2);
  const children = createChildren({
    slots,
    spawn: spawn5,
    keeper,
    leads,
    exists: canReturn,
    // an archived child ended: its seat is not returned to it
    endRun,
    stopped: () => stopped
  });
  const handoff = createHandoff({ slots, leads, forget: forget3 });
  const adopt = createAdopt({
    keeper,
    authDir,
    home,
    back: (e) => children.back(e),
    endKid: (s, of, why) => runEnds.end(s, of, nothing2, false, why)
  });
  const seats2 = createSeatLife({
    stopped: () => stopped,
    closed,
    slots,
    authDir,
    slotFor,
    awaitReady: (slot2) => awaitReady(slot2),
    callThrough,
    modelOf: (s) => models.of(s),
    claiming,
    resumeDeferred: (slot2, root) => keeper.resumeDeferred(slot2, root),
    failed: (word2) => say(word2, "error"),
    stood: (slot2) => keeper.stood(slot2),
    forgot: (s) => keeper.forget(s),
    held: (s, slot2) => onChannel(s, explicitHeld(slot2), !!slot2.child),
    movedTo: mv.movedTo,
    hand: (_s, slot2, to) => handMoved(slot2, to, keeper)
  });
  const lost = takeLostMarker(authDir(), home);
  if (lost?.text) say(lost.text, "warning");
  if (lost) adopt.take(lost.entries);
  const adoptNow = () => void (stopped || adopt.now());
  async function slotFor(sessionID, touch = true) {
    seats2.guard(sessionID);
    const root = await rootOf(sessionID);
    if (root !== sessionID) return slotOf2(sessionID, root, touch, null);
    const own = (r) => slotOf2(sessionID, root, touch, r);
    return rootSlot(root, slots, home, own, touch).then((s) => (seats2.guard(sessionID), s));
  }
  async function slotOf2(sessionID, root, touch, r) {
    if (root !== sessionID && !slots.has(sessionID)) {
      adopt.now();
      await children.settled(sessionID);
    }
    seats2.guard(sessionID);
    const own = root !== sessionID ? slots.get(sessionID) : void 0;
    if (own) {
      const live3 = own.bridge.failure ? children.childSlot(sessionID) : own;
      if (touch) live3.lastCall = Date.now();
      return live3;
    }
    mv.guard(root, sessionID);
    const far = root !== sessionID && !slots.get(root)?.place ? await mv.farRoot(root) : null;
    seats2.guard(sessionID);
    if (far && far !== "foreign") return far;
    const dead = slots.get(root)?.bridge.failure ? slots.get(root) : void 0;
    if (dead) slots.delete(root);
    let slot2 = slots.get(root);
    if (!slot2) {
      slot2 = spare && !spare.bridge.failure ? spare : spawn5();
      spare = null;
      slot2.session = root;
      if (slot2.listedProfile) latchSessionCapabilities(root, slot2.listedProfile, authDir());
      slot2.dir = dead?.dir ?? slot2.dir;
      slot2.key = dead?.key ?? slot2.key;
      slots.set(root, slot2);
      owned(slot2, slots);
      unasked.add(slot2);
    }
    const s = slot2;
    if (r) await ownerSet(r, s, slots, unasked.has(s));
    if (far !== "foreign" && !seats2.reader(root) && unasked.delete(s) && !closed(root)) {
      s.resume = (claiming(root) ? awaitReady(s).then(() => s.bridge.request(method("resume"), { session: root })) : keeper.resume(s, root)).finally(() => s.resume = null);
      claimResume(root, s, slots);
    }
    if (touch) slot2.lastCall = Date.now();
    return slot2;
  }
  const reap = startReaper(
    slots,
    { get: () => spare, set: (s) => spare = s },
    () => state4.serverSeen
  );
  const state4 = {
    listed: readCache() ?? [],
    source: W9.fromCache(),
    askedAt: 0,
    // when the catalog's list was asked (bridge-io.ts applyList)
    serverSeen: false
  };
  const [reload, live2] = [() => ctx.tool.reload(), () => !stopped];
  const sat = satelliteLister({ spawn: spawn5, ready: (slot2) => awaitReady(slot2), stopped: () => stopped });
  const relists = createRelist({
    slots,
    spare: () => spare,
    rootOf,
    state: state4,
    reload,
    say,
    live: live2,
    satellite: sat
  });
  const statusText = () => statusLines(path2, builds, login, state4, slots.size, spare ? 1 : 0);
  await ctx.tool.transform((editor) => {
    editor.add(statusTool(statusText));
    const has = (k) => state4.listed.some((t) => t.name === tool(k));
    const listed = has("collab") && !has("oracle") ? [...state4.listed, oracleTool()] : state4.listed;
    for (const t of listed) {
      const name = String(t.name);
      const asks = declaresAction(t.inputSchema);
      editor.add({
        name,
        description: String(t.description ?? ""),
        input: toParameters(t.inputSchema),
        async execute(input, tool2) {
          if (!readsOnly(name, input ?? {}, asks)) await flushUsage2(String(tool2.sessionID));
          return seats2.explicit(String(tool2.sessionID), name, input ?? {}, async () => {
            const caller = String(tool2.sessionID);
            await children.settled(caller);
            const root = await rootOf(caller);
            const rootDir = async () => slots.get(root)?.dir ?? await directoryOf(root);
            if (name !== STAND_TOOL2 && (root === caller || !slots.get(caller))) {
              const own = slots.get(root);
              const refusal = await rootProfileRefusal(name, root, rootDir, authDir(), {
                profile: () => own?.listedProfile,
                listed: state4.listed,
                refresh: () => relists.reprofiled(own)
              });
              if (refusal) throw new Error(refusal);
            }
            const freed = await leads.release(
              caller,
              name,
              input ?? {},
              (realm) => slotFor(caller).then(
                (slot3) => canonOf(slot3, realm),
                () => realm
              )
            );
            if (freed)
              return {
                content: await revokeAsLauncher(freed, input ?? {}, async (args) => {
                  const slot3 = await slotFor(caller);
                  slot3.busy++;
                  try {
                    return await callThrough(slot3, name, args, caller);
                  } finally {
                    slot3.busy--;
                  }
                })
              };
            const word2 = adopt.revoked(name, input ?? {});
            if (word2) return { content: word2 };
            runEnds.guard(caller, name, input ?? {}, asks);
            const initial = await slotFor(caller);
            const resolved = await resolveOracleExecution({
              root,
              caller,
              agent: String(tool2.agent ?? ""),
              name,
              slot: initial,
              rootSlot: slots.get(root),
              rootDir,
              auth: authDir(),
              hasOracleListed: has("oracle"),
              children
            });
            if (resolved.refusal) return { content: resolved.refusal };
            const slot2 = resolved.slot;
            if (slot2.session !== caller && !standsBy(name, input ?? {})) {
              const no = childWriteRefusal(slot2.place?.name ?? null, name, input ?? {}, asks);
              if (no) throw new Error(no);
            }
            slot2.busy++;
            try {
              return await callThrough(slot2, name, input, String(tool2.sessionID));
            } finally {
              slot2.busy--;
              slot2.lastCall = Date.now();
            }
          });
        }
      });
    }
  });
  const awaitReady = (slot2) => login.race(() => readyFor(slot2));
  async function callThrough(slot2, name, input, sessionID, service = false) {
    await awaitReady(slot2);
    if (slot2.resume) await slot2.resume;
    seats2.guard(sessionID, service, name, input ?? {});
    const args = { ...input ?? {} };
    let held2;
    try {
      held2 = launchBasis2(sessionID, name, args, !!slot2.holding, listedCollabOnly(state4.listed));
    } catch (e) {
      if (service) throw e;
      return refused2(e);
    }
    if (held2) return { content: held2 };
    const kept5 = await keptStand(name, slot2, sessionID, args, slots);
    if (kept5) return { content: kept5 };
    if (standsBy(name, args) && slot2.session !== sessionID) {
      if (!slot2.place)
        throw new Error(
          await mv.farRefusal(slot2.session) ?? childWriteRefusal(null, name, args, false) ?? ""
        );
      slot2 = children.childSlot(sessionID, slot2);
      await awaitReady(slot2);
      seats2.guard(sessionID, service);
    }
    const busy = name === STAND_TOOL2 && asSatellite(args, slot2.satelliteOf, !!slot2.place);
    if (name === STAND_TOOL2) await models.name(args, sessionID, slot2);
    await applySessionDirToCall(name, args, sessionID, slot2, directoryOf);
    seats2.guard(sessionID, service);
    const epoch = seats2.epoch(sessionID);
    if (!service && slot2.child && slot2.satelliteOf && slot2.session === sessionID)
      leads.dispatched(sessionID, name, args);
    const result = await slot2.bridge.request("tools/call", { name, arguments: args }, { service });
    relists.afterCall(slot2);
    try {
      verifyClaim(sessionID, args, result);
    } catch (e) {
      return refused2(e);
    }
    if (slot2.session === sessionID && foreign(slot2, slots))
      return foreignAnswer(result, name);
    const out2 = seats2.answer(
      slot2,
      name,
      result,
      service,
      standsBy(name, args) && !busy,
      sessionID,
      epoch
    );
    if (standsBy(name, args)) runEnds.clear(sessionID);
    if (slot2.child && slot2.satelliteOf && slot2.session === sessionID)
      leads.called(sessionID, name, args, slot2.place);
    return out2;
  }
  const cold = !state4.listed.length;
  if (!cold) say(W9.cached(state4.listed.length), "info");
  let missed = false;
  const firstListed = listInBackground({
    spawn: spawn5,
    shake,
    spare: { get: () => spare, set: (s) => spare = s },
    stopped: () => stopped,
    state: state4,
    landed: relists.landed,
    say,
    missed: () => missed = true
  });
  if (lost) void keeper.resumeLost(lost.entries, lost.wordFor);
  const launcher = createLauncher({
    rootOf,
    childSlot(sessionID, root) {
      if (!slots.get(root)?.place)
        throw new Error(childWriteRefusal(null, STAND_TOOL2, {}, false) ?? "");
      return children.childSlot(sessionID, slots.get(root));
    },
    call: (slot2, name, args, sessionID) => inSlot(slot2, async () => (await callThrough(slot2, name, args, sessionID, true)).content)
  });
  function forget3(session, word2 = null, event) {
    runEnds.clear(session);
    launcher.forget(session);
    keeper.forget(session);
    seats2.forget(session, word2, event);
  }
  if (cold) await waitListed(firstListed, () => login.pending || missed);
  return {
    launch: launcher.launch,
    ...seats2.half,
    bridgeOf: (s) => bridgeOf(s, slots),
    // a moved root's — its holder's (#11463)
    forget(s, event) {
      seats2.cancel(s);
      forget3(s, "end", event);
      runEnds.clear(s, true);
    },
    archived: (s, how) => seats2.hold(s, how),
    // closed, reads only or live (archive.ts)
    onEvent: (ev) => [models, leads].forEach((x) => x.onEvent(ev)),
    leadOf: (s) => leads.nameOf(s),
    ended: (s) => leads.ended(s),
    launcherOf: (s) => launcherSeat(leads.upOf(s), slots, slots.get(s)?.satelliteOf?.name),
    holders: () => holdersOf(slots.values()),
    owns: (s) => slots.has(s),
    held: (r) => [slots.get(r)].find((x) => x?.holding && x.place && !x.bridge.failure) ?? null,
    adopt: adoptNow,
    // A satellite child moved alone goes as its own satellite to the new folder (handoff.ts, #6695).
    moved: (s, to) => handoff(s, to, home) || mv.moved({ say, slots, rootOf, forget: forget3, slotFor, adopt: adoptNow }, s, to),
    children: () => [...slots.values()].flatMap((x) => x.child && x.holding && x.session ? [x.session] : []),
    halt(child) {
      const slot2 = slots.get(child);
      if (!slot2?.child || !slot2.holding) return;
      slot2.holding = false;
      keeper.forget(child);
      if (!(slot2.satelliteOf && leads.heard(child, "stopped", slot2.place))) forget3(child);
    },
    collabOnly: () => listedCollabOnly(state4.listed),
    profileOf: (s) => slots.get(s)?.listedProfile,
    listed: firstListed.then(() => listedKind(state4.serverSeen, state4.listed)),
    async stop() {
      stopped = true;
      reap();
      keeper.stop();
      await children.pause();
      const left2 = seats2.stopSlots(home, spare);
      spare = null;
      await seats2.awayed();
      return left2;
    }
  };
}

// js/opencode/endgate.ts
var HOLD_MS = Number(process.env[envName("OPENCODE_HOLD_MS")]) || 1e3;
var HOLD_CHECKS = 4;
var HOLD_CAP = 50;
async function live(ctx, session) {
  return await accepting(ctx, session) === "live";
}
function createHolds(ctx, say, W9) {
  const holds = /* @__PURE__ */ new Map();
  const dropped = (w, session) => w.child ? say(W9.childGone(w.frame, session ?? "?", w.text.slice(0, 120)), "error") : say(W9.sessionClosed(session ?? "?", w.frame), "warning");
  function hold(session, w) {
    const h = holds.get(session) ?? { words: [], tries: 0, timer: null, asking: false };
    holds.set(session, h);
    const got = new Promise((done2) => h.words.push({ w, done: done2 }));
    while (h.words.length > HOLD_CAP) {
      const old = h.words.shift();
      say(W9.holdFull(session, old.w.frame), "warning");
      old.done(false);
    }
    say(W9.sessionUnknown(session, w.frame), "warning");
    if (!h.timer && !h.asking) schedule(session, h);
    return got;
  }
  function settle2(h, go) {
    for (const { done: done2 } of h.words.splice(0)) done2(go);
  }
  function schedule(session, h) {
    if (h.tries >= HOLD_CHECKS) return;
    h.timer = setTimeout(() => void ask3(session), HOLD_MS * 2 ** h.tries++);
    h.timer.unref?.();
  }
  async function ask3(session) {
    const h = holds.get(session);
    if (!h || h.asking) return;
    if (h.timer) clearTimeout(h.timer);
    h.timer = null;
    h.asking = true;
    const standing3 = await accepting(ctx, session);
    h.asking = false;
    if (holds.get(session) !== h) return;
    if (standing3 === "unknown") return schedule(session, h);
    holds.delete(session);
    if (standing3 === "ended") for (const { w } of h.words) dropped(w, session);
    settle2(h, standing3 === "live");
  }
  return {
    async admit(w) {
      const { session } = w;
      if (session && holds.has(session)) return hold(session, w);
      if (!session) {
        if (!w.child) return true;
        dropped(w, session);
        return false;
      }
      const standing3 = await accepting(ctx, session);
      if (standing3 === "live") return true;
      if (standing3 === "unknown") return hold(session, w);
      dropped(w, session);
      return false;
    },
    poke(session) {
      if (session && holds.has(session)) void ask3(session);
    },
    gone(session) {
      const h = holds.get(session);
      if (h?.timer) clearTimeout(h.timer);
      holds.delete(session);
      if (h) settle2(h, false);
    },
    stop() {
      for (const h of holds.values()) {
        if (h.timer) clearTimeout(h.timer);
        settle2(h, false);
      }
      holds.clear();
    }
  };
}

// js/opencode/pilecuts.ts
var countsOnly = (frames) => !!frames?.length && frames.every(
  (f) => f?.type === "message" && !!caseKey(f) && !addressedToMine(f) && !isDirectWord(f) && !isTact(f) && !isLifeCheck(f)
);
function pileCounts(ev, put, own) {
  if (!countsOnly(ev.frames)) return false;
  for (const f of ev.frames ?? []) put(f);
  const cut = ev.body?.incomplete && ev.body.shown.length >= (ev.frames?.length ?? 0);
  const p = own();
  if (p && cut && ev.body?.head) (p.heldCuts ??= []).push(ev.body.head);
  return true;
}
function settleCuts(p) {
  if (p.heldCuts?.length) (p.cuts ??= []).push(...p.heldCuts.splice(0));
}
var withCut = (cut, text5) => [...cut, text5].filter(Boolean).join("\n\n");
var HINTS_ASK_MS = 2e3;
function pileText(t, frames, bridge, order) {
  const text5 = withCut(t.cut, batchText([...t.kept, ...frames], frames));
  const held2 = heldHints(frames);
  const ask3 = () => !bridge ? Promise.resolve(held2) : bridge.request(method("hints"), {}, { timeoutMs: HINTS_ASK_MS, service: true }).then(
    (r) => typeof r?.hints === "string" ? r.hints : held2,
    () => held2
  );
  const mine = (order.texts ?? Promise.resolve()).then(ask3).then((h) => withHintBlock(text5, h));
  order.texts = mine.then(
    () => void 0,
    () => void 0
  );
  return mine;
}

// js/opencode/piles.ts
function toPile(frame) {
  if (isGraphInbox(frame)) return true;
  if (!frame || frame.type !== "message" || isDirectWord(frame)) return false;
  const rk = roomKind(frame);
  if ((frame.origin ?? classifyOrigin(frame)) === "human" && !rk?.phase && !rk?.aside && !launchStep(frame) && !askFromPerson(frame))
    return false;
  return !addressedToMine(frame) || stackOf(frame) === "batch";
}
function toRiders(p, frames, max) {
  p.riders.push(...frames);
  const soft = p.riders.filter((f) => !isGraphInbox(f)).slice(-max);
  p.riders = [...p.riders.filter(isGraphInbox), ...soft];
}
function ridingOf2(ps, frame, raw, hints) {
  const outs = ps.map((p) => takeRiders(p, false));
  const [cut, kept5] = [outs.flatMap((o) => o.cut), outs.flatMap((o) => o.kept)];
  return withHintBlock(withCut(cut, rideWith(kept5, frame, raw)), hints);
}
function carryContextFrame(p, frame) {
  if (frame.type === "hello") {
    p.riders = [...p.riders.filter((f) => f.type !== "hello"), frame];
    return true;
  }
  if (!isGraphInbox(frame)) return false;
  if (!eventIn(frame, (k) => p.marks.has(k))) p.riders.push(frame);
  return true;
}
function rideWith(got, frame, raw) {
  if (!frame) return [...got.length ? [batchText(got)] : [], raw].join("\n");
  const text5 = (withCase) => frameToText(frame, raw, withCase);
  return countsWithShown(got, [...batchShown(got), { frame, text: text5 }]).join("\n");
}
function ridersInBatch(p, ev) {
  const frames = ev.frames ?? [];
  const waiting2 = p?.riders.filter((f) => !isGraphInbox(f)) ?? [];
  if (!Array.isArray(ev.frames) || !ev.body) return withHintBlock(ev.text ?? "", ev.hints);
  const out2 = p && ridesIn(waiting2, frames, ev.body) ? takeRiders(p, false) : null;
  const text5 = withCut(out2?.cut ?? [], batchBodyText(frames, ev.body, out2?.kept ?? []));
  return withHintBlock(text5, ev.hints);
}
function freshRiders(p, frames) {
  const unit = [.../* @__PURE__ */ new Set([...p.riders.filter(isGraphInbox), ...frames])];
  const kept5 = new Set(splitBatch(unit, Infinity, (k) => p.marks.has(k)).kept);
  return frames.filter((f) => kept5.has(f));
}
function takeRiders(p, graph) {
  const all2 = p.riders.splice(0);
  if (!graph) p.riders.push(...all2.filter(isGraphInbox));
  const events = new Set(all2.filter(isGraphInbox).map(eventKeyOf));
  const copies = graph ? p.held.filter((f) => events.has(eventKeyOf(f))) : [];
  if (copies.length) p.held = p.held.filter((f) => !copies.includes(f));
  const unit = graph ? [...all2, ...copies] : all2.filter((f) => !isGraphInbox(f));
  const out2 = splitBatch(
    [...p.riders.filter(isGraphInbox), ...unit],
    Infinity,
    (k) => p.marks.has(k)
  );
  const kept5 = graph ? out2.kept : out2.kept.filter((f) => !isGraphInbox(f));
  return { ...out2, kept: kept5, cut: (p.cuts ?? []).splice(0) };
}
function handRiders(ps, put, note3) {
  const batches = ps.map((p) => {
    const preview = { ...p, riders: [...p.riders], held: [...p.held], cuts: [...p.cuts ?? []] };
    return { p, preview, out: takeRiders(preview, true) };
  });
  const got = batches.flatMap((b) => b.out.kept);
  const cut = batches.flatMap((b) => b.out.cut);
  if (!got.length && !cut.length) return;
  const text5 = withCut(cut, got.length ? batchText(got) : "");
  if (text5) put(text5);
  receiptGraph(got);
  for (const { p, preview, out: out2 } of batches) {
    p.riders = preview.riders;
    p.held = preview.held;
    p.cuts = preview.cuts;
    note3(p, out2.keys);
  }
}

// js/opencode/tacts.ts
var WAKE_HOLD_MS = Number(process.env[envName("OPENCODE_WAKE_HOLD_MS")]) || 6 * 36e5;
function setupTacts(send2, takenEarly, freshestRoot, say) {
  const W9 = words(OPENCODE);
  const busy = /* @__PURE__ */ new Set();
  const queued = /* @__PURE__ */ new Map();
  const held2 = /* @__PURE__ */ new Map();
  const occupied = (id) => {
    for (const [k, q] of queued) if (q.at + WAKE_HOLD_MS <= Date.now()) queued.delete(k);
    return busy.has(id) || [...queued.values()].some((q) => q.session === id);
  };
  function put(session, child, ev, what) {
    void send2(session, ev.text ?? "", what, child).then((got) => {
      if (!got?.inbox || takenEarly.delete(got.inbox)) return;
      queued.set(got.inbox, { session: got.session, at: Date.now() });
      for (const k of queued.keys()) if (queued.size > 100) queued.delete(k);
    });
  }
  function release2(id) {
    const t = held2.get(id);
    if (!t) return;
    held2.delete(id);
    clearTimeout(t.timer);
    put(t.session, t.child, t.ev, W9.tact());
  }
  return {
    offer(session, child, ev, what) {
      const id = session ?? freshestRoot();
      if (!id || !ev.frames?.some(isTact)) return false;
      const prev = held2.get(id);
      const at4 = tactAt(ev.frames);
      const was = prev ? tactAt(prev.ev.frames) : "";
      const older2 = !!at4 && !!was && at4 < was;
      if (!onlyTacts(ev.frames) || !occupied(id)) {
        if (prev && !older2) {
          clearTimeout(prev.timer);
          held2.delete(id);
        }
        put(session, child, ev, what);
        return true;
      }
      if (older2) return true;
      const timer = prev?.timer ?? setTimeout(() => release2(id), WAKE_HOLD_MS);
      timer.unref?.();
      held2.set(id, { session, child, ev, timer });
      say(prev ? W9.tactWaitsFolded() : W9.tactWaits(), "info");
      return true;
    },
    busy(session) {
      busy.add(session);
      for (const s of busy) if (busy.size > 100) busy.delete(s);
    },
    taken(session, inbox) {
      if (inbox) return void (queued.delete(inbox) && this.busy(session));
      busy.delete(session);
      for (const [k, q] of queued) if (q.session === session) queued.delete(k);
      release2(session);
    },
    gone(session) {
      busy.delete(session);
      clearTimeout(held2.get(session)?.timer);
      held2.delete(session);
    },
    stop() {
      for (const id of [...held2.keys()]) release2(id);
    },
    occupied
  };
}

// js/opencode/wakehints.ts
function wakeText(text5, joins) {
  const seal2 = sealOf(text5);
  if (!seal2) return { text: text5, seal: null };
  if (joins) return { text: withoutHintBlock(text5).trimEnd(), seal: null };
  return { text: text5, seal: seal2 };
}
var KEEP = 200;
function createWakeAcks(bridgeOf2) {
  const laid2 = /* @__PURE__ */ new Map();
  const early = /* @__PURE__ */ new Map();
  const put = (m, k, v) => {
    m.set(k, v);
    for (const old of m.keys()) if (m.size > KEEP) m.delete(old);
  };
  const ack = (session, seal2) => void bridgeOf2(session)?.request(method("shown"), { seal: seal2 }, { timeoutMs: 5e3, service: true }).catch(() => {
  });
  return {
    laid(session, inbox, seal2) {
      if (!inbox || !seal2) return;
      const k = `${session}
${inbox}`;
      const delivered = early.get(k);
      if (delivered === void 0) return put(laid2, k, seal2);
      early.delete(k);
      if (delivered) ack(session, seal2);
    },
    taken(session, inbox, cancelled) {
      const k = `${session}
${inbox}`;
      const seal2 = laid2.get(k);
      if (seal2 === void 0) return put(early, k, !cancelled);
      laid2.delete(k);
      if (!cancelled) ack(session, seal2);
    }
  };
}

// js/opencode/channel.ts
var CASE_BATCH_MS = Number(process.env[envName("OPENCODE_BATCH_MS")]) || 5e3;
var CASE_BATCH_CAP = 20;
var PENDING_MAX_MS = Number(process.env[envName("OPENCODE_PENDING_MS")]) || 12e4;
var RIDERS_MAX = 500;
var MARKS_KEPT = 500;
function setupChannel(ctx, say, freshestRoot, parents = /* @__PURE__ */ new Map(), onStop = () => {
}, leads = NO_LEADS, prompted = () => {
}) {
  const W9 = words(OPENCODE);
  const P4 = words(PLUGIN);
  setSectionsLayout(!!process.env.BB_THREAD_ID?.trim());
  const unshare = shareLineage(parents);
  const halts = createHalts(
    (s) => parents.get(s) ?? processParent(s),
    authDir,
    (id, message) => say(W9.haltUnwritten(id, message), "warning"),
    (id, message, kept5) => say(W9.haltUnlifted(id, message, kept5), "warning")
  );
  const ends = channelEnds(authDir, say);
  const holds = createHolds(ctx, say, W9);
  async function deliver2(session2, text5, frame = W9.frame(), delivery = "steer", child = false) {
    let id = session2;
    if (id && ends.has(id)) return null;
    if (!await holds.admit({ session: id, text: text5, frame, delivery, child })) return null;
    id ??= freshestRoot();
    if (id && id !== session2 && !await live(ctx, id)) id = null;
    if (!id) {
      say(W9.nowhere(frame, text5.slice(0, 120)), "error");
      return null;
    }
    if (ends.has(id)) return null;
    if (halts.halted(id)) {
      say(W9.halted(frame, id), "warning");
      return null;
    }
    if (child && leads.ended(id)) {
      say(W9.childEnded(frame, id, text5.slice(0, 120)), "info");
      return null;
    }
    const wake2 = wakeText(text5, delivery === "steer" && tacts.occupied(id));
    text5 = rideEnds(id, wake2.text);
    try {
      const metadata = { [CHANNEL_PROMPT]: true };
      const p = { sessionID: id, text: markFrame(text5), delivery, metadata };
      const r = await ctx.session.prompt(p);
      say(W9.delivered(frame, id), "info");
      const inbox = r?.id ?? r?.data?.id;
      const got = { session: id, inbox: typeof inbox === "string" ? inbox : null };
      prompted(got.session, got.inbox, delivery, laidEnds(id, text5));
      wakes.laid(got.session, got.inbox, wake2.seal);
      return got;
    } catch (e) {
      say(W9.notDelivered(frame, id, e.message), "error");
      return null;
    }
  }
  const piles = /* @__PURE__ */ new Map();
  const wakes = createWakeAcks((s) => leads.bridgeOf?.(s));
  const takenEarly = /* @__PURE__ */ new Set();
  const tacts = setupTacts(
    (session2, text5, what, child) => deliver2(session2, text5, what, "queue", child),
    takenEarly,
    freshestRoot,
    say
  );
  const tact = tacts.offer;
  function schedule(p) {
    if (p.timer) clearTimeout(p.timer);
    const wait = p.pending ? Math.max(0, p.pending.at + PENDING_MAX_MS - Date.now()) : CASE_BATCH_MS;
    p.timer = setTimeout(() => {
      p.timer = null;
      p.pending = null;
      void flush(p);
    }, wait);
    p.timer.unref?.();
  }
  async function flush(p, ask3 = true) {
    if (p.timer) clearTimeout(p.timer);
    p.timer = null;
    settleCuts(p);
    const frames = fresh(p, p.held.splice(0));
    if (!frames.length) return;
    if (!frames.some((f) => addressedToMine(f))) return toRiders(p, frames, RIDERS_MAX);
    const at4 = Date.now();
    p.pending = { session: "", inbox: null, at: at4 };
    const t = takeRiders(p, false);
    const text5 = await pileText(t, frames, ask3 ? leads.bridgeOf?.(p.session ?? "") : null, p);
    void deliver2(p.session, text5, W9.caseBatch(frames.length), "queue", p.child).then((got) => {
      const inbox = got?.inbox && !takenEarly.delete(got.inbox) ? got.inbox : null;
      p.pending = got && inbox ? { session: got.session, inbox, at: at4 } : null;
      if (p.held.length) schedule(p);
    });
  }
  function pile(session2, child, frame) {
    if (session2 && halts.halted(session2)) {
      const what = frame.id != null ? W9.frameId(String(frame.id)) : W9.frameNoId();
      return say(W9.halted(what, session2), "warning");
    }
    const key3 = `${child ? "child" : "root"}:${session2 ?? ""}`;
    let p = piles.get(key3);
    if (!p)
      piles.set(
        key3,
        p = {
          session: session2,
          child,
          held: [],
          riders: [],
          timer: null,
          pending: null,
          marks: /* @__PURE__ */ new Set()
        }
      );
    if (frame.id && p.held.some((f) => f.id === frame.id)) return;
    if (carryContextFrame(p, frame)) return;
    p.held.push(frame);
    if (!p.pending && p.held.length >= CASE_BATCH_CAP) return void flush(p);
    if (!p.timer) schedule(p);
  }
  const digests = digestHolds(
    piles,
    tacts.occupied,
    noteOwn,
    (id, { frame, raw, hints, child }, p) => {
      const text5 = ridingOf2([p], frame, raw, hints);
      void deliver2(id, text5, W9.frameId(String(frame.id ?? "?")), "queue", child);
    }
  );
  function noteOwn(p, keys2) {
    if (!p) return;
    for (const k of keys2 ?? []) p.marks.add(k);
    for (const old of p.marks) if (p.marks.size > MARKS_KEPT) p.marks.delete(old);
  }
  const fresh = freshRiders;
  function loud(session2, text5, child = false) {
    say(text5, "error");
    void deliver2(session2, text5, W9.frame(), "steer", child);
  }
  function batch(session2, child, ev, what) {
    const parts2 = separateGraphBatch(ev);
    for (const frame of parts2.graph) pile(session2, child, frame);
    const lead = launcherWordIn(session2, child, parts2.rest.frames);
    const key3 = `${child ? "child" : "root"}:${session2 ?? ""}`;
    if (!lead && pileCounts(
      parts2.rest,
      (f) => pile(session2, child, f),
      () => piles.get(key3)
    ))
      return;
    const own = piles.get(key3);
    noteOwn(own, parts2.rest.marks);
    if (!parts2.rest.text) return;
    const b = { ...parts2.rest, text: ridersInBatch(own, parts2.rest) };
    if (lead) void deliver2(session2, b.text, what, "steer", child);
    else if (!tact(session2, child, b, what)) void deliver2(session2, b.text, what, "queue", child);
  }
  const launcherWordIn = (session2, child, frames) => {
    const launcher = child ? leads.launcherOf(session2 ?? "") : null;
    return !!frames?.some((f) => fromLauncher(f, launcher));
  };
  function dropPile(key3) {
    const p = piles.get(key3);
    if (p?.timer) clearTimeout(p.timer);
    piles.delete(key3);
  }
  const session = () => ctx.session;
  const cuts = createCuts({
    stopOf: (id) => halts.stopOf(id),
    halted: (id) => halts.halted(id),
    full: (id) => halts.full(id),
    canInterrupt: () => typeof session().interrupt === "function",
    interrupt: (id) => session().interrupt({ sessionID: id, resume: false }),
    dropped: (id) => {
      for (const k of ["child", "root"]) dropPile(`${k}:${id}`);
      tacts.gone(id);
    },
    refused: (id, why, last) => say(W9.notDelivered(W9.frame(), id, why), last ? "error" : "warning"),
    archive: archiver(ctx, (text5) => say(text5, "warning"))
  });
  const cut = cuts.cut;
  function stopped(session2, text5, child, ev) {
    say(text5, "error");
    dropPile(`${child ? "child" : "root"}:${session2 ?? ""}`);
    if (!session2) return;
    digests.gone(session2);
    ends.end(session2);
    const alone = ev.reason === "revoked:silent";
    const full = typeof ev.order === "string";
    halts.stop(session2, child ? null : text5, alone, full);
    for (const s of [session2, ...covered(descendantsOf(session2, parents))]) {
      const unkept = persistTurns(s);
      if (unkept) say(W9.haltUnwritten(s, unkept), "warning");
    }
    cut(session2);
    cutBelow(session2);
    onStop(session2);
  }
  const covered = (of) => [...of].filter((d) => halts.halted(d));
  const cutBelow = (session2) => {
    for (const d of covered(descendantsOf(session2, parents))) cut(d);
  };
  return {
    status(session2, on) {
      holds.poke(session2);
      if (on) tacts.busy(session2);
      else this.taken(session2);
    },
    gone(session2) {
      digests.gone(session2);
      ends.end(session2);
      holds.gone(session2);
      for (const k of ["child", "root"]) dropPile(`${k}:${session2}`);
      tacts.gone(session2);
      halts.gone(session2);
      cuts.forget(session2);
    },
    /** Out of the archive (#11476): the session's end goes, words reach it again. */
    revived: (session2) => ends.lift(session2),
    // Each reading cuts the descendants this instance serves, a child born during the wait too;
    // other instances cut theirs by the same stops (plugin.ts sweep).
    async halted(session2, signal2) {
      const gen = session2 ? halts.stopOf(session2) : null;
      const outcome2 = await cuts.outcome(() => {
        if (!session2) return [];
        this.halt(session2);
        return [session2, ...covered(processDescendants(session2))];
      }, signal2);
      return session2 && halts.stopOf(session2) !== gen ? "stop_superseded" : outcome2;
    },
    halt(session2) {
      if (!halts.halted(session2)) return false;
      cut(session2);
      cutBelow(session2);
      return true;
    },
    taken(session2, inbox, how) {
      if (inbox) wakes.taken(session2, inbox, how === "session.inbox.cancelled");
      tacts.taken(session2, inbox);
      if (!inbox && !tacts.occupied(session2)) digests.flush(session2);
      let matched = false;
      for (const p of piles.values()) {
        if (!p.pending || (inbox ? p.pending.inbox !== inbox : p.pending.session !== session2))
          continue;
        matched = true;
        p.pending = null;
        void flush(p);
      }
      if (inbox && !matched) takenEarly.add(inbox);
      for (const old of takenEarly) if (takenEarly.size > 100) takenEarly.delete(old);
    },
    stop() {
      unshare();
      digests.stop();
      holds.stop();
      tacts.stop();
      cuts.stop();
      for (const p of piles.values()) {
        p.pending = null;
        void flush(p, false);
      }
    },
    ride(session2, put) {
      if (ends.has(session2) || halts.halted(session2)) return;
      const own = [...piles.values()].filter(
        (p) => !p.child && (p.session === session2 || !p.session && freshestRoot() === session2)
      );
      handRiders(own, put, noteOwn);
    },
    stopWord(session2) {
      const word2 = halts.wordOf(session2, P4.stoppedAny());
      return word2 === null ? null : markFrame(P4.stoppedTurn(word2));
    },
    onEvent(session2, params, child = false) {
      const ev = params?.data;
      if (!ev || typeof ev !== "object") return;
      holds.poke(session2);
      if (session2 && ends.has(session2)) {
        if (ev.kind === "held" && params?.data?.automatic === false) ends.lift(session2);
        else {
          say(
            halts.halted(session2) ? W9.halted(W9.frame(), session2) : W9.sessionClosed(session2, W9.frame()),
            "warning"
          );
          return;
        }
      }
      noteEnds(session2, ev);
      switch (ev.kind) {
        case "frame": {
          const frame = cardFrame(ev.frame ?? null);
          carryGraphMarks(frame, ev.marks);
          carryGraphReceipt(frame, ev.seen, authDir());
          if (frame?.type === "hello") {
            pile(session2, child, frame);
            return say(P4.listening(), "info");
          }
          if (frame?.type === "status" || frame?.type === "life_check" || isLifeCheck(frame))
            return;
          const steers = !!frame && launcherWordIn(session2, child, [frame]);
          if (frame && !steers && deferredDirect(frame)) {
            const id = session2 ?? freshestRoot();
            if (id && halts.halted(id))
              return say(
                W9.halted(frame.id != null ? W9.frameId(String(frame.id)) : W9.frameNoId(), id),
                "warning"
              );
            if (id) digests.offer(id, child, frame, ev);
            return;
          }
          if (frame && !steers && toPile(frame)) return pile(session2, child, hinted(frame, ev));
          const own = piles.get(`${child ? "child" : "root"}:${session2 ?? ""}`);
          noteOwn(own, deliveryKeys(frame));
          void deliver2(
            session2,
            ridingOf2(own ? [own] : [], frame, ev.raw ?? "", ev.hints),
            frame?.id != null ? W9.frameId(String(frame.id)) : W9.frameNoId(),
            "steer",
            child
          );
          return;
        }
        // A child's bridge word goes only to it (child): it is not the root's (#6625).
        case "dead":
          loud(session2, P4.dead(String(ev.code)), child);
          return;
        case "stopped":
          stopped(session2, P4.stopped(ev.text ?? ""), child, ev);
          return;
        case "stale":
          return batch(session2, child, ev, W9.staleBatch());
        case "backlog":
          return batch(session2, child, ev, W9.wakeBatch(ev.frames?.length ?? 0));
        case "lost":
          if (ev.text) say(ev.text, "warning");
          return;
        case "resumed":
          if (ev.text) say(ev.text, "warning");
          return;
        case "return_failed":
        // a return that did not happen: a word to act on (#5140)
        case "seat_result":
          if (ev.text) {
            say(ev.text, "warning");
            const label = ev.kind === "return_failed" ? W9.returnFailedLabel() : W9.resumedLabel();
            void deliver2(session2, ev.text, label, "steer", child);
          }
          return;
        case "held":
          if (params?.data?.automatic === false) {
            if (session2 && halts.halted(session2)) forgetTurns(session2);
            halts.held(session2);
            for (const s of session2 ? [session2, ...descendantsOf(session2, parents)] : [])
              if (!halts.halted(s)) cuts.forget(s, true);
          }
          say(W9.held(ev.key ?? ""), "info");
          return;
        case "released":
          say(W9.released(ev.key ?? "", ev.text ?? ""), "warning");
          return;
        case "evicted":
          loud(session2, P4.evicted(String(ev.code)), child);
          return;
        case "alive":
          loud(session2, P4.alive(ev.version ?? ""), child);
          return;
        case "note":
          if (ev.text) say(P4.note(ev.text), "warning");
          return;
        default:
          return;
      }
    }
  };
}

// js/opencode/commands.ts
import { randomUUID as randomUUID5 } from "node:crypto";
import { readFileSync as readFileSync41, realpathSync as realpathSync6 } from "node:fs";
import { dirname as dirname16 } from "node:path";
function slashOf(markdown) {
  if (!markdown.startsWith("---")) return false;
  const end = markdown.indexOf("\n---", 3);
  if (end < 0) return false;
  const head2 = markdown.slice(3, end);
  return /^slash:\s*true\s*$/m.test(head2);
}
var canon3 = (p) => {
  try {
    return realpathSync6(p);
  } catch {
    return null;
  }
};
function skillCommands(list) {
  const roots = /* @__PURE__ */ new Map();
  for (const s of list) {
    const root = bridgeRoot(s);
    const c = root ? canon3(root) : null;
    if (!c) continue;
    const source = skillLock(c)?.[BRIDGE_SKILL]?.source;
    roots.set(c, typeof source === "string" ? source : null);
  }
  const out2 = [];
  for (const s of list) {
    const id = String(s?.id ?? "");
    const path2 = typeof s?.path === "string" ? s.path : null;
    if (!id || !path2) continue;
    const root = canon3(dirname16(dirname16(path2)));
    if (!root || !roots.has(root)) continue;
    const source = roots.get(root);
    if (source && skillLock(root)?.[id]?.source !== source) continue;
    let text5;
    try {
      text5 = readFileSync41(path2, "utf8");
    } catch {
      continue;
    }
    if (!slashOf(text5)) continue;
    out2.push({ id, description: snippet(String(s?.description ?? "")) });
  }
  return out2.sort((a, b) => a.id.localeCompare(b.id));
}
async function listSkills(ctx) {
  const res = await ctx.skill.list();
  return skillCommands(Array.isArray(res) ? res : res?.data ?? []);
}
async function setupCommands(ctx, say) {
  const state4 = { commands: await listSkills(ctx) };
  const key3 = `${PRODUCT}:command`;
  const pending3 = /* @__PURE__ */ new Map();
  await ctx.command.transform((editor) => {
    for (const { id, description } of state4.commands) {
      editor.add({
        name: id,
        description,
        async execute({ sessionID, prompt, delivery }) {
          const nonce = randomUUID5();
          pending3.set(nonce, {
            session: sessionID,
            word: words(OPENCODE).commandHead(id)
          });
          try {
            await ctx.session.prompt({
              ...prompt,
              sessionID,
              text: String(prompt?.text ?? ""),
              metadata: { ...prompt?.metadata, [key3]: nonce, [CHANNEL_PROMPT]: false },
              delivery
            });
          } catch (e) {
            pending3.delete(nonce);
            throw e;
          }
        }
      });
    }
  });
  if (state4.commands.length) say(words(OPENCODE).commandsCount(state4.commands.length), "info");
  return {
    word(session, metadata) {
      const nonce = metadata?.[key3];
      if (typeof nonce !== "string") return null;
      const entry = pending3.get(nonce);
      if (!entry || entry.session !== session) return null;
      pending3.delete(nonce);
      return entry.word;
    },
    forget(session) {
      for (const [nonce, entry] of pending3) if (entry.session === session) pending3.delete(nonce);
    },
    stop: () => pending3.clear(),
    async refresh() {
      const next = await listSkills(ctx);
      const same2 = next.length === state4.commands.length && next.every((c, i) => c.id === state4.commands[i]?.id);
      state4.commands = next;
      if (!same2) await ctx.command.reload();
    }
  };
}

// js/opencode/compaction.ts
var FAILED = "session.compaction.failed";
function createCompaction(doors3) {
  const W9 = () => words(COMPACTION);
  const pending3 = /* @__PURE__ */ new Map();
  const seated2 = (s) => doors3.closed(s) ? null : doors3.placeOf(s);
  const read5 = (s) => {
    let rules;
    try {
      rules = doors3.slice(s);
    } catch (e) {
      rules = Promise.reject(e);
    }
    void rules?.catch(() => {
    });
    return rules;
  };
  return {
    /** The "compaction" hook: what the summary must keep; the session waits for its word. */
    instruct(req) {
      const s = String(req.sessionID);
      const p = seated2(s);
      if (!p) return;
      const caps = doors3.capsOf?.(s);
      const narrow = caps && caps !== "raw" && isNarrowMediatorCaps(caps);
      const capSet = narrow ? parseCapSet(caps) : null;
      const keepText = narrow ? W9().keepNarrow(
        p.karta,
        p.name,
        p.realm,
        Boolean(capSet?.has("secretary") || capSet?.has("collab"))
      ) : W9().keep(p.karta, p.name, p.realm);
      req.system.push({ type: "text", text: keepText });
      if (!pending3.has(s)) pending3.set(s, { rules: read5(s) });
    },
    /** The "context" hook: the first eligible request after a compaction carries the complete word. */
    async tell(req) {
      const s = String(req.sessionID);
      const generation = pending3.get(s);
      if (!generation) return;
      if (doors3.closed(s)) {
        pending3.delete(s);
        return;
      }
      if (!doors3.placeOf(s)) return;
      if (generation.rules === void 0) generation.rules = read5(s);
      const rules = generation.rules;
      let text5;
      try {
        text5 = rules ? await rules : null;
      } catch (e) {
        if (pending3.get(s) !== generation) return;
        if (generation.rules === rules) generation.rules = void 0;
        if (doors3.closed(s)) {
          pending3.delete(s);
          return;
        }
        throw e;
      }
      if (pending3.get(s) !== generation) return;
      if (doors3.closed(s)) {
        pending3.delete(s);
        return;
      }
      const p = doors3.placeOf(s);
      if (!p) return;
      const caps = doors3.capsOf?.(s);
      const narrow = caps && caps !== "raw" && isNarrowMediatorCaps(caps);
      const capSet = narrow ? parseCapSet(caps) : null;
      const backText = narrow ? words(ORACLE_WORDS).oracleCompact({
        graph: p.realm,
        role: p.karta,
        seatName: p.name,
        hasSecretary: Boolean(capSet?.has("secretary") || capSet?.has("collab")),
        hasOracle: true
      }) : W9().back(p.karta, p.name, p.realm);
      const block = [{ type: "text", text: backText }];
      if (text5) block.push({ type: "text", text: text5 });
      req.system.push(...block);
      pending3.delete(s);
      doors3.say(W9().returned(s), "info");
    },
    onEvent(ev) {
      if (ev?.type === FAILED && typeof ev.data?.sessionID === "string")
        pending3.delete(ev.data.sessionID);
    },
    forget: (session) => void pending3.delete(session),
    sweep() {
      for (const s of pending3.keys()) if (doors3.closed(s)) pending3.delete(s);
    }
  };
}

// js/opencode/context-gate.ts
async function setupContextGate(ctx, opts) {
  const calls = /* @__PURE__ */ new Map();
  await ctx.tool.hook("execute.before", async (t) => {
    if (t.tool !== "skill") return;
    const session = String(t.sessionID);
    await opts.flush(session);
    const skill = t.input?.id;
    const bridge = opts.bridgeOf(session);
    if (!bridge || typeof skill !== "string") return;
    const id = `${session}:${t.id}`;
    if (calls.size >= 128 || calls.has(id)) return;
    try {
      await bridge.request(
        method("usage"),
        { recovery: { phase: "begin", id, skill } },
        { timeoutMs: 3e3 }
      );
      calls.set(id, { bridge, session, skill });
    } catch {
    }
  });
  await ctx.tool.hook("execute.after", async (t) => {
    if (t.tool !== "skill") return;
    const id = `${t.sessionID}:${t.id}`;
    const call2 = calls.get(id);
    calls.delete(id);
    if (!call2 || opts.bridgeOf(call2.session) !== call2.bridge) return;
    const ok = t.status === "completed" && !t.result?.isError;
    await call2.bridge.request(
      method("usage"),
      {
        recovery: { phase: "end", id, skill: call2.skill, ok }
      },
      { timeoutMs: 3e3 }
    ).catch(() => {
    });
  });
}

// js/opencode/direct.ts
var DIRECT_READ_NAMES = ["look", "orient", "search", "semantic_search", "history"].map(tool);
async function directWord(tools, hidden) {
  if (!tools?.execute || !DIRECT_READ_NAMES.some((name) => name in tools)) return [];
  return await hidden() ? [] : [words(DIRECT_READ_WORD).word(DIRECT_READ_NAMES.join(", "))];
}
async function readsHidden(session, rootOf, capsOf) {
  const profile = capsOf(session);
  if (!profile || profile === "raw" || !outsideProfile(DIRECT_READ_NAMES[0], profile)) return false;
  return await rootOf(session) === session;
}
var standDirect = (ctx) => ctx.tool.transform((editor) => {
  for (const id of DIRECT_READ_NAMES)
    editor.update(id, (t) => void (t.options = { codemode: false }));
});

// js/shared/mcp-entry.ts
import { homedir as homedir13 } from "node:os";
import { isAbsolute as isAbsolute5, join as join40, resolve as resolve16 } from "node:path";
var bridgePart = new RegExp(
  `(^|[\\\\/])${escapeRe(PRODUCT)}[^\\\\/]*\\.mjs$|${escapeRe(BRIDGE_NAME)}`
);
var normalize = (url) => url.replace(/\/+$/, "");
function commandParts(v) {
  const e = v ?? {};
  return [
    ...Array.isArray(e.command) ? e.command : e.command ? [e.command] : [],
    ...Array.isArray(e.args) ? e.args : []
  ].map(String);
}
function looksLikeBridge(v) {
  return commandParts(v).find((p) => bridgePart.test(p)) ?? "";
}
function isDeliveryBridge(v, loaded3, cwd) {
  const suffix = `/skills/${BRIDGE_SKILL}/scripts/${BRIDGE_FILE}`;
  const entryCwd = v?.cwd;
  const base = typeof entryCwd === "string" && entryCwd ? resolve16(cwd, entryCwd.startsWith("~/") ? join40(homedir13(), entryCwd.slice(2)) : entryCwd) : null;
  return commandParts(v).some((part) => {
    const expanded = part.startsWith("~/") ? join40(homedir13(), part.slice(2)) : part;
    if (!isAbsolute5(expanded) && !base) return false;
    const path2 = resolve16(base ?? cwd, expanded);
    return loaded3 !== null && path2 === resolve16(loaded3) || path2 === resolve16(homeBridgePath()) || path2.replaceAll("\\", "/").endsWith(suffix);
  });
}
function mcpEntryKind(v, server3) {
  const e = v ?? {};
  if (e.type !== "remote" && looksLikeBridge(v)) return "bridge";
  if (e.type === "local" || typeof e.url !== "string") return null;
  const urls = server3 ? [server3] : LANGS.map((l) => SERVER_URLS[l]);
  return urls.some((url) => normalize(url) === normalize(e.url)) ? "http" : null;
}

// js/opencode/mcp-entries.ts
function server2() {
  try {
    const url = selectedServer(authDir()).url;
    new URL(url);
    return url;
  } catch {
    return null;
  }
}
async function guardMcpEntries(ctx, say, up) {
  if (!ctx.mcp?.transform) return;
  const found = /* @__PURE__ */ new Set();
  const delivered = /* @__PURE__ */ new Map();
  const arm2 = async () => {
    const bridge = findBridge().path;
    const listed = bridge ? await up : "none";
    if (listed === "toolless") say(words(MCP_ENTRY).kept(), "warning");
    if (!bridge || listed !== "graph") return;
    await suppress(bridge);
    await ctx.mcp.reload();
  };
  const suppress = (bridge) => ctx.mcp.transform((editor) => {
    const added = [];
    const selected = server2();
    for (const [name, entry] of editor.list()) {
      if (entry.disabled) continue;
      const own = entry.type === "local" ? isDeliveryBridge(entry, bridge, ctx.location?.directory ?? process.cwd()) : selected !== null && mcpEntryKind(entry, selected) === "http";
      if (!own) continue;
      editor.remove(name);
      if (!found.has(name)) added.push(name);
      found.add(name);
    }
    if (added.length) say(words(MCP_ENTRY).removed(added.join(", ")), "warning");
  });
  void arm2().catch((e) => say(e.message, "error"));
  await ctx.tool.hook("execute.after", async (event) => {
    if (event.status !== "completed" || !found.size) return;
    const session = String(event.sessionID);
    const seen2 = delivered.get(session) ?? /* @__PURE__ */ new Set();
    const pending3 = [...found].filter((name) => !seen2.has(name));
    if (!pending3.length) return;
    try {
      const info = await ctx.session.get({ sessionID: event.sessionID });
      if (info.parentID) return;
    } catch {
      return;
    }
    for (const name of pending3) seen2.add(name);
    delivered.set(session, seen2);
    putNote(session, words(MCP_ENTRY).removed(pending3.join(", ")));
  });
  await wireNotes(ctx);
}

// js/opencode/mindslice.ts
var RULES_MS = 12e3;
var SYSTEM_BYTES = 4e5;
async function armCompaction(bridge) {
  await bridge?.request(method("context-restored"), {}, { timeoutMs: 1e4, service: true }).catch(() => {
  });
}
async function rulesBy(bridge, o = {}) {
  const ask3 = { phase: "start", cwd: o.dir, limit: SYSTEM_BYTES, whole: true };
  const got = await bridge.request(method("stage"), ask3, { timeoutMs: RULES_MS }).catch(() => null);
  const role2 = o.seatedRole?.replace(/^#/, "");
  const bound2 = role2 && o.dir ? findBindingUpward(o.dir, COVER, o.authDir) : null;
  const steward = String(bound2?.data.agent_role ?? "").replace(/^#/, "");
  const mig = bound2 && COVER.bindingFile && role2 === steward ? consumeCoverMigrationNotice(bound2.dir, o.authDir) : null;
  const migWord = mig && COVER.bindingFile ? words(COVER_MIGRATE).notice(COVER.bindingFile, COVER.file, mig.dropped.join(", ")) : null;
  const rules = typeof got?.text === "string" ? got.text : words(AGENT_RECORDS).noAnswer();
  return [migWord, rules].filter(Boolean).join("\n\n");
}
function createRulesReader(d) {
  return (s, compacted = false) => {
    const bridge = d.bridgeOf(s);
    if (!bridge) return null;
    return Promise.resolve(d.directoryOf(s)).then(
      (dir) => rulesBy(bridge, {
        dir,
        authDir: d.authDir(),
        seatedRole: compacted ? null : d.heldRole(s)
      })
    );
  };
}

// js/opencode/notice.ts
var COMPLETED = /<subagent sessionID=\\?"([^"\\]+)\\?" state=\\?"completed\\?"/g;
function* texts(messages) {
  for (const m of messages)
    for (const part of Array.isArray(m?.content) ? m.content : []) {
      if (part?.type === "text" && typeof part.text === "string") yield part.text;
      else if (part?.type === "tool-result") yield JSON.stringify(part.result ?? "");
    }
}
function annotate(req, nameOf3) {
  const seen2 = /* @__PURE__ */ new Set();
  for (const text5 of texts(req.messages ?? []))
    for (const [, child] of text5.matchAll(COMPLETED)) {
      if (!child || seen2.has(child)) continue;
      seen2.add(child);
      const name = nameOf3(child);
      if (name) req.system.push({ type: "text", text: W7().notice(child, name) });
    }
}

// js/opencode/onboardstart.ts
function createOnboardStart(ctx, child = () => false, halted = () => false) {
  const seen2 = /* @__PURE__ */ new Set();
  return {
    forget: (session) => void seen2.delete(session),
    async prompt(session) {
      if (seen2.has(session) || child(session) || halted(session)) return null;
      try {
        const response = await ctx.session.get({ sessionID: session });
        const raw = response;
        const info = raw?.data ?? raw;
        if (!info?.id || info.parentID || !info.location?.directory) return null;
        seen2.add(session);
        const invite = repoSigns(info.location.directory, "opencode").verdict === "invite";
        return invite && !halted(session) ? words(ONBOARD_START).start() : null;
      } catch {
        return null;
      }
    }
  };
}

// js/shared/pulseword.ts
var RETRY_MS3 = 2e3;
function wordLine(bridge) {
  let word2 = {};
  let owed = false;
  let flying2 = false;
  let dropped = false;
  let retry;
  const flush = () => {
    if (dropped || flying2 || !owed) return;
    const b = bridge();
    if (!b) return;
    clearTimeout(retry);
    retry = void 0;
    owed = false;
    flying2 = true;
    const done2 = (taken) => {
      if (dropped) return;
      flying2 = false;
      if (taken || owed) return flush();
      owed = true;
      retry = setTimeout(() => {
        retry = void 0;
        flush();
      }, RETRY_MS3);
      retry.unref?.();
    };
    b.request(method("pulse"), word2, { timeoutMs: 5e3 }).then(
      () => done2(true),
      () => done2(false)
    );
  };
  return {
    word: () => word2,
    tell(change2) {
      if (dropped) return;
      const next = { ...word2, ...change2 };
      if (JSON.stringify(next) !== JSON.stringify(word2)) {
        word2 = next;
        owed = true;
      }
      flush();
    },
    again() {
      if (dropped || !Object.keys(word2).length) return;
      owed = true;
      flush();
    },
    drop() {
      dropped = true;
      clearTimeout(retry);
      retry = void 0;
    }
  };
}

// js/opencode/inbox.ts
var TAKEN_MAX = 100;
var CANCELLED_MAX = 100;
var QUEUED_MAX = 100;
var add = (m, session, inbox, max = Infinity) => {
  const ids2 = m.get(session) ?? /* @__PURE__ */ new Set();
  m.set(session, ids2.add(inbox));
  if (ids2.size > max) ids2.delete(ids2.values().next().value);
  return ids2.size;
};
var drop = (m, session, inbox) => {
  const ids2 = m.get(session);
  if (!ids2?.delete(inbox)) return false;
  if (!ids2.size) m.delete(session);
  return true;
};
function createInboxBook(overflow) {
  const queued = /* @__PURE__ */ new Map();
  const taken = /* @__PURE__ */ new Map();
  const cancelled = /* @__PURE__ */ new Map();
  const books = [queued, taken, cancelled];
  return {
    delivered(session, inbox) {
      if (drop(queued, session, inbox)) return true;
      add(taken, session, inbox, TAKEN_MAX);
      return false;
    },
    cancelled(session, inbox) {
      if (!drop(queued, session, inbox)) add(cancelled, session, inbox, CANCELLED_MAX);
    },
    prompted(session, inbox) {
      if (drop(taken, session, inbox)) return true;
      if (drop(cancelled, session, inbox)) return false;
      const waiting2 = add(queued, session, inbox);
      if (waiting2 === QUEUED_MAX + 1) overflow?.(session, waiting2);
      return false;
    },
    forget(session) {
      for (const m of books) m.delete(session);
    },
    clear() {
      for (const m of books) m.clear();
    }
  };
}

// js/opencode/pulse.ts
var ACTS = /* @__PURE__ */ new Set([
  "session.tool.input.started",
  "session.tool.input.delta",
  "session.tool.input.ended",
  "session.tool.called",
  "session.tool.progress",
  "session.tool.success",
  "session.tool.failed",
  "session.text.started",
  "session.text.delta",
  "session.text.ended",
  "session.reasoning.started",
  "session.reasoning.delta",
  "session.reasoning.ended",
  "session.shell.started",
  "session.shell.ended",
  "session.step.ended",
  "session.step.failed"
]);
var ENDS2 = /* @__PURE__ */ new Map([
  ["session.execution.succeeded", "idle"],
  ["session.execution.failed", "failed"],
  ["session.execution.interrupted", "interrupted"]
]);
function createPulseFeed(opts) {
  const lines = /* @__PURE__ */ new Map();
  const inboxes = createInboxBook(opts.overflow);
  let stopped = false;
  const tell3 = (session, change2) => {
    if (stopped) return;
    let line = lines.get(session);
    if (!line) lines.set(session, line = wordLine(() => opts.bridgeOf(session)));
    line.tell(change2);
  };
  const at4 = () => (/* @__PURE__ */ new Date()).toISOString();
  const ended3 = (session, to) => {
    const was = lines.get(session)?.word().state;
    if (to !== "idle" || was === "busy") return tell3(session, { state: to, turn_at: at4() });
    tell3(session, was === void 0 ? { state: "idle" } : {});
  };
  return {
    onEvent(ev) {
      const session = ev?.data?.sessionID;
      if (typeof session !== "string") return;
      const type = ev?.type;
      if (ACTS.has(type)) return tell3(session, { act_at: at4() });
      const end = ENDS2.get(type);
      if (end) return ended3(session, end);
      switch (type) {
        case "session.execution.started":
          return tell3(session, { state: "busy" });
        case "session.status": {
          const s = ev.data?.status?.type;
          if (typeof s !== "string") return;
          if (s === "idle") ended3(session, "idle");
          else tell3(session, { state: "busy" });
          return;
        }
        case "session.idle":
          return ended3(session, "idle");
        case "session.inbox.delivered": {
          const inbox = ev.data?.inboxID;
          if (typeof inbox === "string" && inboxes.delivered(session, inbox))
            tell3(session, { read_at: at4() });
          return;
        }
        case "session.inbox.cancelled": {
          const inbox = ev.data?.inboxID;
          if (typeof inbox === "string") inboxes.cancelled(session, inbox);
          return;
        }
      }
    },
    prompted(session, inbox) {
      if (inbox && inboxes.prompted(session, inbox)) tell3(session, { read_at: at4() });
    },
    seated(session) {
      lines.get(session)?.again();
    },
    forget(session) {
      lines.get(session)?.drop();
      lines.delete(session);
      inboxes.forget(session);
    },
    stop() {
      stopped = true;
      for (const line of lines.values()) line.drop();
      lines.clear();
      inboxes.clear();
    }
  };
}

// js/opencode/questions.ts
async function setupQuestionGuard(ctx) {
  const selected = () => QUESTION_SCOPE === "all" || !!ctx.location?.directory && repoSigns(ctx.location.directory, "opencode").cover;
  await ctx.tool.transform((editor) => {
    if (selected()) editor.remove("question");
  });
  await ctx.permission.hook("evaluate", (event) => {
    if (event.action !== "question" || !selected()) return;
    event.effect = "deny";
    event.message = words(QUESTIONS).guard();
  });
}

// js/opencode/quiet-calls.ts
var lineOf2 = (f) => f.line && typeof f.line === "object" ? f.line : {};
var kindOf4 = (f) => typeof f.event_kind === "string" && f.event_kind.startsWith("room.") ? f.event_kind.slice(5) : String(lineOf2(f).kind ?? "");
var callKey = (f) => `${caseKey(f)}|${String(lineOf2(f).key ?? "")}`;
var entryOf5 = (f) => Number(lineOf2(f).entry_id ?? f.entry_id) || 0;
var callsMySeat = (f) => {
  const seat2 = obj(lineOf2(f).fields).standing;
  if (Object.keys(obj(seat2)).length > 0 || str(seat2)) return seatIs(f, seat2) !== false;
  return mineOf(f).includes(after(str(lineOf2(f).key), "invite:"));
};
function quiet(frames, spawned) {
  const withdrawn = /* @__PURE__ */ new Map();
  for (const f of frames)
    if (kindOf4(f) === "withdraw")
      withdrawn.set(callKey(f), Math.max(withdrawn.get(callKey(f)) ?? 0, entryOf5(f)));
  return new Set(
    frames.filter((f) => {
      const kind2 = kindOf4(f);
      if (kind2 === "withdraw") return true;
      if (kind2 !== "invite") return false;
      if (entryOf5(f) < (withdrawn.get(callKey(f)) ?? 0)) return true;
      return spawned && !callsMySeat(f);
    })
  );
}
function quietCalls(ev, spawned) {
  if (ev.kind !== "stale" || !ev.frames?.length) return ev;
  const drop2 = quiet(ev.frames, spawned);
  if (!drop2.size) return ev;
  const kept5 = ev.frames.filter((f) => !drop2.has(f));
  const text5 = kept5.length ? staleBatch(kept5, () => false, [], false).text : "";
  return { ...ev, frames: kept5, text: text5, body: void 0 };
}

// js/shared/covercontract.ts
import { readFileSync as readFileSync43, realpathSync as realpathSync7, statSync as statSync13 } from "node:fs";
import { dirname as dirname17, isAbsolute as isAbsolute6, join as join42, relative as relative3, resolve as resolve17 } from "node:path";

// js/shared/cover.ts
import { readFileSync as readFileSync42 } from "node:fs";
import { join as join41 } from "node:path";

// js/shared/graphslot.ts
var SLUG = String.raw`@[\w.-]+\/[\w.-]*\w`;
var ADDRESS = String.raw`(?:${SLUG}(?=[.-]*(?:$|[\s)\x60'",;.:]))|r\d+(?=$|[\s)\x60'",;.:]))`;
var FRAME = String.raw`[\s\x60'"]*`;
var HEAD = new RegExp(String.raw`^(${ADDRESS})(?:${FRAME}\(${FRAME}(${ADDRESS})${FRAME}\))?`);
var ANY = new RegExp(String.raw`${SLUG}|(?<![\w/])r\d+(?!\w)`, "gu");
var PROSE = new RegExp("^[—–\\-:.(]*\\s*(?!r\\d)\\p{L}", "u");
var esc2 = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var listing = (joins) => new RegExp(`^(?:[\\s\`'",;/+&|]${joins.map((j) => `|${esc2(j)}(?=[\\s\`'"])`).join("")})*`, "u");
var anyIn = (t) => [...t.matchAll(ANY)].map((m) => m[0]);
function graphOfSlot(value, joins) {
  const [line = "", ...more] = value.split("\n");
  const list = listing(joins);
  const heads = [];
  let rest = line.replace(new RegExp(`^${FRAME}`), "");
  for (let head2 = HEAD.exec(rest); head2; head2 = HEAD.exec(rest)) {
    heads.push(head2.slice(1).filter((x) => !!x));
    rest = rest.slice(head2[0].length);
    rest = rest.slice((list.exec(rest)?.[0] ?? "").length);
  }
  if (!heads.length) return null;
  const pair = [...new Set(heads.flat())];
  const slugs = pair.filter((n2) => n2.startsWith("@"));
  const doubt = rest !== "" && !PROSE.test(rest) ? anyIn(rest) : [];
  const after2 = anyIn(more.join("\n"));
  const apart = heads.some((h) => !h.some((a) => heads[0]?.includes(a)));
  const strange = doubt.some((a) => !pair.includes(a)) || after2.length > 0;
  if (slugs.length > 1 || pair.length - slugs.length > 1 || apart || strange)
    return { many: [.../* @__PURE__ */ new Set([...pair, ...doubt, ...after2])] };
  return { realm: slugs[0] ?? pair[0] };
}

// js/shared/cover.ts
function formOf2(pairs, cover = COVER) {
  const W9 = words(ROOT_SEAT);
  const listed = (keys2) => keys2.map((k) => `'${k}'`).join(", ");
  const found = formsIn(pairs, cover);
  if (found.length > 1)
    return { why: W9.manyForms(cover.file, listed(found.map(([, f]) => f.graph))) };
  const [lang2, form] = found[0] ?? [];
  const all2 = [cover.root, ...Object.values(cover.forms).map((f) => f.graph)];
  if (!lang2 || !form) return { why: W9.noForm(cover.file, listed(all2)) };
  return { lang: lang2, form };
}
var LEAD2 = /^[\s`'"<]*/;
var esc3 = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var roleRef = (q, flags = "") => new RegExp(
  `${flags.includes("g") ? "" : "^"}#(\\d+)\\s*${esc3(q[0])}[\\s\\S]*?${esc3(q[1])}`,
  flags
);
var distinct = (re, v) => [
  ...new Set([...v.matchAll(re)].map((m) => m[1]))
];
function seatOfBlock(block, cover = COVER, flatKeys = false) {
  const W9 = words(ROOT_SEAT);
  const key3 = (f) => flatKeys ? f : `${cover.root}.${f}`;
  const graph = block.get("graph")?.trim();
  if (!graph) return { why: W9.noKey(cover.file, key3("graph")) };
  if (!/^(?:r\d+|@[\w.-]+\/[\w.-]*\w)$/.test(graph))
    return { why: W9.noGraph(cover.file, key3("graph")) };
  const role2 = block.get("agent_role")?.trim();
  if (!role2) return { why: W9.noKey(cover.file, key3("agent_role")) };
  if (!/^\d+$/.test(role2)) return { why: W9.notNumber(cover.file, key3("agent_role")) };
  return { realm: graph, karta: role2 };
}
function seatOfPairs(pairs, cover = COVER) {
  const W9 = words(ROOT_SEAT);
  const of = formOf2(pairs, cover);
  if ("why" in of) return of;
  const keys2 = of.form;
  const graph = pairs.get(keys2.graph)?.trim();
  if (!graph) return { why: W9.noKey(cover.file, keys2.graph) };
  const role2 = pairs.get(keys2.role)?.trim();
  if (!role2) return { why: W9.noKey(cover.file, keys2.role) };
  const g2 = graphOfSlot(graph.replace(LEAD2, ""), keys2.graphJoins ?? []);
  if (!g2) return { why: W9.noGraph(cover.file, keys2.graph) };
  if ("many" in g2) return { why: W9.manyGraphs(cover.file, keys2.graph, g2.many.join(", ")) };
  const r = role2.replace(LEAD2, "");
  const roles = distinct(roleRef(keys2.roleQuotes, "g"), r);
  if (roles.length > 1)
    return { why: W9.manyRoles(cover.file, keys2.role, roles.map((n2) => `#${n2}`).join(", ")) };
  const first = roleRef(keys2.roleQuotes).exec(r);
  if (!first)
    return {
      why: W9.noRoleRef(cover.file, keys2.role, `#N ${keys2.roleQuotes[0]}…${keys2.roleQuotes[1]}`)
    };
  return { realm: g2.realm, karta: first[1] };
}
function readCover(dir, cover = COVER) {
  if (cover.bindingFile) {
    const bound2 = readDirectBinding(dir, cover, authDirFromEnv());
    if (bound2) {
      const file4 = bound2.source === "file" ? cover.bindingFile : "folders.json";
      return seatOfBlock(bound2.raw ?? bindingDataToMap(bound2.data), { ...cover, file: file4 }, true);
    }
  }
  let text5;
  try {
    text5 = readFileSync42(join41(dir, cover.file), "utf8");
  } catch {
    return null;
  }
  if (stampOf2(text5, cover) === "foreign") return { foreign: true };
  const block = coverBlock(text5, cover.root);
  if (block) return seatOfBlock(block, cover);
  const pairs = frontMatter(text5);
  if (!pairs) return { why: words(ROOT_SEAT).noFrontmatter(cover.file) };
  return seatOfPairs(pairs, cover);
}

// js/shared/covercontract.ts
function contractOf(text5, cover = COVER) {
  if (stampOf2(text5, cover) === "foreign") return { kind: "foreign" };
  if (repeatedKeys(text5).length) return { kind: "ambiguous" };
  const block = coverBlock(text5, cover.root);
  const pairs = frontMatter(text5);
  const stamps = Object.values(cover.forms).flatMap((f) => {
    const re = f.contractStamp ?? f.stamp;
    return [...text5.matchAll(new RegExp(re.source, `${re.flags.replace("g", "")}g`))].map(
      (m) => m[1]
    );
  });
  if (pairs) {
    const form = formOf2(pairs, cover);
    const count = Object.values(cover.forms).filter(
      (f) => pairs.has(f.graph) || pairs.has(f.role)
    ).length;
    if ("why" in form && count > 1 || block && count > 0) return { kind: "ambiguous" };
  }
  const values = [...block?.has("contract") ? [block.get("contract")] : [], ...stamps];
  if (!values.length) return { kind: "missing" };
  if (values.length > 1) return { kind: "ambiguous" };
  const value = values[0] ?? "";
  const n2 = Number(value);
  return /^\d+$/.test(value) && Number.isSafeInteger(n2) ? { kind: "known", contract: n2 } : { kind: "invalid" };
}
function contractWarning(c, lang2) {
  return c.kind === "known" && c.contract < CONTRACT_SUPPORT.minimum ? wordsIn(CONTRACT_WORDS, lang2).unsupported(c.contract) : null;
}
function repoContractWarning(dir, lang2) {
  if (readDirectBinding(dir)) return null;
  const root = repoRoot(dir);
  if (!root || readDirectBinding(root)) return null;
  try {
    return contractWarning(contractOf(readFileSync43(join42(root, COVER.file), "utf8")), lang2);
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
  const canon4 = (p) => {
    try {
      return realpathSync7(p);
    } catch {
      return resolve17(p);
    }
  };
  for (const top of roots) {
    const absTop = canon4(top);
    let cur = canon4(dir);
    while (cur !== absTop) {
      const parent = dirname17(cur);
      if (parent === cur) break;
      const rel = relative3(absTop, cur);
      if (!rel || rel.startsWith("..") || isAbsolute6(rel)) break;
      candidates.push(cur);
      cur = parent;
    }
  }
  const seenFiles = /* @__PURE__ */ new Set();
  let totalBytes = 0;
  let maxBytes = 0;
  for (const d of candidates) {
    try {
      const realFile = realpathSync7(join42(d, COVER.file));
      if (seenFiles.has(realFile)) continue;
      const st = statSync13(realFile);
      if (!st.isFile()) continue;
      seenFiles.add(realFile);
      totalBytes += st.size;
      if (st.size > maxBytes) maxBytes = st.size;
    } catch {
    }
  }
  return seenFiles.size > 0 ? agentsBudgetWarning(Math.max(maxBytes, totalBytes), lang2) : null;
}

// js/shared/memory-hook-spawn.ts
import { spawn as spawn4 } from "node:child_process";
import { closeSync as closeSync4, existsSync as existsSync11, openSync as openSync4, readSync as readSync2, statSync as statSync14 } from "node:fs";
import { homedir as homedir14 } from "node:os";
import { basename as basename9, join as join43 } from "node:path";
var defaultAuthDir4 = () => envOf(envName("BRIDGE_AUTH_DIR"))?.trim() || join43(homedir14(), HOME_DIR);
var ORCHESTRA_WORKTREE_RE = /(?:^|[/\\])\.worktrees[/\\]orchestra-[^/\\]+(?:[/\\]|$)/i;
var STAND_TOOL3 = tool("stand");
function readBytesAt(path2, start, len) {
  const buf = Buffer.alloc(len);
  const fd = openSync4(path2, "r");
  try {
    const got = readSync2(fd, buf, 0, len, start);
    return buf.subarray(0, got).toString("utf8");
  } finally {
    closeSync4(fd);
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
      const text5 = typeof content === "string" ? content : Array.isArray(content) ? content.map(
        (c) => c?.type === "text" ? c.text ?? "" : ""
      ).join("\n") : "";
      return text5.trimStart().startsWith(SPAWN_LINE);
    }
    if (role2 === "assistant" && Array.isArray(content)) {
      for (const item of content) {
        const c = item;
        if ((c.type === "tool_use" || c.type === "toolCall") && typeof c.name === "string" && (c.name === STAND_TOOL3 || c.name.endsWith(`__${STAND_TOOL3}`))) {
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
  if (basename9(transcriptPath).startsWith("agent-") || /[/\\]subagents[/\\]/i.test(transcriptPath))
    return true;
  try {
    const size = statSync14(transcriptPath).size;
    if (size <= 0) return false;
    const headLen = Math.min(size, 32768);
    const head2 = readBytesAt(transcriptPath, 0, headLen);
    const headLines = size > headLen ? head2.split(/\r?\n/).slice(0, -1) : head2.split(/\r?\n/);
    if (headLines.some((l) => l && lineHasDelegatedMarker(l))) return true;
    if (size > headLen) {
      const tailLen = Math.min(size, 48e3);
      const tail2 = readBytesAt(transcriptPath, size - tailLen, tailLen);
      const tailLines = tail2.slice(tail2.indexOf("\n") + 1).split(/\r?\n/);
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
function locateBridgeBinary(authDir2) {
  const fromEnv = envOf(envName("BRIDGE_SCRIPT"))?.trim();
  if (fromEnv && existsSync11(fromEnv)) return fromEnv;
  const pluginRoot = envOf("CLAUDE_PLUGIN_ROOT")?.trim();
  if (pluginRoot) {
    const inPlugin = join43(pluginRoot, "skills", BRIDGE_SKILL, "scripts", BRIDGE_FILE);
    if (existsSync11(inPlugin)) return inPlugin;
  }
  for (const dir of [authDir2, join43(homedir14(), HOME_DIR)]) {
    const p = join43(dir, HOME_BRIDGE_FILE);
    if (existsSync11(p)) return p;
  }
  return null;
}
function spawnDetachedMemorySync(payload) {
  if (isDelegatedHookPayload(payload)) return false;
  const authDir2 = payload.authDir || defaultAuthDir4();
  const binary = locateBridgeBinary(authDir2);
  if (!binary) return false;
  const rt = bridgeRuntime();
  try {
    const child = spawn4(rt.bin, [binary, "memory-sync"], {
      cwd: payload.cwd,
      detached: true,
      stdio: ["pipe", "ignore", "ignore"],
      windowsHide: true,
      env: { ...rt.env, [envName("BRIDGE_AUTH_DIR")]: authDir2 }
    });
    child.stdin?.write(`${JSON.stringify({ ...payload, authDir: authDir2, delegated: false })}
`);
    child.stdin?.end();
    child.unref();
    return true;
  } catch {
    return false;
  }
}

// js/shared/memorypath.ts
import { lstatSync as lstatSync6, readlinkSync } from "node:fs";
import { homedir as homedir15 } from "node:os";
import { dirname as dirname18, isAbsolute as isAbsolute7, join as join44, parse } from "node:path";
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
      r = dirname18(r);
      continue;
    }
    const q = join44(r, c);
    let link = false;
    try {
      link = lstatSync6(q).isSymbolicLink();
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
    if (isAbsolute7(l)) r = parse(l).root;
    rest = [...parts(l), ...rest];
  }
  return r;
}
function inLocalMemory(path2, base) {
  const home = join44(homedir15(), ".claude", "projects");
  const projects = slash(real(home) ?? home).toLowerCase();
  const inMemory = (p) => {
    const x = `${slash(p)}/`.toLowerCase();
    return /\/\.claude\/projects\/.*\/memory\//.test(x) || x.startsWith(`${projects}/`) && /\/memory\//.test(x.slice(projects.length));
  };
  const abs = isAbsolute7(path2) ? path2 : `${base || process.cwd()}/${path2}`;
  const r = real(abs, inMemory);
  return r === null || inMemory(abs) || inMemory(r);
}

// js/shared/trunkpush.ts
import { execFileSync as execFileSync4 } from "node:child_process";
var TRUNK = /^(?:refs\/heads\/)?(?:main|master)$/;
var TAG_REFSPEC = /^\+?refs\/tags\/[^:]+(?::refs\/tags\/[^:]+)?$/;
var REF_LINE = /^ ([ *+-]) \S+(?: \S+)*? +\S+ -> (\S+)/gm;
var WORD = /(?:\\.|'[^']*'|"(?:[^"\\]|\\.)*"|[^\s'"\\])+/g;
var words3 = (args) => args.match(WORD) ?? [];
function git(cwd, ...a) {
  try {
    const stdio = ["ignore", "pipe", "ignore"];
    return execFileSync4("git", a, { cwd, encoding: "utf8", stdio, windowsHide: true }).trim();
  } catch {
    return "";
  }
}
function parsePushArgs(args) {
  const pos = [];
  let [skip, quoted, all2, tags, follow, del] = [false, false, false, false, false, false];
  for (const t of words3(args)) {
    if (skip) skip = false;
    else if (/^[0-9]*(?:>>?|<|>&)$/.test(t)) skip = true;
    else if (/^[0-9]*(?:>>?|<|>&)/.test(t)) continue;
    else if (/['"\\$`]/.test(t)) quoted = true;
    else if (/^--(?:all|mirror)(?:=|$)/.test(t)) all2 = true;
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
  const tagOnly = quoted || all2 || follow || del ? "no" : !danglingTag && !nonTag.length && (refs.length > 0 || tags) ? "tag" : refs.length === 1 && !tags && /^(?!refs\/|tag$)[^:+]+$/.test(refs[0] ?? "") ? "bare" : "no";
  const deleteOnly = !(all2 || tags || follow) && (del || !quoted && !danglingTag && nonTag.length > 0 && nonTag.every((r) => /^\+?:[^:]+$/.test(r)));
  const targets = quoted || all2 ? null : del ? [] : refs.length ? dests : ["HEAD"];
  return { targets, tagOnly, deleteOnly };
}
var isTrunk = (branch) => TRUNK.test(branch);
var namesTrunk = (runs) => runs.some((args) => (parsePushArgs(args).targets ?? []).some((r) => TRUNK.test(r)));
var refFlags = (output) => [...output.matchAll(REF_LINE)].map((m) => m[1] ?? "");
var REF_LIKE = /^ ?[ *+\-!=][\t ](?=.* -> |\s*\[|\s*[0-9a-f]{4,}\.\.)/;
var DELETED_LINE = /^\s*- \[deleted\][\t ]+\S+/;
var ONE_REF_LINE = new RegExp(REF_LINE.source);
var unreadRefLines = (output) => output.split("\n").filter((l) => REF_LIKE.test(l) && !DELETED_LINE.test(l) && !ONE_REF_LINE.test(l)).length;
function toTrunk(runs, output, cwd, quiet4 = false) {
  const printed = [...output.matchAll(REF_LINE)].map((m) => m[2] ?? "");
  if (printed.length) return printed.some((r) => TRUNK.test(r));
  const branch = () => cwd ? git(cwd, "symbolic-ref", "--short", "-q", "HEAD") : "";
  if (quiet4) return namesTrunk(runs) ? true : isTrunk(branch()) ? null : false;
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
function* read4(text5) {
  let end = 0;
  for (const m of text5.matchAll(WORD)) {
    if (!BLANK.test(text5.slice(end, m.index))) return;
    end = m.index + m[0].length;
    yield { word: m[0], at: m.index, end };
  }
}
function program(text5) {
  for (const { word: word2, at: at4 } of read4(text5))
    if (word2 !== "env" && !ASSIGNED.test(word2)) return text5.slice(at4);
  return "";
}
function gitCommand(text5) {
  const command = program(text5);
  let [first, value] = [true, false];
  for (const { word: word2, end } of read4(command)) {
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
function gitArgs(text5, sub) {
  const g2 = gitCommand(text5);
  return g2?.sub === sub ? g2.args : null;
}

// js/shared/ritualsegments.ts
function segments(command) {
  const out2 = [];
  let cur = "";
  let quote2 = "";
  const substitutions = [];
  for (let i = 0; i < command.length; i++) {
    const c = command[i] ?? "";
    if (quote2 === "'") {
      if (c === "'") quote2 = "";
      cur += c;
      continue;
    }
    if (c === "\\") {
      cur += c + (command[++i] ?? "");
      continue;
    }
    if (c === "$" && command[i + 1] === "(") {
      substitutions.push({ cur, quote: quote2, depth: 0 });
      cur = "";
      quote2 = "";
      i++;
      continue;
    }
    if (quote2 === '"') {
      if (c === '"') quote2 = "";
      cur += c;
      continue;
    }
    if (c === "'" || c === '"') {
      quote2 = c;
      cur += c;
      continue;
    }
    const substitution = substitutions.at(-1);
    if (substitution && c === "(") substitution.depth++;
    if (substitution && c === ")") {
      if (substitution.depth === 0) {
        out2.push({ text: cur.trimStart(), next: ")" });
        cur = substitution.cur + "$()";
        quote2 = substitution.quote;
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
    out2.push({ text: cur.trimStart(), next });
    i += next.length - 1;
    cur = "";
  }
  out2.push({ text: cur.trimStart(), next: "" });
  while (substitutions.length) {
    const frame = substitutions.pop();
    if (frame) out2.push({ text: (frame.cur + "$()").trimStart(), next: "" });
  }
  return out2;
}

// js/shared/ritualjudge.ts
var REFUSED = /^(?:fatal:|error:| ! \[(?:remote )?rejected\])/m;
var PUSH_REPORT = /(?:^|\n)To [^\n]+(?:\n [!=-][\t ][^\n]*)*\n [ *+][\t ]/;
var NOOP_REPORT = /(?:^|\n)To [^\n]+(?:\n [=-][\t ][^\n]*)+/;
var HELD = /^(?:[Ee]rror:|fatal:|GraphQL:|X )|not mergeable|merge failed/m;
var TAGS_OUT = /^(?=[\s\S]*\n [*] \[new tag\])(?![\s\S]*\n (?:[ +-] |\* (?!\[new tag\])))/;
var helps = (ws) => ws.some((w) => w === "-h" || w === "--help");
var quiet2 = (c) => pushRuns(c).some((args) => {
  const ws = words3(args);
  return !helps(ws) && ws.some((w) => w === "-q" || w === "--quiet");
});
var pushArgs = (text5) => gitArgs(text5, "push");
var forgeMerge = (forge) => (text5) => new RegExp(String.raw`^${forge} pr merge(?=[ \t]|$)([^]*)`).exec(text5)?.[1] ?? null;
function onTrunk(text5) {
  const g2 = gitCommand(text5);
  if (g2?.sub !== "checkout" && g2?.sub !== "switch") return false;
  const [branch, ...rest] = words3(g2.args);
  return (branch === "main" || branch === "master") && !helps(rest);
}
function ran(c, argsOf, noop, said3) {
  const noops = new Set(noop.split("|"));
  const found = segments(c.command.trimEnd()).filter((s) => {
    const args = argsOf(s.text);
    return args !== null && !words3(args).some((w) => noops.has(w));
  });
  if (!found.length) return false;
  const last = found.some((s) => s.next === "&&" || s.next === "");
  return (c.exit ?? 0) === 0 && last || said3.test(c.output);
}
var pushRuns = (c) => {
  if (!c.command.includes("push")) return [];
  return segments(c.command).flatMap(({ text: text5 }) => pushArgs(text5) ?? []);
};
function tagsOnly(c) {
  const kinds2 = pushRuns(c).map((a) => parsePushArgs(a).tagOnly);
  return kinds2.length > 0 && !kinds2.includes("no") && (!kinds2.includes("bare") || TAGS_OUT.test(`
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
    return args !== null && !helps(words3(args));
  }) && !PUSH_REPORT.test(c.output);
}
function pushed(c, cwd) {
  if (REFUSED.test(c.output) || tagsOnly(c) || deletesOnly(c) || NOOP_REPORT.test(c.output) && !PUSH_REPORT.test(c.output) || exitRefused(c))
    return false;
  if (ran(c, pushArgs, "-h|--help", PUSH_REPORT)) return true;
  return !c.command.includes("<<") && quiet2(c) && quietLanded(c, cwd);
}
function pushedTo(c, cwd) {
  if (!pushed(c, cwd)) return null;
  const to = toTrunk(pushRuns(c), c.output, cwd, quiet2(c));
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
function shellNotes(cover, call2, dir, skip = () => false) {
  const W9 = wordsIn(RITES, cover.lang);
  const { on, holon, sections } = cover;
  const push = on.has("push") && !skip("push") ? pushedTo(call2, dir) : null;
  const said3 = [];
  if (push === "branch") said3.push((pushedAgain(call2) ? W9.again : W9.push)(sections.check));
  if (push === "trunk" || on.has("merge") && !skip("merge") && merged(call2))
    said3.push(W9.merge(holon, ...mergeHeads(sections, push === "trunk")));
  return said3;
}

// js/shared/turnend.ts
var TURN_RITE = "turn";
var SPEAKING = /* @__PURE__ */ new Map([
  [tool("case"), /* @__PURE__ */ new Set(["ask", "say", "answer", "talk", "line"])],
  [tool("channel"), /* @__PURE__ */ new Set(["send"])]
]);
function speaks(name, input) {
  if (typeof name !== "string") return false;
  const is2 = (t) => name === t || name.endsWith(`__${t}`);
  const i = input;
  if (is2(tool("stand"))) return i?.status != null;
  for (const [t, acts] of SPEAKING)
    if (is2(t)) return typeof i?.action === "string" && acts.has(i.action);
  return false;
}
var marked2 = (text5) => [FRAME_MARK, LAYOUT_HEAD].some((m) => text5.trimStart().startsWith(m));
var WATCHED_MS = 30 * 6e4;
var RECEIPT_MAX = 280;
var receipt = (text5) => [...text5.trim()].length <= RECEIPT_MAX && !text5.includes("?");
var lostWord = (t, now2 = Date.now()) => t.framed && !t.human && !t.spoke && !!t.text.trim() && !receipt(t.text) && !(t.heard !== null && now2 - t.heard < WATCHED_MS);

// js/shared/stagejudge.ts
var SHELL = /* @__PURE__ */ new Set(["Bash", "bash", "shell", "exec_command", "shell_command", "run_command"]);
var EDIT = /* @__PURE__ */ new Set([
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
var SUBAGENT2 = /* @__PURE__ */ new Set(["Agent", "Task", "subagent", "task"]);
var FORGE = /^(?:gh|fj) (pr|release) (create|merge)(?=\s|$)/;
function ofCommand(text5, cwd) {
  const command = program(text5);
  const forge = FORGE.exec(command);
  const git2 = forge ? null : gitCommand(command);
  const args = forge ? command.slice(forge[0].length) : git2?.args;
  if (args === void 0) return null;
  const ws = words3(args);
  const has = (...flags) => ws.some((w) => flags.includes(w));
  if (has("-h", "--help")) return null;
  if (forge) {
    if (forge[1] === "release") return forge[2] === "create" ? "merge" : null;
    if (forge[2] === "create") return "push";
    return has("--disable-auto") ? null : "merge";
  }
  switch (git2?.sub) {
    case "push": {
      const push = parsePushArgs(args);
      if (push.deleteOnly || has("-n", "--dry-run")) return null;
      return push.tagOnly === "tag" || toTrunk([args], "", cwd) ? "merge" : "push";
    }
    case "checkout":
      return has("-b", "-B") ? "branch" : null;
    case "switch":
      return has("-c", "-C", "--create", "--force-create") ? "branch" : null;
    case "worktree":
      return ws[0] === "add" ? "branch" : null;
    case "branch":
      return ws.length > 0 && ws.every((w) => !w.startsWith("-") || /^(?:-f|--force|-t|--track)$/.test(w)) ? "branch" : null;
    default:
      return null;
  }
}
function stagesOfCall(name, input, cwd) {
  const i = input ?? {};
  if (EDIT.has(name)) return ["edit"];
  if (SUBAGENT2.has(name)) return ["subagent"];
  if (name === tool("case")) return i.action === "ask" ? ["human"] : [];
  if (name === tool("channel"))
    return i.action === "send" && /^@[^:\s]+$/.test(String(i.standing ?? "")) ? ["human"] : [];
  if (!SHELL.has(name)) return [];
  const command = String(i.command ?? i.cmd ?? i.CommandLine ?? "");
  if (!/\b(?:git|gh|fj)\b/.test(command)) return [];
  const found = segments(command).flatMap((s) => ofCommand(s.text.trimEnd(), cwd) ?? []);
  return [...new Set(found)];
}

// js/opencode/stages.ts
var ASK_MS = 5e3;
async function setupStages(ctx, opts) {
  const ask3 = async (session, phase, tool2, input) => {
    const args = input ?? {};
    const bridge = opts.bridgeOf(session);
    const told2 = stagesOfCall(tool2, args, null);
    if (!bridge || !told2.length || phase === "after" && told2[0] !== "edit") return null;
    const cwd = typeof args.workdir === "string" ? args.workdir : await opts.directoryOf(session);
    const got = await bridge.request(
      method("stage"),
      { tool: tool2, input: { command: args.command }, cwd, phase },
      { timeoutMs: ASK_MS }
    ).catch(() => null);
    return typeof got?.text === "string" && got.text ? { text: got.text, halt: !!got.halt } : null;
  };
  await ctx.tool.hook("execute.before", async (t) => {
    const got = await ask3(String(t.sessionID), "before", t.tool, t.input);
    if (got?.halt) throw new Error(got.text);
  });
  await ctx.tool.hook("execute.after", async (t) => {
    if (t.status !== "completed") return;
    const got = await ask3(String(t.sessionID), "after", t.tool, t.input);
    if (!got) return;
    const result = t.result;
    const { content } = result;
    t.result = {
      ...result,
      content: typeof content === "string" ? `${content}

${got.text}` : [...content ?? [], { type: "text", text: got.text }]
    };
  });
}

// js/opencode/rites.ts
var SAID_KEY = "__deliveryRitesSaid";
var said2 = globalThis[SAID_KEY] ??= /* @__PURE__ */ new Set();
var once = (key3) => typeof key3 !== "string" || !said2.has(key3) && !!said2.add(key3);
function pathsOf(tool2, input) {
  const i = input ?? {};
  if (tool2 === "patch" || tool2 === "apply_patch")
    return [
      ...String(i.patchText ?? "").matchAll(
        /^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+)$/gm
      )
    ].map((m) => (m[1] ?? "").trim());
  return tool2 === "write" || tool2 === "edit" ? [String(i.path ?? i.filePath ?? "")] : [];
}
function createRites(ctx, resolveAuthDir, rootOf = (s) => Promise.resolve(s), bridgeOf2 = () => null) {
  const loc = ctx.location;
  const own = typeof loc?.directory === "string" && loc.directory ? loc.directory : null;
  const coverOf = async (session) => {
    const dir = await sessionDirectory(ctx, session) ?? own;
    const cover = dir ? ritualCover(dir) : null;
    return dir && cover && !ownRitualsPlugin(cover.root) ? { dir, cover } : null;
  };
  const started = /* @__PURE__ */ new Set();
  return {
    forget: (session) => void started.delete(session),
    capsOf: (session) => resolveSessionCapabilities(
      session,
      () => own ? resolveEffectiveCaps(void 0, own, resolveAuthDir?.()) : void 0,
      resolveAuthDir?.()
    ),
    collabOnly: (session) => isCollabOnlyCaps(
      resolveSessionCapabilities(
        session,
        // The folder's own profile, not "unknown": a miss latched as "raw" would hide a
        // narrow mediator profile from every later reader (#13267) — the fence and the
        // call guard would go quiet.
        () => own ? resolveEffectiveCaps(void 0, own, resolveAuthDir?.()) : void 0,
        resolveAuthDir?.()
      )
    ),
    /** The turn's end (turnend.ts): no cover — on, a frame proves the seat; else by its rituals field. */
    async turnOn(session) {
      const dir = await sessionDirectory(ctx, session) ?? own;
      const cover = dir ? ritualCover(dir) : null;
      return !cover || cover.on.has(TURN_RITE);
    },
    /** The start word for a root's first prompt, once per session. */
    async word(session) {
      if (started.has(session)) return null;
      started.add(session);
      const dir = await sessionDirectory(ctx, session) ?? own;
      const warning = dir ? repoContractWarning(dir, ritualCover(dir)?.lang) : null;
      const c = await coverOf(session);
      const budgetWarn = c ? repoAgentsBudgetWarning(c.dir, c.cover.lang, c.cover.root) : null;
      const devCaps = c ? resolveEffectiveCaps(void 0, c.dir, resolveAuthDir?.()) : void 0;
      if (session.trim()) latchSessionCapabilities(session, devCaps ?? "raw", resolveAuthDir?.());
      const capSet = parseCapSet(devCaps);
      const start = c?.cover.on.has("start") ? isMediatorCaps(devCaps) ? wordsIn(ORACLE_WORDS, c.cover.lang).oracleStart({
        graph: c.cover.graph,
        holon: c.cover.holon,
        role: c.cover.role,
        hasSecretary: capSet.has("secretary") || capSet.has("collab"),
        hasGraph: capSet.has("graph"),
        hasOracle: capSet.has("oracle")
      }) : startWord(c.cover) : null;
      return [warning, budgetWarn, start].filter(Boolean).join("\n\n") || null;
    },
    /** Fire background safety memory hook (#12994) when narrow-mediator mode is active. */
    async memorySync(session, trigger, userPrompt, previousAssistantReply) {
      const dir = await sessionDirectory(ctx, session) ?? own;
      const ad = resolveAuthDir?.();
      if (!dir || !isNarrowMediatorCaps(
        resolveSessionCapabilities(session, () => resolveEffectiveCaps(void 0, dir, ad), ad)
      ))
        return;
      spawnDetachedMemorySync({
        cwd: dir,
        ...ad ? { authDir: ad } : {},
        sessionId: session,
        trigger,
        userPrompt,
        previousAssistantReply
      });
    },
    /** The guard before a writing call and the push and merge lines after a shell call. */
    async wire() {
      const tool2 = ctx.tool;
      if (typeof tool2?.hook !== "function") return false;
      await setupStages(ctx, {
        bridgeOf: bridgeOf2,
        directoryOf: async (s) => await sessionDirectory(ctx, s) ?? own
      });
      await tool2.hook("execute.before", async (t) => {
        const sid = String(t.sessionID);
        const c = await coverOf(sid);
        if (c) {
          const devCaps = resolveSessionCapabilities(
            sid,
            () => resolveEffectiveCaps(void 0, c.dir, resolveAuthDir?.()),
            resolveAuthDir?.()
          );
          if (isNarrowMediatorCaps(devCaps) && await rootOf(sid) === sid && touchesHiddenSkill(
            t.tool,
            t.input,
            parseCapSet(devCaps).has("case"),
            c.dir
          )) {
            throw new Error(wordsIn(ORACLE_WORDS, c.cover.lang).guardHiddenSkill());
          }
        }
        const paths = pathsOf(t.tool, t.input);
        if (!paths.some(Boolean)) return;
        if (c?.cover.on.has("guard") && paths.some((p) => p && inLocalMemory(p, c.dir)))
          throw new Error(
            wordsIn(PREPARE, c.cover.lang).guard(c.cover.graph, c.cover.sections.persist ?? null)
          );
      });
      await tool2.hook("execute.after", async (t) => {
        if (!["shell", "bash"].includes(t.tool) || t.status !== "completed") return;
        const result = t.result;
        const content = result.content;
        const output = typeof content === "string" ? content : (content ?? []).map((p) => p.text ?? "").join("\n");
        const exit = typeof result.metadata?.exit === "number" ? result.metadata.exit : null;
        const call2 = {
          command: String(t.input?.command ?? ""),
          output,
          exit
        };
        const c = await coverOf(String(t.sessionID));
        if (!c) return;
        if (pushed(call2, c.dir)) {
          const top = repoRoot(c.dir);
          if (top) backfillLocalOrigin(top);
        }
        const note3 = shellNotes(c.cover, call2, c.dir).join("\n\n");
        if (!note3 || !once(t.id)) return;
        const next = {
          ...result,
          content: typeof content === "string" ? `${content}

${note3}` : [...content ?? [], { type: "text", text: note3 }]
        };
        t.result = next;
      });
      return true;
    }
  };
}

// js/shared/rootseat-say.ts
var W8 = () => words(ROOT_SEAT);
var oneLine = (text5) => {
  const t = text5.replace(/\s+/g, " ").trim();
  return t.length > 300 ? `${t.slice(0, 299)}…` : t;
};
var notSeatedWord = (why) => W8().notSeated(why);
var refusedWord2 = (text5) => W8().notSeated(W8().refused(oneLine(text5)));
var lateWord = (ms) => W8().notSeated(W8().late(Math.round(ms / 100) / 10));
var realignWord = (why) => W8().realign(why, COVER.bindingFile || COVER.file);
function heldWord(r, realm, karta) {
  if ("other" in r) {
    const { name, karta: k, realm: held2 } = r.other;
    return r.uncompared ? W8().heldUncompared(name, k, held2 || W8().unknownRealm(), r.uncompared) : W8().ownOther(name, k, held2 || W8().unknownRealm());
  }
  return (r.provisional === true ? W8().seated : W8().ownSeated)(
    r.place,
    karta,
    r.realm ?? realm,
    COVER.bindingFile || COVER.file
  );
}

// js/opencode/rootseat-again.ts
import { statSync as statSync15 } from "node:fs";
import { join as join45 } from "node:path";

// js/shared/coverin.ts
import { realpathSync as realpathSync8 } from "node:fs";
function atRepoRoot(where) {
  const root = repoRoot(where);
  if (root === null) return false;
  try {
    return realpathSync8(root) === realpathSync8(where);
  } catch {
    return false;
  }
}
function coverIn(where) {
  const direct = readDirectBinding(where, COVER, authDirFromEnv());
  const align = atRepoRoot(where) || !!direct;
  const cover = readCover(where);
  if (cover === null)
    return align ? { why: words(ROOT_SEAT).noFile(COVER.bindingFile), align } : null;
  if ("foreign" in cover) return null;
  return "why" in cover ? { why: cover.why, align } : cover;
}

// js/opencode/rootseat-again.ts
function stamp2(where) {
  const statPath = (fullPath) => {
    try {
      const st = statSync15(fullPath);
      return `${st.mtimeMs}:${st.size}:${st.ino}`;
    } catch {
      return "";
    }
  };
  return [
    statPath(join45(where, COVER.bindingFile)),
    statPath(join45(where, COVER.file)),
    statPath(join45(authDirFromEnv(), "folders.json"))
  ].join("|");
}
function createRealign(halted) {
  const waiting2 = /* @__PURE__ */ new Map();
  const left2 = /* @__PURE__ */ new Map();
  return {
    /** sig — the stamp taken before the defective read: a write in between is not missed. */
    arm(session, where, why, sig) {
      waiting2.set(session, { where, why, sig });
    },
    has: (session) => waiting2.has(session),
    drop(session) {
      waiting2.delete(session);
      left2.delete(session);
    },
    clear() {
      waiting2.clear();
      left2.clear();
    },
    /** Moved away: the wait is kept aside, not looked at, until the session comes back; none — false. */
    leave(session) {
      const w = waiting2.get(session);
      waiting2.delete(session);
      if (w) left2.set(session, { where: w.where, why: w.why });
      return !!w;
    },
    /** Back in the folder it waited in: it waits again, the cover read at the next look. */
    back(session, where) {
      const w = left2.get(session);
      left2.delete(session);
      if (!w || w.where !== where) return false;
      waiting2.set(session, { ...w, sig: "\0back" });
      return true;
    },
    /** always — a prompt reads the cover even when its stamp did not move. */
    check(session, always) {
      const w = waiting2.get(session);
      if (!w) return null;
      if (halted(session)) {
        waiting2.delete(session);
        return null;
      }
      const sig = stamp2(w.where);
      if (!always && sig === w.sig) return null;
      w.sig = sig;
      const cover = coverIn(w.where);
      if (cover === null) return null;
      if ("why" in cover) {
        if (cover.why === w.why) return null;
        w.why = cover.why;
        return { why: cover.why };
      }
      waiting2.delete(session);
      return { seat: w.where };
    }
  };
}

// js/opencode/rootseat-doors.ts
var ceilingMs = () => rootSeatMs() + Math.min(rootSeatMs(), 5e3);
var pause = (ms) => new Promise((r) => setTimeout(r, ms).unref?.());

// js/opencode/rootseat-attempt.ts
function attempt2(session, x, expect) {
  const { d } = x;
  const no = (word2) => ({ word: word2, seated: false });
  const t = {
    abort: new AbortController(),
    done: false,
    begun: false,
    promise: Promise.resolve(no(null))
  };
  const cancelled = () => x.stopped() || t.abort.signal.aborted || d.halted(session);
  t.promise = (async () => {
    const where = await d.directoryOf(session);
    if (cancelled() || !where || expect !== void 0 && where !== expect) return no(null);
    const sig = stamp2(where);
    const cover = coverIn(where);
    if (cover === null) return no(null);
    if ("why" in cover) {
      if (!cover.align) return no(notSeatedWord(cover.why));
      x.arm(session, where, cover.why, sig);
      return no(realignWord(cover.why));
    }
    const karta = d.role?.(session) ?? cover.karta;
    const before = x.line.at;
    const turn2 = before.then(() => {
      if (cancelled()) return { cancelled: true };
      t.begun = true;
      return d.seat(session, cover.realm, karta, cancelled);
    });
    x.line.at = before.then(() => Promise.race([turn2, pause(ceilingMs())])).catch(() => {
    });
    const r = await turn2;
    if (cancelled() || "cancelled" in r) {
      if (t.begun) await d.release(session);
      return no(null);
    }
    if ("error" in r) return no(refusedWord2(r.error));
    return { word: heldWord(r, cover.realm, karta), seated: true };
  })().catch(async (e) => {
    if (cancelled()) {
      if (t.begun) await d.release(session);
      return no(null);
    }
    return no(refusedWord2(e.message));
  }).finally(() => {
    t.done = true;
    if (t.begun) d.finished(session);
  });
  return t;
}

// js/opencode/rootseat.ts
function createRootSeats(d) {
  const seatings2 = /* @__PURE__ */ new Map();
  const dead = /* @__PURE__ */ new Set();
  const told2 = /* @__PURE__ */ new Set();
  let stopped = false;
  const line = { at: Promise.resolve() };
  const again = createRealign((s) => stopped || dead.has(s) || d.halted(s));
  const alive2 = (s, a) => !stopped && !dead.has(s) && !d.halted(s) && seatings2.get(s) === a;
  const doors3 = { d, stopped: () => stopped, arm: again.arm, line };
  function start(session, expect) {
    const known = seatings2.get(session);
    if (known) return known;
    const t = attempt2(session, doors3, expect);
    seatings2.set(session, t);
    return t;
  }
  async function wait(session, seating) {
    const ms = rootSeatMs();
    const aborted = new Promise(
      (r) => seating.abort.signal.addEventListener("abort", () => r(null), { once: true })
    );
    const first = await Promise.race([seating.promise, pause(ms).then(() => null), aborted]);
    if (stopped || dead.has(session) || seating.abort.signal.aborted || d.halted(session))
      return null;
    if (first) return first.word;
    if (!seating.followed)
      void seating.promise.then((t) => {
        if (alive2(session, seating) && t.seated && t.word) d.tell(session, t.word);
      });
    seating.followed = true;
    return lateWord(ms);
  }
  async function retried(session, a, where) {
    if (!a) {
      seatings2.delete(session);
      a = start(session, where);
      a.retry = true;
    }
    const word2 = await wait(session, a);
    if (!word2 || a.said) return null;
    a.said = true;
    return word2;
  }
  return {
    async word(session) {
      if (!rootSeatEnabled() || stopped || dead.has(session)) return null;
      if (told2.has(session)) {
        const a = seatings2.get(session);
        if (a?.retry && !(a.done && a.said)) return retried(session, a);
        const next = again.check(session, true);
        if (!next) return null;
        return "why" in next ? realignWord(next.why) : retried(session, void 0, next.seat);
      }
      told2.add(session);
      if (d.halted(session)) return null;
      return wait(session, start(session));
    },
    aligning: (session) => again.has(session),
    async touched(session) {
      if (!rootSeatEnabled() || stopped) return;
      const next = again.check(session, false);
      const word2 = !next ? null : "why" in next ? realignWord(next.why) : await retried(session, void 0, next.seat);
      if (word2) await d.steer(session, word2);
    },
    moved(session, here) {
      if (here !== null) {
        const fresh = !stopped && !dead.has(session) && !told2.has(session);
        if (again.back(session, fresh ? here : "")) told2.add(session);
        return;
      }
      if (!again.leave(session)) return;
      told2.delete(session);
      if (seatings2.get(session)?.done) seatings2.delete(session);
    },
    forget(session) {
      dead.add(session);
      again.drop(session);
      d.cancel(session);
      seatings2.get(session)?.abort.abort();
    },
    revive(session) {
      dead.delete(session);
      told2.delete(session);
      seatings2.delete(session);
    },
    stop() {
      stopped = true;
      again.clear();
      for (const t of seatings2.values())
        if (!t.done) {
          t.abort.abort();
        }
    }
  };
}

// js/opencode/rootseat-start.ts
async function watchCover(ctx, seats2, say, rootOf) {
  try {
    const tool2 = ctx.tool;
    if (typeof tool2?.hook === "function")
      await tool2.hook("execute.after", async (ev) => {
        if (ev.sessionID) await seats2.touched(await rootOf(String(ev.sessionID)));
      });
  } catch (e) {
    say(words(OPENCODE).realignDown(e.message), "error");
  }
}
function startWords(seats2, invitation, closed) {
  return async (session) => {
    const [seat2, invited] = await Promise.all([seats2.word(session), invitation(session)]);
    const invite = invited && !closed(session) ? invited : null;
    const out2 = seat2 && !(invite && seats2.aligning(session)) ? [seat2] : [];
    return invite ? [...out2, invite] : out2;
  };
}

// js/opencode/sessionroots.ts
function createRoots(ctx) {
  const roots = /* @__PURE__ */ new Map();
  const seen2 = /* @__PURE__ */ new Map();
  const parents = /* @__PURE__ */ new Map();
  async function rootOf(sessionID) {
    const known = roots.get(sessionID);
    if (known) {
      seen2.set(known, Date.now());
      return known;
    }
    let root = sessionID;
    try {
      const visited = /* @__PURE__ */ new Set();
      for (; ; ) {
        visited.add(root);
        const res = await ctx.session.get({ sessionID: root });
        const parent = res?.parentID ?? res?.data?.parentID;
        if (!parent || visited.has(parent)) break;
        parents.set(root, parent);
        root = parent;
      }
    } catch {
      seen2.set(root, Date.now());
      return root;
    }
    roots.set(sessionID, root);
    seen2.set(root, Date.now());
    return root;
  }
  function freshestRoot() {
    let best = null;
    let at4 = -1;
    for (const [id, t] of seen2) {
      if (t <= at4) continue;
      best = id;
      at4 = t;
    }
    return best;
  }
  return { roots, seen: seen2, parents, rootOf, freshestRoot };
}

// js/opencode/spawn-admission.ts
function spawnAdmission(starts, readContext, before = async () => {
}) {
  return async (session, text5, message) => {
    if (marked2(text5)) return text5;
    const spawn5 = firstLineSpawn(text5);
    const pair = spawn5?.pair;
    let entry = starts.get(session);
    if (!pair) {
      await entry?.pending?.catch(() => {
      });
      if (!starts.has(session)) starts.set(session, {});
      return text5;
    }
    const initialError = () => new Error(words(SPAWNED_FOR).initial());
    if (!entry) {
      await before(pair);
      entry = starts.get(session);
    }
    if (entry?.error) throw entry.error;
    if (entry && !entry.pair) throw initialError();
    const stripped = () => spawn5 ? spawn5.rest : text5;
    const compare = (own2) => {
      try {
        mergeSpawn(own2.pair, pair);
        if (own2.karta !== spawn5?.karta) throw new Error(words(SPAWNED_FOR).invalid());
      } catch (e) {
        own2.conflict = true;
        own2.error = e;
        throw e;
      }
    };
    if (entry?.pending || entry?.ids?.has(message)) {
      compare(entry);
      await entry.pending;
      if (entry.error) throw entry.error;
      entry.ids?.add(message);
      return stripped();
    }
    const fresh = !entry;
    entry ??= {
      pair,
      ...spawn5.karta === void 0 ? {} : { karta: spawn5.karta },
      ids: /* @__PURE__ */ new Set()
    };
    const own = entry;
    starts.set(session, own);
    const proof = Promise.resolve().then(async () => {
      let previous;
      try {
        previous = await readContext(session);
      } catch {
        throw initialError();
      }
      if (!Array.isArray(previous) || previous.length !== 0) throw initialError();
      compare(own);
      if (own.error) throw own.error;
    });
    own.pending = proof;
    try {
      await proof;
      own.ids?.add(message);
      return stripped();
    } catch (e) {
      if (fresh && !own.error && starts.get(session) === own) starts.delete(session);
      throw e;
    } finally {
      if (own.pending === proof) own.pending = void 0;
    }
  };
}

// js/opencode/spawn-retries.ts
var SPAWN_TRIES = 5;
var baseMs = () => Number(process.env[envName("SPAWN_RETRY_MS")] || 5e3);
var ceilingMs2 = () => baseMs() * 12;
var pause2 = (ms) => ms > 0 ? new Promise((r) => setTimeout(r, ms).unref?.()) : Promise.resolve();
var keyOf4 = (p) => `${p.room}#${p.invite}`;
function createSpawnRetries(loud) {
  const tally = /* @__PURE__ */ new Map();
  const gaveUp = (p) => words(SPAWNED_FOR).gaveUp(SPAWN_TRIES, p.room, p.invite);
  return {
    /** Before a seating with this pair: the try is taken, then its pause; past the bound — the refusal. */
    async before(p) {
      const t = tally.get(keyOf4(p)) ?? { tries: 0, at: 0, said: false };
      tally.set(keyOf4(p), t);
      if (t.tries >= SPAWN_TRIES) {
        if (!t.said) loud(gaveUp(p));
        t.said = true;
        await pause2(ceilingMs2());
        throw new Error(gaveUp(p));
      }
      const n2 = t.tries++;
      const wait = n2 ? Math.min(baseMs() * 2 ** (n2 - 1), ceilingMs2()) : 0;
      const start = Math.max(t.at + wait, Date.now());
      t.at = start;
      await pause2(start - Date.now());
    },
    /** A seating with this pair ended unconfirmed: the next pause counts from its end. */
    failed(p) {
      const t = tally.get(keyOf4(p));
      if (t) t.at = Math.max(t.at, Date.now());
    },
    confirmed(p) {
      tally.delete(keyOf4(p));
    }
  };
}

// js/opencode/spawned-for.ts
var targetOf2 = (args) => `${String(args.realm)}#${String(args.karta).replace(/^#/, "")}`;
var STAND_ACTS = ["status", "room", "room_karta", "take", "mute_siblings", "repeat_knock"];
var takenWord = (e, useCollab = false) => e?.pair && e.claimed && e.realm && !e.told ? words(SPAWNED_FOR).taken(e.realm, e.pair.room, e.pair.invite, useCollab) : null;
function createSpawnStarts(readContext, loud = () => {
}) {
  const starts = /* @__PURE__ */ new Map();
  const retries = createSpawnRetries(loud);
  return {
    /** The prompt hook failed: a seating this session ran without the confirmed pair counts once. */
    failed(session) {
      const e = starts.get(session);
      if (!e?.pair || e.claimed || !e.start || e.counted) return;
      e.counted = true;
      retries.failed(e.pair);
    },
    has(session) {
      return !!starts.get(session)?.pair;
    },
    /** The role the launch named for its home (#10598); none — the cover's. */
    karta(session) {
      const k = starts.get(session)?.karta;
      return k === void 0 ? void 0 : String(k);
    },
    async cleanup(session, release2) {
      const entry = starts.get(session);
      if (!entry?.conflict) return;
      await (entry.cleanup ??= Promise.resolve(entry.start).catch(() => {
      }).then(release2));
    },
    start(session, run2) {
      const entry = starts.get(session);
      if (!entry?.pair || entry.claimed) return run2();
      return entry.start ??= Promise.resolve().then(run2);
    },
    guard(session) {
      const e = starts.get(session);
      if (e?.error) throw e.error;
      if (e?.pair && !e.claimed) throw new Error(words(SPAWNED_FOR).echo());
    },
    verify(session, args, result) {
      if (args.spawned_for == null || isEmptySpawnPlaceholder(args.spawned_for)) return;
      const r = result;
      const entry = starts.get(session);
      const name = r?.structuredContent?.place?.name ?? (typeof args.name === "string" ? args.name : void 0);
      const receipt2 = r?.isError ? null : spawnReceipt(r?.structuredContent, parseSpawn(args.spawned_for), { name });
      if (!receipt2) {
        const error = new Error(words(SPAWNED_FOR).echo());
        if (entry && !entry.claimed) entry.error = error;
        throw error;
      }
      if (entry && !entry.claimed) {
        if (entry.pair) retries.confirmed(entry.pair);
        entry.claimed = true;
        entry.place = receipt2.standing;
        entry.target ??= targetOf2(args);
        entry.realm = typeof args.realm === "string" && args.realm ? args.realm : void 0;
      }
    },
    /** After the confirmed claim, until delivered: the case the seat was taken for — join it before work. */
    taken(session, useCollab = false) {
      return takenWord(starts.get(session), useCollab);
    },
    /** The word went into a model request: told, not before — a lost request leaves it for the next. */
    delivered(session, sent) {
      const e = starts.get(session);
      if (e && [takenWord(e, false), takenWord(e, true)].some((word2) => !!word2 && sent.includes(word2))) {
        e.told = true;
      }
    },
    prompt: spawnAdmission(starts, readContext, (pair) => retries.before(pair)),
    /**
     * The pair onto a taking call; a word instead of the call when this session's seat already
     * holds that pair (`holding` — its bridge still holds a seat): no second registration.
     */
    apply(session, name, args, holding = true, useCollab = false) {
      const entry = starts.get(session);
      if (entry?.error) throw entry.error;
      if (!(name === tool("stand") || name === tool("channel") && ["connect", "register", "mint"].includes(String(args.action))))
        return;
      if (entry?.pending) throw new Error(words(SPAWNED_FOR).initial());
      if (args.spawned_for === null || isEmptySpawnPlaceholder(args.spawned_for)) {
        delete args.spawned_for;
      }
      const target = targetOf2(args);
      const explicit = Object.hasOwn(args, "spawned_for") ? parseSpawn(args.spawned_for) : void 0;
      const pair = mergeSpawn(
        explicit,
        !entry?.target || entry.target === target ? entry?.pair : void 0
      );
      if (!pair) return;
      if (holding && entry?.claimed && entry.place && entry.pair && sameSpawn(pair, entry.pair)) {
        const hasAct = STAND_ACTS.some(
          (k) => k === "status" ? typeof args.status === "string" && !isStrictEmptyStatusSeating(args) : !unset(args[k])
        );
        if (name === tool("stand") && hasAct) {
          delete args.spawned_for;
          return;
        }
        return words(SPAWNED_FOR).held(
          entry.place,
          entry.realm ?? String(args.realm),
          pair.room,
          pair.invite,
          useCollab
        );
      }
      if (entry && !entry.target) entry.target = target;
      args.spawned_for = pair;
    },
    forget(session) {
      starts.delete(session);
    }
  };
}

// js/opencode/startrules.ts
var upTo = (word2, end) => word2.slice(0, word2.indexOf(end));
var HEADS = LANGS.map((l) => upTo(AGENT_RECORDS[l].head("start", 0), "("));
var UNREAD = LANGS.map((l) => upTo(AGENT_RECORDS[l].unread("", false), ":"));
var startsWithAny = (text5, all2) => all2.some((x) => text5.startsWith(x));
function rulesIn(text5) {
  const block = sliceIn(text5);
  if (!block || !startsWithAny(block, HEADS)) return null;
  const parts2 = block.split("\n\n").filter((p) => !startsWithAny(p, UNREAD));
  return parts2.join("\n\n");
}
function createStartRules(seated2, ended3, read5) {
  const held2 = /* @__PURE__ */ new Map();
  const asked = /* @__PURE__ */ new Set();
  const forget3 = (session) => {
    held2.delete(session);
    asked.delete(session);
  };
  return {
    forget: forget3,
    /** The last touch on a request to the model. */
    async lay(session, req) {
      if (ended3(session)) return forget3(session);
      const brought = req.system.map((p) => rulesIn(p.text ?? "")).find(Boolean);
      if (brought) return void held2.set(session, brought);
      const kept5 = held2.get(session);
      if (kept5) return void req.system.push({ type: "text", text: kept5 });
      if (asked.has(session) || !seated2(session)) return;
      asked.add(session);
      const past = JSON.stringify(req.messages ?? []);
      if (HEADS.some((h) => past.includes(h))) return;
      const text5 = await read5(session);
      if (!text5) return;
      const rules = rulesIn(text5);
      if (rules) held2.set(session, rules);
      req.system.push({ type: "text", text: text5 });
    }
  };
}

// js/shared/quietframe.ts
var flat2 = (s) => s.replace(/\s+/g, "");
var esc4 = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var HEAD2 = "";
var ARGS = "";
var N2 = 1234567;
var NUM = new RegExp(String(N2), "g");
var eitherQuote = (pattern, value) => pattern.replaceAll(`="${value}"`, `="?${value}"?`);
function countLine(lang2) {
  const T6 = FRAME_TEXT[lang2];
  const call2 = eitherQuote(esc4(flat2(T6.caseHistory(ARGS, N2))), String(N2)).replace(ARGS, `[^()]*`).replace(NUM, String.raw`-?\d+`);
  const cases = `(?:${call2}(?:;${call2})*|${esc4(flat2(T6.myCases()))})`;
  const count = esc4(flat2(T6.count(HEAD2, N2, 0))).replace(HEAD2, ".+?").replace(NUM, String.raw`\d+`);
  return `${count}[^()]*?${esc4(flat2(T6.noneYours()))}${esc4(flat2(T6.inFull(ARGS))).replace(ARGS, cases)}\\.`;
}
var head = (lang2) => [false, true].flatMap((legacy) => [STALE[lang2].head(1, 1, legacy), STALE[lang2].head(2, 1, legacy)]).map((h) => esc4(flat2(h)).replace(/\d+/g, String.raw`\d+`));
var LINE2 = `(?:${LANGS.map(countLine).join("|")})`;
var QUIET = new RegExp(`^(?:${LANGS.flatMap(head).join("|")})?(?:${LINE2})+$`);
function compact2(lang2) {
  const T6 = FRAME_TEXT[lang2];
  const realm = String.raw`(?:\(realm="(?:[^"\\]|\\.)*"\))?`;
  const caseHead2 = esc4(flat2(ROOM[lang2].case(HEAD2))).replace(HEAD2, "[^«»():;]+") + realm + "(?:«[^»]*»)?";
  const count = esc4(flat2(T6.count(HEAD2, N2, 0))).replace(HEAD2, caseHead2).replace(NUM, String.raw`\d+`);
  const gone = esc4(flat2(T6.supersededLines(N2))).replace(NUM, String.raw`\d+`);
  const history = eitherQuote(esc4(flat2(T6.inFull(T6.caseHistory(ARGS, N2)))), String(N2)).replace(ARGS, "[^()]*").replace(NUM, String.raw`-?\d+`);
  const template = ["N", "S"].reduce(
    (p, v) => eitherQuote(p, v),
    esc4(flat2(T6.inFull(T6.caseHistory('realm=R, action="history", room="N"', "S"))))
  );
  const fallback2 = esc4(flat2(T6.inFull("")));
  const cursor = String.raw`·realm="(?:[^"\\]|\\.)*",since=\d+`;
  const line = `${count}(?:${gone})?`;
  return `(?:${line}(?:${cursor})?;(?:${history}|${fallback2})\\.|(?:${line}(?:${cursor})?){2,}(?:${template}|${fallback2})\\.)`;
}
var COMPACT = new RegExp(
  `^(?:${LANGS.flatMap(head).join("|")})?(?:${LANGS.map(compact2).join("|")})$`
);
var CARDS = new RegExp(
  `(?:${LANGS.flatMap((lang2) => {
    const T6 = FRAME_TEXT[lang2];
    const count = [false, true].flatMap((legacy) => [
      esc4(flat2(T6.openCards(null, null, false, legacy))),
      esc4(flat2(T6.openCards(null, null, true, legacy))),
      esc4(flat2(T6.openCards(N2, null, false, legacy))).replace(NUM, String.raw`\d+`),
      esc4(flat2(T6.openCards(N2, ARGS, false, legacy))).replace(NUM, String.raw`\d+`).replace(ARGS, String.raw`[0-9T:.+Z-]+`)
    ]);
    const askers = [
      [ARGS, N2],
      [ARGS, null],
      [null, N2],
      [null, null]
    ];
    const card2 = askers.map(
      ([standing3, karta]) => esc4(
        flat2(
          T6.openCard({ room: `№${N2}${HEAD2}`, entry: N2, key: ARGS, standing: standing3, karta, askedAt: ARGS })
        )
      ).replace(NUM, String.raw`\d+`).replace(HEAD2, String.raw`(?:\(realm="(?:[^"\\]|\\.)*"\))?`).replaceAll(ARGS, ".+?")
    );
    const malformed = esc4(flat2(T6.cardsMalformed(N2))).replace(NUM, String.raw`\d+`);
    return [`(?:${count.join("|")})(?:${card2.join("|")})*(?:${malformed})?`];
  }).join("|")})$`
);
var unmarked = (text5) => {
  const t = flat2(text5);
  return t.startsWith(FRAME_MARK) ? t.slice(FRAME_MARK.length) : t;
};
var MINE = new Set(
  LANGS.flatMap((l) => [
    FRAME_LAYOUT[l].urgent(),
    FRAME_LAYOUT[l].platform(),
    FRAME_LAYOUT[l].yours()
  ])
);
function quiet3(text5) {
  if (text5.trimStart().startsWith(LAYOUT_HEAD)) return !text5.split("\n").some((l) => MINE.has(l));
  const whole = unmarked(text5);
  const body = unmarked(withoutHintBlock(text5));
  const withoutCards = body.replace(CARDS, "");
  return withoutCards !== whole && !withoutCards || QUIET.test(withoutCards) || COMPACT.test(withoutCards);
}

// js/opencode/turnend.ts
var ENDS3 = /* @__PURE__ */ new Set(["session.execution.succeeded", "session.idle"]);
var CUTS = /* @__PURE__ */ new Set(["session.execution.failed", "session.execution.interrupted"]);
function createTurnEnds(ctx, opts) {
  const turns = /* @__PURE__ */ new Map();
  const heard = /* @__PURE__ */ new Map();
  const memory = /* @__PURE__ */ new Map();
  const frames = createInboxBook();
  const mem = (s) => {
    let m = memory.get(s);
    if (!m) {
      m = { lastHuman: "", lastAssistant: "", calledOracle: false, unsynced: false };
      memory.set(s, m);
    }
    return m;
  };
  const turn2 = (s) => {
    let t = turns.get(s);
    if (!t) {
      t = { framed: false, human: false, spoke: false, text: "", heard: null };
      turns.set(s, t);
    }
    return t;
  };
  const flushEnd = (session) => {
    const m = memory.get(session);
    if (!m || !m.unsynced || m.calledOracle || opts.skip(session)) return;
    if (!m.lastHuman.trim() && !m.lastAssistant.trim()) return;
    m.unsynced = false;
    opts.onSessionEnd?.(session, m.lastHuman, m.lastAssistant);
  };
  async function end(s) {
    const t = turns.get(s);
    turns.delete(s);
    if (!t) return;
    if (t.text.trim()) {
      mem(s).lastAssistant = t.text.trim();
    }
    flushEnd(s);
    if (!lostWord({ ...t, heard: heard.get(s) ?? null })) return;
    if (opts.skip(s) || !await opts.on(s) || opts.skip(s)) return;
    opts.say(words(TURN).logged(s, words(TURN).wake()));
    putNote(s, words(TURN).wake());
  }
  return {
    laid(session, inbox, text5) {
      if (quiet3(text5)) return;
      if (!inbox || frames.prompted(session, inbox)) turn2(session).framed = true;
    },
    prompt(session, text5) {
      if (marked2(text5) || text5.trimStart().startsWith(SPAWN_LINE)) return;
      turn2(session).human = true;
      heard.set(session, Date.now());
      const m = mem(session);
      const prevAssistant = m.lastAssistant;
      m.lastHuman = text5;
      m.calledOracle = false;
      m.unsynced = true;
      if (!opts.skip(session)) opts.onHumanPrompt?.(session, text5, prevAssistant);
    },
    flushEnd,
    async wire() {
      const tool2 = ctx.tool;
      if (typeof tool2?.hook !== "function") return;
      await tool2.hook("execute.after", (c) => {
        const sid = String(c.sessionID);
        const t = turn2(sid);
        t.text = "";
        if (c.status === "completed" && speaks(c.tool, c.input)) t.spoke = true;
        if (c.status === "completed" && c.tool === tool("oracle")) {
          const m = mem(sid);
          m.calledOracle = true;
          m.unsynced = false;
        }
      });
    },
    onEvent(ev) {
      const s = ev?.data?.sessionID;
      if (typeof s !== "string") return;
      const type = ev?.type;
      const inbox = ev.data?.inboxID;
      if (type === "session.inbox.delivered") {
        if (typeof inbox !== "string") return;
        if (frames.delivered(s, inbox)) turn2(s).framed = true;
      } else if (type === "session.inbox.cancelled") {
        if (typeof inbox !== "string") return;
        frames.cancelled(s, inbox);
      } else if (type === "session.text.ended") {
        const said3 = ev.data?.text;
        if (typeof said3 !== "string" || !said3.trim()) return;
        const t = turn2(s);
        t.text = t.text ? `${t.text}
${said3}` : said3;
      } else if (ENDS3.has(type)) void end(s);
      else if (CUTS.has(type)) turns.delete(s);
    },
    forget(session) {
      turns.delete(session);
      heard.delete(session);
      memory.delete(session);
      frames.forget(session);
    }
  };
}

// js/opencode/usage.ts
var KINDS = ["input", "output", "cache_read", "cache_write"];
function grow(by, model, prev, cur) {
  const reset = !!prev && KINDS.some((k) => cur[k] < prev[k]);
  const m = by[model] ??= { input: 0, output: 0, cache_read: 0, cache_write: 0 };
  for (const k of KINDS) m[k] += cur[k] - (prev && !reset ? prev[k] : 0);
}
var DEBOUNCE_MS = Number(process.env[envName("USAGE_DEBOUNCE_MS")] || 1e4);
var n = (v) => typeof v === "number" && Number.isFinite(v) ? v : 0;
var spent = (t) => n(t?.input) + n(t?.output) + n(t?.reasoning) + n(t?.cache?.write);
var inWindow = (t) => n(t?.input) + n(t?.cache?.read) + n(t?.cache?.write);
var kinds = (t) => ({
  input: n(t?.input),
  output: n(t?.output) + n(t?.reasoning),
  cache_read: n(t?.cache?.read),
  cache_write: n(t?.cache?.write)
});
function createUsageFeed(opts) {
  const bySession = /* @__PURE__ */ new Map();
  const timers = /* @__PURE__ */ new Map();
  const windows = /* @__PURE__ */ new Map();
  let listed = null;
  const loadWindows = () => listed ??= (async () => {
    try {
      const out2 = await opts.listModels();
      const list = Array.isArray(out2) ? out2 : out2?.data ?? out2?.models ?? [];
      for (const m of list) {
        const ctx = n(m?.limit?.context);
        const id = m?.id ?? m?.modelID;
        const prov = m?.providerID ?? m?.provider?.id;
        if (ctx && id) windows.set(`${prov ?? ""}/${id}`, ctx);
      }
    } catch {
      listed = null;
    }
  })();
  const inFlight = /* @__PURE__ */ new Map();
  const send2 = async (session, timeoutMs, snapshot) => {
    const u = snapshot ?? bySession.get(session);
    if (!u) return;
    if (snapshot) {
      let timer;
      try {
        await Promise.race([
          loadWindows(),
          new Promise((r) => timer = setTimeout(r, 3e3))
        ]);
      } finally {
        clearTimeout(timer);
      }
    }
    const { ref, last: _last, stepped: _stepped, ...p } = u;
    if (ref && windows.has(ref)) p.window = windows.get(ref);
    if (p.by_model) p.by_model = structuredClone(p.by_model);
    await opts.bridgeOf(session)?.request(method("usage"), p, { timeoutMs }).catch(() => {
    });
  };
  const flush = (session, timeoutMs = 1e4, snapshot) => {
    clearTimeout(timers.get(session));
    timers.delete(session);
    const p = (inFlight.get(session) ?? Promise.resolve()).then(
      () => send2(session, timeoutMs, snapshot)
    );
    inFlight.set(session, p);
    void p.finally(() => {
      if (inFlight.get(session) === p) inFlight.delete(session);
    });
    return p;
  };
  const schedule = (session) => {
    if (!timers.has(session)) {
      const t = setTimeout(() => void flush(session), DEBOUNCE_MS);
      t.unref?.();
      timers.set(session, t);
    }
  };
  return {
    onEvent(ev) {
      const session = ev?.data?.sessionID;
      if (typeof session !== "string") return;
      const u = bySession.get(session) ?? {};
      switch (ev?.type) {
        case "session.step.started": {
          const m = ev.data?.model;
          const ref = typeof m?.providerID === "string" && m.providerID && typeof m?.id === "string" && m.id ? `${m.providerID}/${m.id}` : void 0;
          if (u.ref !== ref) delete u.context;
          delete u.window;
          u.ref = ref;
          u.model = ref;
          u.stepped = true;
          void loadWindows();
          break;
        }
        case "session.step.ended":
          if (!ev.data?.tokens) return;
          u.context = inWindow(ev.data.tokens);
          break;
        case "session.usage.updated": {
          if (!ev.data?.tokens) return;
          const cur = kinds(ev.data.tokens);
          if (u.model) grow(u.by_model ??= {}, u.model, u.last, cur);
          if (u.model || u.stepped) u.last = cur;
          Object.assign(u, { tokens: spent(ev.data.tokens), ...cur });
          break;
        }
        default:
          return;
      }
      bySession.set(session, u);
      if (ev.type === "session.step.ended") void flush(session, 3e3, structuredClone(u));
      else schedule(session);
    },
    // No pending snapshot — wait for the one in flight: the bridge does not leave the seat before its answer.
    flush: (session) => timers.has(session) ? flush(session, 3e3) : inFlight.get(session) ?? Promise.resolve(),
    forget(session) {
      clearTimeout(timers.get(session));
      timers.delete(session);
      bySession.delete(session);
    },
    stop() {
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
      bySession.clear();
    }
  };
}

// js/opencode/waits.ts
var WAIT_MS3 = Number(process.env[envName("PERMISSION_WAIT_MS")]) || 2e4;
var RESOURCES = 3;
var RESOURCE_MAX = 160;
var toldInProcess = () => globalThis[`${GLOBAL_PREFIX}ChildWordsTold`] ??= /* @__PURE__ */ new Set();
var askWord = (who, action, resources) => {
  const cut = resources.slice(0, RESOURCES).map((r) => {
    const one = r.replace(/\s+/g, " ").trim();
    return one.length > RESOURCE_MAX ? `${one.slice(0, RESOURCE_MAX)}…` : one;
  });
  const n2 = resources.length - RESOURCES;
  const more = n2 > 0 ? W7().more(n2) : "";
  const what = cut.length ? `${action}: ${cut.join("; ")}${more}` : action;
  return W7().ask(who, what);
};
var interruptWord = (who, reason2) => W7().interrupt(who, reason2);
function createWaits(ctx, d) {
  const home = homeOf(ctx);
  const answered3 = /* @__PURE__ */ new Set();
  const told2 = toldInProcess();
  const once2 = (key3) => {
    if (told2.has(key3)) return false;
    told2.add(key3);
    if (told2.size > 1e3) told2.delete(told2.values().next().value);
    return true;
  };
  let stopped = false;
  async function childOf(sessionID, ev) {
    const res = await Promise.resolve().then(() => ctx.session.get({ sessionID })).catch(() => null);
    const s = res?.data ?? res;
    const parent = s?.parentID;
    if (typeof parent !== "string" || !parent) return null;
    const dir = s?.location?.directory ?? ev?.location?.directory;
    if (home && typeof dir === "string" && dir && dir !== home.directory) return null;
    const title = typeof s?.title === "string" ? s.title.trim() : "";
    return { parent, who: title ? `«${title}» (${sessionID})` : sessionID };
  }
  async function asked(ev) {
    const { id, sessionID, action, resources } = ev?.data ?? {};
    if (typeof id !== "string" || typeof sessionID !== "string" || told2.has(id)) return;
    await sleep(WAIT_MS3);
    if (stopped || answered3.has(id)) return;
    const kid = await childOf(sessionID, ev);
    if (!kid || answered3.has(id) || !once2(id)) return;
    const list = Array.isArray(resources) ? resources.map(String) : [];
    await d.tell(kid.parent, askWord(kid.who, String(action ?? W7().action()), list), true);
  }
  async function interrupted(ev) {
    const { sessionID, reason: reason2 } = ev?.data ?? {};
    if (typeof sessionID !== "string" || typeof reason2 !== "string" || reason2 === "user") return;
    if (d.isLead(sessionID)) return;
    const kid = await childOf(sessionID, ev);
    const key3 = typeof ev?.id === "string" ? ev.id : `${sessionID}@${ev?.created ?? reason2}`;
    if (!kid || stopped || d.isLead(sessionID) || !once2(key3)) return;
    await d.tell(kid.parent, interruptWord(kid.who, reason2), false);
  }
  return {
    onEvent(ev) {
      switch (ev?.type) {
        case "permission.asked":
          void asked(ev);
          return;
        case "permission.replied":
          if (typeof ev.data?.requestID !== "string") return;
          answered3.add(ev.data.requestID);
          if (answered3.size > 1e3) answered3.delete(answered3.values().next().value);
          return;
        case "session.execution.interrupted":
          void interrupted(ev);
          return;
      }
    },
    stop() {
      stopped = true;
    }
  };
}

// js/opencode/plugin.ts
var SWEEP_MS = 5e3;
var CHANNEL_DOWN = "channel_down";
var nothing = () => {
};
async function setup(ctx) {
  await setupQuestionGuard(ctx);
  const W9 = words(OPENCODE);
  const say = (text5, level) => {
    process.stderr.write(`[${PRODUCT}${level === "info" ? "" : "/" + level}] ${text5}
`);
  };
  const { roots, seen: seen2, parents, rootOf, freshestRoot } = createRoots(ctx);
  const spawnStarts = createSpawnStarts(
    (sessionID) => ctx.session.context({ sessionID }),
    (word2) => say(word2, "error")
  );
  let onChannel = () => {
  };
  let ch = null;
  let cancelContext = nothing;
  let cancelCompaction = nothing;
  const pulse = createPulseFeed({
    bridgeOf: (s) => half.bridgeOf(s),
    overflow: (s, n2) => say(W9.pulseOverflow(s, n2), "warning")
  });
  const rites = createRites(ctx, authDir, rootOf, (s) => half.bridgeOf(s));
  const turns = createTurnEnds(ctx, {
    skip: (s) => parents.has(s) || spawnStarts.has(s) || roots.has(s) && roots.get(s) !== s || closed(s),
    on: (s) => rites.turnOn(s),
    say: (text5) => say(text5, "warning"),
    onHumanPrompt: (s, text5, prev) => void rites.memorySync(s, "user_word", text5, prev),
    onSessionEnd: (s, user, asst) => void rites.memorySync(s, "session_end", user, asst)
  });
  try {
    const c0 = setupChannel(
      ctx,
      say,
      freshestRoot,
      parents,
      () => {
        cancelContext();
        sweepAll();
      },
      leadsOf(() => half),
      (s, inbox, _delivery, text5) => {
        pulse.prompted(s, inbox);
        turns.laid(s, inbox, text5);
      }
    );
    ch = c0;
    onChannel = (s, p, c) => c0.onEvent(s, p?.data ? { ...p, data: quietCalls(p.data, !!s && spawnStarts.has(s)) } : p, c);
  } catch (e) {
    say(W9.channelDown(e.message), "error");
  }
  let half = idleHalf();
  const stops2 = createHalts((s) => parents.get(s), authDir, nothing, nothing);
  const ends = channelEnds(authDir, say);
  const closed = (s) => ends.has(s) || half.ended(s) || stops2.halted(s);
  let flushUsage2 = (_s) => Promise.resolve();
  const heard = (s, p, c) => {
    onChannel(s, p, c);
    const kind2 = p?.data?.kind;
    if (s && (kind2 === "held" || kind2 === "attached" || kind2 === "resumed" || p?.data?.frame?.type === "hello"))
      seated(s, pulse.seated, () => half.bridgeOf(s));
  };
  let listed = (_up) => {
  };
  const up = new Promise((r) => listed = (p) => void p.then(r, () => r("none")));
  try {
    await guardMcpEntries(ctx, say, up).catch((e) => say(e.message, "error"));
    half = await setupTools(
      ctx,
      say,
      heard,
      // Every session's bridge is found by its root, so the archive verdict is read first: a
      // session archived before this instance heard of it — a cold child — raises no bridge and
      // stands no satellite; the half's guards then refuse it (archive.ts vet, #11476).
      async (s) => (await archive.vet(s), rootOf(s)),
      (s) => flushUsage2(s),
      closed,
      // No channel half — no interrupt: the order's stop is refused, not reported executed.
      (s, signal2) => ch ? ch.halted(s, signal2) : Promise.resolve(CHANNEL_DOWN),
      (s, name, args, holding, useCollab) => spawnStarts.apply(s, name, args, holding, useCollab || rites.collabOnly(s)),
      (s) => spawnStarts.has(s),
      (s, args, result) => spawnStarts.verify(s, args, result)
    );
    await standDirect(ctx);
  } catch (e) {
    say(words(PLUGIN).notRaised(e.message), "error");
  }
  listed(half.listed);
  const archive = createArchive(ctx, {
    end: (s, still) => ended3(s, "session_closed", still),
    hold: (s, how) => half.archived(s, how),
    revive: (s) => {
      ch?.revived(s);
      rootSeats.revive(s);
    }
  });
  const rootSeats = createRootSeats({
    directoryOf: (s) => archive.directoryOf(s),
    halted: (s) => !ch || closed(s),
    seat: (s, realm, karta, cancelled) => half.seatRoot(s, realm, karta, cancelled),
    role: (s) => spawnStarts.karta(s),
    cancel: (s) => half.cancelSeat(s),
    release: (s) => half.releaseSeat(s),
    finished: (s) => {
      if (!spawnStarts.has(s)) half.finishSeat(s);
    },
    tell: toldAside(say),
    // seated past the term: the next tool reply, no turn (replynotes.ts)
    steer: (s, text5) => teller(ctx, say, closed)(s, text5, false)
  });
  await watchCover(ctx, rootSeats, say, rootOf);
  const onboard = createOnboardStart(
    ctx,
    (s) => parents.has(s) || roots.has(s) && roots.get(s) !== s,
    closed
  );
  const started = startWords(rootSeats, (s) => onboard.prompt(s), closed);
  const rulesOf = createRulesReader({
    bridgeOf: (s) => half.bridgeOf(s),
    heldRole: (s) => half.held(s)?.place?.karta ?? null,
    directoryOf: (s) => archive.directoryOf(s),
    authDir
  });
  const startRules = createStartRules((s) => !!half.held(s)?.place, closed, rulesOf);
  const hookContext = createHookContext(closed);
  cancelContext = () => {
    hookContext.sweep();
    cancelCompaction();
  };
  try {
    await rites.wire();
    await turns.wire();
  } catch (e) {
    say(W9.ritesDown(e.message), "error");
  }
  try {
    await ctx.session.hook("prompt", async (p) => {
      const sid = String(p.sessionID);
      const unkept = admitted(sid, String(p.messageID), p.metadata);
      if (unkept) say(W9.haltUnwritten(sid, unkept), "warning");
      const ready = hookContext.prepare(sid, String(p.messageID));
      ready.put(commands.word(sid, p.metadata));
      const root = await rootOf(sid) === sid;
      try {
        const launch = await spawnStarts.prompt(sid, p.prompt.text, String(p.messageID));
        turns.prompt(sid, p.prompt.text);
        const word2 = await half.launch(sid, launch);
        ready.put(word2);
        const rite = root && !closed(sid) ? await rites.word(sid) : null;
        ready.put(rite);
        const start = root ? await spawnStarts.start(sid, () => started(sid)) : [];
        spawnStarts.guard(sid);
        for (const w of start) ready.put(w);
        ready.put(spawnStarts.taken(sid, half.collabOnly() || rites.collabOnly(sid)));
        spawnStarts.guard(sid);
        if (root) await personSaid(p, launch, closed(sid), half.bridgeOf(sid), ready.ride);
      } catch (e) {
        spawnStarts.failed(sid);
        await spawnStarts.cleanup(sid, () => half.releaseSeat(sid));
        if (root) half.finishSeat(sid);
        throw e;
      }
    });
  } catch (e) {
    say(W9.launchDown(e.message), "error");
  }
  const capsOf = (s) => half.profileOf(s) ?? rites.capsOf(s);
  const compaction = createCompaction({
    placeOf: (s) => half.held(s)?.place ?? null,
    closed,
    slice: (s) => rulesOf(s, true),
    capsOf,
    say
  });
  cancelCompaction = () => compaction.sweep();
  try {
    for (const hook2 of ["context", "compaction"])
      await ctx.session.hook(hook2, async (req) => {
        const sid = String(req.sessionID);
        if (stops2.halted(sid) && channelTurn(sid, req.messages)) throw Error(W9.haltedTurn(sid));
        if (hook2 === "context" && !stops2.halted(sid)) turnStarted(sid, req.messages);
        annotate(req, (s) => half.leadOf(s));
        if (hook2 === "compaction") {
          await armCompaction(half.bridgeOf(sid));
          hookContext.compact(sid);
          startRules.forget(sid);
          compaction.instruct(req);
        } else await compaction.tell(req);
        if (hook2 === "context") {
          try {
            spawnStarts.guard(sid);
          } catch (e) {
            await spawnStarts.cleanup(sid, () => half.releaseSeat(sid));
            throw e;
          }
          if (spawnStarts.has(sid)) half.finishSeat(sid);
          const ready = hookContext.take(sid, req.messages);
          const direct = await directWord(req.tools, () => readsHidden(sid, rootOf, capsOf));
          for (const text5 of /* @__PURE__ */ new Set([...ready.words, ...direct]))
            req.system.push({ type: "text", text: text5 });
          spawnStarts.delivered(sid, ready.words);
          if (ready.ride)
            ch?.ride(sid, (counts) => req.system.push({ type: "text", text: markFrame(counts) }));
        }
        if (hook2 === "context" && !stops2.halted(sid)) await startRules.lay(sid, req);
        const stop = hook2 === "context" ? ch?.stopWord(String(req.sessionID)) : null;
        if (stop) req.system.push({ type: "text", text: stop });
      });
  } catch (e) {
    say(W9.noticeDown(e.message), "error");
  }
  let commands = {
    refresh: async () => {
    },
    word: () => null,
    forget: nothing,
    stop: nothing
  };
  try {
    commands = await setupCommands(ctx, say);
  } catch (e) {
    say(W9.commandsDown(e.message), "error");
  }
  try {
    if (!await setupSkillReads(ctx)) say(W9.noPermissionHooks(), "warning");
  } catch (e) {
    say(W9.skillReadsDown(e.message), "error");
  }
  const usage = createUsageFeed({
    listModels: () => ctx.model.list(),
    bridgeOf: (s) => half.bridgeOf(s)
  });
  flushUsage2 = (s) => usage.flush(s);
  await setupContextGate(ctx, { bridgeOf: (s) => half.bridgeOf(s), flush: flushUsage2 });
  const keepalive = createKeepAlive(ctx, {
    holders: () => half.holders(),
    owns: (s) => half.owns(s),
    say: (t, level) => say(t, level ?? "warning")
  });
  const waits = createWaits(ctx, {
    tell: teller(ctx, say, closed),
    isLead: (s) => half.leadOf(s) !== null
  });
  function ended3(id, event, still = () => true) {
    turns.flushEnd(id);
    for (const x of [hookContext, spawnStarts, commands, pulse, turns, compaction, rootSeats])
      x.forget(id);
    for (const x of [onboard, rites, startRules]) x.forget(id);
    for (const m of [roots, seen2, parents]) m.delete(id);
    forgetTurns(id);
    ch?.gone(id);
    void usage.flush(id).finally(() => {
      if (!still()) return;
      usage.forget(id);
      half.forget(id, event);
    });
  }
  const controller = new AbortController();
  void (async () => {
    try {
      for await (const event of ctx.event.subscribe({ signal: controller.signal })) {
        const ev = event;
        const id = ev?.data?.sessionID;
        half.onEvent(ev);
        keepalive.onEvent(ev);
        waits.onEvent(ev);
        pulse.onEvent(ev);
        compaction.onEvent(ev);
        turns.onEvent(ev);
        const unkept = turnEnded(ev, (s) => stops2.halted(s));
        if (id && unkept) say(W9.haltUnwritten(id, unkept), "warning");
        archive.onEvent(ev);
        switch (ev?.type) {
          case "session.compaction.failed":
            if (id) hookContext.failed(id);
            break;
          case "session.deleted":
            if (!id) break;
            archive.forget(id);
            ended3(id, "session_deleted");
            break;
          case "session.created": {
            if (!id) break;
            if (ev.data?.title === keepaliveTitle()) break;
            const parent = ev.data?.parentID;
            if (typeof parent === "string") {
              parents.set(id, parent);
              void rootOf(parent).then((root) => {
                roots.set(id, root);
                seen2.set(root, Date.now());
              });
            } else {
              void rootOf(id);
            }
            break;
          }
          // Moved to another folder (#6550 item 3): the seat goes to the instance of its new location.
          case "session.moved": {
            const loc = ev.data?.location;
            const to = typeof loc?.directory === "string" ? { directory: loc.directory, workspace: loc.workspaceID ?? null } : null;
            if (!id) break;
            hookContext.moved(id);
            commands.forget(id);
            half.moved(id, to);
            rootSeats.moved(
              id,
              to && to.directory === homeOf(ctx)?.directory ? to.directory : null
            );
            break;
          }
          case "skill.updated":
            void commands.refresh();
            break;
          case "session.inbox.delivered":
          case "session.inbox.cancelled":
            if (id && typeof ev.data?.inboxID === "string") ch?.taken(id, ev.data.inboxID, ev.type);
            break;
          case "session.idle":
            if (id) ch?.taken(id);
            break;
          // Whether a turn is busy — the attention tact waits for its end (channel.ts, #6569); retry is a turn too.
          case "session.status":
            if (id && typeof ev.data?.status?.type === "string")
              ch?.status(id, ev.data.status.type !== "idle");
            break;
          // A turn's end is not a subagent's end (#6625): only a pending usage snapshot here.
          case "session.execution.succeeded":
          case "session.execution.failed":
            if (id) void usage.flush(id);
            break;
          default:
            usage.onEvent(ev);
        }
      }
    } catch {
    }
  })();
  async function sweep() {
    hookContext.sweep();
    cancelCompaction();
    for (const s of half.children()) {
      if (!parents.has(s)) await rootOf(s);
      if (ch?.halt(s)) half.halt(s);
    }
    for (const s of parents.keys()) ch?.halt(s);
  }
  const sweeper = setInterval(() => void sweep(), SWEEP_MS);
  sweeper.unref?.();
  const twins = createTwins(ctx, homeOf(ctx), {
    say,
    holds: (r) => half.held(r),
    holders: () => half.holders(),
    adopt: () => half.adopt(),
    sweep: () => void sweep()
  });
  return async () => {
    hookContext.stop();
    commands.stop();
    rootSeats.stop();
    clearInterval(sweeper);
    twins.leave();
    controller.abort();
    keepalive.stop();
    waits.stop();
    usage.stop();
    pulse.stop();
    ch?.stop();
    twins.left(await half.stop() || []);
  };
}
var plugin_default = { id: PRODUCT, setup };
export {
  plugin_default as default
};
