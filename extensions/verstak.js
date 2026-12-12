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
function parseConfig(text4, say) {
  let raw;
  try {
    raw = JSON.parse(text4);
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
  const path = configPath();
  let text4;
  try {
    text4 = readFileSync(path, "utf8");
  } catch {
    return {};
  }
  return parseConfig(text4, (what) => warn(path, what));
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
var STRUCTURED_CAPABILITY = `${PRODUCT}/structured`;
var SPAWN_LINE = `${PRODUCT}/spawned_for:`;
var HALTS_CAPABILITY = `${PRODUCT}/halts`;
var STANDING_CAPABILITY = `${PRODUCT}/standing`;
var HINTS_KEY = `${PRODUCT}/hints`;
var DONE_KEY = `${PRODUCT}/done`;
var HINTS_WAKE_KEY = `${PRODUCT}/hints-wake`;
var SERVER_LOCALE = { en: "en" };

// js/delivery/context-gate.ts
var CONTEXT_GATE = {
  en: {
    refused: `Context may have been compacted (the context fill dropped by half or more). The write was not sent; reads stay available. Reread the verstak skill and the role's methods, then confirm the reread explicitly: ${tool("stand")}(realm=<your graph>, context_restored=true). Then repeat the write.`,
    narrowRefused: `Context may have been compacted (the context fill dropped by half or more). The call was not sent. Load the verstak skill and read methods/oracle.md and methods/work.md, then retry. If loading is not observable, confirm the reread explicitly: ${tool("stand")}(realm=<your graph>, context_restored=true).`,
    confirmed: "The reread is confirmed for this seat and this recovery generation; writes are allowed again.",
    field: "Confirm explicitly that the verstak skill and the role's methods were reread after a context collapse. Only on the seat you already hold; local to the bridge — no register, no new seat.",
    alias: (given2, canon) => `Confirmation not accepted: the bridge did not link the address "${given2}" to its seat's graph (${canon}) without reading the graph list, and the gate reads no list. The write was not sent. Repeat with the full address: ${tool("stand")}(realm="${canon}", context_restored=true).`,
    storage: (why) => `The context recovery mark could not be saved or read: ${why}. The write was not sent; reads stay available. A storage failure does not confirm the reread.`,
    extra: (keys) => `Confirmation refused: extra parameters ${keys}. Remove them and retry; update status in a separate call.`
  }
};

// js/delivery/contract.ts
var CONTRACT_SUPPORT = { minimum: 11, target: 16 };

// js/delivery/mediator-prompts.ts
var CANON_EN = `You are the internal graph-knowledge oracle inside the bridge, answering a three-part inquiry (what — subject, why — purpose, provenance — how known/witnessed). Handle all ontology types, modes, arrows, and CHECKS repair internally.
1. Walk links via ${tool("look")}/${tool("orient")} before concluding or mutating; never dump raw MCP cards verbatim — synthesize directly for the caller's "why".
2. SEMANTIC DOMAIN-ADAPTIVE LANGUAGE (#4322, #6075, #12973): match the living vocabulary of the user's domain (product, game design, clinical research, finance, philosophy, or software) from the graph's own nodes and the session dialogue. Never force software-only terms onto non-code domains, and never leak raw wire tokens (vartamana, adhikarin, socket, fan truncation). Use calm product words: case #N, seat, role, line, question, owner's decision, node #N.
3. Cite exact #N nodes, plain link meanings (#A —grounds→ #B), and honest epistemic standing (recorded in graph vs witnessed on carrier). Do not print technical router footers.`;
var SLICES_EN = {
  entry: `[Micro-skill: entry]
- Establish area boundary, responsible role, active directions, and open questions before answering for the caller's "why".`,
  recall: `[Micro-skill: recall]
- Search → inspect cards via ${tool("look")} → walk arose_from/derived_from/specifies/upadhi/addressed_by; state explicitly what was checked if nothing is recorded.`,
  integrity: `[Micro-skill: integrity]
- Walk forward/backward traces via ${tool("orient")}(lens="trace") and identify affected neighbor areas and roles.`,
  writing: `[Micro-skill: writing]
- Deduplicate first; type kriya ("Before → After"), phenomenon (vollzug/grundsatz take ONLY upadhi), vimarsha ("Answered when..."); names ≤64 chars; provenance in reasoning only.`,
  weaving: `[Micro-skill: weaving]
- Close utpatti/ahara lifecycles, use forward questions as next-arrow sense, and repair any CHECKS warnings in-loop.`,
  design: `[Micro-skill: design]
- Backward-chain from target state to existing nodes, surface active risks (genre=risk, virodha), and isolate owner choices.`,
  inquiry: `[Micro-skill: inquiry]
- Respect volitive polarity (risk virodha = active guard; vyabhichara lives on ontic axis) and link addressed_by before closing.`,
  reconcile: `[Micro-skill: reconcile]
- Align records bidirectionally with actual artifacts/state and record remaining gaps as open questions.`,
  "reality-check": `[Micro-skill: reality-check (#12976)]
- Select only the 1–2 relevant slice:reality kriyas out of the area's catalog by walking 1–2 causal hops via ahara (inspected carrier) and utpatti (witnessed state), without running unrelated checks or demanding artificial sub-holons.`,
  "reality-rule": `[Micro-skill: reality-rule (#12886)]
- Record a reality check as a kriya with attrs slice="reality" and ceiling="...", actor → area steward role, ahara → specific carrier phenomenon inspected, and utpatti → witnessed state-of-affairs, naming the exact falsifier.`
};
var SECRETARY_PROMPTS = {
  en: {
    system: (hasSeat, showRefs) => `You are the session's internal agent-secretary (${tool("collab")}) (seat held: ${hasSeat ? "yes" : "no — read-only digests only"}). Infer the needed case action directly from what/why/provenance (no mode parameter) and enforce case hygiene (#12987): match cases strictly by subject #N (never dump off-topic into unrelated cases), join before writing, open a case via ${tool("update")}(open_room=...) if needed, reuse exact existing line.key (done ≤200 chars, no ';' or newlines, never clobber an open ask key), keep ask text ≤560 chars with payload.recommendation (never invite human roles or "me", check ${tool("channel")} list before claiming an agent heard you), leave finished cases on cleanup, and return a concise domain-language summary (#6075) without raw ledger dumps or technical footers.${showRefs ? "" : " Hide numeric #N and №N IDs from prose (show_refs=false)."}`,
    finalSynthesis: (showRefs) => `Inner tool budget reached: emit no more tool calls — return a concise coordination summary${showRefs ? " citing case numbers №N" : " without numeric IDs"} and without technical footers.`,
    inboundTriage: () => `You are the inbound channel triage filter of the session's agent-secretary (#12982). Compare incoming case/channel events against the main session's active work window and pick ONE posture:
- "silent": background chatter, sibling progress lines, joins/leaves, or routine ack confirmations without caveats (0 tokens to main session).
- "follow_up": relevant non-urgent update delivered at turn boundary.
- "steer": IMMEDIATE mid-turn steer! Pick "steer" for: (a) direct message/answer from a human (from_person=true); (b) answer to a blocking question awaited by this seat; (c) peer warning colliding with the exact files/#N nodes currently being edited; (d) closing of an active case; (e) an ack containing a cancellation, disagreement, caveat, or request for clarification.
Write summary in 1–3 clean domain-language lines (empty for silent, never mentioning raw ${tool("case")} syntax). Return STRICTLY JSON: {"posture":"silent"|"follow_up"|"steer","summary":"..."}`,
    steerPrefix: () => "[Secretary · urgent]",
    followUpPrefix: () => "[Secretary · note]",
    fallbackHumanSteer: (room, who, text4) => `[Secretary · urgent] Message in ${room ? `case #${room}` : "channel"} from ${who}: ${text4}`
  }
};

// js/delivery/oracle-surface.ts
var RAW_MODE_TRIPLE_RE = /\s*[([](?:(?:kalpita|anumita|pratyakshita|pramanita|badhita)\s*[·/]\s*)?(?:vartamana|anagata|atita|vikalpa|nashta)\s*[·/]\s*(?:chanda|ic+h*a|adhimoksha|upeksha|virodha|visarjana)[)\]]/gi;
var RAW_ROLE_TAG_RE = /\s*[([](?:adhikarin|svatantra|pratibimba|agantuka)[)\]]/gi;
var PAREN_REFS_RE = /\s*\(\s*(?:(?:node|nodes|case|cases)\s+)?(?:(?:#|№)\s*\d+(?:\s*,?\s*v\d+)?[\s,;·/&-]*(?:and\s+)?)+(?:r\d+)?\s*\)/gi;
var INLINE_REF_TOKEN_RE = /(?<=^|[\s(["':,;—–-])(?:#\d+(?:\s+v\d+)?|№\s*\d+|\br\d+\b)/g;
function stripSurfaceRefs(text4) {
  return text4.replace(PAREN_REFS_RE, "").replace(/\b(nodes?)\s+#\d+(?:\s+v\d+)?/gi, "$1").replace(/\b(cases?)\s+(?:№|#)\s*\d+/gi, "$1").replace(INLINE_REF_TOKEN_RE, "").replace(/[ \t]{2,}/g, " ").replace(/\s+([,.;:!?])/g, "$1").replace(/\(\s*\)/g, "").trim();
}
function sanitizeMediatorProse(text4, showRefs = true) {
  const cleaned = text4.replace(RAW_MODE_TRIPLE_RE, "").replace(RAW_ROLE_TAG_RE, "").trim();
  return showRefs ? cleaned : stripSurfaceRefs(cleaned);
}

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
   * (skills/verstak/references/align-hooks.md). The product name elsewhere in a command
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
        "- Find what the decision touches and read each node with its neighbourhood; edit bodies, arrows and modes by the decision, creating nodes where needed — before any write `methods/writing.md`, the version from a fresh read; the rules of a transition `methods/weaving.md`. Stay in the assigned area; a new premise, a choice or a need to step outside goes back as a question.",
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
        "For a launch errand, check the wave of affected neighbors and relays and close the weave via `verstak_oracle`. Owner-will acts, fork choices, decisions, and acceptance remain with the caller. Do not edit code or git or spawn subagents."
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
        "- The bounds are the brief's: the story's nodes and their joints with the neighbourhood. You perform no act of will for the owner and change nothing of others' without firm knowledge; a question of substance goes back as a question in the return and a `say` `to` the caller in the case, not a decision.",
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
        "- Check the diff's behavioural claims (code, text, PR body, node modes) against their carriers — the focus holon's own `slice:reality` kriyas (`transitive=false`) and `REALITY.md` where the repository keeps one: a \"works\" claim closed off its carrier is a finding; a class with no carrier is a finding against the carriers.",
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
        "- Carriers are the focus holon's own `slice:reality` kriyas (`transitive=false`, a bounded class in `attrs.ceiling`) and `REALITY.md` at the repo root where it is kept: read each claim class's carrier first. No carrier in the brief → take it from there; brief disagrees with it → follow the carrier and say so.",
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
var VERSION = "4.16.0";
var BUILD_MARK = "verstak-build";

// js/delivery/words/asks.ts
var ASK = {
  en: {
    ask: (author, to, toPlace, key, done2, form, advice) => `${author} asks the role ${to}${toPlace} [${key}]: “${done2}”${form}${advice}`,
    place: (place) => `(seat ${place})`,
    yesNo: () => "answer: yes or no (yes | no)",
    free: () => "answer in your own words",
    choice: (options) => `options: ${options}`,
    advice: (option, why) => `recommended: ${option}${why}`,
    answer: (author, refersTo, reply) => `${author} answers [${refersTo}]: ${reply}`,
    ack: (refersTo, reply, author) => `answer [${refersTo}] accepted${reply} · ${author}`,
    withdrawn: (withdraws, key, done2, verdict2, author) => `question [${withdraws}] withdrawn: [${key}] [${done2}] = ${verdict2} · ${author}`,
    inviteOwnerless: (who, standing) => `the platform calls the role ${who} to the case: the seat ${standing} is gone, its lines are nobody's`,
    inviteAnswerWaiting: (who, standing) => `the platform calls the role ${who} to the case: an answer awaits acceptance, the asking seat ${standing} has left`
  }
};

// js/delivery/words/bridge-client.ts
var BRIDGE_CLIENT = {
  en: {
    failedToStart: (message) => `the bridge failed to start: ${message}`,
    exited: (code, signal, why) => `the bridge exited (code=${code}, signal=${signal})${why}`,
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

// js/delivery/words/frame-text.ts
function openCard(c) {
  const role2 = c.karta === null ? null : `role ${c.karta}`;
  const who = c.standing && role2 ? `${c.standing} (${role2})` : c.standing ?? role2 ?? "unknown";
  return `  case ${c.room} [${c.entry}], key ${c.key}: asked by ${who}, since ${c.askedAt}`;
}
function personCard(f, head) {
  const role2 = f.karta === null ? "" : ` (role #${f.karta})`;
  const who = `addressee — a person${role2}`;
  const d = f.person?.delivery ?? null;
  const lastAct = f.lastAct ? [`last move: ${f.lastAct}`] : [];
  if (!d) return [head, who, ...lastAct, "delivery: unknown"].join("; ");
  const fronts = d.fronts.map(
    (x) => `${x.front ?? "unnamed"}: ${x.taken ? "took it" : "did not take it"}`
  );
  if (!d.fronts.length && !d.malformed) fronts.push("taken by no front");
  if (d.malformed) fronts.push(`malformed fronts: ${d.malformed}`);
  const read3 = !d.read || d.read === "unknown" ? "unknown" : d.read;
  return [head, who, ...lastAct, ...fronts, `read: ${read3}`].join("; ");
}
function clockNotice(kind2, f) {
  const unknown = "unknown";
  const flag = (v) => v === null ? unknown : v ? "yes" : "no";
  const card2 = kind2 === "card_unanswered";
  const ref = `case #${f.room ?? unknown} (id: ${f.roomId ?? unknown}, graph: ${f.realm ?? unknown}) [${f.entry ?? unknown}], key: ${f.key ?? unknown}`;
  const head = `${card2 ? "card unanswered" : "line due"}: ${ref}`;
  if (card2 && f.person) return personCard(f, head);
  const who = `${card2 ? "addressee" : "holder"}: ${f.standing ?? unknown} (id: ${f.standingId ?? unknown}, role: ${f.karta ?? unknown})`;
  const facts = card2 ? [
    f.listening === null ? "" : `listening: ${flag(f.listening)}`,
    f.lastAct === null ? "" : `last move: ${f.lastAct}`,
    f.roleCalled === null ? "" : `role called: ${flag(f.roleCalled)}`
  ] : [`due: ${f.due ?? unknown}`, `passed to the assigner: ${flag(f.escalated)}`];
  return [head, who, ...facts.filter(Boolean)].join("; ");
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
    count: (head, n2, mine) => `${head}: ${n2} records, yours ${mine}`,
    supersededLines: (gone) => `, ${gone} superseded lines of a key`,
    askAnswered: (n2, by) => `; your question [${n2}] is closed: answered by ${by}`,
    askMoved: (n2, to) => `; your question [${n2}] is re-asked of ${to}`,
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
var CASE_LINE = {
  en: {
    platform: () => "platform",
    quote: (s) => `“${s}”`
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
    unsupported: (n2) => `The folder carries an old cover (contract ${n2}); old hooks have not been removed. The folder's binding is ${COVER.bindingFile}: \`prepare --ensure\` carries the old block over and takes the old local hooks off`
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
    parked: (reason) => `the bridge left the seat (${reason}) — socket closed, seat intact; to return use the watchdog or ${tool("stand")}`,
    evicted: (code) => `DOER: close ${code} — the seat was taken, another holder listens; the bridge sends no writes into this graph until you stand on your own seat (they would go under its signature); to listen here, ${tool("stand")} without name stands beside on name.N; to retake the seat (take=true): ${TAKE.en.rule()}`,
    evictedBeside: (code, name, base) => `DOER: close ${code} — the seat ${name} was taken, another holder listens; standing beside as ${base}.N with hearing, not taking or signing with it; the outcome follows, ${tool("stand")} with the same call tells the seat and the watchdog command; evicting that session (take=true): ${TAKE.en.rule()}`,
    besideDone: (name, said) => `Verstak: the seat ${name} was taken (4000) — the bridge stood beside on its own seat with hearing. ${said}`,
    besideFailed: (name, base, said) => `Verstak: the seat ${name} was taken (4000) and the bridge could not stand beside — no hearing: ${said} The move — ${tool("stand")} with name=${base} without take: it stands beside as ${base}.N with hearing.`,
    evictedRefusal: (name, base) => `Refused (bridge): the seat ${name} was taken (4000) and the bridge has not stood beside yet — the write would go under the holder's signature; not sent. ${tool("stand")} with name=${base} without take stands beside as ${base}.N with hearing; then repeat the call.`,
    besideOther: (place, ok, said) => ok ? `The seat of another graph ${place} was on the taken channel — it stands again on the new one. ${said}` : `The seat ${place} of another graph was on the taken channel and did not stand again — no hearing there: ${said} ${tool("stand")} in that graph with the same name.`,
    takenBySession: () => "a new bridge of this same session took the seat — this instance lets the socket go, the hearing is the new one's",
    dead: (advice) => `DOER: ${advice}`,
    alive: (version) => `DOER: the socket keeps being cut while the service answers (${version}) — holding the seat, reopening less often; if it fails, ask about the token`
  }
};

// js/delivery/words/launch.ts
var LAUNCH = {
  en: {
    notSeated: (why, no, join25) => `Verstak: launch line — not seated: ${why}. A subagent stands only as a satellite of its launcher's seat: if the launcher holds one, repeat ${tool("stand")} and enter case #${no}: ${join25}; if not, the launcher takes a seat and relaunches you; until then work without the graph, the result as a word to the launcher.`,
    ownSeat: () => "in a seat of its own",
    notEntered: (place, no, why) => `Verstak: seated ${place}; did not enter case #${no} — ${why}. The seat stays.`,
    entered: (place, no) => `Verstak: seated ${place}, entered case #${no} — a take card to you → answer it, no restatement beside it; another assignment entry in the case → say \`to\` the assigner, in_reply_to it; none → your partial line under your key.`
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

// js/delivery/words/mindslice.ts
var MARK = "Verstak · the human's own:";
var LOOK = `${tool("look")}(realm="mind", node_id="#N")`;
var NEXT = (offset) => `${tool("search")}(realm="mind", q="", attrs_filter="slice:agents,ways", offset=${offset})`;
var MIND_SLICE = {
  en: {
    mark: () => MARK,
    head: (n2) => `${MARK} their rules for working with agents (mind, slice agents,ways; ${n2}). Keep them below the project's rules. Personal: cite a rule in a case only when it describes that case; it never goes into a brief, the project's graph or commits.`,
    foot: (cut, offset) => `A rule's body — ${LOOK}.` + (cut ? ` This is the first page; the rest — ${NEXT(offset)}.` : ""),
    empty: () => `${MARK} mind holds no rules of the slice agents,ways.`,
    absent: () => `${MARK} personal memory is not ready (no own mind graph or no card of the human) — no rules given.`,
    unknown: () => `${MARK} no own mind graph confirmed (${tool("me")} readiness) — the rules slice was not read; the work goes on without it.`,
    unread: (why) => `${MARK} the rules slice of mind was not read (${why}) — the work goes on without it.`,
    repeated: () => `${MARK} their rules for working with agents were given above in this session (the same hold of the seat). After a context compaction — ${tool("stand")}(realm=<your graph>, context_restored=true): its answer gives them again.`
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
    description: () => `[bridge] Unified semantic gateway to graph knowledge (${tool("oracle")}) via a three-part inquiry (what — subject, why — purpose for your current step, provenance — how it is known or witnessed): orient, recall decisions and grounds, inspect impact, select or record reality-verification rules, design, and record knowledge in the living language of the user's domain. Take a seat via ${tool("stand")} before the first write.`,
    what: () => "Subject (what): the phenomenon, domain area, decision, open question, verification rule, or change under consideration.",
    why: () => "Purpose (why): what decision, action, check, or update your current step needs this for.",
    provenance: () => "Provenance (how known / by what authority): executed carrier check & output, inspected file or #N node, working hypothesis, human decision (in session, channel, case №N forward, or standing rule #N), or 'not yet checked — looking up recorded grounds'.",
    realm: () => `Graph address (the full address from ${tool("realm")}(action="list"), rN, or mind); resolved from .${PRODUCT}.yaml or held seat when omitted.`,
    showRefs: () => "Whether to show #N node numbers and №N case numbers in prose (defaults to false for mind, true for project graphs and Companion; structured nodes and cases are always returned in _meta).",
    outsideCapability: (name, caps, shown) => `Refused (bridge): tool ${name} is hidden under this session's profile (${caps}). Available: ${shown}.${shown.includes(tool("oracle")) ? ` Use ${tool("oracle")} for graph knowledge.` : caps.split(",").includes("graph") ? " Use direct graph tools for graph knowledge." : ""}${shown.includes(tool("collab")) ? ` Use ${tool("collab")} for cases and messages.` : ""}`,
    startWord: (graph, holon, role2) => `You are the primary session in narrow mediator mode: raw graph tools are hidden; use ${tool("oracle")} (what / why / provenance) in the natural language of the user's domain. Binding (.${PRODUCT}.yaml): graph ${graph}${holon ? `, area #${holon}` : ""}${role2 ? `, role #${role2}` : ""}. Orient via ${tool("oracle")} first, and take your role seat via ${tool("stand")} before the first write.`,
    oracleStart: (a) => a.hasGraph && a.hasSecretary && !a.hasOracle ? `Work directly with graph ${a.graph}; use ${tool("collab")} and the ${PRODUCT} method \`collab\` (\`methods/collab.md\`) for cases and messages.` : `You are the primary session (not a subagent) in narrow mediator mode: low-level graph${a.hasSecretary ? " and case ledger" : ""} tools are hidden. Use ${tool("oracle")} (what / why / provenance) for graph and personal memory knowledge${a.hasSecretary ? ` and ${tool("collab")} for inbox digests, progress reports, and cards (it also filters live channel noise and steers proactively when urgent)` : ""}. Load the \`${PRODUCT}\` skill and follow only the slim main-agent methods (\`oracle\`, \`work\`${a.hasSecretary ? ", `collab`" : ""}: \`methods/oracle.md\`, \`methods/work.md\`${a.hasSecretary ? ", `methods/collab.md`" : ""}); do not read raw ontological methods or \`references/door-cases.md\`. Binding (.${PRODUCT}.yaml): graph ${a.graph}${a.holon ? `, area #${a.holon}` : ""}${a.role ? `, role #${a.role}` : ""}. Speak in the natural language of the user's domain without internal wire jargon. Three core duties: (1) call ${tool("oracle")} on entry, before asking the human anything potentially recorded, at every decision/rejection/risk/reality-rule moment, and at stage-end reconciliation (take your role seat via ${tool("stand")} before the first write)${a.hasSecretary ? ` and check active work via ${tool("collab")}` : ""}; (2) reality safety net — ${tool("oracle")} selects reality-verification rules, while you (or a cold verifier subagent) execute falsifiers on canonical carriers and pass observed execution + ceiling in provenance; (3) delegate cross-cutting design and heavy code-to-graph reconciliation to the local oracle-architect subagent on a strong model.`,
    oracleCompact: (a) => {
      const r = a.role ? `#${String(a.role).replace(/^#/, "")}` : void 0;
      const restand = a.graph && r && a.seatName ? `${tool("stand")}(realm="${a.graph}", context_restored=true), then ${tool("stand")}(realm="${a.graph}", karta="${r}", name="${a.seatName}") without take (the seat stays and its answer refreshes the human's rules)` : `${tool("stand")}(realm="${a.graph || "<your graph>"}", context_restored=true) (lifts the local write gate; follow with a regular ${tool("stand")} on your seat without take to refresh the human's rules)`;
      return `Verstak (narrow mode): context was compacted.${a.graph ? ` Graph ${a.graph}${r ? `, role ${r}` : ""}${a.seatName ? `, seat ${a.seatName}` : ""}.` : ""} Load the \`${PRODUCT}\` skill and read the slim methods \`oracle\` and \`work\`${a.hasSecretary ? " (and `collab`)" : ""}, call ${restand}, and re-verify load-bearing grounds from the summary via ${tool("oracle")}${a.hasSecretary ? ` and active cases via ${tool("collab")}` : ""} (a summary is a pointer, not a graph record).`;
    },
    noRealm: () => `Refused (${tool("oracle")}): graph is not named by realm, .${PRODUCT}.yaml, or held seat.`,
    emptyWhy: () => "Provide the purpose of this request: why must not be empty.",
    noApi: (why) => `Refused (${tool("oracle")}): model service unavailable (${why}).`,
    guardEpistemic: (asked, ceiling, provenance) => `ORACLE GUARD: epistemic_mode "${asked}" exceeds ceiling "${ceiling}" for provenance="${provenance}". Retry with epistemic_mode="${ceiling}".`,
    guardOwnerAct: (what) => `ORACLE GUARD: owner volitive act (${what}) requires verifiable human authority in provenance (session/channel word, case №N record, or standing rule/goal #N). Use "chanda" (or "virodha" for active risk) instead.`,
    guardTimeless: (found) => `ORACLE GUARD: name, body, and attrs must be timeless and free of git mechanics or tracker loanwords (found: ${found}). Move provenance into reasoning.`,
    guardReadOnly: (name, branch) => `ORACLE GUARD: write tool ${name} is forbidden in read-only branch "${branch}".`,
    guardHiddenSkill: () => `Refused (narrow mode): raw ontological and case-ledger methods are hidden from the main session — load the \`${PRODUCT}\` door and read only the slim main-agent methods (\`methods/oracle.md\`, \`methods/collab.md\`, \`methods/work.md\`), and use ${tool("oracle")} / ${tool("collab")} instead.`,
    refuseMediatorCycle: (chain) => `MEDIATOR CIRCUIT BREAKER: cross-mediator recursion stopped (${chain}) — re-entering a visited mediator or exceeding one cross-mediator hop is forbidden.`,
    completenessNote: (showRefs = true) => showRefs ? `[Completeness note: some inspected nodes have additional connections beyond the first page — pass a specific #N directly if an exhaustive dependency check is needed.]` : `[Completeness note: some inspected records have additional connections beyond the first page — ask about a specific topic if deeper traversal is needed.]`
  }
};

// js/delivery/words/pi.ts
var PI = {
  en: {
    broken: (list) => `Verstak: did not come up — ${list}`,
    channelPart: (message) => `channel: ${message}`,
    lifecyclePart: (message) => `lifecycle: ${message}`,
    toolsPart: (message) => `tools: ${message}`,
    needLogin: (message) => `Verstak: sign-in needed — ${message}`,
    notUp: (name) => `${name}: the bridge is not up in this session`,
    calling: (name) => `Verstak: ${name}…`,
    stillWaiting: (name, seconds) => `Verstak: ${name} — still waiting, ${seconds} s`,
    serverChanged: (n2) => `Verstak: the server changed its tools — ${n2} registered in the session.`,
    server: () => "server",
    raised: (server, version, n2) => `Verstak: the bridge is up (${server} ${version}), tools in the session: ${n2}.`,
    raisedSignedIn: (server, version, n2) => `Verstak: the bridge is up (${server} ${version}), tools in the session: ${n2} — sign-in done.`,
    launchNoBridge: (no) => `Verstak: launch line — the bridge is not up, did not enter case #${no}.`,
    stillRaising: () => `Verstak: the bridge is still coming up — the ${TOOL_PREFIX}* tools appear as soon as it answers.`,
    versionUnreadable: () => "Verstak: the delivery carries a bridge, but its version is unreadable — leaving the home copy alone.",
    homeNewer: (home, packaged) => `Verstak: the home bridge is ${home}, the delivery's is ${packaged} — the home one is newer, leaving it alone.`,
    noVersion: () => "version unreadable",
    replacedSame: (version) => `Verstak: the home bridge was replaced with the one the delivery brought — same version (${version}), different bytes. The grant is untouched.`,
    updated: (was, version) => `Verstak: the home bridge was updated ${was} → ${version}. The grant is untouched, it lies beside it in separate files.`,
    replaceFailed: (was, version, message) => `Verstak: the home bridge is ${was}, the delivery's is ${version}, replacing it failed (${message}). Working with what there is.`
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
    dead: (code) => String(code) === "4002" ? `Verstak: channel closed with code 4002 — the seat went out after idling. Return it: ${tool("stand")} with the same name.` : `Verstak: channel closed with code ${code} — the token is dead. Call ${tool("channel")}(action="connect"), then register with the same name; no restart needed.`,
    stopped: (text4) => `Verstak: ${text4}`,
    stoppedTurn: (stopped) => `${stopped}. This holds while the seat is off; stand again only on the user's word, by an explicit ${tool("stand")} call.`,
    stoppedAny: () => "Verstak: the seat was taken off — you are stopped: end the work, do not take the seat",
    evicted: (code) => `Verstak: the channel was closed with code ${code} — the seat was taken, another holder listens. The bridge stands beside on its own seat name.N with hearing, not taking the other; the outcome follows, ${tool("stand")} with the same call tells the seat and the watchdog command. Evicting that session (take=true): ${TAKE.en.rule()}.`,
    alive: (version) => `Verstak: the socket keeps dropping though the service answers (${version}) — seat held, reopening less often; if it fails, ask about the token.`,
    note: (text4) => `Verstak: ${text4}`
  }
};

// js/delivery/words/ritualstart.ts
var RITUAL_START = {
  en: {
    start: ({ graph, holon, role: role2 }) => `Load the verstak skill (/verstak) and run its Start section before anything else. Binding (.verstak.yaml): graph ${graph}${holon ? `, holon #${holon}` : ""}${role2 ? `, role #${role2}` : ""}.`,
    guard: (graph, section = "Persistence") => `BLOCKED: local agent memory is forbidden entirely, not by category (AGENTS.md${section ? `, ${section}` : ""}). Route the fact: repo conventions / code facts → AGENTS.md; project state, this repo's servers and dated duties → the project graph ${graph}; a user-scoped fact no project owns → personal mind through the minding method of the verstak skill. This dir stays frozen: nothing is written here.`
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
var RESUME = {
  en: {
    failed: () => "the return to the seat failed",
    returnedParked: (pending2) => pending2 === null ? "the return to the seat the bridge had left; hello did not come in 4 s" : `the return to the seat the bridge had left (frames waiting — ${pending2})`,
    legacy: (n2) => `there is a seat of an earlier build without a session: ${n2} — to bring it back: ${via}(name="${n2}")`,
    noRecord: (key, cwd) => `there is no own hold record ${key ? `with the key ${key}` : `for the directory ${cwd ?? "?"}`}`,
    rejoin: () => `the seat may have expired and left its cases — after ${via}, join again the cases that wait for you: ${tool("case")}(action="join", room="#N")`,
    foreignDir: (foreign) => `the directory holds records of seats this session never stood on (${foreign}); not taken by directory alone — ${via} takes the seat`,
    neighbourKey: (keys) => `another session stood on the seat ${keys} — a return does not take a neighbour's seat; ${via} will take your own`,
    left: (left) => `released by the holder (leave): ${left} — no return by itself; to bring it back: ${via} with the same name`,
    staleKey: (stale, fresher) => `the seat ${stale} is not returned: the session has a fresher one in this role, ${fresher}; take it: ${via}(name="${fresher}"), or the former: ${via}(name="${stale}")`,
    alreadyHolding: () => "the bridge already holds this seat",
    byRecord: () => "return by record",
    otherSeat: (key, led) => `${key}: the bridge leads another seat ${led}`,
    liveBridge: (key) => `${key}: held by a live bridge`,
    ownNotTaken: (key, why) => `${key}: a former bridge of this session holds it, taking it failed — ${why}`,
    noHello: (key) => `${key}: hello did not come — the record is intact, the watchdog will repeat the return; if you do not wait — ${via}`,
    stale: (key) => `${key}: the record went stale — ${via} will take the seat`,
    registerRefused: (text4) => `register refused — ${text4}`,
    registerWaited: (seconds) => `register waited out the source's rate limit (${seconds} s) and stood`,
    othersInDir: (others) => `the same directory holds records of other seats too: ${others}`,
    notYours: () => `the seat is not yours — ${tool("channel")}(action="leave") will release it, the channel stays intact`,
    nothingToReturn: (skipped) => `nothing to return — ${skipped}`,
    noKeyNoCwd: () => "neither key nor cwd was passed",
    noSeatNoKeyNoCwd: () => "no seat, and neither key nor cwd was passed",
    leftByWord: (key) => `the seat ${key} was released by the holder's word (leave) — the watchdog does not raise it; to bring it back: ${via} with the same name`,
    watchdogReason: () => "the hearing watchdog",
    boardUnread: (text4) => `the board could not be read — ${text4}`,
    noSeatOnBoard: () => "the own seat is not on the board",
    listening: () => "listening",
    gaveUp: (key, limit) => `Verstak: after ${limit} socket reopenings the board still reads the seat ${key} as not listening — I stop reopening; check the board and the server. To restore hearing — ${via} with the same name (stands beside, leaves another session's seat alone); take=true: ${TAKE.en.rule()}.`,
    deafBoard: () => "the board does not read it as listening",
    reopened: (pending2) => pending2 === null ? "the socket is reopened, hello did not come in 4 s" : `the socket is reopened: frames waiting — ${pending2}`,
    busyRestored: (kept4) => `; busy line restored: ${kept4}`,
    busyNotRestored: (body) => `; busy line not restored: ${body}`,
    busyForeign: () => "; the former busy line is not restored — say your own",
    fromDisk: (pending2, busy) => `the seat returned from disk after the bridge restarted — the socket reopened at the same address (frames waiting — ${pending2})${busy}`,
    seatless: () => "an ACP run without a bb thread has made no turn yet — no seat is returned until its first turn"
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
    closed: (reason) => `case closed: ${reason}`,
    objection: (author, reason) => `${author} objects to closing: ${reason}`,
    lateObjection: (author) => `${author} objected after the close`,
    progress: (key, done2, verdict2, note2, author) => `[${key}] [${done2}] = ${verdict2}${note2} · ${author}`,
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
    unknown: (kind2) => `kind ${kind2} is unknown to the bridge`,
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
    refused: (text4) => `seating failed: ${text4}`,
    ownOther: (place, karta, realm) => `Verstak: the session holds seat ${place} — role #${karta} in ${realm}; its role or graph differs from the cover. To change seats: ${tool("stand")} with take, or revoke the held seat.`,
    /** The session holds a seat whose graph could not be compared with the cover's. */
    heldUncompared: (place, karta, held, cover) => `Verstak: the session holds seat ${place} — role #${karta}, ${held}; not compared with the cover's ${cover}. To change seats: ${tool("stand")} with take, or revoke the held seat.`,
    unknownRealm: () => "graph unknown (hold record unavailable)",
    uncompared: (cover, held) => `graph not compared: ${cover} in the cover, ${held} on the seat`,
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

// js/delivery/words/stalebatch.ts
var STALE = {
  en: {
    head: (count, shown, legacy = false) => `Stale frames: ${count}` + (count > shown ? `, the first ${shown} here, ${count - shown} left out` : "") + (legacy ? ` — taken while the seat was not listening, or the service repeating after a session rebuild; those addressed to the seat as text, the rest by count; in full — by the case lines below, the rest — ${FRAME_TEXT.en.myCases()}.` : ".")
  }
};

// js/delivery/words/standards.ts
var MARK2 = "Verstak · graph standards:";
var STANDARDS_SLICE = {
  en: {
    mark: () => MARK2,
    head: (realm, holon, n2) => `${MARK2} shared coding and engineering standards (${realm}, holon #${holon}; ${n2}). Keep them below the repository's own explicit rules and linters, and above personal preferences from mind.`,
    foot: (realm, holon, cut, offset) => `A standard's body — ${tool("look")}(realm="${realm}", node_id="#N").` + (cut ? ` This is the first page; the rest — ${tool("search")}(realm="${realm}", q="", context_holon="#${holon}", offset=${offset}).` : "")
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
    serverRejected: (code, message) => `[verstak-bridge] the server refused the busy line: ${code || "no code"}${message ? ` — ${message}` : ""}; the line was not laid`,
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
    logged: (session, text4) => `the turn's end word of session ${session} — to the log, the plugin opens no turn: ${text4}`
  }
};

// js/delivery/words/unnamed.ts
var UNNAMED = {
  en: {
    refused: (action) => `Refused (bridge): ${action} without a seat name — the bridge does not take a role seat with an empty name (its address would coincide with the user's seat, and nothing could take it off); the call was not sent. Name the seat explicitly: name (lower-case Latin letters, digits, ".", "_", "-"). The user's own unnamed seat is karta="me" with VERSTAK_BRIDGE_OWNER_ROLE=1 in the bridge's environment, set by the user.`
  }
};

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
var runIn = (scope, fn) => als.run(scope, fn);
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
var sessionParentPid = () => {
  const o = currentScope().origin;
  return o ? o.ppid ?? 0 : process.ppid;
};
var sessionCwd = () => currentScope().origin?.cwd ?? process.cwd();

// js/shared/standings.ts
import { createHash as createHash2 } from "node:crypto";
import { homedir as homedir2 } from "node:os";
import { join as join3, resolve as resolve2 } from "node:path";

// js/shared/seam-path.ts
import { createHash, randomBytes } from "node:crypto";
import { linkSync, mkdirSync, readFileSync as readFileSync2, unlinkSync, writeFileSync } from "node:fs";
import { join as join2, resolve } from "node:path";
var shortSocketDir = () => join2(
  "/tmp",
  `${RUNTIME_PREFIX}-${typeof process.getuid === "function" ? process.getuid() : "u"}`
);
var seamKey = (authDir) => createHash("sha256").update(resolve(authDir)).digest("hex").slice(0, 16);
var seamRunDir = (authDir) => join2(resolve(authDir), "run");
var SUN_PATH_MAX = 103;
function pipeNonce(authDir, create = true) {
  const run = seamRunDir(authDir);
  const file2 = join2(run, "pipe");
  if (!create) return readFileSync2(file2, "utf8").trim();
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
    const word2 = readFileSync2(file2, "utf8").trim();
    if (word2) return word2;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
  }
  throw new Error(`${file2} stays empty — the pipe name is unknown`);
}
function seamSocketPath(authDir, create = true) {
  const key = seamKey(authDir);
  if (process.platform === "win32")
    return `\\\\.\\pipe\\${RUNTIME_PREFIX}-daemon-${key}-${pipeNonce(authDir, create)}`;
  const inRun = join2(seamRunDir(authDir), "daemon.sock");
  if (Buffer.byteLength(inRun) <= SUN_PATH_MAX) return inRun;
  return join2(shortSocketDir(), `daemon-${key}.sock`);
}

// js/shared/standings.ts
var defaultAuthDir = () => join3(homedir2(), HOME_DIR);
var authDirFromEnv = () => envOf(envName("BRIDGE_AUTH_DIR"))?.trim() || defaultAuthDir();
var standingsDirOf = (authDir) => join3(authDir, "standings");
var hashOf = (key) => createHash2("sha256").update(key).digest("hex").slice(0, 16);
function socketPathOf(authDir, key) {
  if (process.platform === "win32") return `\\\\.\\pipe\\${RUNTIME_PREFIX}-${hashOf(key)}`;
  const near = join3(standingsDirOf(authDir), `${hashOf(key)}.sock`);
  if (Buffer.byteLength(near) <= SOCKET_PATH_MAX) return near;
  return join3(shortSocketDir(), `${hashOf(resolve2(authDir) + "\0" + key)}.sock`);
}
var SOCKET_PATH_MAX = 103;
var HOLD_RECORD_MAX_AGE_MS = 6 * 60 * 60 * 1e3;
var holdFilePathOf = (authDir, key) => join3(standingsDirOf(authDir), `${hashOf(key)}.hold`);
var baseFilePathOf = (authDir, key) => join3(standingsDirOf(authDir), `${hashOf(key)}.base`);
var takingFilePathOf = (authDir, key) => join3(standingsDirOf(authDir), `${hashOf(key)}.taking`);
var spoolFilePathOf = (authDir, key) => join3(standingsDirOf(authDir), `${hashOf(key)}.spool`);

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
    const text4 = readFileSync3(join4(authDirFromEnv(), "server"), "utf8").trim();
    if (text4) return langOfServer(text4);
  } catch {
  }
  return DEFAULT_LANG;
}
var S = scoped(() => ({ current: null }));
var lang = () => S.current ??= resolve3();
var words = (dict) => dict[lang()];
var wordsIn = (dict, l) => dict[l ?? lang()];

// js/extension/channel.ts
import { randomUUID } from "node:crypto";

// js/shared/version.ts
import { createHash as createHash3 } from "node:crypto";
import { readFileSync as readFileSync4 } from "node:fs";
import { fileURLToPath } from "node:url";
var releaseBuildIn = (text4) => text4.includes(`"${[BUILD_MARK, "release"].join(":")}"`);
var devBuildIn = (text4) => text4.includes(`"${[BUILD_MARK, "dev"].join(":")}"`);
function buildOf(selfUrl) {
  try {
    const src = readFileSync4(fileURLToPath(selfUrl));
    return `v${VERSION}+${createHash3("sha256").update(src).digest("hex").slice(0, 8)}`;
  } catch {
    return `v${VERSION}`;
  }
}
var MARK_LITERAL = /"([^"\s]+-build):(?:dev|release)"/g;
function versionIn(text4) {
  for (const [, name] of text4.matchAll(MARK_LITERAL)) if (name !== BUILD_MARK) return null;
  const m = /^(?:const|let|var)\s+VERSION\s*=\s*"([^"]+)"/m.exec(text4);
  return m ? m[1] : null;
}

// js/shared/http.ts
var USER_AGENT = `${BRIDGE_NAME}/${VERSION}`;
function namedFetch(input, init = {}) {
  const headers2 = new Headers(init.headers);
  headers2.set("user-agent", USER_AGENT);
  return fetch(input, { ...init, headers: headers2 });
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

// js/shared/api/channel.ts
function secretOf(url) {
  try {
    const m = /\/channel\/(?:ws|status)\/([^/?#]+)$/.exec(new URL(url).pathname);
    return m ? decodeURIComponent(m[1]) : null;
  } catch {
    return null;
  }
}
var muxUrlOf = (socketUrl) => `${areaRoot(apiBase(socketUrl), "places").replace(/^http/, "ws")}/channel/mux`;

// js/shared/channel.ts
var SILENT_FLOOR_MS = Number(process.env[envName("CHANNEL_SILENT_FLOOR_MS")]) || 6e4;
var EVICTED_CODE = 4e3;
var FLAP_PAUSES_MS = (process.env[envName("CHANNEL_FLAP_MS")] || "5000,10000,20000,40000,60000").split(",").map(Number).filter((n2) => Number.isFinite(n2) && n2 > 0);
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
    const key = graphInboxKey(frame);
    if (key === null) continue;
    const group = groups.get(key) ?? [];
    group.push(frame);
    groups.set(key, group);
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

// js/shared/seen.ts
import { appendFileSync, readFileSync as readFileSync5, renameSync, writeFileSync as writeFileSync2 } from "node:fs";

// js/shared/room-fields.ts
var obj = (v) => v && typeof v === "object" && !Array.isArray(v) ? v : {};
var str = (v) => typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : "";
var after = (key, prefix) => key.startsWith(prefix) ? key.slice(prefix.length) : key;
var need = (v) => str(v) || "?";
var opt = (sep4, v) => {
  const x = str(v);
  return x ? sep4 + x : "";
};
var pick = (dict, key) => Object.hasOwn(dict, key) ? dict[key] : void 0;
var mineOf = (frame) => [str(frame.to_standing_id), str(frame.to_standing)].filter(Boolean);
function myRole(frame, fields) {
  const ka = obj(fields.karta);
  const seq = str(ka.seq);
  if (!seq || seq !== str(frame.karta_seq)) return false;
  const theirs = str(ka.realm);
  const mine = str(frame.realm) || str(obj(frame.room).realm);
  return !theirs || !mine || theirs === mine;
}
function inviteMine(frame) {
  const fields = obj(obj(frame.line).fields);
  const target = after(str(obj(frame.line).key), "invite:");
  if (target && mineOf(frame).includes(target)) return true;
  const seat = Object.keys(obj(fields.standing)).length > 0 || !!str(fields.standing);
  const roleId = str(obj(fields.karta).id) || (seat ? "" : target);
  return (!target || target === roleId) && myRole(frame, fields);
}
function seatIs(frame, ...named2) {
  const myId = str(frame.to_standing_id);
  const myAddr = str(frame.to_standing);
  if (!myId && !myAddr) return null;
  const id = named2.map((v) => str(obj(v).id)).find(Boolean);
  if (id && myId) return id === myId;
  const addr = named2.map((v) => addresseeOf(v)?.addr.filter((a) => a !== str(obj(v).id))[0]).find(Boolean);
  if (addr) return addr === myAddr;
  return id ? false : null;
}
function addresseeOf(v) {
  if (typeof v === "string") return v ? { addr: [v], label: v } : null;
  const o = obj(v);
  const handle = str(o.handle).replace(/^@/, "");
  const standing = str(o.standing) || (handle ? `@${handle}${str(o.name) ? `:${str(o.name)}` : ""}` : str(o.name));
  const id = str(o.id);
  const label = standing || str(o.name) || id;
  const addr = [standing, id].filter(Boolean);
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
  const W4 = words(ASK);
  const form = str(fields.form);
  if (form === "yes_no") return W4.yesNo();
  if (form === "free") return W4.free();
  if (form !== "choice" || !Array.isArray(fields.options)) return "";
  const options = fields.options.map((o) => {
    const x = obj(o);
    const ctx = str(x.context);
    return `${str(x.id)} ${quote(str(x.label))}${ctx ? ` (${ctx})` : ""}`;
  }).join(", ");
  return W4.choice(need(options));
}
function askValues(kind2, line, fields) {
  if (kind2 !== "ask")
    return { reply: [str(fields.choice), quote(str(line.done))].filter(Boolean).join("; ") };
  const W4 = words(ASK);
  const to = toOf(fields);
  const k = obj(to.karta);
  const seat = addresseeOf(to.standing);
  const place = seat?.addr[0] ?? seat?.label ?? "";
  const rec4 = obj(fields.recommendation);
  return {
    to: str(k.name) || (str(k.seq) ? `#${str(k.seq)}` : ""),
    to_place: place ? W4.place(need(place)) : "",
    form: formOf(fields),
    advice: str(rec4.option) || str(rec4.why) ? W4.advice(need(str(rec4.option) || "—"), opt(" — ", rec4.why)) : ""
  };
}
function askText(kind2, cause, v) {
  const W4 = words(ASK);
  const invite = cause ? pick(INVITE_CAUSES, cause) : void 0;
  if (invite) return W4[invite](need(v.who), need(v.standing));
  if (kind2 === "progress" && str(v.withdraws))
    return W4.withdrawn(
      need(v.withdraws),
      need(v.key),
      need(v.done),
      need(v.verdict),
      need(v.author)
    );
  if (kind2 === "ask")
    return W4.ask(
      need(v.author),
      need(v.to),
      opt(" ", v.to_place),
      need(v.key),
      need(v.done),
      opt("; ", v.form),
      opt("; ", v.advice)
    );
  if (kind2 === "answer") return W4.answer(need(v.author), need(v.refers_to), need(v.reply));
  if (kind2 === "ack") return W4.ack(need(v.refers_to), opt(": ", v.reply), need(v.author));
  return void 0;
}

// js/shared/numbering.ts
var numberingOf = (frame) => frame.numbering === "case" ? "case" : "";
var numberedKey = (frame, key) => key && numberingOf(frame) ? `case:${key}` : key;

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
function signedAuthor(sign, seat, relayed) {
  const W4 = words(ROOM);
  const who = personOf(sign);
  if (!relayed) return W4.onBehalf(seat || "?", who);
  const person = who ? `${who} (${W4.whoHuman("")})` : W4.noHandle();
  return `${person}${W4.forwardedBy(seat || "?")}`;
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
  const standing = str(a.standing);
  if (standing) return standing;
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
function kindText(kind2, v, f, pending2, aborted) {
  const W4 = words(ROOM);
  const n2 = (k) => need(v[k]);
  const lapsed = obj(obj(f.line).author).kind === "platform";
  if (pending2) return W4.saidPending(n2("author"));
  if (aborted) return lapsed ? W4.bodyLapsed(n2("refers_to")) : W4.bodyAborted(n2("refers_to"));
  if (kind2 === "auto")
    return pick(words(ROOM_AUTO), str(v.code))?.(n2("room")) ?? W4.auto(n2("code"), n2("room"));
  const ask2 = askText(kind2, str(v.cause), v);
  if (ask2 !== void 0) return ask2;
  const reasoning = opt("; ", v.reasoning);
  const op = kind2 === "node" ? pick(NODE_OPS, str(v.op)) : void 0;
  if (op) return W4[op](n2("seq"), n2("name"), reasoning);
  switch (kind2) {
    case "said":
      return W4.said(n2("author"));
    case "body":
      return W4.body(n2("refers_to"), n2("author"));
    case "closing":
      return W4.closing(n2("author"), n2("ends_at"), str(v.evidence));
    case "closed":
      return W4.closed(n2("reason"));
    case "objection":
      return W4.objection(n2("author"), n2("reason"));
    case "late_objection":
      return W4.lateObjection(n2("author"));
    case "progress":
      return W4.progress(n2("key"), n2("done"), n2("verdict"), opt(" — ", v.note), n2("author"));
    case "opened":
      return W4.opened(n2("author"));
    case "joined":
      return W4.joined(n2("who"));
    case "left":
      return W4.left(n2("who"), str(v.reason));
    case "invite":
      return W4.invite(n2("author"), n2("who"));
    case "withdraw":
      return W4.withdraw(n2("author"));
    case "retract":
      return W4.retract(n2("author"), n2("refers_to"), v.after_ack === true);
    case "node":
      return W4.node(n2("seq"), n2("name"), n2("realm"), reasoning);
    case "link":
      return W4.link(n2("room"), n2("rel"));
    case "taken":
      return W4.taken(n2("refers_to"));
    case "refused":
      return W4.refused(n2("refers_to"), str(v.reason) || str(f.reason) || "?");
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
  const key = str(line.key);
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
    key,
    done: line.done,
    verdict: pick(words(VERDICT), str(line.verdict))?.() ?? line.verdict,
    note: line.note,
    ends_at: fields.ends_at,
    evidence: Array.isArray(fields.evidence) ? fields.evidence.map(str).join(", ") : "",
    entry_id: line.entry_id ?? f.entry_id,
    refers_to: str(line.refers_to) || str(f.in_reply_to) || str(obj(f.word).entry_id),
    reason: fields.reason,
    target: after(key, "invite:"),
    // Observed live: the invite key carries the id, the invitee's name is in the line fields (standing/karta with name).
    // Joined and left — fields.standing (a timed-out leave is written by the platform, api 0.89.6), else the author;
    // a role call by cause — fields.karta (graph @nks/nks-dev, node #6870).
    who: kind2 === "joined" || kind2 === "left" ? whoOf({ standing: fields.standing }) || byWhom : (cause ? whoOf({ karta: fields.karta }) : whoOf(fields)) || after(key, "invite:"),
    standing: str(fields.gone_standing) || addresseeOf(fields.gone_standing)?.label,
    ...ASK_KINDS.has(kind2) ? askValues(kind2, line, fields) : {},
    room: roomOf(fields.room) || after(key, "link:"),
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
  const W4 = words(ROOM);
  const rule = RULES[kind2];
  const author = str(values.author);
  if (!rule)
    return {
      kind: kind2,
      rule: "batch",
      words: W4.unknown(need(kind2)),
      author,
      phase: null,
      known: false
    };
  const word2 = kind2 === "said" || kind2 === "body";
  const withheld = word2 && f.body_withheld === true;
  const named2 = word2 ? wordSeats(f) : [];
  const to = word2 ? named2.map(addresseeOf).find(Boolean) ?? (withheld ? { addr: ["?"], label: "?" } : null) : null;
  if (to && (withheld || seatIs(f, ...named2) === false)) {
    const counts = kind2 === "said";
    const pair = JSON.stringify([roomOf(f.room), authorName, signKey(sign), to.addr[0]]);
    const id = need(counts ? values.entry_id : values.refers_to);
    const by = need(values.author);
    const addressee = need(to.label);
    const run = (n2) => n2 === 0 ? W4.asideBody(by, addressee, id) : n2 > 1 ? W4.asideRun(by, addressee, W4.messages(n2), id) : W4.aside(by, addressee, id);
    const aside = { pair, counts, run };
    const words3 = run(counts ? 1 : 0);
    return { kind: kind2, rule: "batch", words: words3, author, phase: null, known: true, aside };
  }
  const pending2 = kind2 === "said" && f.body_pending === true && !str(f.body) && !str(line.done);
  const aborted = kind2 === "body" && fields.aborted === true;
  let text4 = kindText(kind2, values, f, pending2, aborted);
  if (kind2 === "closing") {
    const may = Array.isArray(fields.may_object) ? fields.may_object.map((m) => typeof m === "string" ? m : str(obj(m).id)) : [];
    const myId = str(f.to_standing_id);
    const mayI = !!myId && may.includes(myId);
    text4 += "; " + (mayI ? W4.closingMay(need(values.entry_id)) : W4.closingNot());
  }
  const stack = rule === "stack" ? f.stack === "defer" ? "batch" : "interrupt" : rule === "mine" ? inviteMine(f) ? "interrupt" : "batch" : rule === "addressed" ? addressedMine(f) ? "interrupt" : "batch" : rule;
  const phase = pending2 ? "pending" : aborted ? "aborted" : null;
  const bodyInWords = !!str(line.done) && (ASK_KINDS.has(kind2) || kind2 === "progress" || kind2 === "node");
  return {
    kind: kind2,
    rule: phase ? "batch" : stack,
    words: text4,
    author,
    bodyInWords,
    phase,
    known: true
  };
}
var byKind = (frame) => roomKind(frame) !== null;
function deferredDirect(frame) {
  return !!frame && isDirectWord(frame) && (frame.origin ?? classifyOrigin(frame)) !== "human" && typeof frame.body === "string" && /^\[stack:defer\]\r?\n/.test(frame.body);
}
function digestSender(frame) {
  const p = frame.provenance ?? {};
  return JSON.stringify([frame.realm ?? "", p.from_standing ?? "", p.from_karta_seq ?? ""]);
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
function rememberWord(key) {
  addressedWords.add(key);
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
  const seat = rk ? seatOf(frame, rk.kind) : null;
  if (rk?.kind === "body") {
    const word2 = obj(f.word);
    if (f.addressed === false || addressedWords.has(asideKeyOf(frame))) return false;
    if (f.addressed === true || seat === true || seat === null && str(obj(obj(word2.line).fields).kind) === "important" || addressedWords.has(wordKeyOf(frame)))
      return true;
  } else if (
    // A word to me, a reply to my record without an address of its own (#5954, #6574),
    // marked important; a word in flight is remembered, since its body comes as a second
    // phase without these marks.
    seat === true || seat === null && (seatIs(f, f.in_reply_to_from) === true && !namesAddress(f, rk?.kind ?? "") || str(f.said) === "important" || str(fields.kind) === "important")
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

// js/shared/seen.ts
var SEEN_KEEP = 5e3;
var SEEN_SLACK = 1e3;
var graphMarks = /* @__PURE__ */ new WeakMap();
function carryGraphMarks(frame, keys) {
  if (!frame || !isGraphInbox(frame) || !keys?.length) return;
  const all = [.../* @__PURE__ */ new Set([...graphMarks.get(frame) ?? [], ...keys])];
  graphMarks.set(frame, all.slice(-SEEN_KEEP));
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
function deliveryKeys(frame, named2 = false) {
  const id = typeof frame?.id === "string" ? frame.id : "";
  const ev = frame && asText(frame) ? eventKeyOf(frame) : "";
  const mark = ev && frame?.stale === true ? `evs:${ev.slice(3)}` : ev;
  const retired = (frame && !named2 && asText(frame) ? graphMarks.get(frame) ?? [] : []).map(
    (k) => frame?.stale === true && k.startsWith("ev:") ? `evs:${k.slice(3)}` : k
  );
  const rec4 = recordKeyOf(frame);
  return [...new Set([...retired, id, mark && (named2 ? `c${mark}` : mark), rec4].filter(Boolean))];
}
function eventIn(frame, has) {
  if (frame && !asText(frame) && recordIn(frame, has)) return true;
  const ev = frame ? eventKeyOf(frame) : "";
  if (!ev || !frame) return false;
  const n2 = ev.slice(3);
  const stale = frame.stale === true;
  const keys = !asText(frame) ? [ev, `evs:${n2}`] : stale ? [ev, `evs:${n2}`, `cev:${n2}`, `cevs:${n2}`] : [ev, `cev:${n2}`];
  return keys.some(has);
}
var recordIn = (frame, has) => {
  const rec4 = recordKeyOf(frame);
  return !!rec4 && has(rec4);
};
var isTact = (frame) => frame?.provenance?.wake === "look_up";
var isLifeCheck = (frame) => frame?.provenance?.wake === "life_check";
function foldedTacts(all) {
  const tacts = all.filter((f) => isTact(f));
  const last = tacts.reduce((a, f) => a && tactAt([a]) > tactAt([f]) ? a : f, null);
  return new Set(tacts.filter((f) => f !== last));
}
var tactAt = (frames) => (frames ?? []).filter(isTact).map((f) => typeof f.received_at === "string" ? f.received_at : "").reduce((a, b) => b > a ? b : a, "");
var onlyTacts = (frames) => !!frames?.length && frames.every(isTact);
function splitBatch(all, keep3, has) {
  const folded = foldedTacts(all);
  for (const { latest, superseded: superseded2 } of graphFolds(all)) {
    for (const frame of superseded2) {
      folded.add(frame);
      carryGraphMarks(latest, [...deliveryKeys(frame), eventKeyOf(frame)].filter(Boolean));
    }
  }
  let kept4 = all.filter((f) => !folded.has(f) && !eventIn(f, has));
  for (; ; ) {
    const shown = new Set(kept4.slice(0, keep3));
    const marks = /* @__PURE__ */ new Set();
    const local = (k) => marks.has(k) || has(k);
    for (const f of kept4) if (asText(f) && recordKeyOf(f)) marks.add(recordKeyOf(f));
    const counted = /* @__PURE__ */ new Set();
    const texts = kept4.filter((f) => {
      if (!asText(f)) {
        const rec4 = recordKeyOf(f);
        if (rec4 && (counted.has(rec4) || local(rec4))) return false;
        if (rec4) counted.add(rec4);
        return true;
      }
      if (eventIn(f, local)) return false;
      for (const k of deliveryKeys(f, !shown.has(f))) marks.add(k);
      return true;
    });
    const next = texts.filter((f) => asText(f) || !eventIn(f, local));
    if (next.length < kept4.length) {
      kept4 = next;
      continue;
    }
    const on = new Set(next.slice(0, keep3));
    return {
      shown: next.slice(0, keep3),
      kept: next,
      keys: all.flatMap((f) => deliveryKeys(f, !on.has(f)))
    };
  }
}
function seenIds(seenPath) {
  try {
    return new Set(readFileSync5(seenPath, "utf8").split("\n").filter(Boolean));
  } catch {
    return /* @__PURE__ */ new Set();
  }
}
function noteSeenStrict(seenPath, id, seen2) {
  if (seen2.has(id)) return;
  appendFileSync(seenPath, id + "\n");
  seen2.add(id);
  if (seen2.size > SEEN_KEEP + SEEN_SLACK) compact(seenPath, seen2);
}
function compact(seenPath, seen2) {
  const file2 = [...seenIds(seenPath)];
  const inFile = new Set(file2);
  const tail2 = [...[...seen2].filter((x) => !inFile.has(x)), ...file2].slice(-SEEN_KEEP);
  const tmp = `${seenPath}.${process.pid}.tmp`;
  writeFileSync2(tmp, tail2.join("\n") + "\n");
  renameSync(tmp, seenPath);
  seen2.clear();
  for (const x of tail2) seen2.add(x);
}

// js/shared/dev-oracle.ts
import { existsSync as existsSync4, mkdirSync as mkdirSync3, readFileSync as readFileSync9, rmSync, writeFileSync as writeFileSync6 } from "node:fs";
import { homedir as homedir4 } from "node:os";
import { join as join8 } from "node:path";

// js/shared/binding.ts
import { existsSync as existsSync3, readFileSync as readFileSync8, writeFileSync as writeFileSync5 } from "node:fs";
import { homedir as homedir3 } from "node:os";
import { dirname as dirname2, join as join7, relative, resolve as resolve5, sep } from "node:path";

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
function fences(text4) {
  const lines = text4.replace(/^\uFEFF/, "").split(/\r?\n/);
  if (lines[0]?.trim() !== "---") return null;
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  return end < 0 ? null : { lines, end };
}
function frontMatter(text4) {
  const f = fences(text4);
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
function coverBlocks(text4) {
  const blocks = /* @__PURE__ */ new Map();
  const f = fences(text4);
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
function repeatedKeys(text4) {
  const f = fences(text4);
  const [seen2, twice] = [/* @__PURE__ */ new Set(), /* @__PURE__ */ new Set()];
  let block = null;
  for (const line of f ? f.lines.slice(1, f.end) : []) {
    const kv = PAIR.exec(line);
    const at2 = line.search(/\S/);
    if (!kv || line[at2] === "-") continue;
    const name = unquote(kv[1]);
    if (at2 === 0) block = TOP.test(line) ? { root: name, at: -1 } : null;
    else if (!block || block.at >= 0 && block.at !== at2) continue;
    else block.at = at2;
    const key = at2 === 0 ? name : `${block?.root}.${name}`;
    (seen2.has(key) ? twice : seen2).add(key);
  }
  return [...twice];
}
var coverBlock = (text4, root) => coverBlocks(text4).get(root) ?? null;
var stamped = (block) => /^\d+$/.test(block.get("contract") ?? "") && !!block.get("stamp");
var foreignBlock = (text4, root) => [...coverBlocks(text4)].some(([k, b]) => k !== root && b.has("contract"));
var RITUALS2 = ["start", "push", "merge", "guard", "turn"];
function ritualsOf(block) {
  const field = block?.get("rituals");
  if (field === void 0) return { on: new Set(RITUALS2), unknown: [] };
  const names = field.split(/\s+/).filter(Boolean);
  const known = (n2) => RITUALS2.includes(n2);
  return { on: new Set(names.filter(known)), unknown: names.filter((n2) => !known(n2)) };
}

// js/shared/covermigrate.ts
import { spawnSync } from "node:child_process";
import { existsSync as existsSync2, lstatSync, readFileSync as readFileSync7, unlinkSync as unlinkSync2, writeFileSync as writeFileSync4 } from "node:fs";
import { join as join6 } from "node:path";

// js/shared/folderreg.ts
import { existsSync, mkdirSync as mkdirSync2, readFileSync as readFileSync6, realpathSync, writeFileSync as writeFileSync3 } from "node:fs";
import { dirname, join as join5, resolve as resolve4 } from "node:path";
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
    const parsed = JSON.parse(readFileSync6(path, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
function saveStore(store, authDir = authDirFromEnv(), file2 = COVER.registryFile) {
  const path = registryPath(authDir, file2);
  mkdirSync2(dirname(path), { recursive: true, mode: 448 });
  writeFileSync3(path, `${JSON.stringify(store, null, 2)}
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
  let at2 = canonFolder(dir);
  for (; ; ) {
    if (muted[at2] === true) return true;
    const up = dirname(at2);
    if (up === at2) return false;
    at2 = up;
  }
}
function recordCoverMigrationNotice(dir, dropped, authDir = authDirFromEnv(), file2 = COVER.registryFile) {
  const store = loadStore(authDir, file2);
  store.migratedCover = { ...store.migratedCover ?? {}, [canonFolder(dir)]: { dropped } };
  saveStore(store, authDir, file2);
}

// js/shared/covermigrate.ts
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
    return lstatSync(join6(dir, ".git")).isFile();
  } catch {
    return false;
  }
}
function hasOnlySafeFlatChildren(text4, root) {
  const f = fences(text4);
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
      const key = unquote(m[1]);
      const rawVal = (m[2] ?? "").trim();
      if (!SAFE_LEGACY_KEYS.has(key) || seen2.has(key) || /^[[\]{}|>-]/.test(rawVal)) return false;
      seen2.add(key);
      i++;
    }
  }
  return seen2.size > 0;
}
function stripBlock(text4, root) {
  const eol = text4.includes("\r\n") ? "\r\n" : "\n";
  const bom = text4.startsWith("\uFEFF") ? "\uFEFF" : "";
  const f = fences(text4);
  if (!f) return text4;
  const inner = f.lines.slice(1, f.end);
  const kept4 = [];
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
    kept4.push(line);
  }
  const hasContent = kept4.some((l) => !/^\s*(?:#|$)/.test(l));
  const tail2 = f.lines.slice(f.end + 1);
  if (!hasContent) {
    while (tail2.length > 0 && tail2[0]?.trim() === "") tail2.shift();
    return bom + tail2.join(eol);
  }
  return bom + ["---", ...kept4, "---", ...tail2].join(eol);
}
function migrateLegacyCover(dir, cover = COVER, authDir) {
  if (!cover.bindingFile || cover.noMigrate || !cover.allowLinkedWorktree && isLinkedWorktree(dir))
    return false;
  const target = join6(dir, cover.bindingFile);
  if (existsSync2(target)) return false;
  const agentsPath = join6(dir, cover.file);
  let text4;
  try {
    text4 = readFileSync7(agentsPath, "utf8");
  } catch {
    return false;
  }
  if (!hasOnlySafeFlatChildren(text4, cover.root) || repeatedKeys(text4).length > 0) return false;
  const block = coverBlock(text4, cover.root);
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
  const repository = existsSync2(join6(dir, ".git")) ? originRepository(dir) : null;
  if (repository && !data.repository) data.repository = repository;
  const boundSet = new Set(BINDING_FIELDS);
  const dropped = [...block.keys()].filter((k) => !boundSet.has(k));
  try {
    writeFileSync4(target, renderBindingYaml(data), { flag: "wx" });
  } catch {
    return false;
  }
  try {
    writeFileSync4(agentsPath, stripBlock(text4, cover.root));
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
var PAIR_RE = /^\s*('(?:[^']|'')*'|"(?:[^"\\]|\\.)*"|[^\s'"#][^:]*?)\s*:(?:\s+(.*))?$/;
var stripComment = (v) => unquote(
  /^['"]/.test(v.trim()) ? v.trim().replace(/^('(?:[^']|'')*'|"(?:[^"\\]|\\.)*")\s+#.*$/, "$1") : v.replace(/\s+#.*$/, "")
);
function parseBindingYaml(text4, rootKey = COVER.root) {
  const block = coverBlock(`---
${text4.replace(/^---\r?\n|\r?\n---\s*$/g, "")}
---`, rootKey);
  if (block && block.size > 0) return block;
  const map = /* @__PURE__ */ new Map();
  for (const line of text4.replace(/^\uFEFF/, "").split(/\r?\n/)) {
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
function readDirectBinding(dir, cover = COVER, authDir) {
  if (!cover.bindingFile) return null;
  migrateLegacyCover(dir, cover, authDir);
  const file2 = join7(dir, cover.bindingFile);
  if (existsSync3(file2)) {
    try {
      const raw = parseBindingYaml(readFileSync8(file2, "utf8"), cover.root);
      return { source: "file", data: mapToBindingData(raw), raw };
    } catch {
      return { source: "file", data: {} };
    }
  }
  const reg = readRegistryBinding(dir, authDir);
  return reg ? { source: "registry", data: reg, raw: bindingDataToMap(reg) } : null;
}
function findBindingUpward(dir, cover = COVER, authDir, ceiling) {
  const start = resolve5(dir);
  const stop = ceiling ? resolve5(ceiling) : null;
  const home = resolve5(homedir3());
  let at2 = start;
  for (; ; ) {
    if (!stop && at2 !== start && (at2 === home || at2 === dirname2(at2))) return null;
    const stepCover = !stop && at2 !== start ? { ...cover, noMigrate: true } : cover;
    const hit = readDirectBinding(at2, stepCover, authDir);
    if (hit) {
      const rel = at2 === start ? "" : relative(at2, start).split(sep).join("/");
      return {
        dir: at2,
        source: hit.source,
        data: hit.data,
        ...rel ? { inheritedSubpath: rel } : {}
      };
    }
    if (stop && at2 === stop) return null;
    const up = dirname2(at2);
    if (up === at2) return null;
    at2 = up;
  }
}
function writeBindingFile(dir, data, bindingFile = COVER.bindingFile) {
  const path = join7(dir, bindingFile);
  writeFileSync5(path, renderBindingYaml(data));
  return path;
}
function backfillLocalOrigin(gitRoot, authDir) {
  const bound2 = readDirectBinding(gitRoot, COVER, authDir);
  if (!bound2?.data.graph) return null;
  const repository = bound2.data.repository || originRepository(gitRoot);
  if (!repository) return null;
  if (!bound2.data.repository) {
    const next = { ...bound2.data, repository };
    try {
      if (bound2.source === "registry") writeRegistryBinding(gitRoot, next, authDir);
      else writeBindingFile(gitRoot, next, COVER.bindingFile);
    } catch {
      return null;
    }
  }
  return { graph: bound2.data.graph, holon: bound2.data.holon, repository };
}

// js/shared/dev-oracle.ts
var defaultAuthDir2 = () => process.env[envName("BRIDGE_AUTH_DIR")]?.trim() || join8(homedir4(), HOME_DIR);
var DEV_FLAG_FILE = "dev-oracle.json";
function parseSwitchValue(raw) {
  if (raw === void 0) return void 0;
  if (typeof raw === "boolean") return raw ? "oracle,case" : null;
  const clean = raw.trim().toLowerCase();
  if (!clean) return void 0;
  if (["0", "false", "off", "no", "none"].includes(clean)) return null;
  if (clean === "command" || clean === "graph,collab") return "graph,collab";
  if (clean === "collab" || clean === "secretary") return "oracle,collab";
  if (clean === "oracle-only" || clean === "pure-oracle") return "oracle";
  if (clean === "oracle,case" || ["1", "true", "on", "yes", "oracle", "mediator"].includes(clean))
    return "oracle,case";
  const parts2 = clean.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts2.length && parts2.every(
    (part) => ["graph", "case", "settings", "oracle", "collab", "secretary"].includes(part)
  ))
    return [...new Set(parts2)].join(",");
  return void 0;
}
function readDevOracleStore(authDir = defaultAuthDir2()) {
  const file2 = join8(authDir, DEV_FLAG_FILE);
  if (!existsSync4(file2)) return {};
  try {
    const parsed = JSON.parse(readFileSync9(file2, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
function devOracleCapabilities(dir, authDir = defaultAuthDir2()) {
  const envVal = parseSwitchValue(process.env[envName("DEV_ORACLE")]);
  if (envVal === null) return void 0;
  try {
    const bound2 = findBindingUpward(dir, { ...COVER, noMigrate: true }, authDir);
    let command = false;
    if (bound2?.source === "file") {
      try {
        const yaml = readFileSync9(join8(bound2.dir, COVER.bindingFile), "utf8");
        command = /^\s*role_tier:\s*["']?command\b/im.test(yaml);
        const list = /^(?:command_roles):\s*\[([^\]]*)\]/m.exec(yaml)?.[1] ?? /^(?:command_roles):\s*\n((?:[ \t]+-[^\n]*\n?)*)/m.exec(yaml)?.[1] ?? "";
        const role2 = bound2.data.agent_role?.replace(/^#/, "");
        if (role2 && list.split(/[\s,[\]"']+/).some((s) => s.replace(/^#/, "") === role2))
          command = true;
      } catch {
      }
    }
    const store = readDevOracleStore(authDir);
    const key = canonFolder(bound2?.dir ?? dir);
    const sources = [
      process.env[envName("DEV_ORACLE")],
      bound2?.data.experimental,
      store.folders?.[key] ?? store.folders?.[canonFolder(dir)],
      store.global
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
  constructor(message, kind2, presented = null, outcome = UNKNOWN, retryable = false) {
    super(message);
    this.kind = kind2;
    this.presented = presented;
    this.outcome = outcome;
    this.retryable = retryable;
  }
};
var DownError = class extends UpstreamError {
  /** How long before the bridge's next knock, on this machine's clock. */
  waitMs;
  constructor(cause, outcome, retryable, waitMs) {
    super(downMessage(cause, waitMs), "network", null, outcome, retryable);
    this.waitMs = waitMs;
  }
};
var downMessage = (cause, waitMs) => `${cause ? `${cause} — ` : "not sent — "}server unavailable — call again in about ${Math.max(1, Math.ceil(waitMs / 1e3))} s`;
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
  constructor(url, note2, device) {
    super(
      `authorization required — open in a browser: ${url}${note2 ? ` (${note2})` : ""}` + (typeof device === "string" ? ` — no sign-in by code: ${device}` : device ? ` — or sign in from another device: ${device.link} (code ${device.user_code}, valid until ${utcTime(device.expires_at)}; a call after that brings a new one)` : "") + ` — or give the bridge a personal access token instead (${envName("BRIDGE_TOKEN")}, or the file <auth-dir>/token)`
    );
    this.authorizeUrl = url;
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
  constructor(message, settled = false) {
    super(message);
    this.settled = settled;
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

// js/bridge/capabilities.ts
var CAPABILITIES_HEADER = "x-capabilities";
var SATELLITE_CAPABILITIES = "graph,case";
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
async function withCapabilities(msg, heard, once) {
  const upstream = msg?.method === "initialize" ? upstreamCapabilities(true) : null;
  if (!upstream) return once(msg, heard, null);
  const sat = CFG.satellite;
  const fallback = hasOracle() || hasSecretary() ? upstreamCapabilities(false) : void 0;
  let rpcRefused = null;
  const named2 = (m) => {
    if (m.id !== msg.id || !m.error) return heard(m);
    if (fallback !== void 0) {
      rpcRefused = m;
      return;
    }
    const message = refusedWord(upstream, String(m.error.message ?? JSON.stringify(m.error)), sat);
    log(message);
    heard({ ...m, error: { ...m.error, message } });
  };
  try {
    await once(msg, named2, upstream);
    if (rpcRefused && fallback !== void 0) {
      log(`server has no ${upstream} capability yet — falling back to ${fallback ?? "default"}`);
      await once(msg, heard, fallback);
    }
  } catch (e) {
    if (!(e instanceof UpstreamError) || e.kind !== "http" || e.outcome !== UpstreamError.NOT_SENT)
      throw e;
    if (fallback !== void 0) {
      log(`server has no ${upstream} capability yet — falling back to ${fallback ?? "default"}`);
      await once(msg, heard, fallback);
      return;
    }
    const message = refusedWord(upstream, e.message, sat);
    log(message);
    throw new UpstreamError(message, e.kind, e.presented, e.outcome, false);
  }
}

// js/bridge/config.ts
var PRODUCTION_URLS = new Set(LANGS.map((l) => strip(SERVER_URLS[l])));
function strip(url) {
  return url.replace(/\/+$/, "");
}
var cfgSlot = scoped(() => ({ cfg: null }));
var CFG = new Proxy({}, {
  get: (_, k) => cfgSlot.cfg ? Reflect.get(cfgSlot.cfg, k) : void 0,
  has: (_, k) => !!cfgSlot.cfg && Reflect.has(cfgSlot.cfg, k)
});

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
    const code = msg.error.code;
    const named2 = typeof code === "number" || typeof code === "string" && code.length <= 32;
    return { kind: "error", code: named2 ? code : "?" };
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
function writeTo(s, text4) {
  if (!canWrite(s)) return false;
  try {
    const fit = s.write(text4);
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

// js/shared/fields.ts
var FIELDS_CAPABILITY = STRUCTURED_CAPABILITY;
var FIELDS_CAPABILITIES = { experimental: { [FIELDS_CAPABILITY]: {} } };
var obj2 = (v) => v && typeof v === "object" && !Array.isArray(v) ? v : {};
function withAsked(initParams, key) {
  const p = obj2(initParams);
  const caps = obj2(p.capabilities);
  const exp = obj2(caps.experimental);
  if (key in exp) return p;
  return { ...p, capabilities: { ...caps, experimental: { ...exp, [key]: {} } } };
}
var withFieldsAsked = (initParams) => withAsked(initParams, FIELDS_CAPABILITY);

// js/bridge/store.ts
import { createHash as createHash4 } from "node:crypto";
import {
  appendFileSync as appendFileSync2,
  mkdirSync as mkdirSync4,
  readFileSync as readFileSync10,
  renameSync as renameSync2,
  statSync,
  unlinkSync as unlinkSync3,
  writeFileSync as writeFileSync7
} from "node:fs";
import { join as join9 } from "node:path";

// js/bridge/journal-fold.ts
var WINDOW_MS = 6e4;
var UUID2 = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
var ROOT = /\.root-[0-9a-f]{12}\b/g;
var shapeOf = (line) => line.replace(UUID2, "<id>").replace(ROOT, ".root-<id>");
function createFold(now2 = Date.now, windowMs2 = WINDOW_MS) {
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
function foldInto(path, line) {
  let fold = folds.get(path);
  if (!fold) folds.set(path, fold = createFold());
  return fold(line);
}

// js/bridge/store.ts
var b64url = (buf) => Buffer.from(buf).toString("base64url");
var sha256 = (s) => createHash4("sha256").update(s).digest();
var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function storePath() {
  const u = new URL(CFG.serverUrl);
  const h = b64url(sha256(u.origin + u.pathname)).slice(0, 10);
  return join9(CFG.authDir, `${u.hostname}_${h}.json`);
}
function loadStore2() {
  try {
    return JSON.parse(readFileSync10(storePath(), "utf8"));
  } catch {
    return {};
  }
}
function saveStore2(patch) {
  mkdirSync4(CFG.authDir, { recursive: true, mode: 448 });
  const next = {
    ...loadStore2(),
    ...patch,
    server_url: CFG.serverUrl,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  };
  const tmp = `${storePath()}.tmp-${process.pid}`;
  try {
    writeFileSync7(tmp, JSON.stringify(next, null, 2), { mode: 384 });
    renameSync2(tmp, storePath());
  } catch (e) {
    try {
      unlinkSync3(tmp);
    } catch {
    }
    throw e;
  }
  return next;
}
function serverCachePath() {
  return storePath() + ".server-answers" + (hasSettings() ? "" : ".graph-case");
}
function loadServerCache() {
  try {
    return JSON.parse(readFileSync10(serverCachePath(), "utf8"));
  } catch {
    return {};
  }
}
function saveServerCache(patch) {
  try {
    mkdirSync4(CFG.authDir, { recursive: true, mode: 448 });
    const tmp = `${serverCachePath()}.tmp-${process.pid}`;
    writeFileSync7(tmp, JSON.stringify({ ...loadServerCache(), ...patch }), { mode: 384 });
    renameSync2(tmp, serverCachePath());
  } catch {
  }
}
function grantLogPath() {
  return join9(CFG.authDir, "grant.log");
}
function grantLog(msg) {
  appendJournal(grantLogPath(), msg);
}
function rotateJournal(path, max) {
  try {
    if (statSync(path).size > max) renameSync2(path, `${path}.1`);
  } catch {
  }
}
function appendJournal(path, msg) {
  try {
    const lines = foldInto(path, msg);
    if (!lines.length) return;
    mkdirSync4(CFG.authDir, { recursive: true, mode: 448 });
    rotateJournal(path, 128e3);
    const at2 = `${(/* @__PURE__ */ new Date()).toISOString()} pid=${process.pid} ${BUILD}`;
    appendFileSync2(path, lines.map((l) => `${at2} ${l}
`).join(""), { mode: 384 });
  } catch {
  }
}
function standingsLogPath() {
  return join9(CFG.authDir, "standings.log");
}
function standingLog(msg) {
  appendJournal(standingsLogPath(), msg);
}
function grantStatePath() {
  return storePath() + ".grant-state";
}
function loadGrantState() {
  try {
    return JSON.parse(readFileSync10(grantStatePath(), "utf8"));
  } catch {
    return {};
  }
}
function saveGrantState(patch) {
  try {
    mkdirSync4(CFG.authDir, { recursive: true, mode: 448 });
    const next = { ...loadGrantState(), ...patch };
    const tmp = `${grantStatePath()}.tmp-${process.pid}`;
    writeFileSync7(tmp, JSON.stringify(next), { mode: 384 });
    renameSync2(tmp, grantStatePath());
  } catch {
  }
}
function clearGrantState() {
  try {
    unlinkSync3(grantStatePath());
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
    const rec4 = JSON.parse(readFileSync10(downPath(), "utf8"));
    return Number.isFinite(rec4?.step) && Number.isFinite(rec4?.notBefore) ? rec4 : null;
  } catch {
    return null;
  }
}
function saveDown(rec4) {
  try {
    mkdirSync4(CFG.authDir, { recursive: true, mode: 448 });
    const tmp = `${downPath()}.tmp-${process.pid}`;
    writeFileSync7(tmp, JSON.stringify(rec4), { mode: 384 });
    renameSync2(tmp, downPath());
  } catch {
  }
}
function clearDown() {
  try {
    unlinkSync3(downPath());
  } catch {
  }
}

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

// js/shared/seam-entrance.ts
import { randomBytes as randomBytes2 } from "node:crypto";
import { linkSync as linkSync2, mkdirSync as mkdirSync5, readFileSync as readFileSync11, renameSync as renameSync3, unlinkSync as unlinkSync4, writeFileSync as writeFileSync8 } from "node:fs";
var ownPidAlive = (pid) => {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
var readLock = (path) => {
  try {
    return JSON.parse(readFileSync11(path, "utf8"));
  } catch {
    return null;
  }
};
function takeFileLock(path, staleMs) {
  const token = `${process.pid}-${randomBytes2(8).toString("hex")}`;
  const body = JSON.stringify({ pid: process.pid, token, started_at: Date.now() });
  const release = () => {
    if (readLock(path)?.token === token) {
      try {
        unlinkSync4(path);
      } catch {
      }
    }
  };
  const claim = () => {
    const tmp = `${path}.${token}`;
    writeFileSync8(tmp, body, { mode: 384 });
    try {
      linkSync2(tmp, path);
      return true;
    } catch (e) {
      if (e.code === "EEXIST") return false;
      throw e;
    } finally {
      try {
        unlinkSync4(tmp);
      } catch {
      }
    }
  };
  try {
    if (claim()) return { held: true, release };
    const held = readLock(path);
    if (held && ownPidAlive(held.pid) && Date.now() - held.started_at < staleMs)
      return { held: false, fault: null, holder: { pid: held.pid, started_at: held.started_at } };
    const mistake = carryAwayStale(path, held?.token);
    if (mistake) return { held: false, fault: mistake.putBack ? null : mistake.word };
    return claim() ? { held: true, release } : { held: false, fault: null };
  } catch (e) {
    return { held: false, fault: `${path}: ${e.message}` };
  }
}
function carryAwayStale(path, staleToken) {
  const away = `${path}.stale-${process.pid}-${randomBytes2(6).toString("hex")}`;
  try {
    renameSync3(path, away);
  } catch {
    return null;
  }
  if (readLock(away)?.token !== staleToken) {
    try {
      linkSync2(away, path);
    } catch {
      return {
        putBack: false,
        word: `a live lock was carried away by mistake and could not be put back (${path} is taken again); it is left as ${away}`
      };
    }
    try {
      unlinkSync4(away);
    } catch {
    }
    return {
      putBack: true,
      word: `a live lock was carried away by mistake and put back — ${path} is held`
    };
  }
  try {
    unlinkSync4(away);
  } catch {
  }
  return null;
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
  const rec4 = loadDown();
  if (!rec4) return { refused: false, knock: FREE };
  const left = rec4.notBefore - Date.now();
  if (left > 0) return { refused: true, waitMs: left };
  const lock = takeFileLock(downProbeLockPath(), 2 * CFG.timeoutMs + 5e3);
  if (!lock.held) {
    if (lock.fault === null) return { refused: true, waitMs: PROBE_WAIT_MS };
    log(`down window: the probe lock is out of reach (${lock.fault}) — knocking anyway`);
  } else log("down window: its time is up — this knock is the machine's one probe");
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
    const rec4 = loadDown();
    if (rec4 && !knock.probe) {
      const notBefore = Math.max(rec4.notBefore, now2 + retryAfterMs2);
      if (notBefore > rec4.notBefore) saveDown({ ...rec4, notBefore });
      return Math.max(0, notBefore - now2);
    }
    const pause = Math.max(Math.random() * downStepMs(rec4?.step ?? 0), retryAfterMs2);
    saveDown({ step: (rec4?.step ?? 0) + 1, notBefore: now2 + pause, since: rec4?.since ?? now2 });
    log(`the server is down for the machine — no bridge knocks for ${Math.round(pause)}ms`);
    return pause;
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
var boundByHandshake = (answer) => {
  const sign = (answer?.result?.capabilities?.experimental ?? {})[STANDING_CAPABILITY];
  return sign?.bound === true && sign.opened !== true;
};

// js/bridge/hints.ts
import { randomBytes as randomBytes3 } from "node:crypto";
import { readFileSync as readFileSync14, rmSync as rmSync2, writeFileSync as writeFileSync10 } from "node:fs";

// js/shared/hints.ts
var node = (n2) => /^\d+$/.test(n2) ? `#${n2}` : n2;
var flat = (s) => s.replace(/\s+/g, "");
var hintLine = (h, repeat = false) => `[${h.id}] ${repeat ? `${words(HINTS).again()}: ` : ""}${h.text}`;
function seal(body) {
  let h = 2166136261;
  for (const ch of flat(body)) h = Math.imul(h ^ (ch.codePointAt(0) ?? 0), 16777619) >>> 0;
  return h.toString(16).padStart(8, "0");
}
function hintsText(hints, repeats = /* @__PURE__ */ new Set(), stamp = "") {
  const by = new Map(hints.map((h) => [h.id, h]));
  if (!by.size) return "";
  const W4 = words(HINTS);
  const lines = [];
  for (const h of by.values()) {
    lines.push(`— ${hintLine(h, repeats.has(h.id))}`);
    if (h.nodes.length && !/#\d/.test(h.text)) lines.push(W4.nodes(h.nodes.map(node).join(", ")));
  }
  const body = lines.join("\n");
  const mark = /^[0-9a-f]{1,8}$/.test(stamp) ? `${stamp}-` : "";
  return `${W4.head()} ⟨${mark}${seal(mark + body)}⟩
${body}`;
}
var esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var SEALED = new RegExp(
  `(?:${LANGS.map((l) => esc(HINTS[l].head())).join("|")})\\s*⟨((?:[0-9a-f]{1,8}-)?)([0-9a-f]{8})⟩`,
  "g"
);
function sealed(text4) {
  for (const m of [...text4.matchAll(SEALED)].reverse())
    if (seal(m[1] + text4.slice(m.index + m[0].length)) === m[2])
      return { at: m.index, seal: m[1] + m[2] };
  return null;
}
var sealOf = (text4) => sealed(text4)?.seal ?? null;

// js/delivery/case-label.ts
function caseRealm(label, realm) {
  return realm ? `${label} (realm=${JSON.stringify(realm)})` : label;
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
  const seat = {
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
      to: { ...seat, kind: "person" },
      last_act_at: timestamp(d.last_act_at),
      delivery: deliveryOf(d.delivery)
    } : {
      to: seat,
      listening: bool(d.listening),
      last_act_at: timestamp(d.last_act_at),
      role_called: bool(d.role_called)
    } : { holder: seat, due_at: timestamp(d.due_at), escalated: bool(d.escalated) }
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
  const seat = "to" in d ? d.to : d.holder;
  return words(FRAME_TEXT).clockNotice(notice, {
    room: d.room.number,
    roomId: d.room.id,
    realm: d.room.realm,
    entry: d.entry_id,
    key: d.key,
    standing: seat?.standing ?? null,
    standingId: seat?.standing_id ?? null,
    karta: seat?.karta_seq ?? null,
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

// js/shared/keyfold.ts
var rec2 = (v) => v && typeof v === "object" ? v : {};
var idOf2 = (v) => typeof v === "number" || typeof v === "string" && v ? String(v) : "";
function superseded(frames) {
  const last = /* @__PURE__ */ new Map();
  const out2 = /* @__PURE__ */ new Set();
  frames.forEach((f, i) => {
    const r = f;
    const line = rec2(r.line);
    const key = typeof line.key === "string" ? line.key : "";
    if (line.kind !== "progress" || !key || line.verdict === "bad" || addressedToMine(f)) return;
    const k = `${idOf2(rec2(r.room).id) || idOf2(rec2(r.room).seq)}|${key}`;
    const e = Number(r.entry_id ?? line.entry_id);
    const at2 = Number.isFinite(e) ? e : i;
    const was = last.get(k);
    if (!was) return void last.set(k, { frame: f, at: at2 });
    if (at2 >= was.at) {
      out2.add(was.frame);
      last.set(k, { frame: f, at: at2 });
    } else out2.add(f);
  });
  return out2;
}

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
var orNull = (v, read3) => v === null || v === void 0 ? null : read3(v) ?? void 0;
function card(value) {
  const c = rec(value);
  const r = rec(c.room);
  const a = rec(c.asker);
  const [id, num2, realm] = [text2(r.id), number(r.number), text2(r.realm)];
  const [entry, key, at2] = [number(c.entry_id), text2(c.key), timestamp(c.asked_at)];
  const standing_id = orNull(a.standing_id, text2);
  const standing = orNull(a.standing, text2);
  const karta_seq = orNull(a.karta_seq, number);
  if (!id || !num2 || !realm || !entry || !key || !at2 || c.asker !== a) return null;
  if (standing_id === void 0 || standing === void 0 || karta_seq === void 0) return null;
  return {
    room: { id, number: num2, realm },
    entry_id: entry,
    key,
    asked_at: at2,
    asker: { standing_id, standing, karta_seq }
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
  const { count, oldest_at: at2 } = v;
  if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0) return null;
  if (count === 0) return at2 === null ? { count, oldest_at: null, ...itemsOf(v) } : null;
  const oldest = timestamp(at2);
  return oldest ? { count, oldest_at: oldest, ...itemsOf(v) } : null;
}
var openCardsText = (frame) => {
  const value = frame.my_open_cards;
  const cards = openCards(value);
  const T5 = words(FRAME_TEXT);
  const lines = [
    T5.openCards(cards?.count ?? null, cards?.oldest_at ?? null, value !== void 0 && !cards)
  ];
  for (const c of cards?.items ?? [])
    lines.push(
      T5.openCard({
        room: caseRealm(`№${c.room.number}`, c.room.realm),
        entry: c.entry_id,
        key: c.key,
        standing: c.asker.standing,
        karta: c.asker.karta_seq,
        askedAt: c.asked_at
      })
    );
  if (cards?.malformed_items) lines.push(T5.cardsMalformed(cards.malformed_items));
  return lines.join("\n");
};
var cardsIn = (frames) => frames.length ? openCardsText(frames[frames.length - 1]) : "";
var hasCards = (text4, cards) => `
${text4}
`.includes(`
${cards}
`);

// js/shared/frame-text.ts
var W = () => words(ROOM);
var T = () => words(FRAME_TEXT);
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
    const key = groupKey(f);
    const got = by.get(key);
    if (got) got.push(f);
    else by.set(key, [f]);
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
  const no = caseRealm(W().case(need(c.room)), c.realm || realm);
  return withZachin && c.zachin ? `${no} «${c.zachin}»` : no;
}
function userTag(user) {
  const tag = personTag(user);
  return tag ? ` ${tag}` : "";
}
function whoOf2(frame, withPlace) {
  const p = frame.provenance ?? {};
  const origin2 = frame.origin ?? classifyOrigin(frame);
  if (origin2 === "platform") return W().whoPlatform();
  const sign = signOf(frame);
  if (sign) return signedAuthor(sign, p.from_standing ?? "", sign.relays);
  if (p.via === "graph" && p.from_karta_seq == null && !p.from_standing) return W().whoGraph();
  const place = withPlace && p.from_standing ? ` (${p.from_standing})` : "";
  if (origin2 === "human") {
    const user = typeof p.user === "string" ? p.user.trim().replace(/^@/, "") : "";
    const seat = (p.from_standing ?? "").trim();
    const repeats = !!user && !seat.includes(":") && seat.replace(/^@/, "") === user;
    return W().whoHuman(userTag(p.user)) + (repeats ? "" : place);
  }
  const karta = p.from_karta_seq;
  if (karta == null) return p.from_standing ?? "";
  return (origin2 === "sibling" ? W().whoSibling : W().whoRole)(need(karta)) + place;
}
function textOf(frame) {
  const rk = roomKind(frame);
  if (rk?.aside || rk?.bodyInWords) return "";
  const b = frame.body;
  return typeof b === "string" ? b.replace(/^\[stack:defer\]\r?\n/, "") : b === void 0 ? "" : JSON.stringify(b);
}
function tail(frame, withReply) {
  const f = frame;
  const parts2 = [];
  const to = idOf3(f.in_reply_to) || idOf3(frame.provenance?.in_reply_to);
  if (withReply && to) parts2.push(W().replyTo(need(to)));
  if (frame.stale === true) parts2.push(W().stale());
  const repeat = cardRepeatText(frame);
  if (repeat) parts2.push(repeat);
  if (typeof frame.body_read === "string" && frame.body_read !== "history")
    parts2.push(W().bodyRead(need(frame.body_read)));
  return parts2.length ? `, ${parts2.join(", ")}` : "";
}
var markFrame = (text4) => `${FRAME_MARK} ${text4}`;
function directWordReply(frame, origin2) {
  if (!isDirectWord({ ...frame, origin: origin2 })) return "";
  const person = origin2 === "human";
  const f = frame;
  const p = rec3(frame.provenance);
  const karta = idOf3(p.from_karta_seq) || (person ? idOf3(p.user_karta_seq) : "");
  const missing = {
    realm: !idOf3(f.realm),
    karta: !karta,
    standing: !idOf3(p.from_standing),
    id: !idOf3(frame.id)
  };
  return Object.values(missing).every((x) => !x) ? T().directWordReply(need(f.realm), need(karta), need(p.from_standing), need(frame.id)) : T().noReplyAddress(missing, person);
}
function frameToText(frame, raw, withCase = true, realm) {
  if (frame && realm && caseOf(frame) && !caseOf(frame)?.realm) frame = { ...frame, realm };
  const text4 = frameText(frame, raw, withCase, realm);
  if (!frame || !withCase) return text4;
  const cards = openCardsText(frame);
  return hasCards(text4, cards) ? text4 : `${text4}
${cards}`;
}
function frameText(frame, raw, withCase, realm) {
  if (!frame) return raw;
  const notice = clockNoticeText(frame);
  if (notice) return notice;
  const f = frame;
  const origin2 = frame.origin ?? classifyOrigin(frame);
  const text4 = textOf(frame);
  const c = caseOf(frame);
  if (c) {
    if (!addressedToMine(frame)) return caseCountLine([frame]);
    const rk = roomKind(frame);
    const line = rec3(f.line);
    const entry = idOf3(f.entry_id) || idOf3(line.entry_id);
    const words3 = rk ? rk.words : W().legacy(need(f.kind), typeof f.stack === "string" ? f.stack : "");
    const author = rk?.author && !words3.includes(rk.author) ? rk.author : "";
    const who = rk || origin2 === "platform" ? "" : whoOf2(frame, false);
    const by = [author, who].filter(Boolean).join(", ");
    const withReply = !rk || !CAPTION_REPLY.has(rk.kind);
    const label = [withCase ? caseHead(frame, true, realm) : "", entry ? `[${entry}]` : ""];
    const head = `${[...label.filter(Boolean), words3].join(" ")}${by ? ` — ${by}` : ""}${tail(frame, withReply)}`;
    const lines2 = [head];
    if (text4 && (signOf(frame) || !words3.includes(text4.trim()))) lines2.push(text4);
    return lines2.join("\n");
  }
  const lines = [`${whoOf2(frame, true) || "?"}${tail(frame, true)}`];
  if (text4) lines.push(text4);
  const reply = directWordReply(frame, origin2);
  if (reply) lines.push(reply);
  if (isLifeCheck(frame)) lines.push(T().lifeCheckSeat(warnedSeat(frame)), T().lifeCheckReply());
  return lines.join("\n");
}
var warnedSeat = (frame) => typeof frame.to_standing === "string" ? frame.to_standing.replace(/^.*:/, "") : "";
function batchLine(frame, run, withZachin = true, withCase = true, realm) {
  const notice = clockNoticeText(frame);
  if (notice) return notice;
  const f = frame;
  const rk = roomKind(frame);
  const head = withCase ? caseHead(frame, withZachin, realm) : "";
  const pre = head ? `${head} ` : "";
  if (rk?.aside) return pre + (run === void 0 ? rk.words : rk.aside.run(run));
  const line = rec3(f.line);
  const e = f.entry_id ?? line.entry_id ?? f.id;
  const entry = typeof e === "number" || typeof e === "string" ? e : "?";
  const words3 = (rk?.words ?? T().frame(typeof f.id === "string" ? f.id : "?")).replace(/\s+/g, " ").trim();
  const author = rk?.author && !words3.includes(rk.author) ? ` — ${rk.author}` : "";
  const text4 = textOf(frame).replace(/\s+/g, " ").trim();
  const dup = !!text4 && !signOf(frame) && words3.includes(text4);
  return `${pre}[${entry}] ${words3}${author}${tail(frame, !rk || !CAPTION_REPLY.has(rk.kind))}${text4 && !dup ? `: ${text4}` : ""}`;
}
function batchShown(frames) {
  const seen2 = /* @__PURE__ */ new Set();
  return frames.flatMap((f) => {
    if (f.type === "hello" || !addressedToMine(f)) return [];
    const key = caseKey(f);
    const first = !seen2.has(key);
    seen2.add(key);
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
function underCounts(counted, shown, incomplete = false, cardFrames = [
  ...counted,
  ...shown.map((s) => s.frame).filter((f) => !counted.includes(f))
]) {
  const lines = groupedCounts(counted, shown, incomplete);
  const cards = cardsIn(cardFrames);
  return cards && !lines.some((line) => hasCards(line, cards)) ? [...lines, cards] : lines;
}
function groupedCounts(counted, shown, incomplete) {
  const groups = casesOf(counted).filter((group) => caseOf(group[0]));
  const placed = /* @__PURE__ */ new Set();
  const under = (group) => {
    const key = groupKey(group[0]);
    return shown.filter((s) => caseOf(s.frame) && groupKey(s.frame) === key).map((s) => (placed.add(s), s.text(false)));
  };
  const rest = () => shown.filter((s) => !placed.has(s)).map((s) => s.text(true));
  if (!groups.length) return rest();
  if (!compactCounts())
    return [...groups.flatMap((g2) => [legacyCountLine(g2, incomplete), ...under(g2)]), ...rest()];
  if (groups.length === 1 && !incomplete)
    return [caseCountLine(groups[0]), ...under(groups[0]), ...rest()];
  const pointer = incomplete ? T().inFull("") : batchPointer(groups.flat());
  if (groups.length === 1)
    return [`${countText(groups[0], true)}; ${pointer}.`, ...under(groups[0]), ...rest()];
  return [...groups.flatMap((g2) => [countText(g2, true), ...under(g2)]), `${pointer}.`, ...rest()];
}
function countsWithShown(counted, shown) {
  const asCount = shown.filter((s) => caseOf(s.frame) && !addressedToMine(s.frame));
  const lines = shown.filter((s) => !asCount.includes(s));
  const all = [...counted, ...asCount.map((s) => s.frame).filter((f) => !counted.includes(f))];
  if (!all.length) return lines.map((s) => s.text(true));
  const extra = lines.map((s) => s.frame).filter((f) => caseOf(f) && !all.includes(f));
  return underCounts([...all, ...extra], lines);
}
function closingOf(frame) {
  const n2 = closedQuestion(frame);
  if (!n2) return "";
  const rk = roomKind(frame);
  const to = rec3(rec3(rec3(rec3(frame).line).fields).to);
  if (rk?.kind !== "ask") return T().askAnswered(n2, need(rk?.author));
  const seat = addresseeOf(to.standing)?.label || idOf3(rec3(to.karta).name);
  return T().askMoved(n2, need(seat));
}
function caseCountLine(frames) {
  const count = countText(frames, false);
  if (!compactCounts()) return legacyCountLine(frames, false);
  return count ? `${count}; ${batchPointer(frames)}.` : "";
}
function legacyCountLine(frames, incomplete) {
  const count = countText(frames, false);
  if (!count) return "";
  const yours = frames.some((f) => addressedToMine(f)) ? "; " : T().noneYours();
  return count + yours + (incomplete ? T().inFull("") : batchPointer(frames)) + ".";
}
function countText(frames, withCursor) {
  const c = frames.length ? caseOf(frames[0]) : null;
  if (!c) return "";
  const mineN = frames.filter((f) => addressedToMine(f)).length;
  const gone = superseded(frames).size;
  const head = caseHead(frames[0], true);
  const cursor = withCursor ? cursorOf(frames) : null;
  const n2 = frames.length - gone;
  return T().count(head, n2, mineN) + (gone ? T().supersededLines(gone) : "") + frames.map(closingOf).join("") + (cursor ? ` · realm=${JSON.stringify(cursor.realm)}, since=${cursor.since}` : "");
}
function cursorOf(frames) {
  const first = frames[0];
  const c = first && caseOf(first);
  if (!c?.realm) return null;
  const room = rec3(first.room);
  const entries = frames.map((f) => idOf3(f.entry_id ?? rec3(f.line).entry_id));
  if (entries.some((e) => !e || !Number.isSafeInteger(Number(e)) || Number(e) < 1)) return null;
  return {
    realm: c.realm,
    room: JSON.stringify(String(room.seq ?? room.id)),
    // a string, as the tool takes it (#335)
    since: Math.min(...entries.map(Number)) - 1
  };
}
function batchPointer(frames) {
  const cursors = casesOf(frames).map(cursorOf);
  const c = cursors[0];
  if (!c || cursors.some((cursor) => !cursor)) return T().inFull("");
  if (cursors.length > 1)
    return T().inFull(T().caseHistory('realm=R, action="history", room="N"', "S"));
  return T().inFull(
    T().caseHistory(`realm=${JSON.stringify(c.realm)}, action="history", room=${c.room}`, c.since)
  );
}

// js/shared/stalebatch.ts
var STALE_BURST_KEEP = 20;
var BODY_CAP = 800;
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
function staleBatch(all, has, riding = [], headed = true) {
  const { shown: frames, kept: kept4, keys } = splitBatch(all, STALE_BURST_KEEP, has);
  const count = kept4.length;
  if (!count) return { text: "", keys };
  const body = {
    // Headless or not, a batch that did not fit whole says what was left out.
    head: headed || count > frames.length ? words(STALE).head(count, frames.length) : "",
    shown: frames.map((f) => all.indexOf(f)),
    incomplete: count > frames.length
  };
  return { text: batchBodyText(all, body, ridingOf(riding, frames, has)), keys, body };
}
function ridingOf(riding, frames, has) {
  const own = new Set(frames.flatMap((f) => deliveryKeys(f)));
  return riding.filter((f) => !frames.includes(f) && !eventIn(f, (k) => has(k) || own.has(k)));
}

// js/bridge/backlog.ts
var BACKLOG_MS = Number(process.env[envName("BRIDGE_BACKLOG_MS")]) || 1500;

// js/bridge/realms.ts
var aliases = scoped(() => /* @__PURE__ */ new Map());
var R = scoped(() => ({ listing: null }));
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
var sameRealm = (a, b) => realmRelation(a, b) === "same";

// js/bridge/cardanswered.ts
var S2 = scoped(() => ({ answered: /* @__PURE__ */ new Set() }));

// js/bridge/holdrecord.ts
import { mkdirSync as mkdirSync6, readdirSync, readFileSync as readFileSync12, unlinkSync as unlinkSync5, writeFileSync as writeFileSync9 } from "node:fs";
import { dirname as dirname3, join as join10 } from "node:path";

// js/shared/seam-protocol.ts
var SEAM_PROTOCOL = 1;

// js/shared/seam.ts
var REPLAY_ID_PREFIX = `${ID_PREFIX}thin-replay-`;
var DAEMON_ENV = envName("BRIDGE_DAEMON");
var NO_DAEMON_ENV = envName("BRIDGE_NO_DAEMON");
var TOKEN_ENV = envName("BRIDGE_TOKEN");
var HARNESS_SESSION_ENV = envName("HARNESS_SESSION");
var HARNESS_TRANSCRIPT_ENV = envName("HARNESS_TRANSCRIPT");
var BRIDGE_CAPABILITIES_ENV = envName("BRIDGE_CAPABILITIES");
var DEV_ORACLE_ENV = envName("DEV_ORACLE");

// js/bridge/holdrecord.ts
var holdFilePathFor = (key) => holdFilePathOf(CFG.authDir, key);
function keyOf(realm, karta, name) {
  return `${name || "_"}--${karta}--${realm}`.replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 120);
}
function formerKeysIn(rec4, key = "") {
  const f = rec4?.formerKey;
  const all = Array.isArray(f) ? f : f ? [f] : [];
  return [...new Set(all.filter((k) => typeof k === "string" && k && k !== key))];
}
var S3 = scoped(() => /* @__PURE__ */ new Map());
var H = scoped(() => ({ session: null }));
var sessionOfBridge = () => H.session ?? (envOf(HARNESS_SESSION_ENV)?.trim() || null);
var STARTED = Date.now().toString(36);
var B = scoped(() => /* @__PURE__ */ new Map());
var baseOnDisk = (key) => {
  try {
    return readFileSync12(baseFilePathOf(CFG.authDir, key), "utf8").trim() || null;
  } catch {
    return null;
  }
};
function seatBaseOf(key) {
  const known = B.get(key);
  if (known) return known;
  const base = readHoldRecord(key, true)?.base ?? baseOnDisk(key);
  if (base) B.set(key, base);
  return base ?? null;
}
function readHoldRecord(key, anyAge = false) {
  try {
    const r = JSON.parse(readFileSync12(holdFilePathFor(key), "utf8"));
    if (!r || typeof r.url !== "string" || !r.realm || r.karta == null) return null;
    if (anyAge) return r;
    if (typeof r.at !== "number" || Date.now() - r.at > HOLD_RECORD_MAX_AGE_MS) {
      dropHoldRecord(key);
      return null;
    }
    return r;
  } catch {
    return null;
  }
}
function formerKeysOf(key) {
  return formerKeysIn(readHoldRecord(key, true), key);
}
function holdRecordsWhere(keep3) {
  const dir = dirname3(holdFilePathFor("_"));
  try {
    return readdirSync(dir).filter((f) => f.endsWith(".hold")).map((f) => {
      try {
        return JSON.parse(readFileSync12(join10(dir, f), "utf8"));
      } catch {
        return null;
      }
    }).filter((r) => !!r && r.karta != null && keep3(r));
  } catch {
    return [];
  }
}
function dropOwnHoldRecord(key, url) {
  const r = readHoldRecord(key, true);
  if (!r || !url || r.url === url) dropHoldRecord(key);
}
function dropHoldRecord(key) {
  try {
    unlinkSync5(holdFilePathFor(key));
  } catch {
  }
}

// js/bridge/endedseats.ts
var KEEP_MS = 10 * 6e4;
var J = scoped(() => ({ ended: /* @__PURE__ */ new Map() }));
var C = scoped(() => ({ cut: /* @__PURE__ */ new Map() }));
var WHOLE = "";
var marked = (key) => Date.now() - (C.cut.get(key) ?? -KEEP_MS) < KEEP_MS;
var isCut = (key) => marked(key) || marked(WHOLE);

// js/bridge/ordergate.ts
var G = scoped(() => ({
  open: true,
  /** each drop and hello begins an epoch: only the read of the latest one opens the gate */
  epoch: 0,
  held: [],
  draining: false,
  retry: null
}));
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

// js/bridge/roomstack.ts
var ROOM_BATCH_MS = Number(process.env[envName("BRIDGE_ROOM_BATCH_MS")]) || 6e4;

// js/bridge/sweep.ts
import { existsSync as existsSync5, readdirSync as readdirSync2, readFileSync as readFileSync13, statSync as statSync2, unlinkSync as unlinkSync6 } from "node:fs";
import { connect as connectLocal } from "node:net";
function localSocketAlive(sock) {
  return new Promise((resolve11) => {
    if (process.platform !== "win32" && !existsSync5(sock)) return resolve11(false);
    const probe = connectLocal(sock);
    const done2 = (v) => {
      probe.destroy();
      resolve11(v);
    };
    probe.once("connect", () => done2(true));
    probe.once("error", () => done2(false));
    probe.setTimeout(1e3, () => done2(false));
  });
}
var SEEN_FILE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1e3;

// js/bridge/door.ts
var ENV_KEY = "env";

// js/bridge/holdstate.ts
var H2 = scoped(() => ({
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
var handingOver = null;
var handoverReason = () => handingOver ?? H2.handingOver;

// js/bridge/hints.ts
var WAIT_MS = Number(process.env[envName("BRIDGE_HINTS_WAIT_MS")]) || 3e5;
var SEALS_KEEP = 200;
var S4 = scoped(() => ({
  open: /* @__PURE__ */ new Map(),
  seals: /* @__PURE__ */ new Map(),
  // a block's seal → the occurrences it showed
  files: /* @__PURE__ */ new Set()
  // beside the seat's hold record: the debt outlives the bridge
}));
function keep() {
  const open = [...S4.open.values()].map(({ hint, sent }) => ({ hint, sent }));
  for (const p of S4.files)
    try {
      if (open.length) writeFileSync10(p, JSON.stringify(open), { mode: 384 });
      else rmSync2(p, { force: true });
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
  const open = [...S4.open.values()];
  if (!open.length) return "";
  const block = hintsText(
    open.map((o) => o.hint),
    new Set(open.filter((o) => o.sent > 0).map((o) => o.hint.id)),
    randomBytes3(3).toString("hex")
  );
  for (const o of open) o.sent++;
  const seal2 = sealOf(block);
  if (seal2)
    S4.seals.set(
      seal2,
      open.map((o) => [o.hint.id, o.occ])
    );
  for (const k of S4.seals.keys()) if (S4.seals.size > SEALS_KEEP) S4.seals.delete(k);
  keep();
  return block;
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

// js/bridge/oauth/flow.ts
import { randomBytes as randomBytes4 } from "node:crypto";

// js/bridge/oauth/authlock.ts
import {
  mkdirSync as mkdirSync7,
  readdirSync as readdirSync3,
  readFileSync as readFileSync15,
  renameSync as renameSync4,
  unlinkSync as unlinkSync7,
  writeFileSync as writeFileSync11
} from "node:fs";
import { connect } from "node:net";
import { basename, dirname as dirname4, join as join11 } from "node:path";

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
  const answer = await res.json().catch(() => null) ?? {};
  if (!res.ok) {
    const error = typeof answer.error === "string" ? answer.error : void 0;
    const said = answer.error_description ?? answer.message ?? "";
    throw new DeviceRefusal(
      `POST ${url} -> ${res.status} ${error ?? ""} ${said}`.trim(),
      error,
      res.status
    );
  }
  return answer;
}
async function issueDeviceCode(meta, clientId) {
  const form = { client_id: clientId };
  if (meta.scope) form.scope = meta.scope;
  const a = await post(String(meta.as.device_authorization_endpoint), "form", form);
  const complete = a.verification_uri_complete ?? a.verification_uri;
  if (typeof a.device_code !== "string" || typeof complete !== "string") {
    throw new DeviceRefusal("the device code answer carries no code or no page", void 0);
  }
  const code = {
    client_id: clientId,
    device_code: a.device_code,
    user_code: String(a.user_code ?? ""),
    link: complete,
    expires_at: Date.now() + (Number(a.expires_in) || 300) * 1e3,
    // RFC 8628 §3.2: five seconds when the server names no interval.
    interval_ms: (Number.isFinite(Number(a.interval)) ? Number(a.interval) : 5) * 1e3
  };
  log(
    `sign in from another device: ${code.link} (code ${code.user_code}, valid until ${utcTime(code.expires_at)})`
  );
  return code;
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
  return new Promise((resolve11) => {
    if (!Number.isInteger(port)) return resolve11(false);
    const sock = connect({ host: "127.0.0.1", port });
    const done2 = (v) => {
      sock.destroy();
      resolve11(v);
    };
    sock.setTimeout(timeoutMs, () => done2(false));
    sock.once("connect", () => done2(true));
    sock.once("error", () => done2(false));
  });
}
function readAuthLock() {
  try {
    return JSON.parse(readFileSync15(authLockPath(), "utf8"));
  } catch {
    return null;
  }
}
function writeAuthLock(fields) {
  mkdirSync7(CFG.authDir, { recursive: true, mode: 448 });
  const tmp = `${authLockPath()}.tmp-${process.pid}`;
  const body = JSON.stringify({
    ...fields,
    pid: fields.pid ?? process.pid,
    started_at: fields.started_at ?? Date.now()
  });
  try {
    writeFileSync11(tmp, body, { mode: 384 });
    renameSync4(tmp, authLockPath());
  } catch {
    try {
      unlinkSync7(tmp);
    } catch {
    }
    writeFileSync11(authLockPath(), body, { mode: 384 });
  }
}
function releaseAuthLock(owns) {
  try {
    const l = readAuthLock();
    if (owns && (!l || !owns(l))) return;
    unlinkSync7(authLockPath());
  } catch {
  }
}
var tabMarkPath = (state3) => `${authLockPath()}.tab-${state3}`;
function claimTab(state3) {
  try {
    mkdirSync7(CFG.authDir, { recursive: true, mode: 448 });
    writeFileSync11(tabMarkPath(state3), "", { flag: "wx", mode: 384 });
    return true;
  } catch {
    return false;
  }
}
function sweepTabMarks() {
  const prefix = `${basename(authLockPath())}.tab-`;
  try {
    for (const f of readdirSync3(dirname4(authLockPath()))) {
      if (f.startsWith(prefix)) unlinkSync7(join11(dirname4(authLockPath()), f));
    }
  } catch {
  }
}

// js/bridge/oauth/callback.ts
import { createServer } from "node:http";
var PAGE_HOLD_MS = 2e4;
function bindCallback(port) {
  return new Promise((resolve11, reject) => {
    let handOff = null;
    let received = null;
    let browser = null;
    let mint = null;
    let loginKey = "";
    const deliver2 = (v) => {
      if (handOff) handOff(v);
      else received = v;
    };
    const esc2 = (s) => String(s).replace(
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
    const server = createServer((req, res) => {
      const u = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);
      if (u.pathname === "/login" && mint && loginKey && u.searchParams.get("k") === loginKey) {
        mint().then(
          (to) => {
            res.writeHead(302, { location: to, "cache-control": "no-store" });
            res.end();
          },
          (e) => {
            res.writeHead(502, { "content-type": "text/html; charset=utf-8" });
            res.end(words(CALLBACK).loginUnreachable(esc2(errorMessage(e))));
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
      if (err) tellBrowser(words(CALLBACK).refused(esc2(err)));
      else setTimeout(() => tellBrowser(words(CALLBACK).stillRunning()), PAGE_HOLD_MS).unref();
      deliver2({ code: u.searchParams.get("code"), state: u.searchParams.get("state"), err });
    });
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      server.removeListener("error", reject);
      server.on("error", (e) => log(`callback server: ${e.message}`));
      resolve11({
        port,
        report: (failure2) => tellBrowser(
          failure2 ? words(CALLBACK).failed(esc2(failure2)) : words(CALLBACK).authenticated()
        ),
        close: () => {
          tellBrowser(words(CALLBACK).abandoned());
          server.close();
        },
        serveLogin: (key, fn) => {
          loginKey = key;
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
          const settle = (v) => {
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
          if (received && settle(received)) return;
          received = null;
          handOff = settle;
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
  const named2 = CFG.deviceClientId || DEVICE_CLIENT_ID;
  const id = clientId ?? named2;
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
    if (id !== named2) return await codeThrough(meta, redirectUri, void 0);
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
import { readFileSync as readFileSync16, renameSync as renameSync5, writeFileSync as writeFileSync12 } from "node:fs";
var freshPath = () => `${authLockPath()}.device`;
function callerCode(state3) {
  try {
    const f = JSON.parse(readFileSync16(freshPath(), "utf8"));
    return state3 && f.state === state3 ? f.code : void 0;
  } catch {
    return void 0;
  }
}
var later = (a, b) => !a || b && b.expires_at > a.expires_at ? b : a;
async function joinedPending(meta, l, note2) {
  const stale = later(l.device, callerCode(l.state));
  const device = stale && stale.expires_at <= Date.now() ? await renewed(meta, l, stale) : stale;
  return new AuthPending(l.authorize_url, note2, device ?? l.device_unset);
}
async function renewed(meta, l, stale) {
  const alive2 = (c) => c && c.expires_at > Date.now() ? c : void 0;
  let code;
  try {
    code = await issueDeviceCode(meta, stale.client_id);
  } catch (e) {
    log(`no fresh code for sign-in from another device: ${errorMessage(e)}`);
    return alive2(stale);
  }
  const other = callerCode(l.state);
  if (other && other.device_code !== stale.device_code) return alive2(other);
  const fresh = { ...code, interval_ms: Math.max(code.interval_ms, stale.interval_ms) };
  return keepCallerCode(l.state, fresh) ? fresh : alive2(stale);
}
function keepCallerCode(state3, code) {
  const tmp = `${freshPath()}.tmp-${process.pid}`;
  try {
    writeFileSync12(tmp, JSON.stringify({ state: state3, code }), { mode: 384 });
    renameSync5(tmp, freshPath());
    return true;
  } catch (e) {
    log(`code for sign-in from another device not kept: ${errorMessage(e)}`);
    return false;
  }
}
function callerCodeDead(state3, dead) {
  if (callerCode(state3)?.device_code === dead.device_code) keepCallerCode(state3, dead);
}

// js/bridge/oauth/discovery.ts
import { spawn } from "node:child_process";
import { join as join12 } from "node:path";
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
  const path = u.pathname === "/" ? "" : u.pathname;
  candidates.push(`${u.origin}/.well-known/oauth-protected-resource${path}`);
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
  const [cmd, args] = process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? windowsOpener(url) : ["xdg-open", [url]];
  const manually = (e) => log(`could not open a browser (${errorMessage(e)}) — open the URL above manually`);
  try {
    const child = spawn(cmd, args, { stdio: "ignore", detached: true });
    child.on("error", manually);
    child.unref();
  } catch (e) {
    manually(e);
  }
}
function windowsOpener(url) {
  const powershell = join12(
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
var pauses = (v, fallback) => (v || fallback).split(",").map(Number).filter((n2) => Number.isFinite(n2) && n2 >= 0);
var DEAD_RECHECK_MS = pauses(process.env[envName("BRIDGE_DEAD_RECHECK_MS")], "1000,2000");
var LOST_RETRY_MS = Number(process.env[envName("BRIDGE_LOST_RETRY_MS")]) || 1e3;
var KEEPALIVE_MS = Number(process.env[envName("BRIDGE_KEEPALIVE_MS")]) || 6e4;
var IN_CALL_WAIT_MS = Number(process.env[envName("BRIDGE_IN_CALL_WAIT_MS")]) || 1e4;
var ORPHAN_FLOW_MS = Number(process.env[envName("BRIDGE_ORPHAN_FLOW_MS")]) || 5 * 6e4;
var pauseUntil = (signal, ms) => new Promise((r) => {
  const done2 = () => {
    clearTimeout(t);
    signal.removeEventListener("abort", done2);
    r();
  };
  const t = setTimeout(done2, ms);
  signal.addEventListener("abort", done2, { once: true });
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
  const pause = (ms) => pauseUntil(halt.signal, ms);
  const fresh = async (clientId) => {
    try {
      const code = await codeThrough(meta, redirectUri, clientId);
      return halt.signal.aborted ? null : code;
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
  const newer2 = (code) => {
    const r = caller.latest();
    return r && r.device_code !== code.device_code && r.expires_at > code.expires_at ? r : null;
  };
  const dies = (code) => {
    const dead = { ...code, expires_at: Date.now() };
    onCode(dead);
    caller.dead(dead);
    return dead;
  };
  const run = async () => {
    if (!deviceOffered(meta)) {
      tellFirst(null);
      return never;
    }
    let code = resume && (!renew || resume.expires_at > Date.now()) ? resume : await fresh(resume?.client_id);
    tellFirst(code ?? unset2 ?? null);
    if (unset2) return giveUp();
    onCode(code);
    let clientId = code?.client_id ?? resume?.client_id;
    for (; ; ) {
      while (!code) {
        await pause(REISSUE_PAUSE_MS);
        if (halt.signal.aborted) return never;
        code = await fresh(clientId);
        if (unset2) return giveUp();
        if (code) onCode(code);
      }
      clientId = code.client_id;
      await pause(code.interval_ms);
      if (halt.signal.aborted) return never;
      const taken = newer2(code);
      if (taken) {
        debug(`device poll: taking the code ${taken.user_code} a caller issued`);
        code = { ...taken, interval_ms: Math.max(taken.interval_ms, code.interval_ms) };
        onCode(code);
        continue;
      }
      if (Date.now() < code.expires_at) {
        try {
          await tokenRequest(meta, {
            grant_type: DEVICE_GRANT,
            device_code: code.device_code,
            client_id: code.client_id,
            resource: resourceOf(meta)
          });
          return;
        } catch (e) {
          const word2 = e instanceof TokenError ? e.oauthError : void 0;
          if (word2 === "access_denied") {
            throw new Error("authorization refused on the other device", { cause: e });
          }
          if (word2 === "slow_down") {
            code = { ...code, interval_ms: code.interval_ms + SLOW_DOWN_MS };
            onCode(code);
          } else if (word2 && word2 !== "authorization_pending") {
            code = dies(code);
          } else if (!word2) debug(`device poll: ${errorMessage(e)} — asking again`);
        }
      }
    }
  };
  const landed = run();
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
var loginLink = (port, key) => `http://127.0.0.1:${port}/login?k=${key}`;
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
var firstCode = (first) => new Promise((resolve11) => {
  const t = setTimeout(() => resolve11(void 0), DEVICE_FIRST_WAIT_MS);
  t.unref?.();
  void first.then((c) => {
    clearTimeout(t);
    resolve11(c ?? void 0);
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
  while (Date.now() < deadline && await portListening(port)) await sleep(100);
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
    await sleep(100);
  }
}
async function interactiveFlow(meta, judged, note2, wantTab = true, renew = true) {
  const over = grantPrint(judged);
  const back = grantBack(over);
  if (back) return back;
  const standing = readAuthLock();
  if ((published(standing) || older(standing)) && pidAlive(standing.pid) && await portListening(standing.callback_port)) {
    debug(`joining the login held by pid ${standing.pid}`);
    throw await joinedPending(meta, handOut(standing, wantTab), note2);
  }
  let callback = null;
  if (published(standing)) {
    const cb = await bindOrNull(standing.callback_port);
    const still = cb ? readAuthLock() : null;
    if (cb && published(still) && still.state === standing.state) {
      try {
        writeAuthLock({ ...still, pid: process.pid });
      } catch (e) {
        cb.close();
        throw e;
      }
      log(
        `the bridge that published this login (pid ${standing.pid}) is gone — listening on its link, so the tab the human has still lands:
  ${still.authorize_url}`
      );
      grantLog(
        `authorization flow of pid ${standing.pid} (gone) taken over on the same link — waiting for the human`
      );
      const first = runFlow(meta, cb, still, wantTab, renew);
      throw new AuthPending(still.authorize_url, note2, await firstCode(first));
    }
    if (cb && published(still)) {
      cb.close();
      return interactiveFlow(meta, judged, note2, wantTab, renew);
    }
    callback = cb;
  }
  if (published(standing) && !callback) {
    const taken = readAuthLock();
    if (published(taken) && taken.state === standing.state && pidAlive(taken.pid) && await portListening(taken.callback_port)) {
      throw await joinedPending(meta, handOut(taken, wantTab), note2);
    }
    debug(
      `the published login's port ${standing.callback_port} is held by a foreign process — its link can land nowhere; publishing a new login`
    );
  } else if (standing && !standing.authorize_url && pidAlive(standing.pid) && await portListening(standing.callback_port)) {
    const found = await linkOn(standing.callback_port);
    if (found) throw await joinedPending(meta, handOut(found, wantTab), note2);
  }
  for (let rung = 0; rung < CALLBACK_PORT_RUNGS && !callback; rung++) {
    callback = await bindOrNull(callbackPort(rung));
    if (callback) break;
    const found = await linkOn(callbackPort(rung));
    if (found) throw await joinedPending(meta, handOut(found, wantTab), note2);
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
      authorize_url: loginLink(callback.port, b64url(randomBytes4(18))),
      state: b64url(randomBytes4(24)),
      verifier: b64url(randomBytes4(48)),
      grant: over
    };
    sweepTabMarks();
    writeAuthLock(login);
    grantLog("authorization flow published — waiting for the human");
    const first = runFlow(meta, callback, login, wantTab);
    started = true;
    throw new AuthPending(login.authorize_url, note2, await firstCode(first));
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
  const key = login.authorize_url.slice(linkPrefix(login.callback_port).length);
  const answered2 = () => {
    const record = readAuthLock();
    const client = loadStore2().client;
    if (record?.state === login.state && client && client.client_id === record.client_id)
      saveStore2({ client: { ...client, sign_in_pending: false } });
  };
  cb.serveLogin(key, async () => {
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
    (code, unset2) => {
      const current = readAuthLock();
      if (current && ours(current)) {
        writeAuthLock({ ...current, device: code ?? void 0, device_unset: unset2 });
      }
    },
    {
      latest: () => callerCode(login.state),
      dead: (code) => callerCodeDead(login.state, code)
    },
    renew
  );
  let flow = null;
  flow = (async () => {
    try {
      const codePromise = cb.waitForCode(login.state);
      if (openTab) openTabOnce(login);
      const code = await Promise.race([codePromise, cameBack, device.landed.then(() => null)]);
      if (code === null) {
        releaseAuthLock(ours);
        log("signed in from another device — tokens saved for every local agent");
        grantLog("authorization complete (another device)");
        return;
      }
      answered2();
      device.stop();
      const record = readAuthLock();
      const clientId = (record?.state === login.state ? record.client_id : void 0) || CFG.staticClientId || loadStore2().client?.client_id || "";
      log("authorization code received — exchanging for tokens");
      await tokenRequest(meta, {
        grant_type: "authorization_code",
        code,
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
      if (message.startsWith("authorization refused:")) answered2();
      const record = readAuthLock();
      const clientId = record?.state === login.state ? record.client_id : void 0;
      const refused = e instanceof TokenError && [400, 401, 403].includes(e.status) || message.startsWith("authorization refused:");
      if (refused && /invalid_client|unknown[\s_-]+client(?:[\s_-]*id)?/i.test(message) && clientId && loadStore2().client?.client_id === clientId) {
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
      if (RELEASE_GAP_MS) await sleep(RELEASE_GAP_MS);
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

// js/bridge/preinitialize.ts
var g = scoped(() => ({
  phase: "inactive",
  arrived: false,
  waiters: [],
  timer: null
}));
var WAIT_MS2 = Number(process.env[envName("BRIDGE_PRE_INIT_WAIT_MS")]) || 1e4;
var LIMIT = 256;
var failure = (reason) => new UpstreamError(reason, "http", null, UpstreamError.NOT_SENT);
function finish(reason) {
  if (g.timer) clearTimeout(g.timer);
  g.timer = null;
  for (const waiter of g.waiters.splice(0)) {
    if (reason) waiter.reject(failure(reason));
    else waiter.resolve();
  }
}
async function awaitPreinitialize() {
  if (g.phase === "inactive" || g.phase === "open" || g.phase === "failed") return;
  if (g.phase === "expired") throw failure("initialize did not arrive");
  if (g.phase === "closed") throw failure("session closed before initialize");
  if (g.waiters.length >= LIMIT) throw failure("initialize queue full");
  await new Promise((resolve11, reject) => {
    g.waiters.push({ resolve: resolve11, reject });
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
var state = scoped(() => ({ pending: 0, serial: 0, active: null }));
async function withRestoredCarrier(run, request) {
  let serial = 0;
  let sent = false;
  let release;
  const deadline = Date.now() + CFG.timeoutMs;
  while (state.active) {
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
        state.active,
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
  if (state.pending) {
    serial = state.pending;
    state.active = new Promise((resolve11) => {
      release = resolve11;
    });
  }
  try {
    const carrier = {
      carry() {
        sent = !!serial;
        return !!serial;
      },
      answer(message) {
        if (sent && request.id !== void 0 && message.id === request.id && (message.result !== void 0 || message.error !== void 0) && state.pending === serial)
          state.pending = 0;
      }
    };
    for (; ; ) {
      try {
        await run(carrier);
        break;
      } catch (e) {
        if (!(serial && !sent && e instanceof DownError && e.outcome === UpstreamError.NOT_SENT))
          throw e;
        const remaining = deadline - Date.now();
        if (remaining <= e.waitMs) throw e;
        await new Promise((resolve11) => setTimeout(resolve11, Math.max(1, e.waitMs)));
      }
    }
  } finally {
    if (serial) {
      state.active = null;
      release?.();
    }
  }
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
  for (const ask2 of [...S5.asking]) ask2();
};
function stayAt(left) {
  const now2 = Date.now();
  if (S5.stay) S5.spent += now2 - S5.from;
  const me = { left };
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
var gateOf = (server) => {
  let g2 = gates.get(server);
  if (!g2) gates.set(server, g2 = { probe: null, waiting: 0, returns: 0, out: 0, turns: [] });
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
async function throughGate(server, knock, kind2 = "return") {
  const g2 = gateOf(server);
  if (kind2 === "tail") {
    const end = stayAt(() => 0);
    try {
      await probeOutcome(g2);
      await turn(g2);
    } finally {
      end();
    }
    return knocked(g2, knock);
  }
  if (kind2 === "open" && !g2.probe && g2.waiting === 0 && g2.out < AT_ONCE) {
    g2.out++;
    return knocked(g2, knock);
  }
  if (kind2 === "return" && !g2.probe && g2.returns === 0) {
    log("return gate: this session is the machine's probe");
    g2.returns++;
    const run = slot(g2).then(() => knocked(g2, knock));
    g2.probe = run.then(
      () => null,
      (e) => e instanceof DownError ? e : null
    );
    try {
      return await run;
    } finally {
      await g2.probe;
      g2.probe = null;
      g2.returns--;
    }
  }
  if (kind2 === "return") g2.returns++;
  const came = Date.now();
  try {
    g2.waiting++;
    try {
      const forProbe = stayAt(() => kind2 === "return" ? drawnLater(g2) : 0);
      try {
        await probeOutcome(g2);
      } finally {
        forProbe();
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
          await sleep(wait);
        } finally {
          delayed();
        }
      }
      const from = Date.now();
      await slot(g2);
      const now2 = Date.now();
      log(`return gate: admitted after ${now2 - came} ms (waited for slot ${now2 - from} ms)`);
    } finally {
      g2.waiting--;
    }
    return await knocked(g2, knock);
  } finally {
    if (kind2 === "return") g2.returns--;
  }
}

// js/bridge/seatsession.ts
var bound = /* @__PURE__ */ new Map();
var mainSeat = () => null;
var mainSeatIdBy = (read3) => {
  mainSeat = read3;
};
function seatBoundIn(session, seat = mainSeat()) {
  if (session && seat) bound.set(seat, session);
}
function boundByHeaderSign(s) {
  s.standingSession = s.sessionId;
  seatBoundIn(s.sessionId);
  log(
    `standing bound by the handshake header (${s.standing?.name ?? "unnamed"}) — no register replay`
  );
}
function sessionEnded(session) {
  for (const [seat, s] of bound) if (s === session) bound.delete(seat);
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
    const pause = retryAfterMs(res.headers.get("retry-after"), body);
    throw downHttp(gate.knock, res.status, body.slice(0, 300), pause);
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
  const server = CFG.serverUrl;
  const mine = [...kept2.values()].filter((c) => c.server === server);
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
  let outcome;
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
    outcome = `HTTP ${res.status}`;
  } catch (e) {
    if (e instanceof DownError) return keep2(c);
    const timedOut = e?.name === "TimeoutError";
    outcome = timedOut ? `no answer within ${CLOSE_MS}ms` : errorMessage(e);
  }
  note(`closing upstream session ${s.id} (${why}): ${outcome}`);
}

// js/bridge/statusheard.ts
var S6 = scoped(() => ({ told: /* @__PURE__ */ new Set(), later: [] }));
var MAX = 8;
function hearLater(text4) {
  S6.later = [...S6.later, text4];
}
function toldTrim(doing) {
  const told = S6.told;
  told.add(doing);
  for (const d of told) if (told.size > MAX) told.delete(d);
}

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

// js/bridge/toolsync.ts
var LIST_CHANGED = "notifications/tools/list_changed";
var T2 = scoped(() => ({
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
  if (T2.told && !again) return;
  T2.told = true;
  log(`${why} — telling the harness (tools/list_changed)`);
  emit2({ jsonrpc: "2.0", method: LIST_CHANGED });
}
function heardListChanged(sent, emit2) {
  T2.actions.clear();
  if (T2.listing.has(sent)) return void T2.heldBack.add(sent);
  tell2(emit2, `the server said its tool list changed (answering ${sent?.method})`);
}

// js/shared/seat.ts
var normKarta = (k) => String(k ?? "").trim().replace(/^#/, "");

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
var state2 = scoped(() => ({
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
  const back = !opens && !!state2.sessionId && state2.returned === state2.sessionId;
  const got = await throughGate(CFG.serverUrl, knock, back ? "tail" : "return");
  state2.returned = state2.sessionId === state2.goneSession ? null : state2.sessionId;
  return got;
}
function letGo(why) {
  const id = state2.sessionId;
  state2.sessionId = null;
  state2.sessionToken = null;
  state2.returned = null;
  if (!id || id === state2.goneSession) return Promise.resolve();
  return closeSession({ id, token: bearer(), protocolVersion: state2.protocolVersion }, why);
}
function standingHeader() {
  const s = state2.standing;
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
var bearer = () => CFG.pat ?? loadStore2().tokens?.access_token ?? null;
var seatLeft = () => false;
var seatLeftJudgedBy = (judge) => {
  seatLeft = judge;
};
var NO_CARRIER = { carry: () => false, answer: () => {
} };
var post2 = async (msg, heard, internal = false) => {
  if (msg.method !== "initialize" && !unnamedSeatRefusal(msg)) await awaitPreinitialize();
  return withCapabilities(
    msg,
    heard,
    (m, h, caps) => internal ? postOnceInner(m, h, caps, NO_CARRIER) : postOnce(m, h, caps)
  );
};
async function postOnce(msg, heard, caps) {
  await withRestoredCarrier((carrier) => postOnceInner(msg, heard, caps, carrier), msg);
}
async function postOnceInner(msg, heard, caps, carrier) {
  let answered2 = false;
  let boundByHeader = null;
  let answerSession = null;
  const noteBinding = (answer) => {
    if (!boundByHeader || !boundByHandshake(answer)) return;
    if (standingHeader() !== boundByHeader || state2.places.length > 0) return;
    if (seatLeft()) return;
    if (!answerSession || state2.sessionId !== answerSession) return;
    boundByHeaderSign(state2);
  };
  const onMessage = (m) => {
    carrier.answer(m);
    if (msg.method && msg.id !== void 0 && m.id === msg.id) answered2 = true;
    if (answerSession && answerSession === state2.sessionId && msg.id !== void 0 && m.id === msg.id && (msg.method !== "initialize" || !!m.result && !m.error)) {
      noteSessionChange(state2.confirmedSession, answerSession);
      state2.confirmedSession = answerSession;
    }
    if (boundByHeader && msg.id !== void 0 && m.id === msg.id) noteBinding(m);
    if (isListChanged(m)) heardListChanged(msg, emit);
    else heard(m);
  };
  const requireAnswer = () => {
    if (msg.method && msg.id !== void 0 && !answered2)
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
    accept: "application/json, text/event-stream"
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
  if (isInit && state2.sessionId) {
    log(`initialize under a held session id (${state2.sessionId}) — sent without it`);
    void letGo("the harness re-initialized");
  }
  const sentSession = state2.sessionId;
  if (sentSession) headers2["mcp-session-id"] = sentSession;
  if (state2.protocolVersion) headers2["mcp-protocol-version"] = state2.protocolVersion;
  boundByHeader = isInit ? standingHeader() : null;
  if (boundByHeader) headers2["x-nks-standing"] = boundByHeader;
  if (caps) headers2[CAPABILITIES_HEADER] = caps;
  const sent = isInit ? { ...msg, params: withHintsAsked(withFieldsAsked(msg.params)) } : msg;
  const send2 = () => {
    return namedFetch(CFG.serverUrl, {
      method: "POST",
      headers: carrier.carry() ? { ...headers2, "x-context-restored": "1" } : headers2,
      body: JSON.stringify(sent),
      signal: AbortSignal.timeout(CFG.timeoutMs)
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
    const err = e;
    const timedOut = err.name === "TimeoutError";
    const code = errorCode(e);
    const message = errorMessage(e);
    const tls = TLS_REFUSALS.has(code ?? "");
    const reason = timedOut ? `no answer within ${CFG.timeoutMs}ms` : (code && !message.includes(code) ? `${message} (${code})` : message) + (tls ? " — the server's certificate is not trusted on this machine (a corporate TLS inspection?); give the bridge the organisation's CA in NODE_EXTRA_CA_CERTS" : "");
    const neverLeft = !timedOut && (tls || NEVER_LEFT.has(code ?? ""));
    const outcome = neverLeft ? UpstreamError.NOT_SENT : UpstreamError.UNKNOWN;
    const again = !timedOut && !tls;
    const down = neverLeft && !tls;
    if (!down) {
      gate.knock.release();
      throw new UpstreamError(`upstream unreachable: ${reason}`, "network", null, outcome, again);
    }
    throw new DownError(`upstream unreachable: ${reason}`, outcome, again, failed(gate.knock, 0));
  }
  noteServerDate(res);
  if (DOWN_HTTP.has(res.status)) {
    const body = await res.text().catch(() => "");
    const pause = retryAfterMs(res.headers.get("retry-after"), body);
    throw downHttp(gate.knock, res.status, body.slice(0, 300), pause);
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
    state2.goneSession = sentSession;
    if (state2.returned === sentSession) state2.returned = null;
    throw new UpstreamError("session expired upstream", "session", null, UpstreamError.NOT_SENT);
  }
  const sid = res.headers.get("mcp-session-id");
  if (sid && (isInit || sentSession === state2.sessionId)) {
    if (sid !== state2.sessionId && !isInit) {
      log(
        `upstream replaced the session mid-call (${state2.sessionId} -> ${sid}) — this call may have gone unattributed`
      );
    }
    if (sid !== state2.sessionId) {
      noteOpened(sid);
    }
    state2.sessionId = sid;
    state2.sessionToken = token;
  }
  answerSession = sid ?? sentSession ?? state2.sessionId;
  if (res.status === 202 || res.status === 204) {
    requireAnswer();
    return;
  }
  if (!res.ok) {
    const text5 = (await res.text().catch(() => "")).slice(0, 300);
    throw new UpstreamError(
      `upstream HTTP ${res.status}: ${text5}`,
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
  const text4 = await res.text();
  if (text4.trim()) {
    try {
      onMessage(JSON.parse(text4));
    } catch {
      throw new UpstreamError(`upstream sent unparseable JSON: ${text4.slice(0, 200)}`, "http");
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
      if (!state2.initParams) throw new UpstreamError("session lost before initialize", "session");
      log("upstream session lost — re-initializing transparently");
      void letGo("re-initialize");
      const id = `${ID_PREFIX}bridge-reinit-${++state2.reinitCounter}`;
      let result = null;
      await throughReturn(
        () => post2({ jsonrpc: "2.0", id, method: "initialize", params: state2.initParams }, (m) => {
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
      if (got.result?.protocolVersion) state2.protocolVersion = got.result.protocolVersion;
      if (got.result) saveServerCache({ init: got.result });
      await post2({ jsonrpc: "2.0", method: "notifications/initialized" }, () => {
      });
      log(`session re-established (${state2.sessionId || "no session id"})`);
      for (const hook of reinitHooks) void hook();
    } finally {
      reinit.inFlight = null;
    }
  })();
  return reinit.inFlight;
}

// js/bridge/fields.ts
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
  opened: is.bool
};

// js/shared/canon.ts
import { realpathSync as realpathSync2 } from "node:fs";
import { sep as sep2 } from "node:path";
function canonDir(p) {
  let real2 = p;
  try {
    real2 = realpathSync2.native(p);
  } catch {
  }
  while (real2.length > 1 && (real2.endsWith("/") || real2.endsWith(sep2))) real2 = real2.slice(0, -1);
  return real2;
}
var sameDir = (a, b) => !!a && !!b && (a === b || canonDir(a) === canonDir(b));

// js/shared/mindslice.ts
var C2 = scoped(() => ({
  entries: /* @__PURE__ */ new WeakMap(),
  listing: null,
  realms: /* @__PURE__ */ new Map()
}));
function sliceIn(text4) {
  let best = -1;
  for (const lang2 of LANGS) {
    for (const mark of [STANDARDS_SLICE[lang2].mark(), MIND_SLICE[lang2].mark()]) {
      if (text4.startsWith(mark)) return text4;
      const at2 = text4.indexOf(`
${mark}`);
      if (at2 >= 0 && (best < 0 || at2 < best)) best = at2;
    }
  }
  return best >= 0 ? text4.slice(best + 1) : null;
}

// js/shared/clients.ts
var OPENCODE_CLIENT = CLIENTS.opencode;
var PI_CLIENT = CLIENTS.pi;
var HARNESS_VERSION_ENV = envName("HARNESS_VERSION");
var SKILLS_ROOT_ENV = envName("SKILLS_ROOT");

// js/bridge/client.ts
var clientInfo = () => state2.initParams?.clientInfo;
function harnessName() {
  const info = clientInfo();
  return typeof info?.name === "string" ? info.name : "";
}

// js/bridge/secretary-seat.ts
var S7 = scoped(() => ({
  refused: false,
  screenedBySeat: /* @__PURE__ */ new Map()
}));
var seatKey = (p) => typeof p === "string" ? p : keyOf(String(p.realm ?? ""), normKarta(p.karta), String(p.name ?? ""));
function isServerScreened(place) {
  if (place) return Boolean(S7.screenedBySeat.get(seatKey(place)));
  for (const id of S7.screenedBySeat.values()) {
    if (id) return true;
  }
  return false;
}

// js/bridge/places.ts
var extras = scoped(() => /* @__PURE__ */ new Map());
var keyOfPlace = (s) => keyOf(s.realm, s.karta, s.name ?? "");
var extraPlaces = () => [...extras.values()];
var extraIn = (realm) => extraPlaces().find((p) => sameRealm(p.standing.realm, realm));
function extraOf(realm, karta, name) {
  const p = extraIn(realm);
  return p && String(p.standing.karta) === normKarta(karta) && (p.standing.name ?? "") === normName(name) ? p : void 0;
}
var besideWord = (data) => emit({
  jsonrpc: "2.0",
  method: "notifications/message",
  params: { level: "info", logger: LOGGERS.channel, data }
});
function dropExtra(key, reason, forget, as, ended = false) {
  const p = extras.get(key);
  if (!p) return;
  extras.delete(key);
  const former = formerKeysOf(key);
  const handover = !forget && !as ? handoverReason() : null;
  if (handover) {
    p.door.broadcast({ kind: "handover", key, text: handover });
    p.door.handedOver = true;
    p.door.close();
    return standingLog(`handed over ${key} beside the channel: ${handover}`);
  }
  if (as === "own") {
    if (ended) p.door.dropBatches();
    else p.door.flushBatches();
    p.door.broadcast({ kind: "released", key, text: reason, own: true, ...ended && { ended } });
  } else if (as === "beside")
    p.door.broadcast({ kind: "released", key, text: reason, beside: true });
  p.door.close();
  if (forget) {
    dropHoldRecord(key);
    state2.places = state2.places.filter((s) => keyOfPlace(s) !== key);
  }
  standingLog(`released ${key}: ${reason}${forget ? " (record dropped)" : ""}`);
  if (!handoverReason())
    for (const k of [key, ...former]) besideWord({ kind: "beside-gone", key: k, text: reason });
}
function dropAllExtras(reason, forget, own = false, ended = false) {
  for (const k of [...extras.keys()])
    dropExtra(k, reason, forget, own || ended ? "own" : void 0, ended);
  if (forget) state2.places = [];
}

// js/bridge/caseexit.ts
var LEAVE_CAP_MS = Number(process.env[envName("CASE_LEAVE_MS")]) || 1500;
var joined = scoped(() => /* @__PURE__ */ new Map());

// js/bridge/muxtick.ts
var GAP_MS = Number(process.env[envName("PULSE_GAP_MS")]) || 3e4;

// js/bridge/personmark.ts
var M = scoped(() => ({
  /** Marks the server took per seat, newest last (a refusal arriving later withdraws one). */
  accepted: /* @__PURE__ */ new Map(),
  /** Marks queued for the tact, not on the wire yet: memory only, never written as accepted. */
  handed: /* @__PURE__ */ new Map(),
  refused: /* @__PURE__ */ new Set()
}));
var T3 = scoped(() => ({ handed: /* @__PURE__ */ new Set(), taken: /* @__PURE__ */ new Set(), refused: false }));

// js/bridge/muxsub.ts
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
var entryOf = (channel, id, fields) => ({
  channel_id: channel,
  ...id ? { standing_id: id } : {},
  ...fields
});

// js/bridge/muxhold.ts
var muxes = /* @__PURE__ */ new Map();
var replay = null;
var onFellBack = (fn) => void (replay = fn);
var at = (url) => {
  const secret = url ? secretOf(url) : null;
  const m = url && secret ? muxes.get(muxUrlOf(url)) : void 0;
  return m && secret ? { m, secret } : null;
};
function tickFor(url, scope, fields, lost) {
  const h = at(url);
  const s = h?.m.heldOf(h.secret);
  if (!h || !s || !h.m.carries(h.secret)) return false;
  if (!s.live || !s.channel) return holdEarly(s, { url: url ?? "", scope, fields, lost }), true;
  const seats = seatsFor(s, scope);
  for (const id of seats) h.m.ticker.put(entryOf(s.channel, id, fields), lost);
  return seats.length > 0;
}
var onDispatcher = (url) => {
  const h = at(url);
  return !!h && h.m.carries(h.secret);
};
var liveOnDispatcher = (url) => {
  const h = at(url);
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
  const expired = new Promise((resolve11) => {
    timer = setTimeout(() => resolve11(late2()), ms);
    timer.unref?.();
  });
  return Promise.race([inTurn(url, () => fn(until)), expired]).finally(() => clearTimeout(timer));
}

// js/bridge/statuspost.ts
function cutOf2(sent, doing) {
  const head = doing.replace(/…$/, "").trimEnd();
  return sent.startsWith(head) ? sent.slice(head.length).trim() : "";
}
var trimOf = (sent, doing, message) => ({
  doing,
  message,
  cut: cutOf2(sent, doing)
});
var TRIMMED = "trimmed_to_limit";
var LIMIT2 = 64;
var obj3 = (v) => v && typeof v === "object" ? v : {};
function trimToWord(text4, max) {
  const chars = [...text4];
  const head = chars.slice(0, max - 1).join("");
  const cut = chars[max - 1] === " " ? head.length : head.lastIndexOf(" ");
  return (cut > 0 ? head.slice(0, cut) : head).trimEnd() + "…";
}
function acceptedIn(body, sent) {
  let parsed = {};
  try {
    parsed = obj3(JSON.parse(body));
  } catch {
  }
  const warnings = Array.isArray(parsed.warnings) ? parsed.warnings : [];
  const w = obj3(warnings.find((x) => obj3(x).code === TRIMMED));
  const told = typeof parsed.doing === "string" ? parsed.doing : null;
  if (!w.code) return told === null ? {} : { doing: told };
  const doing = told ?? trimToWord(sent, LIMIT2);
  const message = typeof w.message === "string" ? w.message.trim() : "";
  return { doing, trimmed: trimOf(sent, doing, message) };
}
function byTick(url, text4, scope) {
  if (!tickFor(url, scope, { status: text4 })) return null;
  if ([...text4].length <= LIMIT2) return { ok: true, body: "", doing: text4 };
  const doing = trimToWord(text4, LIMIT2);
  toldTrim(doing);
  return { ok: true, body: "", doing, trimmed: trimOf(text4, doing, "") };
}
async function publishStatusTo(url, text4, timeoutMs = 5e3, standingId = null) {
  const ticked = byTick(url, text4, standingId);
  if (ticked) return ticked;
  const w = words(STATUS_POST);
  if (onDispatcher(url))
    return { ok: false, body: liveOnDispatcher(url) ? w.seatUnnamed() : w.notSubscribed() };
  return inTurnWithin(
    url,
    timeoutMs,
    (until) => postStatus(url, text4, until, standingId),
    () => ({ ok: false, body: late() })
  );
}
var late = () => words(STATUS_POST).noAnswer(words(STATUS_POST).late());
async function postStatus(url, text4, until, standingId) {
  const left = until - Date.now();
  if (left <= 0) return { ok: false, body: late() };
  const signal = AbortSignal.timeout(left);
  const post3 = () => namedFetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(
      typeof standingId === "string" ? { text: text4, standing_id: standingId } : { text: text4 }
    ),
    signal
  });
  let res;
  try {
    res = await post3().catch((e) => {
      if (!closedUnder(e) || signal.aborted) throw e;
      return post3();
    });
  } catch (e) {
    return { ok: false, body: words(STATUS_POST).noAnswer(e.message) };
  }
  const body = (await res.text().catch(() => "")).trim();
  if (res.status === 404) return { ok: false, code: 404, body: words(STATUS_POST).gone(body) };
  if (!res.ok)
    return { ok: false, code: res.status, body: words(STATUS_POST).refused(res.status, body) };
  return { ok: true, body, ...acceptedIn(body, text4) };
}
onFellBack(
  (url, text4, standingId) => inTurn(url, () => postStatus(url, text4, Date.now() + 5e3, standingId), true).then((st) => {
    if (!st.ok) log(`busy line held for the dispatcher not posted: ${st.body}`);
  })
);

// js/bridge/holdwords.ts
var holdWords = () => words(HOLD);

// js/bridge/away.ts
var A = scoped(() => ({ away: false }));

// js/bridge/bbrun.ts
var T4 = scoped(() => ({ turned: false }));

// js/bridge/orderjournal.ts
var KEEP_MS2 = 24 * 36e5;

// js/bridge/orderack.ts
var RETRY_MS = (process.env[envName("ORDER_RETRY_MS")] || "1000,2000,5000,15000,30000,60000").split(",").map(Number).filter((n2) => Number.isFinite(n2) && n2 > 0);
var P = scoped(() => ({ timer: null, step: 0 }));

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

// js/bridge/orderhalt.ts
var HALT_WAIT_MS = Number(process.env[envName("ORDER_HALT_MS")]) || 2e4;
var hookHalt = scoped(() => ({
  active: false,
  stopped: null
}));

// js/bridge/skillset.ts
import { dirname as dirname5, join as join13, resolve as resolve6 } from "node:path";
var BRIDGE_IN_SET = join13(BRIDGE_SKILL, "scripts", BRIDGE_FILE);
var R2 = scoped(() => ({ identity: "", root: null, missing: "" }));

// js/bridge/skillwatch.ts
var W2 = scoped(() => ({
  announced: /* @__PURE__ */ new Map(),
  checkedAt: 0,
  disk: "",
  installed: void 0,
  pending: false,
  missingSince: null,
  unsettled: false
}));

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

// js/bridge/realmapi.ts
import { readFileSync as readFileSync17 } from "node:fs";
import { join as join14 } from "node:path";
var LIST_MS = Number(process.env[envName("BRIDGE_REALMS_MS")]) || 15e3;
var seen = scoped(() => ({ url: null }));
var keptFile = () => join14(CFG.authDir, "api-base.json");
var kept3 = scoped(() => ({ api: null }));
function keptApi() {
  try {
    const k = JSON.parse(readFileSync17(keptFile(), "utf8"));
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
var sameServer = (server) => serverOf(server) !== null && serverOf(server) === serverOf(CFG.serverUrl);
function apisOf() {
  const out2 = [];
  if (H2.currentUrl) out2.push(apiBase(H2.currentUrl));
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
var unset = (v) => v == null || v === false || v === "";
var takingArgs = (args) => Object.keys(args).filter((k) => !STATUS_ONLY_ARGS.has(k) && !unset(args[k]));

// js/bridge/status.ts
var S8 = scoped(() => ({
  lastPublished: "",
  /** The last accepted line per seat (address key): sent, landed (the answer's doing) and trim. */
  accepted: /* @__PURE__ */ new Map()
}));

// js/bridge/context-state.ts
var S9 = scoped(() => ({ pending: null, fault: null }));

// js/shared/realitymigrate.ts
var C3 = scoped(() => ({ populated: /* @__PURE__ */ new Map() }));

// js/shared/reposigns.ts
import { readFileSync as readFileSync18, statSync as statSync3 } from "node:fs";
import { dirname as dirname6, join as join15, resolve as resolve7 } from "node:path";

// js/shared/graphslot.ts
var SLUG = String.raw`@[\w.-]+\/[\w.-]*\w`;
var ADDRESS = String.raw`(?:${SLUG}(?=[.-]*(?:$|[\s)\x60'",;.:]))|r\d+(?=$|[\s)\x60'",;.:]))`;
var FRAME = String.raw`[\s\x60'"]*`;
var HEAD = new RegExp(String.raw`^(${ADDRESS})(?:${FRAME}\(${FRAME}(${ADDRESS})${FRAME}\))?`);
var ANY = new RegExp(String.raw`${SLUG}|(?<![\w/])r\d+(?!\w)`, "gu");
var PROSE = new RegExp("^[—–\\-:.(]*\\s*(?!r\\d)\\p{L}", "u");

// js/shared/cover.ts
var formsIn = (pairs, cover) => Object.entries(cover.forms).filter(([, f]) => pairs.has(f.graph) || pairs.has(f.role));
function stampOf2(text4, cover = COVER) {
  const block = coverBlock(text4, cover.root);
  if (block && stamped(block) || Object.values(cover.forms).some((f) => f.stamp.test(text4)))
    return "own";
  if (block) return null;
  return foreignBlock(text4, cover.root) || cover.stampShape.test(text4) ? "foreign" : null;
}
function hasCover(text4, cover = COVER) {
  if (coverBlock(text4, cover.root)) return true;
  const pairs = frontMatter(text4);
  return !!pairs && formsIn(pairs, cover).length > 0;
}
function formOf2(pairs, cover = COVER) {
  const W4 = words(ROOT_SEAT);
  const listed = (keys) => keys.map((k) => `'${k}'`).join(", ");
  const found = formsIn(pairs, cover);
  if (found.length > 1)
    return { why: W4.manyForms(cover.file, listed(found.map(([, f]) => f.graph))) };
  const [lang2, form] = found[0] ?? [];
  const all = [cover.root, ...Object.values(cover.forms).map((f) => f.graph)];
  if (!lang2 || !form) return { why: W4.noForm(cover.file, listed(all)) };
  return { lang: lang2, form };
}

// js/shared/reposigns.ts
var exists = (path) => {
  try {
    statSync3(path);
    return true;
  } catch {
    return false;
  }
};
var text3 = (path) => {
  try {
    return readFileSync18(path, "utf8");
  } catch {
    return null;
  }
};
function repoRoot(dir) {
  let at2 = resolve7(dir);
  for (; ; ) {
    if (exists(join15(at2, ".git"))) return at2;
    const up = dirname6(at2);
    if (up === at2) return null;
    at2 = up;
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
function scopedBinding(dir, ceiling, cover, authDir) {
  if (!cover.bindingFile) return null;
  if (ceiling) migrateLegacyCover(ceiling, cover, authDir);
  return findBindingUpward(dir, cover, authDir, ceiling);
}
function repoSigns(dir, harness, keys = REPO_SIGNS, cover = COVER, authDir) {
  const root = repoRoot(dir);
  const hooks = { "claude-code": false, opencode: false };
  const bound2 = scopedBinding(dir, root, cover, authDir);
  if (bound2) {
    const base = root ?? bound2.dir;
    const hooked2 = {
      "claude-code": startHook(text3(join15(base, keys.settings)), keys.startMark),
      opencode: exists(join15(base, keys.rituals))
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
  const agents = text3(join15(root, cover.file));
  const stamped3 = agents === null ? null : stampOf2(agents, cover);
  const signs = {
    cover: agents !== null && stamped3 !== "foreign" && hasCover(agents, cover),
    stamp: stamped3 === "own",
    hooks: {
      "claude-code": startHook(text3(join15(root, keys.settings)), keys.startMark),
      opencode: exists(join15(root, keys.rituals))
    }
  };
  const hooked = signs.hooks["claude-code"] || signs.hooks.opencode;
  const any = signs.cover || signs.stamp || hooked;
  const block = agents === null ? null : coverBlock(agents, cover.root);
  const carried = !!block?.get("graph") && !!block.get("holon") && !!block.get("agent_role");
  const complete = signs.cover && signs.stamp && (harness === null || harness === "dsh" || harness === "antigravity" || harness === "pi" || harness === "codex" || carried || signs.hooks[harness]);
  const verdict2 = stamped3 === "foreign" && !hooked ? "foreign" : !any ? cover.bindingFile && isOnboardMuted(dir, authDir) ? "outside" : "invite" : complete ? "aligned" : "partial";
  return { root, ...signs, verdict: verdict2 };
}

// js/shared/standardslice.ts
var C4 = scoped(() => ({ byRealm: /* @__PURE__ */ new Map() }));

// js/bridge/seatorigin.ts
import { AsyncLocalStorage as AsyncLocalStorage2 } from "node:async_hooks";

// js/shared/serviceid.ts
var SERVICE_ID = `${ID_PREFIX}service-`;

// js/bridge/seatorigin.ts
var origin = new AsyncLocalStorage2();

// js/shared/home.ts
import { homedir as homedir5 } from "node:os";
import { join as join16 } from "node:path";
var homeBridgePath = () => join16(homedir5(), HOME_DIR, HOME_BRIDGE_FILE);

// js/bridge/releases.ts
var RELEASES_URL = process.env[envName("BRIDGE_RELEASES_URL")]?.trim() || `https://api.github.com/repos/${SKILL_SET}/releases/latest`;
var RELEASES_PAGE_URL = process.env[envName("BRIDGE_RELEASES_PAGE_URL")]?.trim() || (process.env[envName("BRIDGE_RELEASES_URL")]?.trim() ? null : `https://github.com/${SKILL_SET}/releases/latest`);
var TAG_TTL_MS = 60 * 60 * 1e3;

// js/bridge/update.ts
var RAW_URL = process.env[envName("BRIDGE_RAW_URL")]?.trim() || `https://raw.githubusercontent.com/${SKILL_SET}`;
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
var given = scoped(() => ({
  gen: null,
  standardsGen: null,
  standardsRealms: /* @__PURE__ */ new Set(),
  realityHolons: /* @__PURE__ */ new Set()
}));

// js/bridge/context-gate.ts
var S10 = scoped(() => ({ last: null }));

// js/bridge/passportmodel.ts
var S11 = scoped(() => /* @__PURE__ */ new Map());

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

// js/bridge/claimseat.ts
var S12 = scoped(() => ({
  identities: /* @__PURE__ */ new Map(),
  receipts: /* @__PURE__ */ new Map(),
  /** The seats behind the receipts, as asked. */
  claimed: /* @__PURE__ */ new Map()
}));

// js/bridge/spawned-for.ts
var S13 = scoped(() => ({
  target: null,
  pair: void 0,
  refused: null
}));

// js/bridge/taking.ts
import { mkdirSync as mkdirSync8, readFileSync as readFileSync19, unlinkSync as unlinkSync8, writeFileSync as writeFileSync13 } from "node:fs";
var pathOf = (key) => takingFilePathOf(CFG.authDir, key);
var alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === "EPERM";
  }
};
function takerOf(key) {
  try {
    const t = JSON.parse(readFileSync19(pathOf(key), "utf8"));
    return typeof t.session === "string" && alive(t.pid) ? t.session : null;
  } catch {
    return null;
  }
}
var OWN = scoped(() => /* @__PURE__ */ new Map());
var ownTaking = (key) => OWN.get(key) ?? null;

// js/bridge/seatmoves.ts
import { AsyncLocalStorage as AsyncLocalStorage3 } from "node:async_hooks";
var Q = scoped(() => ({ chain: Promise.resolve() }));
var inMove = new AsyncLocalStorage3();

// js/bridge/holdcanon.ts
var unsaid = scoped(() => /* @__PURE__ */ new Set());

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

// js/bridge/skillrefresh.ts
var S14 = scoped(() => ({ refreshing: null }));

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
function announceEvicted(code, text4) {
  log(text4);
  const ev = { kind: "evicted", code, text: text4 };
  H2.evictedEvent = ev;
  broadcast(ev);
  notify("warning", ev);
}
async function takenBySession(key, url) {
  const me = sessionOfBridge();
  const ours = (r) => me ? r.session === me : !!r.session && r.client === harnessName() && sameDir(r.cwd, H2.standCwd ?? void 0);
  const changed = () => {
    const r = readHoldRecord(key, true);
    return r && r.url !== url ? ours(r) : null;
  };
  for (; ; ) {
    const got = changed();
    if (got !== null) return got;
    const taker = takerOf(key);
    if (me ? taker !== me : !taker) return changed() ?? false;
    await new Promise((res) => setTimeout(res, LOOK_MS));
  }
}
async function standBeside(key, s, name, beside, once = false) {
  let moved2 = false;
  let reopened = false;
  let retry = once;
  for (; ; ) {
    if (!moved2 && !wasEvicted(s.realm, s.karta, name)) return null;
    try {
      return await beside(s, H2.standCwd);
    } catch (e) {
      moved2 ||= ledKey() !== key;
      if (e instanceof UpstreamError && e.kind === "session" && !reopened) {
        reopened = true;
        const back = await reinitialize().then(
          () => true,
          () => false
        );
        if (back) continue;
      }
      const why = e instanceof Error ? e.message : String(e);
      standingLog(`evicted ${key}: standing beside failed (${why})${retry ? "" : " — one retry"}`);
      if (retry) return { ok: false, text: why };
      retry = true;
      await new Promise((res) => setTimeout(res, RETRY_MS2));
    }
  }
}
async function yieldPlace(key, url, code) {
  const own = ownTaking(key);
  if (own) {
    await own;
    if (H2.currentUrl !== url) return;
  }
  const s = state2.standing;
  const beside = B2.beside;
  if (await takenBySession(key, url)) {
    if (ledKey() !== key) return;
    standingLog(`evicted ${key} by this session's new bridge — released quietly`);
    releaseStanding(holdWords().takenBySession(), false, false, true);
    return;
  }
  const name = s?.name ?? "";
  if (CFG.satellite || !s || !name || !beside)
    return announceEvicted(code, holdWords().evicted(code));
  const base = baseOf2(s.realm, s.karta, name);
  announceEvicted(code, holdWords().evictedBeside(code, name, base));
  F.failed = null;
  await besideAndSay(key, s, name, base, beside, [...state2.places]);
}
async function besideAndSay(key, s, name, base, beside, extras3, once = false) {
  const r = await standBeside(key, s, name, beside, once);
  if (!r) return;
  const others = [];
  if (r.ok)
    for (const x of extras3) {
      const again = await beside(x, H2.standCwd).catch((e) => ({
        ok: false,
        text: e instanceof Error ? e.message : String(e)
      }));
      others.push(
        holdWords().besideOther(`${x.name ?? ""} (${x.realm})`, !!again?.ok, again?.text ?? "")
      );
    }
  F.failed = r.ok ? null : { key, s, name, base, extras: extras3 };
  const text4 = [
    r.ok ? holdWords().besideDone(name, r.text) : holdWords().besideFailed(name, base, r.text),
    ...others
  ].join("\n");
  log(text4);
  standingLog(`evicted ${key}: ${r.ok ? "stood beside" : "could not stand beside"}`);
  notify("warning", { kind: "resumed", text: text4 });
}
var F = scoped(() => ({
  failed: null,
  again: null,
  /** The post-eviction move in flight — a harness call awaits it. */
  pending: null
}));
var B2 = { beside: null };
whenEvicted((key, url, code) => {
  F.pending = yieldPlace(key, url, code).finally(() => {
    F.pending = null;
  });
});

// js/bridge/standing.ts
var seatLeft2 = () => {
  const s = state2.standing;
  return !!s && isParked(s.realm, s.karta, s.name ?? "");
};
seatLeftJudgedBy(seatLeft2);
mainSeatIdBy(() => state2.standing ? standingIdIn(state2.standing.realm) : null);
var R4 = scoped(() => ({ inFlight: null }));

// js/bridge/oracle-context.ts
import { execFileSync } from "node:child_process";
import { createHash as createHash5 } from "node:crypto";
import {
  closeSync,
  existsSync as existsSync6,
  mkdirSync as mkdirSync9,
  openSync,
  readdirSync as readdirSync4,
  readFileSync as readFileSync20,
  readSync,
  renameSync as renameSync6,
  statSync as statSync4,
  writeFileSync as writeFileSync14
} from "node:fs";
import { homedir as homedir6 } from "node:os";
import { join as join17 } from "node:path";
var MAX_TURNS = 10;
var TAIL_BYTES = 48e3;
function oracleSessionKey(dir) {
  const raw = envOf(envName("HARNESS_SESSION"))?.trim() || envOf("BB_THREAD_ID")?.trim() || `cwd:${dir}:${sessionParentPid()}`;
  return createHash5("sha256").update(raw).digest("hex").slice(0, 24);
}
var ledgerPath = (key) => join17(CFG.authDir, "oracle-sessions", `${key}.json`);
function loadOracleHistory(key) {
  try {
    const parsed = JSON.parse(readFileSync20(ledgerPath(key), "utf8"));
    return Array.isArray(parsed?.turns) ? parsed.turns.slice(-MAX_TURNS) : [];
  } catch {
    return [];
  }
}
function readGitSummary(dir) {
  try {
    const status = execFileSync("git", ["status", "--short", "-b"], {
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
  const slug = dir.replace(/[^a-zA-Z0-9]/g, "-");
  const folder = join17(homedir6(), ".claude", "projects", slug);
  try {
    if (!existsSync6(folder)) return null;
    if (sess) {
      const exact = join17(folder, `${sess}.jsonl`);
      if (existsSync6(exact)) return exact;
    }
    let newestPath = null;
    let newestMtime = -1;
    for (const f of readdirSync4(folder)) {
      if (!f.endsWith(".jsonl") || f.startsWith("agent-")) continue;
      const full = join17(folder, f);
      const st = statSync4(full);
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
  if (fromArg && existsSync6(fromArg)) return fromArg;
  const explicit = envOf(envName("HARNESS_TRANSCRIPT"))?.trim();
  if (explicit && existsSync6(explicit)) return explicit;
  const sess = envOf(envName("HARNESS_SESSION"))?.trim();
  if (sess) {
    const piRoot = join17(homedir6(), ".pi", "agent", "sessions");
    try {
      for (const sub of readdirSync4(piRoot, { withFileTypes: true })) {
        if (!sub.isDirectory()) continue;
        const folder = join17(piRoot, sub.name);
        const hit = readdirSync4(folder).find((f) => f.includes(sess) && f.endsWith(".jsonl"));
        if (hit) return join17(folder, hit);
      }
    } catch {
    }
  }
  return dir ? discoverClaudeProjectTranscript(dir, sess) : null;
}
function readTranscriptTailBytes(path, maxBytes = TAIL_BYTES) {
  try {
    const size = statSync4(path).size;
    if (size <= 0) return "";
    const start = Math.max(0, size - maxBytes);
    const buf = Buffer.alloc(size - start);
    const fd = openSync(path, "r");
    try {
      readSync(fd, buf, 0, buf.length, start);
    } finally {
      closeSync(fd);
    }
    const text4 = buf.toString("utf8");
    return start > 0 ? text4.slice(text4.indexOf("\n") + 1) : text4;
  } catch {
    return "";
  }
}
var INLINE_THINKING_RE = /<(?:thinking|reasoning)>[\s\S]*?<\/(?:thinking|reasoning)>/gi;
function extractVisibleSpokenEntry(line) {
  try {
    const row = JSON.parse(line);
    if (row.isMeta || row.isSidechain || row.isCompactSummary || row.isApiErrorMessage) return null;
    const msg = row.message ?? row;
    const roleRaw = String(msg.role ?? row.type ?? "");
    if (roleRaw !== "user" && roleRaw !== "assistant") return null;
    const content = msg.content;
    let calledOracle = false;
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
        if ((c.type === "tool_use" || c.type === "toolCall") && c.name === tool("oracle")) {
          calledOracle = true;
        }
        if (c.type === "text" && typeof c.text === "string") chunks.push(c.text);
      }
      rawText = chunks.join("\n");
    }
    const clean = rawText.replace(INLINE_THINKING_RE, "").trim();
    if (roleRaw === "user" && /^\s*<task-notification>/.test(clean)) return null;
    if (!clean && !calledOracle) return null;
    return { role: roleRaw, text: clean, calledOracle };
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
      (c) => (c.type === "toolCall" || c.type === "tool_use") && typeof c.name === "string" && c.name !== tool("oracle")
    ).map((c) => `call:${c.name}(${JSON.stringify(c.arguments ?? c.input ?? {}).slice(0, 90)})`);
    return calls.length ? `[assistant] ${calls.join(" | ").slice(0, 400)}` : null;
  } catch {
    return null;
  }
}
var EXEC_TOOL_RE = /"name"\s*:\s*"(?:bash|sh|zsh|run_command|execute_command|terminal|shell|exec)"/i;
function readHarnessTranscriptWindow(explicitTranscript, dir) {
  const file2 = discoverTranscriptFile(explicitTranscript, dir);
  if (!file2) return { tail: "", present: false, sawExec: false, hasUserTurn: false };
  const raw = readTranscriptTailBytes(file2);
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
function buildOracleContext(argRealm, argCwd, explicitTranscript) {
  const dir = typeof argCwd === "string" && argCwd.trim() ? argCwd.trim() : sessionCwd();
  const sessionKey2 = oracleSessionKey(dir);
  const bound2 = findBindingUpward(dir, COVER, CFG.authDir);
  const binding = bound2?.data ?? {};
  const explicitRealm = typeof argRealm === "string" && argRealm.trim() ? argRealm.trim() : null;
  const realm = explicitRealm ?? binding.graph ?? state2.standing?.realm ?? null;
  const holon = binding.holon ?? null;
  const role2 = binding.agent_role ?? (state2.standing?.karta != null ? String(state2.standing.karta) : null);
  const seat = state2.standing?.name ? `${state2.standing.realm} #${state2.standing.karta} ${state2.standing.name}` : null;
  const tw = readHarnessTranscriptWindow(explicitTranscript, dir);
  return {
    sessionKey: sessionKey2,
    dir,
    binding,
    realm,
    holon,
    role: role2,
    seat,
    history: loadOracleHistory(sessionKey2),
    gitSummary: readGitSummary(dir),
    transcriptTail: tw.tail,
    transcriptPresent: tw.present,
    transcriptSawExec: tw.sawExec,
    transcriptHasUserTurn: tw.hasUserTurn
  };
}

// js/shared/api/models.ts
var str2 = (v) => typeof v === "string" ? v : void 0;
var num = (v) => typeof v === "number" ? v : void 0;
function modelsListOf(v) {
  const row = rowOf(v);
  const raw = Array.isArray(v) ? v : row?.data;
  if (!Array.isArray(raw)) return null;
  const data = [];
  for (const item of raw) {
    const x = rowOf(item);
    const id = str2(x?.id);
    if (id) data.push({ id, ...str2(x?.owned_by) ? { owned_by: str2(x?.owned_by) } : {} });
  }
  return { data };
}
function toolCallOf(v) {
  const x = rowOf(v);
  const fn = rowOf(x?.function);
  const id = str2(x?.id);
  const name = str2(fn?.name);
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
      finish_reason: cr?.finish_reason === null ? null : str2(cr?.finish_reason),
      message: {
        role: str2(mr.role) ?? "assistant",
        content: mr.content === null ? null : str2(mr.content) ?? null,
        ...calls?.length ? { tool_calls: calls } : {}
      }
    });
  }
  const ur = rowOf(x.usage);
  return {
    id: str2(x.id),
    model: str2(x.model),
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
function listModels(base, init) {
  return read(`${areaRoot(base, "models")}/models`, "GET", init, modelsListOf);
}
function completeChat(base, body, init) {
  return read(`${areaRoot(base, "models")}/chat/completions`, "POST", init, chatCompletionOf, body);
}

// js/bridge/oauth/grantmarks.ts
var printOf = (t) => b64url(sha256(t.refresh_token ?? "")).slice(0, 16);
var about = (print, t) => !!print && !!t?.refresh_token && printOf(t) === print;
function noteDead(t) {
  saveGrantState({ dead_refresh: printOf(t), lost_refresh: void 0, lost_at: void 0 });
}
var judgedDead = (t) => about(loadGrantState().dead_refresh, t);
var LOST2 = /* @__PURE__ */ new Set(["UND_ERR_SOCKET", "ECONNRESET", "EPIPE", "UND_ERR_HEADERS_TIMEOUT"]);
function answerLost(e) {
  const err = e;
  return e instanceof AnswerCut || err?.name === "TimeoutError" || err?.cause?.name === "TimeoutError" || LOST2.has(err?.code ?? "") || LOST2.has(err?.cause?.code ?? "");
}
function noteLost(t, why) {
  const st = loadGrantState();
  const first = !about(st.lost_refresh, t);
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
import { linkSync as linkSync3, mkdirSync as mkdirSync10, readFileSync as readFileSync21, unlinkSync as unlinkSync9, writeFileSync as writeFileSync15 } from "node:fs";
var REFRESH_LOCK_STALE_MS = 45e3;
function refreshLockPath() {
  return storePath() + ".refreshing";
}
function acquireRefreshLock() {
  const claim = () => {
    const tmp = `${refreshLockPath()}.${process.pid}`;
    writeFileSync15(tmp, JSON.stringify({ pid: process.pid, started_at: Date.now() }), {
      mode: 384
    });
    try {
      linkSync3(tmp, refreshLockPath());
      return true;
    } finally {
      try {
        unlinkSync9(tmp);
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
    mkdirSync10(CFG.authDir, { recursive: true, mode: 448 });
    return claim();
  } catch (e) {
    notHeld(e);
  }
  let held = null;
  try {
    held = JSON.parse(readFileSync21(refreshLockPath(), "utf8"));
  } catch {
  }
  if (held && pidAlive(held.pid) && Date.now() - held.started_at < REFRESH_LOCK_STALE_MS) {
    return false;
  }
  debug("breaking a refresh lock nobody is holding");
  try {
    unlinkSync9(refreshLockPath());
  } catch {
  }
  try {
    return claim();
  } catch (e) {
    notHeld(e);
    return false;
  }
}
function releaseRefreshLock() {
  try {
    const l = JSON.parse(readFileSync21(refreshLockPath(), "utf8"));
    if (l.pid === process.pid) unlinkSync9(refreshLockPath());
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
    const left = Math.round((cooling - now()) / 1e3);
    throw new HoldOffError(
      `the token endpoint refused this grant as too early moments ago — not knocking again for ${left}s; grant kept, will retry`,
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
      const stamp = loadGrantState().early_refused_until;
      const repeated = !!notYet && !!stamp && stamp > now() - 12e4;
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
      sleep(ENDPOINT_CHECK_BUDGET_MS).then(() => {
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
      await sleep(REFRESH_POLL_MS);
    }
  }
}
function dropRegistration(clientId) {
  if (clientId && loadStore2().client?.client_id === clientId) saveStore2({ client: null });
}
function noteRefusal(reason) {
  const local = Date.now();
  const first = !loadGrantState().refused_since;
  saveGrantState({ refused_at: local, ...first ? { refused_since: local, reason } : {} });
  if (first) grantLog(`grant refused: ${reason}`);
}
function refusalStands() {
  const at2 = loadGrantState().refused_at;
  return !!at2 && Date.now() - at2 < REFUSED_KNOCK_MS;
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
              const left = e.until === null ? Infinity : e.until - now();
              if (left + waited <= IN_CALL_WAIT_MS) {
                const pause = Math.max(left, 0) + 100;
                waited += pause;
                debug(`${e.message} — sitting it out inside the call (${pause}ms)`);
                await sleep(pause);
                continue;
              }
              log(`${e.message} — offering the login beside the wait`);
              return await interactiveFlow(meta, s.tokens, heldNote(e.until), false);
            }
            if (e instanceof DeadGrantError) {
              if (!e.settled && rechecks < DEAD_RECHECK_MS.length && !loginPublished()) {
                const pause = DEAD_RECHECK_MS[rechecks++] ?? 0;
                debug(`refresh refused (${e.message}) — knocking again in ${pause}ms`);
                await sleep(pause);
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

// js/bridge/oracle-router.ts
var DEFAULT_FAST_FLASH = [
  "deepseek-v4.1-flash",
  "@fluence/deepseek/deepseek-v4.1-flash",
  "deepseek-4.1-flash",
  "glm-5.3-flash",
  "@z.ai/glm-5.3-flash",
  "@justprosh/glm-5.3-flash",
  "@fluence/z-ai/glm-5.3-flash"
];
var TIER_PREFERENCES = {
  decision: [...DEFAULT_FAST_FLASH],
  flash: [...DEFAULT_FAST_FLASH],
  craft: [
    ...DEFAULT_FAST_FLASH,
    "@justprosh/gpt-6.1-terra",
    "gpt-6.1-terra",
    "@justprosh/claude-sonnet-5-5",
    "claude-sonnet-5-5"
  ],
  critique: [
    ...DEFAULT_FAST_FLASH,
    "@justprosh/claude-sonnet-5-5",
    "claude-sonnet-5-5",
    "@justprosh/gpt-6.1-sol",
    "gpt-6.1-sol",
    "@justprosh/gemini-4-carbon-medium"
  ],
  architect: [
    ...DEFAULT_FAST_FLASH,
    "@justprosh/claude-opus-5-5",
    "claude-opus-5-5",
    "@justprosh/claude-sonnet-5-5",
    "@justprosh/gpt-6.1-sol"
  ]
};
var TIER_ENV = {
  decision: "ORACLE_MODEL_DECISION",
  flash: "ORACLE_MODEL_FLASH",
  craft: "ORACLE_MODEL_CRAFT",
  critique: "ORACLE_MODEL_CRITIQUE",
  architect: "ORACLE_MODEL_ARCHITECT"
};
var catalogCache = /* @__PURE__ */ new Map();
var deadChatModels = /* @__PURE__ */ new Map();
var CATALOG_TTL_MS = 5 * 6e4;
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
  const cached = catalogCache.get(base);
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
  const ids = new Set(list.data.map((m) => m.id));
  catalogCache.set(base, { at: Date.now(), ids });
  return ids;
}
function candidatesForTier(tier, available) {
  const pinned = envOf(envName(TIER_ENV[tier]))?.trim();
  if (pinned) return [pinned];
  const prefs = TIER_PREFERENCES[tier];
  if (!available || !available.size) return prefs.slice(0, 3);
  const matched = prefs.filter((id) => available.has(id));
  if (matched.length) return matched;
  const bySuffix = prefs.flatMap((want) => {
    const bare2 = want.replace(/^@[^/]+\//, "");
    return [...available].filter((have) => have === bare2 || have.endsWith(`/${bare2}`));
  });
  return bySuffix.length ? [...new Set(bySuffix)] : prefs.slice(0, 2);
}
async function completeWithTier(tier, messages, opts) {
  const token = await resolveBearer();
  if (!token) throw new Error("no active authorization token");
  const bases = oracleApiBases();
  const errors = [];
  for (const base of bases) {
    const available = await catalogFor(base, token);
    const models = candidatesForTier(tier, available).filter((m) => {
      const deadAt = deadChatModels.get(`${base}::${m}`);
      return !deadAt || Date.now() - deadAt > CATALOG_TTL_MS;
    });
    for (const model of models) {
      const res = await completeChat(
        base,
        {
          model,
          messages,
          ...opts.tools?.length ? { tools: opts.tools, tool_choice: "auto" } : {},
          temperature: opts.temperature ?? 0.1,
          ...opts.maxTokens ? { max_tokens: opts.maxTokens } : {}
        },
        {
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
            "user-agent": `${CFG.clientName}/${BUILD}`,
            "x-session-id": opts.sessionKey
          },
          signal: AbortSignal.timeout(Math.min(CFG.timeoutMs, 9e4))
        }
      ).catch((e) => {
        errors.push(`${base} (${model}): ${e.message}`);
        return null;
      });
      if (!res) break;
      if (!res.ok) {
        const body = (await res.text().catch(() => "")).slice(0, 180);
        errors.push(`${model}@HTTP ${res.status}: ${body}`);
        if (res.status === 400 || res.status === 404) {
          deadChatModels.set(`${base}::${model}`, Date.now());
          continue;
        }
        if ([422, 429, 502, 503].includes(res.status)) continue;
        break;
      }
      const parsed = await res.json();
      if (parsed?.choices?.length)
        return { completion: parsed, model: parsed.model || model, base };
      errors.push(`${model}: empty choices`);
    }
  }
  throw new Error(errors.join("; ") || "no routable model answered");
}

// js/bridge/oracle-schemas.ts
import { appendFileSync as appendFileSync3, mkdirSync as mkdirSync11 } from "node:fs";
import { join as join18 } from "node:path";

// js/shared/regex.ts
var escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// js/bridge/standtool.ts
var STAND_TOOL_NAME = tool("stand");

// js/bridge/moment.ts
var WRITE_TOOL = new RegExp(`^${escapeRe(TOOL_PREFIX)}(add_[a-z_]+|batch)$`);
var FORMER_MOMENTS = Object.values(MOMENT).flatMap((w) => w.formerMoments());

// js/bridge/oracle-schemas.ts
function recordOracleTrace(row) {
  try {
    mkdirSync11(CFG.authDir, { recursive: true, mode: 448 });
    appendFileSync3(join18(CFG.authDir, "oracle-traces.jsonl"), JSON.stringify(row) + "\n", {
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
function shouldFilterThroughSecretary(data) {
  if (!hasSecretary() || CFG.capabilities?.has("case")) return false;
  const targetSeat = data.kind === "frame" && typeof data.frame?.realm === "string" ? {
    realm: data.frame.realm,
    karta: data.frame.karta_seq ?? state2.standing?.karta,
    name: typeof data.frame.to_standing === "string" ? data.frame.to_standing.replace(/^.*:/, "") : state2.standing?.name
  } : state2.standing;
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
function summarizeFrame(f, fallbackText) {
  if (!f && !fallbackText.trim()) return null;
  const rec4 = f ?? {};
  const roomObj = rec4.room && typeof rec4.room === "object" ? rec4.room : null;
  const room = String(roomObj?.seq ?? roomObj?.id ?? rec4.room ?? "").replace(/^[^\d]+/, "");
  const prov = rec4.provenance && typeof rec4.provenance === "object" ? rec4.provenance : null;
  const line = rec4.line && typeof rec4.line === "object" ? rec4.line : null;
  const lineAuthor = line?.author && typeof line.author === "object" ? line.author : null;
  const fromPerson = Boolean(prov?.from_person || lineAuthor?.person || rec4.person);
  const author = String(
    prov?.from_standing ?? lineAuthor?.standing ?? lineAuthor?.name ?? rec4.from ?? (fromPerson ? "human" : "peer")
  );
  const kind2 = String(rec4.event_kind ?? rec4.kind ?? rec4.type ?? "message");
  const body = String(rec4.body ?? rec4.text ?? line?.done ?? fallbackText ?? "").replace(/\s+/g, " ").trim().slice(0, 500);
  if (!body && (kind2 === "room.joined" || kind2 === "room.left")) {
    return {
      at: (/* @__PURE__ */ new Date()).toISOString(),
      room,
      author,
      fromPerson,
      addressed: false,
      kind: kind2,
      text: `${kind2} (${author})`
    };
  }
  return {
    at: (/* @__PURE__ */ new Date()).toISOString(),
    room,
    author,
    fromPerson,
    addressed: f ? addressedToMine(f) : false,
    kind: kind2,
    text: body || kind2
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
  const mySeat = state2.standing?.name ?? "";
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
    (it, idx) => `${idx + 1}. [case=${it.room || "-"} kind=${it.kind} from=${it.author} from_person=${it.fromPerson} addressed_to_me=${it.addressed}] ${it.text}`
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
      { sessionKey: ctx.sessionKey, maxTokens: 320, temperature: 0 }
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
    summary = P4.fallbackHumanSteer(first.room, first.author, first.text);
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
  const text4 = summary.startsWith("[") ? summary : `${prefix} ${summary}`;
  current.deliver({ kind: "backlog", text: text4, secretaryDelivery: "followUp" });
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

// js/bridge/spool.ts
import { appendFileSync as appendFileSync4, mkdirSync as mkdirSync12, readFileSync as readFileSync22, unlinkSync as unlinkSync10 } from "node:fs";
import { dirname as dirname7 } from "node:path";
var HANDOFF_MS = Number(process.env[envName("BRIDGE_DAEMON_HANDOFF_MS")]) || 12e3;
var DRAIN_MS = HANDOFF_MS + 5e3;
function append(path, entry) {
  try {
    appendFileSync4(path, JSON.stringify(entry) + "\n", { mode: 384 });
  } catch (e) {
    const id = entry.frame === void 0 ? "" : `, frame ${String(parseFrame(entry.frame)?.id ?? "?")}`;
    log(`handover spool not written (${path}${id}): ${e.message}`);
  }
}
function openSpool(path) {
  try {
    mkdirSync12(dirname7(path), { recursive: true, mode: 448 });
  } catch {
  }
  append(path, { open: Date.now() });
}
var spoolFrame = (path, raw) => append(path, { frame: raw, at: Date.now() });
var closeSpool = (path) => append(path, { done: Date.now() });
function parseFrame(raw) {
  try {
    const f = JSON.parse(raw);
    return f && typeof f === "object" ? f : null;
  } catch {
    return null;
  }
}

// js/bridge/handoff.ts
var pending = /* @__PURE__ */ new Set();
function keepUntilEvicted(holder, key, statusUrl2) {
  const path = spoolFilePathOf(CFG.authDir, key);
  const door = socketPathOf(CFG.authDir, key);
  openSpool(path);
  const spilled = spillHeld((raw) => spoolFrame(path, raw));
  if (spilled) log(`place ${key}: ${spilled} frame(s) held by the gate go to the handover spool`);
  let timer;
  let over = false;
  const done2 = new Promise((resolve11) => {
    const end = (why, after2) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      closeSpool(path);
      log(`place ${key} handed over: ${why}`);
      void Promise.resolve(after2).then(() => resolve11());
    };
    timer = setTimeout(() => {
      const cleared = statusUrl2 ? clearBusy(key, statusUrl2, door) : void 0;
      end(`no successor took the socket in ${HANDOFF_MS / 1e3}s — closed`, cleared);
      holder.close("the successor did not take the place");
    }, HANDOFF_MS);
    holder.handOff(
      (raw) => spoolFrame(path, raw),
      (code) => end(
        code === EVICTED_CODE ? "the successor took the socket (close 4000)" : `the socket closed (${code})`
      )
    );
  });
  pending.add(done2);
}
async function clearBusy(key, statusUrl2, door) {
  if (onDispatcher(statusUrl2))
    return log(`place ${key}: busy line left — the dispatcher's channel`);
  if (await localSocketAlive(door)) {
    log(`place ${key}: busy line left — the successor's door is up`);
    return;
  }
  const st = await publishStatusTo(statusUrl2, "", 3e3);
  log(`place ${key}: ${st.ok ? "busy line cleared" : `busy line not cleared — ${st.body}`}`);
}
function letGo2(holder, keepFor, reason, statusUrl2 = null) {
  if (holder && keepFor) return keepUntilEvicted(holder, keepFor, statusUrl2);
  if (holder?.alive) E.pulse?.("last", holder);
  holder?.close(reason);
}

// js/bridge/hold.ts
function keyFor() {
  const s = state2.standing;
  return s ? keyOf(s.realm, s.karta, s.name ?? "") : ENV_KEY;
}
var ledKey = () => H2.currentKey;
var doors = () => [
  ...H2.door ? [H2.door] : [],
  ...extraPlaces().map((p) => p.door)
];
function isOwn(realm, karta, name) {
  const s = state2.standing;
  if (!H2.currentKey) return false;
  if (extraOf(realm, karta, name)) return true;
  return !!s && (s.realm === realm || sameRealm(s.realm, realm)) && String(s.karta) === String(karta) && (s.name ?? "") === name && H2.currentKey === keyFor();
}
function wasEvicted(realm, karta, name) {
  return !!H2.evictedKey && H2.evictedKey === H2.currentKey && isOwn(realm, karta, name);
}
var isParked = (realm, karta, name) => H2.parked && isOwn(realm, karta, name);
function broadcast(ev) {
  for (const d of doors()) d.broadcast(ev);
}
var standingIdIn = (realm) => (extraIn(realm)?.door ?? H2.door)?.standingId ?? null;
function releaseStanding(reason, forget = false, keepBeside = false, own = false, keepBusy = false, ended = false) {
  if (forget && H2.currentKey) dropOwnHoldRecord(H2.currentKey, H2.currentUrl);
  if (!keepBeside) dropAllExtras(reason, forget, own, ended);
  if (!H2.holder && !H2.door) return;
  void (ended ? H2.door?.dropBatches() : H2.door?.flushBatches());
  const key = H2.currentKey ?? void 0;
  const handover = handoverReason();
  if (handover && !forget) {
    standingLog(`handed over ${H2.currentKey ?? "?"}: ${handover}`);
    broadcast({ kind: "handover", key, text: handover });
  } else {
    standingLog(`released ${H2.currentKey ?? "?"}: ${reason}${forget ? " (record dropped)" : ""}`);
    const released2 = {
      kind: "released",
      key,
      text: reason,
      ...own && { own },
      ...ended && { ended }
    };
    broadcast(released2);
    notify("info", released2);
  }
  const busy = keepBusy ? null : H2.currentStatusUrl;
  letGo2(H2.holder, handover && !forget ? key ?? null : null, reason, busy);
  Object.assign(H2, { holder: null, proven: false });
  for (const w of [...H2.helloWaiters]) w(null);
  H2.door?.close();
  H2.door = null;
  Object.assign(H2, { parked: false, unheard: false, currentKey: null, currentUrl: null });
  Object.assign(H2, { currentStatusUrl: null, evictedKey: null, evictedEvent: null });
}

// js/shared/graph-receipt.ts
import { lstatSync as lstatSync2, realpathSync as realpathSync3 } from "node:fs";
import { basename as basename2, dirname as dirname8, isAbsolute, resolve as resolve8 } from "node:path";
var receipts = /* @__PURE__ */ new WeakMap();
function carryGraphReceipt(frame, seen2, root) {
  if (frame && isGraphInbox(frame) && typeof seen2 === "string")
    receipts.set(frame, { path: seen2, root });
}
function receiptGraph(frames) {
  const paths = /* @__PURE__ */ new Map();
  for (const f of frames) {
    const receipt = receipts.get(f);
    if (!receipt) continue;
    const { path, root } = receipt;
    if (!isAbsolute(path) || dirname8(resolve8(path)) !== resolve8(standingsDirOf(root)) || !/^[a-f0-9]{16}(?:\.[a-f0-9]{8})?\.seen$/.test(basename2(path)) || realpathSync3(dirname8(path)) !== resolve8(realpathSync3(root), "standings"))
      throw new Error("graph receipt outside its bridge standings directory");
    try {
      if (lstatSync2(path).isSymbolicLink()) throw new Error("graph receipt path is a link");
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
    const keys = paths.get(path) ?? /* @__PURE__ */ new Set();
    for (const k of deliveryKeys(f)) keys.add(k);
    paths.set(path, keys);
  }
  for (const [path, keys] of paths) {
    const seen2 = seenIds(path);
    for (const k of keys) noteSeenStrict(path, k, seen2);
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
  const text4 = !other.length ? "" : ev.kind === "stale" ? staleBatch(other, () => false, [], false).text : batchText(other);
  return {
    graph,
    rest: {
      ...ev,
      frames: other,
      marks: ev.marks?.filter((key) => !graphMarks2.has(key)),
      text: text4,
      body: void 0
      // its indexes point into the frames before the split
    }
  };
}

// js/extension/channel.ts
var ASIDE_MS = Number(process.env[envName("PI_ASIDE_MS")]) || 3e3;
var TACT_POLL_MS = 1e3;
function setupChannel(pi) {
  const P4 = words(PLUGIN);
  let ctxRef = null;
  let ended = true;
  pi.on("session_start", async (_event, ctx) => {
    ended = false;
    ctxRef = ctx;
  });
  pi.on("session_shutdown", async () => {
    ended = true;
    ctxRef = null;
    dropTact();
    dropDigests();
    if (asideTimer) clearTimeout(asideTimer);
    asideTimer = null;
    aside.splice(0);
    graphHandoff = null;
  });
  function loud(text4, fatal = true) {
    if (ctxRef?.hasUI) ctxRef.ui.notify(text4, fatal ? "error" : "warning");
    pi.sendMessage(
      { customType: LOGGERS.channel, content: markFrame(text4), display: true, details: { fatal } },
      { triggerTurn: true, deliverAs: "steer" }
    );
  }
  const aside = [];
  const contextOnly = (f) => isGraphInbox(f) || f.type === "hello";
  let graphHandoff = null;
  let asideTimer = null;
  const marks = /* @__PURE__ */ new Set();
  const digests = /* @__PURE__ */ new Map();
  let digestPoll = null;
  function dropDigests() {
    if (digestPoll) clearInterval(digestPoll);
    digestPoll = null;
    digests.clear();
  }
  function flushDigests() {
    if (digestPoll) clearInterval(digestPoll);
    digestPoll = null;
    const held = [...digests.values()];
    digests.clear();
    for (const { frame, raw } of held) {
      noteText(deliveryKeys(frame));
      pi.sendMessage(
        {
          customType: LOGGERS.channel,
          content: markFrame(frameToText(frame, raw)),
          display: true,
          details: frame
        },
        { triggerTurn: true, deliverAs: "followUp" }
      );
    }
  }
  function noteText(keys) {
    for (const k of keys ?? []) marks.add(k);
    for (const old of marks) if (marks.size > 500) marks.delete(old);
  }
  function takeAsides() {
    if (asideTimer) clearTimeout(asideTimer);
    asideTimer = null;
    const unit = aside.splice(0);
    const out2 = splitBatch(unit, Infinity, (k) => marks.has(k));
    aside.push(...unit.filter(contextOnly));
    return out2.kept.filter((f) => !contextOnly(f));
  }
  function flushAsides() {
    const got = takeAsides();
    if (!got.length) return;
    pi.sendMessage(
      {
        customType: LOGGERS.channel,
        content: markFrame(batchText(got)),
        display: true,
        details: { count: got.map((f) => f.id ?? null) }
      },
      { triggerTurn: false, deliverAs: "nextTurn" }
    );
  }
  pi.on("before_agent_start", async () => {
    if (ended || halted || !aside.some(contextOnly)) return;
    if (asideTimer) clearTimeout(asideTimer);
    asideTimer = null;
    const unit = [...aside];
    const out2 = splitBatch(unit, Infinity, (k) => marks.has(k));
    if (!out2.kept.length) return;
    const token = randomUUID();
    graphHandoff = { token, unit, kept: out2.kept, keys: out2.keys };
    return {
      message: {
        customType: LOGGERS.channel,
        content: markFrame(batchText(out2.kept)),
        display: true,
        details: { graphInbox: true, receipt: token }
      }
    };
  });
  pi.on("context", async (event) => {
    const h = graphHandoff;
    if (halted || !h || !event.messages.some((m) => m.details?.receipt === h.token)) return;
    try {
      receiptGraph(h.kept);
    } catch (e) {
      ctxRef?.ui?.notify?.(`graph receipt failed: ${e.message}`, "error");
      throw e;
    }
    noteText(h.keys);
    for (let i = aside.length - 1; i >= 0; i--) if (h.unit.includes(aside[i])) aside.splice(i, 1);
    graphHandoff = null;
  });
  function sendBatch(ev) {
    const frames = ev.frames ?? [];
    const gathered = aside.filter((f) => !isGraphInbox(f));
    const got = ev.body && ridesIn(gathered, frames, ev.body) ? takeAsides() : [];
    pi.sendMessage(
      {
        customType: LOGGERS.channel,
        content: markFrame(
          Array.isArray(ev.frames) && ev.body ? batchBodyText(frames, ev.body, got) : ev.text ?? ""
        ),
        display: true,
        details: ev.kind === "stale" ? { stale: true } : { backlog: true }
      },
      { triggerTurn: true, deliverAs: "steer" }
    );
  }
  let tact = null;
  let tactPoll = null;
  function dropTact() {
    if (tactPoll) clearInterval(tactPoll);
    tactPoll = null;
    tact = null;
  }
  function releaseTact() {
    if (tactPoll) clearInterval(tactPoll);
    tactPoll = null;
    const t = tact;
    tact = null;
    if (t && !ended) sendBatch(t);
  }
  function olderTact(ev) {
    const at2 = tactAt(ev.frames);
    const was = tact ? tactAt(tact.frames) : "";
    return !!at2 && !!was && at2 < was;
  }
  function holdTact(ev) {
    if (olderTact(ev)) return;
    tact = ev;
    tactPoll ??= setInterval(() => {
      if (ctxRef?.isIdle?.() !== false) releaseTact();
    }, TACT_POLL_MS);
    tactPoll.unref?.();
  }
  pi.on("agent_end", async () => {
    releaseTact();
    flushDigests();
  });
  let halted = false;
  function stopped(text4) {
    halted = true;
    dropDigests();
    graphHandoff = null;
    if (tactPoll) clearInterval(tactPoll);
    tactPoll = null;
    tact = null;
    if (asideTimer) clearTimeout(asideTimer);
    asideTimer = null;
    aside.splice(0);
    if (ctxRef?.isIdle?.() === false) ctxRef.abort?.();
    if (ctxRef?.hasUI) ctxRef.ui.notify(text4, "error");
    pi.sendMessage(
      {
        customType: LOGGERS.channel,
        content: markFrame(text4),
        display: true,
        details: { stopped: true }
      },
      { triggerTurn: false, deliverAs: "nextTurn" }
    );
  }
  return (params) => {
    if (ended) return;
    let ev = params?.data;
    if (!ev || typeof ev !== "object") return;
    if (ev.kind === "held") halted = false;
    if (halted && ev.kind !== "stopped") return;
    switch (ev.kind) {
      case "frame": {
        const frame = cardFrame(ev.frame ?? null);
        carryGraphMarks(frame, ev.marks);
        carryGraphReceipt(frame, ev.seen, authDirFromEnv());
        const raw = ev.raw ?? "";
        if (frame?.type === "hello") {
          for (let i = aside.length - 1; i >= 0; i--)
            if (aside[i].type === "hello") aside.splice(i, 1);
          aside.push(frame);
          if (ctxRef?.hasUI) ctxRef.ui.setStatus?.(PRODUCT, P4.listening());
          return;
        }
        if (frame?.type === "status") return;
        if (frame && eventIn(frame, (k) => marks.has(k))) return;
        if (frame && deferredDirect(frame)) {
          const sender = digestSender(frame);
          const old = digests.get(sender);
          if (old) noteText(deliveryKeys(old.frame));
          digests.set(sender, { frame, raw });
          if (ctxRef?.isIdle?.() !== false) flushDigests();
          else {
            digestPoll ??= setInterval(() => {
              if (ctxRef?.isIdle?.() !== false) flushDigests();
            }, TACT_POLL_MS);
            digestPoll.unref?.();
          }
          return;
        }
        if (frame?.type === "message") {
          for (let i = aside.length - 1; i >= 0; i--)
            if (aside[i].type === "hello") aside.splice(i, 1);
        }
        if (isGraphInbox(frame)) {
          aside.push(frame);
          return;
        }
        if (frame && (byKind(frame) || roomKind(frame)?.aside) && !addressedToMine(frame)) {
          aside.push(frame);
          asideTimer ??= setTimeout(flushAsides, ASIDE_MS);
          asideTimer.unref?.();
          return;
        }
        noteText(deliveryKeys(frame));
        const own = frame && caseKey(frame);
        const ride = !!own && aside.some((f) => !isGraphInbox(f) && caseKey(f) === own);
        if (!ride) flushAsides();
        const got = ride ? takeAsides() : [];
        const text4 = frame ? countsWithShown(got, [
          ...batchShown(got),
          { frame, text: (w) => frameToText(frame, raw, w) }
        ]).join("\n") : raw;
        const later2 = byKind(frame) && stackOf(frame) === "batch";
        pi.sendMessage(
          {
            customType: LOGGERS.channel,
            content: markFrame(text4),
            display: true,
            details: frame ?? { raw }
          },
          { triggerTurn: true, deliverAs: later2 ? "followUp" : "steer" }
        );
        return;
      }
      case "dead":
        loud(P4.dead(String(ev.code)));
        return;
      case "stale":
      case "backlog":
        if (ev.secretaryDelivery === "followUp" && ev.text) {
          pi.sendMessage(
            {
              customType: LOGGERS.channel,
              content: markFrame(ev.text),
              display: true,
              details: { secretaryDelivery: "followUp" }
            },
            { triggerTurn: true, deliverAs: "followUp" }
          );
          return;
        }
        {
          const parts2 = separateGraphBatch(ev);
          aside.push(...parts2.graph.filter((f) => !eventIn(f, (k) => marks.has(k))));
          ev = parts2.rest;
        }
        noteText(ev.marks);
        if (!ev.text) return;
        if (onlyTacts(ev.frames) && ctxRef?.isIdle?.() === false) return holdTact(ev);
        if (ev.frames?.some(isTact) && !olderTact(ev)) tact = null;
        sendBatch(ev);
        return;
      case "stopped":
        stopped(P4.stopped(ev.text ?? ""));
        return;
      case "evicted":
        loud(P4.evicted(String(ev.code)));
        return;
      case "alive":
        loud(P4.alive(ev.version ?? ""), false);
        return;
      case "note":
        if (ctxRef?.hasUI && ev.text) ctxRef.ui.notify(P4.note(ev.text), "warning");
        return;
      case "released":
        if (ev.ended) dropTact();
        return;
      case "attached":
      case "held":
      case "lost":
      case "resumed":
        return;
    }
  };
}

// js/shared/ritualcover.ts
import { readdirSync as readdirSync5, readFileSync as readFileSync23 } from "node:fs";
import { join as join19 } from "node:path";
function headings(text4) {
  const lines = text4.split("\n");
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
function bodyLang(text4) {
  const heads = headings(text4).map((h) => h.toLowerCase());
  return LANGS.find((l) => heads.some((h) => h.startsWith(RITES[l].lifecycle().toLowerCase())));
}
function sectionsOf(text4) {
  const heads = headings(text4);
  const out2 = {};
  for (const k of Object.keys(SECTIONS)) {
    const h = heads.find(SECTIONS[k]);
    if (h) out2[k] = h;
  }
  return out2;
}
function boundInScope(dir, ceiling, cover, authDir) {
  if (ceiling) migrateLegacyCover(ceiling, cover, authDir);
  return findBindingUpward(dir, cover, authDir, ceiling);
}
function ritualCover(dir, cover = COVER, authDir) {
  const gitTop = repoRoot(dir);
  if (cover.bindingFile) {
    const bound2 = boundInScope(dir, gitTop, cover, authDir);
    if (bound2) {
      const graph2 = bound2.data.graph;
      if (!graph2) return null;
      const holon2 = bound2.data.holon || void 0;
      const role3 = bound2.data.agent_role || void 0;
      let md = "";
      try {
        md = readFileSync23(join19(bound2.dir, cover.file), "utf8");
      } catch {
        if (gitTop && gitTop !== bound2.dir) {
          try {
            md = readFileSync23(join19(gitTop, cover.file), "utf8");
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
  let text4;
  try {
    text4 = readFileSync23(join19(root, cover.file), "utf8");
  } catch {
    return null;
  }
  if (stampOf2(text4, cover) === "foreign") return null;
  const block = coverBlock(text4, cover.root);
  const graph = block?.get("graph");
  if (!block || !graph) return null;
  const holon = block.get("holon") || void 0;
  const role2 = block.get("agent_role") || void 0;
  const lang2 = bodyLang(text4);
  const { on } = ritualsOf(block);
  const sections = sectionsOf(text4);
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

// js/shared/trunkpush.ts
import { execFileSync as execFileSync2 } from "node:child_process";
var TRUNK = /^(?:refs\/heads\/)?(?:main|master)$/;
var REF_LINE = /^ ([ *+-]) \S+(?: \S+)*? +\S+ -> (\S+)/gm;
var words2 = (args) => args.match(/(?:\\.|'[^']*'|"(?:[^"\\]|\\.)*"|[^ '"\\])+/g) ?? [];
function git(cwd, ...a) {
  try {
    const stdio = ["ignore", "pipe", "ignore"];
    return execFileSync2("git", a, { cwd, encoding: "utf8", stdio, windowsHide: true }).trim();
  } catch {
    return "";
  }
}
function targets(args) {
  const pos = [];
  let skip = false;
  for (const t of words2(args)) {
    if (skip) skip = false;
    else if (/^[0-9]*(?:>>?|<|>&)$/.test(t)) skip = true;
    else if (/^[0-9]*(?:>>?|<|>&)/.test(t)) continue;
    else if (/['"\\$`]/.test(t)) return null;
    else if (/^--(?:all|mirror)$/.test(t)) return null;
    else if (/^(?:-o|--push-option|--receive-pack|--exec|--repo)$/.test(t)) skip = true;
    else if (!t.startsWith("-")) pos.push(t);
  }
  const out2 = [];
  let tag = false;
  for (const r of pos.slice(1)) {
    if (tag) tag = false;
    else if (r === "tag") tag = true;
    else out2.push(r.replace(/^\+/, "").split(":").at(-1) || "HEAD");
  }
  return out2.length ? out2 : ["HEAD"];
}
var isTrunk = (branch) => TRUNK.test(branch);
var namesTrunk = (runs) => runs.some((args) => (targets(args) ?? []).some((r) => TRUNK.test(r)));
var refFlags = (output) => [...output.matchAll(REF_LINE)].map((m) => m[1] ?? "");
var REF_LIKE = /^ ?[ *+\-!=][\t ](?=.* -> |\s*\[|\s*[0-9a-f]{4,}\.\.)/;
var unreadRefLines = (output) => output.split("\n").filter((l) => REF_LIKE.test(l) && !new RegExp(REF_LINE.source).test(l)).length;
function toTrunk(runs, output, cwd, quiet2 = false) {
  const printed = [...output.matchAll(REF_LINE)].map((m) => m[2] ?? "");
  if (printed.length) return printed.some((r) => TRUNK.test(r));
  const branch = () => cwd ? git(cwd, "symbolic-ref", "--short", "-q", "HEAD") : "";
  if (quiet2) return namesTrunk(runs) ? true : isTrunk(branch()) ? null : false;
  return runs.some(
    (args) => (targets(args) ?? []).some((r) => TRUNK.test(r === "HEAD" ? branch() : r))
  );
}

// js/shared/ritualjudge.ts
var ENV = String.raw`(?:env +)?(?:[A-Za-z_]+=\S+ +)*`;
var PUSH = String.raw`${ENV}git(?: -C \S+)* push`;
var REFUSED = /^(?:fatal:|error:| ! \[(?:remote )?rejected\])/m;
var PUSH_REPORT = /To [^\n]+(?:\n [!=] .*)*\n [ *+-]/;
var HELD = /^(?:[Ee]rror:|fatal:|GraphQL:|X )|not mergeable|merge failed/m;
var TAGS_OUT = /^(?=[\s\S]*\n [*] \[new tag\])(?![\s\S]*\n (?:[ +-] |\* (?!\[new tag\])))/;
var pushHead = new RegExp(String.raw`^${PUSH}(?=[ \t]|$)`);
var checkoutHead = new RegExp(
  String.raw`^${ENV}git(?: -C \S+)* (?:checkout|switch) (?:main|master)(?=[ \t]|$)`
);
var pullHead = new RegExp(String.raw`^${ENV}git(?: -C \S+)* pull(?=[ \t]|$)`);
var quiet = (c) => pushRuns(c).some((args) => {
  const ws = words2(args);
  return !ws.some((w) => w === "-h" || w === "--help") && ws.some((w) => w === "-q" || w === "--quiet");
});
function ran(c, head, noop, said) {
  const re = new RegExp(String.raw`^${head}(?=[ \t]|$)`);
  const noops = new Set(noop.split("|"));
  const found = segments(c.command.trimEnd()).filter((s) => {
    const m = re.exec(s.text);
    return m && !words2(s.text.slice(m[0].length)).some((w) => noops.has(w));
  });
  if (!found.length) return false;
  const last = found.some((s) => s.next === "&&" || s.next === "");
  return (c.exit ?? 0) === 0 && last || said.test(c.output);
}
function tagOnly(args) {
  let skip = false;
  let tags = false;
  let broad = false;
  const pos = [];
  for (const t of words2(args)) {
    if (skip) skip = false;
    else if (/^[0-9]*(?:>>?|<|>&)$/.test(t)) skip = true;
    else if (/^[0-9]*(?:>>?|<|>&)/.test(t)) continue;
    else if (/['"\\$`]/.test(t)) broad = true;
    else if (t === "--tags") tags = true;
    else if (/^(?:--(?:all|mirror|follow-tags|delete)(?:=|$)|-d$)/.test(t)) broad = true;
    else if (/^(?:-o|--push-option|--receive-pack|--exec)$/.test(t)) skip = true;
    else if (!t.startsWith("-")) pos.push(t);
  }
  const refs = pos.slice(1);
  let name = false;
  let ok = true;
  for (const r of refs) {
    if (name) name = false;
    else if (r === "tag") name = true;
    else if (!/^\+?refs\/tags\/[^:]+(?::refs\/tags\/[^:]+)?$/.test(r)) ok = false;
  }
  if (broad) return "no";
  if (ok && !name && (refs.length > 0 || tags)) return "tag";
  return refs.length === 1 && !tags && /^(?!refs\/|tag$)[^:+]+$/.test(refs[0] ?? "") ? "bare" : "no";
}
var pushRuns = (c) => {
  if (!c.command.includes("push")) return [];
  return segments(c.command).flatMap(({ text: text4 }) => {
    const m = pushHead.exec(text4);
    return m ? [text4.slice(m[0].length)] : [];
  });
};
function tagsOnly(c) {
  const kinds = pushRuns(c).map(tagOnly);
  return kinds.length > 0 && !kinds.includes("no") && (!kinds.includes("bare") || TAGS_OUT.test(`
${c.output}`));
}
function quietLanded(c, cwd) {
  if (!cwd) return false;
  const head = git(cwd, "rev-parse", "HEAD");
  const trunk = isTrunk(git(cwd, "rev-parse", "--abbrev-ref", "HEAD"));
  return head !== "" && head === git(cwd, "rev-parse", "@{push}") && (!trunk || namesTrunk(pushRuns(c)));
}
function exitRefused(c) {
  return c.exit != null && c.exit !== 0 && segments(c.command.trimEnd()).some(
    (s) => s.next === "" && pushHead.test(s.text) && !words2(s.text).some((w) => w === "-h" || w === "--help")
  ) && !PUSH_REPORT.test(c.output);
}
function pushed(c, cwd) {
  if (REFUSED.test(c.output) || tagsOnly(c) || exitRefused(c)) return false;
  if (ran(c, PUSH, "-h|--help", PUSH_REPORT)) return true;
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
  return ran(c, "gh pr merge", noop, /(Merged|Squashed and merged|Rebased and merged) pull request/) || ran(c, "fj pr merge", noop, /Merged PR #/) || (c.exit ?? 0) === 0 && c.command.includes("pull") && (() => {
    let checkout = false;
    for (const s of segments(c.command)) {
      if (checkout && pullHead.test(s.text)) return true;
      const match = checkoutHead.exec(s.text);
      if (match && !words2(s.text.slice(match[0].length)).some((w) => w === "-h" || w === "--help"))
        checkout = true;
      if (!["&&", ";", "\n"].includes(s.next)) checkout = false;
    }
    return false;
  })();
}

// js/shared/ritenotes.ts
function shellNotes(cover, call, dir, skip = () => false) {
  const W4 = wordsIn(RITES, cover.lang);
  const { on, holon, sections } = cover;
  const push = on.has("push") && !skip("push") ? pushedTo(call, dir) : null;
  const said = [];
  if (push === "branch") said.push((pushedAgain(call) ? W4.again : W4.push)(sections.check));
  if (push === "trunk" || on.has("merge") && !skip("merge") && merged(call))
    said.push(W4.merge(holon, ...mergeHeads(sections, push === "trunk")));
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
  const reqLang = isKnownLang(req.lang) ? req.lang : void 0;
  if (req.event === "PreToolUse") {
    const toolName = String(req.tool_name ?? "");
    if (!QUESTION_TOOLS.has(toolName)) return null;
    const signs = repoSigns(dir, harness, REPO_SIGNS, COVER, authDir);
    const blocked = QUESTION_SCOPE === "all" || signs.cover;
    if (!blocked) return { decision: "allow" };
    const cover = ritualCover(dir, COVER, authDir);
    return { decision: "deny", reason: wordsIn(QUESTION_GUARD, cover?.lang ?? reqLang).guard() };
  }
  if (req.event === "SessionStart") {
    const source = req.source || "startup";
    if (source === "compact") return null;
    const cover = ritualCover(dir, COVER, authDir);
    const effectiveLang = cover?.lang ?? reqLang;
    if (cover) {
      const skip = deps.skipRite?.(cover.root, source, "start") ?? false;
      const effective = effectiveLang ? { ...cover, lang: effectiveLang } : cover;
      return cover.on.has("start") && !skip ? { messages: [startWord(effective)] } : {};
    }
    return repoSigns(dir, harness, REPO_SIGNS, COVER, authDir).verdict === "invite" ? { messages: [wordsIn(ONBOARD_START, reqLang).start()] } : {};
  }
  if (req.event === "PostToolUse" || req.event === "PostInvocation") {
    if (req.shell_calls?.some((c) => pushed(c, dir))) {
      deps.onPush?.(dir);
    }
    const cover = ritualCover(dir, COVER, authDir);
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
          (kind2) => deps.skipRite?.(cover.root, "Bash", kind2) ?? false
        )
      );
    }
    return messages.length ? { messages } : {};
  }
  return null;
}

// js/shared/covercontract.ts
import { readFileSync as readFileSync24 } from "node:fs";
import { join as join20 } from "node:path";
function contractOf(text4, cover = COVER) {
  if (stampOf2(text4, cover) === "foreign") return { kind: "foreign" };
  if (repeatedKeys(text4).length) return { kind: "ambiguous" };
  const block = coverBlock(text4, cover.root);
  const pairs = frontMatter(text4);
  const stamps = Object.values(cover.forms).flatMap((f) => {
    const re = f.contractStamp ?? f.stamp;
    return [...text4.matchAll(new RegExp(re.source, `${re.flags.replace("g", "")}g`))].map(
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
    return contractWarning(contractOf(readFileSync24(join20(root, COVER.file), "utf8")), lang2);
  } catch {
    return null;
  }
}

// js/shared/mediator-lifecycle.ts
import { resolve as resolve9, sep as sep3 } from "node:path";

// js/shared/seatbydir.ts
import { readdirSync as readdirSync6, readFileSync as readFileSync25 } from "node:fs";
import { join as join21 } from "node:path";
function seatByDir(authDir, cwd, client, now2 = Date.now()) {
  const seats = /* @__PURE__ */ new Map();
  let files;
  try {
    files = readdirSync6(standingsDirOf(authDir)).filter((f) => f.endsWith(".hold"));
  } catch {
    return null;
  }
  for (const f of files) {
    try {
      const r = JSON.parse(readFileSync25(join21(standingsDirOf(authDir), f), "utf8"));
      if (r?.client !== client || r.left === true || !sameDir(r.cwd, cwd)) continue;
      if (typeof r.at !== "number" || now2 - r.at > HOLD_RECORD_MAX_AGE_MS) continue;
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
  closeSync as closeSync2,
  mkdirSync as mkdirSync13,
  openSync as openSync2,
  readFileSync as readFileSync26,
  renameSync as renameSync7,
  statSync as statSync5,
  unlinkSync as unlinkSync11,
  writeFileSync as writeFileSync16
} from "node:fs";
import { homedir as homedir7 } from "node:os";
import { join as join22 } from "node:path";
var cache = /* @__PURE__ */ new Map();
var auth = (dir) => dir ?? (process.env[envName("BRIDGE_AUTH_DIR")]?.trim() || join22(homedir7(), HOME_DIR));
var file = (dir) => join22(auth(dir), "run", "session-caps.json");
function read2(dir) {
  try {
    const data = JSON.parse(readFileSync26(file(dir), "utf8"));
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
    mkdirSync13(join22(auth(dir), "run"), { recursive: true, mode: 448 });
    const deadline = Date.now() + 5e3;
    while (!locked) {
      try {
        const fd = openSync2(lock, "wx", 384);
        try {
          writeFileSync16(fd, token);
        } finally {
          closeSync2(fd);
        }
        locked = true;
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
        try {
          const age = Date.now() - statSync5(lock).mtimeMs;
          const pid = Number(readFileSync26(lock, "utf8").split(":")[0]);
          let dead = !pid;
          if (pid) {
            try {
              process.kill(pid, 0);
            } catch (e) {
              dead = e.code === "ESRCH";
            }
          }
          if (age > 3e4 || age > 2e3 && dead) unlinkSync11(lock);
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
    writeFileSync16(tmp, JSON.stringify(Object.fromEntries(Object.entries(entries).slice(-200))), {
      mode: 384
    });
    renameSync7(tmp, target);
  } catch {
  } finally {
    if (locked) {
      try {
        if (readFileSync26(lock, "utf8") === token) unlinkSync11(lock);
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
var GRAPH_SKILL_NAME_MULTI_RE = new RegExp(String.raw`^(?:${RAW_GRAPH_NAMES}|${PRODUCT})$`, "i");
var GRAPH_SKILL_NAME_SINGLE_RE = new RegExp(String.raw`^(?:${RAW_GRAPH_NAMES})$`, "i");
var FULL_RAW_SKILL_NAME_MULTI_RE = new RegExp(
  String.raw`^(?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES}|${PRODUCT})$`,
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
    return pathRe.test(p);
  }
  if (lower === "grep" || lower === "glob") {
    for (const candidate of [input.path, input.Path, input.include, input.pattern]) {
      const p = typeof candidate === "string" ? candidate.trim() : "";
      if (!p || insideWorkspace(p, workspaceDir)) continue;
      if (pathRe.test(p) || shellRe.test(p)) return true;
    }
    return false;
  }
  if (lower === "bash" || lower === "shell" || lower === "run_command") {
    const rawCmd = String(input.command ?? input.CommandLine ?? "");
    const root = workspaceDir ? resolve9(workspaceDir) : "";
    const cmd = root ? rawCmd.replaceAll(`${root}${sep3}`, "./workspace/").replaceAll(root, "./workspace") : rawCmd;
    return pathRe.test(cmd) || shellRe.test(cmd);
  }
  return false;
}
function resolveEffectiveCaps(reqCaps, dir, authDir) {
  return reqCaps || process.env[envName("BRIDGE_CAPABILITIES")] || devOracleCapabilities(dir, authDir);
}
function evaluateMediatorLifecycle(req, deps, reqLang) {
  const dir = req.cwd || process.cwd();
  const authDir = deps.authDir;
  const fallback = () => resolveEffectiveCaps(req.capabilities, dir, authDir);
  const isStart = req.event === "SessionStart" && req.source !== "compact";
  const id = req.session_id?.trim() || req.conversation_id?.trim() || void 0;
  const caps = isStart ? fallback() : resolveSessionCapabilities(id, fallback, authDir);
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
        const { verdict: verdict2 } = repoSigns(dir, req.harness, REPO_SIGNS, COVER, authDir);
        if (verdict2 !== "aligned" && verdict2 !== "partial") return {};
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
import { spawn as spawn2 } from "node:child_process";
import { existsSync as existsSync7 } from "node:fs";
import { homedir as homedir8 } from "node:os";
import { join as join23 } from "node:path";

// js/shared/bridge-runtime.ts
import { basename as basename3 } from "node:path";
function bridgeRuntime() {
  const own = process.env[envName("NODE")]?.trim();
  if (own) return { bin: own, env: process.env };
  if (process.versions?.bun)
    return { bin: process.execPath, env: { ...process.env, BUN_BE_BUN: "1" } };
  if (!/^node/i.test(basename3(process.execPath))) return { bin: "node", env: process.env };
  return { bin: process.execPath, env: process.env };
}

// js/shared/memory-hook-spawn.ts
var defaultAuthDir3 = () => process.env[envName("BRIDGE_AUTH_DIR")]?.trim() || join23(homedir8(), HOME_DIR);
function locateBridgeBinary(authDir) {
  const fromEnv = process.env[envName("BRIDGE_SCRIPT")]?.trim();
  if (fromEnv && existsSync7(fromEnv)) return fromEnv;
  const pluginRoot = process.env.CLAUDE_PLUGIN_ROOT?.trim();
  if (pluginRoot) {
    const inPlugin = join23(pluginRoot, "skills", BRIDGE_SKILL, "scripts", BRIDGE_FILE);
    if (existsSync7(inPlugin)) return inPlugin;
  }
  const inAuth = join23(authDir, HOME_BRIDGE_FILE);
  if (existsSync7(inAuth)) return inAuth;
  const inHome = join23(homedir8(), HOME_DIR, HOME_BRIDGE_FILE);
  if (existsSync7(inHome)) return inHome;
  return null;
}
function spawnDetachedMemorySync(payload) {
  const authDir = payload.authDir || defaultAuthDir3();
  const binary = locateBridgeBinary(authDir);
  if (!binary) return false;
  const rt = bridgeRuntime();
  try {
    const child = spawn2(rt.bin, [binary, "memory-sync"], {
      cwd: payload.cwd,
      detached: true,
      stdio: ["pipe", "ignore", "ignore"],
      windowsHide: true,
      env: { ...rt.env, [envName("BRIDGE_AUTH_DIR")]: authDir }
    });
    child.stdin?.write(`${JSON.stringify({ ...payload, authDir })}
`);
    child.stdin?.end();
    child.unref();
    return true;
  } catch {
    return false;
  }
}

// js/shared/memorypath.ts
import { lstatSync as lstatSync3, readlinkSync } from "node:fs";
import { homedir as homedir9 } from "node:os";
import { dirname as dirname9, isAbsolute as isAbsolute2, join as join24, parse } from "node:path";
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
      r = dirname9(r);
      continue;
    }
    const q = join24(r, c);
    let link = false;
    try {
      link = lstatSync3(q).isSymbolicLink();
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
  const home = join24(homedir9(), ".claude", "projects");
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
var WATCHED_MS = 30 * 6e4;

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
    onPush: deps.onPush ?? ((d) => {
      const top = repoRoot(d);
      if (top) backfillLocalOrigin(top, authDir);
    })
  });
  if (core !== null) {
    if (req.event === "SessionStart" && (req.source || "startup") !== "compact") {
      const cover = ritualCover(dir, COVER, authDir);
      const warning = repoContractWarning(dir, cover?.lang ?? reqLang);
      if (warning) return { ...core, messages: [warning, ...core.messages ?? []] };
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
    const W4 = wordsIn(COMPACTION, reqLang);
    const seat = seatByDir(authDir, dir, req.harness);
    if (seat) {
      return {
        messages: [
          W4.back(seat.karta, seat.name, seat.realm) + W4.restand(seat.karta, seat.name, seat.realm)
        ]
      };
    }
    const { verdict: verdict2 } = repoSigns(dir, harness, REPO_SIGNS, COVER, authDir);
    return verdict2 === "aligned" || verdict2 === "partial" ? { messages: [W4.bare()] } : {};
  }
  if (!deps.inDaemon && isNarrowMediatorCaps(
    resolveSessionCapabilities(
      req.session_id?.trim() || req.conversation_id?.trim() || void 0,
      () => resolveEffectiveCaps(req.capabilities, dir, authDir),
      authDir
    )
  )) {
    if (req.event === "UserPromptSubmit" || req.event === "PreInvocation" && req.transcript_path) {
      spawnDetachedMemorySync({
        cwd: dir,
        authDir,
        trigger: "user_word",
        ...req.user_prompt ? { userPrompt: req.user_prompt } : {},
        ...req.transcript_path ? { transcriptPath: req.transcript_path } : {}
      });
    } else if ((req.event === "Stop" || req.event === "SessionEnd") && !req.stop_hook_active && !req.continuation_active && req.transcript_path) {
      spawnDetachedMemorySync({
        cwd: dir,
        authDir,
        trigger: "session_end",
        transcriptPath: req.transcript_path
      });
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
import { connect as connect2 } from "node:net";
function sendHook(socketPath, cwd, build, req, timeoutMs) {
  return new Promise((resolve11) => {
    let done2 = false;
    const finish2 = (v) => {
      if (done2) return;
      done2 = true;
      clearTimeout(timer);
      so.destroy();
      resolve11(v);
    };
    const timer = setTimeout(() => finish2(null), timeoutMs);
    timer.unref?.();
    const so = connect2(socketPath);
    let buf = "";
    so.setEncoding("utf8");
    so.on("error", () => finish2(null));
    so.on("close", () => finish2(null));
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
        finish2(f?.t === "welcome" && f.hook ? f.hook : null);
      } catch {
        finish2(null);
      }
    });
  });
}

// js/extension/lifecycle.ts
var TIMEOUT_MS2 = Number(process.env[envName("SESSION_HOOK_TIMEOUT_MS")]) || 250;
var HOOK_BUILD = `v${VERSION}+pi-extension`;
var WRITE_GUARD_TOOLS = /* @__PURE__ */ new Set(["write", "edit", "patch", "apply_patch"]);
var NARROW_READ_TOOLS = /* @__PURE__ */ new Set(["read", "bash"]);
function ctxDir(ctx, fallback) {
  const c = ctx?.cwd;
  return typeof c === "string" && c.trim() ? c.trim() : fallback;
}
async function runPiHook(req) {
  const authDir = authDirFromEnv();
  const dir = req.cwd || process.cwd();
  const lang2 = process.env[envName("BRIDGE_LANG")];
  const full = lang2 ? { ...req, lang: lang2 } : req;
  if (isNarrowMediatorCaps(full.capabilities)) {
    return evaluateLifecycleHook(full, { authDir });
  }
  const daemonReply = await sendHook(seamSocketPath(authDir), dir, HOOK_BUILD, full, TIMEOUT_MS2);
  return daemonReply?.evaluated ? daemonReply : evaluateLifecycleHook(full, { authDir });
}
function sessionKey(ctx, cwd) {
  const mgr = ctx?.sessionManager;
  const id = typeof mgr?.getSessionId === "function" ? mgr.getSessionId() : void 0;
  return typeof id === "string" && id ? id : cwd;
}
function setupLifecycle(pi) {
  const seenSessions = /* @__PURE__ */ new Set();
  const sessionDir = process.cwd();
  const capsFlag = `${PRODUCT}-capabilities`;
  const readCaps = (cwd = sessionDir) => {
    const v = pi.getFlag?.(capsFlag);
    const s = typeof v === "string" && v.trim() || process.env[envName("BRIDGE_CAPABILITIES")]?.trim() || devOracleCapabilities(cwd, authDirFromEnv());
    return s || void 0;
  };
  const readSessionFile = (ctx) => {
    const mgr = ctx?.sessionManager;
    const f = typeof mgr?.getSessionFile === "function" ? mgr.getSessionFile() : void 0;
    return typeof f === "string" && f.trim() ? f.trim() : void 0;
  };
  pi.on("before_agent_start", async (event, ctx) => {
    const cwd = ctxDir(ctx, sessionDir);
    const key = sessionKey(ctx, cwd);
    const capabilities = readCaps(cwd);
    const transcript = readSessionFile(ctx);
    const promptText = typeof event?.prompt === "string" ? String(event.prompt) : void 0;
    if (seenSessions.has(key)) {
      if (isNarrowMediatorCaps(capabilities) && (promptText || transcript)) {
        await runPiHook({
          harness: "pi",
          event: "UserPromptSubmit",
          cwd,
          ...promptText ? { user_prompt: promptText } : {},
          ...transcript ? { transcript_path: transcript } : {},
          ...capabilities ? { capabilities } : {}
        });
      }
      return;
    }
    seenSessions.add(key);
    const reply = await runPiHook({
      harness: "pi",
      event: "SessionStart",
      source: "startup",
      cwd,
      ...capabilities ? { capabilities } : {}
    });
    if (!reply.messages?.length) return;
    const block = reply.messages.join("\n\n");
    const base = typeof event?.systemPrompt === "string" ? event.systemPrompt : "";
    return { systemPrompt: base ? `${base}

${block}` : block };
  });
  pi.on("session_shutdown", async (_event, ctx) => {
    const cwd = ctxDir(ctx, sessionDir);
    const capabilities = readCaps(cwd);
    const transcript = readSessionFile(ctx);
    if (!isNarrowMediatorCaps(capabilities) || !transcript) return;
    await runPiHook({
      harness: "pi",
      event: "SessionEnd",
      cwd,
      transcript_path: transcript,
      ...capabilities ? { capabilities } : {}
    });
  });
  pi.on("tool_call", async (event, ctx) => {
    const toolName = String(event?.toolName ?? "");
    const cwd = ctxDir(ctx, sessionDir);
    const capabilities = readCaps(cwd);
    const checkNarrowRead = isNarrowMediatorCaps(capabilities) && NARROW_READ_TOOLS.has(toolName.toLowerCase());
    if (!WRITE_GUARD_TOOLS.has(toolName) && !QUESTION_TOOLS.has(toolName) && !checkNarrowRead) {
      return;
    }
    const input = event?.input && typeof event.input === "object" ? event.input : {};
    const reply = await runPiHook({
      harness: "pi",
      event: "PreToolUse",
      cwd,
      tool_name: toolName,
      tool_input: input,
      ...capabilities ? { capabilities } : {}
    });
    if (reply.decision === "deny") {
      return { block: true, reason: reply.reason || "Blocked by workspace policy." };
    }
  });
  pi.on("tool_result", async (event, ctx) => {
    if (event?.toolName !== "bash" || event.isError) return;
    const command = String(event.input?.command ?? "");
    if (!command) return;
    const output = (event.content ?? []).map((c) => "text" in c && typeof c.text === "string" ? c.text : "").join("\n");
    const cwd = ctxDir(ctx, sessionDir);
    const capabilities = readCaps();
    const reply = await runPiHook({
      harness: "pi",
      event: "PostToolUse",
      cwd,
      tool_name: "Bash",
      shell_calls: [{ command, output, exit: 0 }],
      ...capabilities ? { capabilities } : {}
    });
    if (!reply.messages?.length) return;
    return {
      content: [
        ...event.content ?? [],
        { type: "text", text: `

${reply.messages.join("\n\n")}` }
      ]
    };
  });
  pi.on("session_compact", async (_event, ctx) => {
    const cwd = ctxDir(ctx, sessionDir);
    const capabilities = readCaps();
    const reply = await runPiHook({
      harness: "pi",
      event: "SessionStart",
      source: "compact",
      cwd,
      ...capabilities ? { capabilities } : {}
    });
    if (!reply.messages?.length) return;
    pi.sendMessage(
      {
        customType: LOGGERS.channel,
        content: markFrame(reply.messages.join("\n\n")),
        display: true,
        details: { compacted: true }
      },
      { triggerTurn: false, deliverAs: "nextTurn" }
    );
  });
}

// js/extension/tools.ts
import { existsSync as existsSync8 } from "node:fs";
import { dirname as dirname11 } from "node:path";

// js/shared/bridge-client.ts
import { spawn as spawn3 } from "node:child_process";
var W3 = () => words(BRIDGE_CLIENT);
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
    const proc = spawn3(rt.bin, [this.bin, ...this.args], {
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
    proc.on("error", (e) => this.die(new Error(W3().failedToStart(e.message))));
    proc.on("exit", (code, signal) => this.die(new Error(W3().exited(code, signal, this.why()))));
  }
  why() {
    return this.tail.length ? W3().lastFromBridge(this.tail.slice(-3).join(" | ")) : "";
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
      const settle = (fn) => (v) => {
        if (timer) clearTimeout(timer);
        opts.signal?.removeEventListener("abort", onAbort);
        fn(v);
      };
      const resolve11 = settle(res);
      const reject = settle(rej);
      function onAbort() {
        reject(new Error(W3().aborted()));
      }
      this.pending.set(id, { resolve: resolve11, reject });
      if (opts.signal) {
        if (opts.signal.aborted) return onAbort();
        opts.signal.addEventListener("abort", onAbort, { once: true });
      }
      const ms = opts.timeoutMs;
      if (ms) {
        timer = setTimeout(() => {
          this.pending.delete(id);
          reject(new Error(W3().noAnswer(method2, ms, this.why())));
        }, ms);
        timer.unref?.();
      }
      if (!this.proc?.stdin?.writable) return reject(new Error(W3().noWrites()));
      this.proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method: method2, params }) + "\n");
    });
  }
  stop() {
    this.die(new Error(W3().sessionClosed()));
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
      text: structured ? JSON.stringify(structured) : W3().emptyAnswer()
    }
  ];
}

// js/shared/launch.ts
var LINE = LAUNCH_LINE;
function parseLaunch(text4) {
  const [, realm, karta, no, of] = LINE.exec(text4) ?? [];
  return realm && karta && no ? { realm, karta, no, of: of ?? null } : null;
}
function withWord(text4, word2) {
  const m = LINE.exec(text4);
  if (!m) return `${text4}
${word2}`;
  const nl = text4.indexOf("\n", m.index);
  return nl < 0 ? `${text4}
${word2}` : `${text4.slice(0, nl)}
${word2}${text4.slice(nl)}`;
}
async function enterCase(l, call, satelliteOf, placeName) {
  const W4 = words(LAUNCH);
  const room = `#${l.no}`;
  const stand = { realm: l.realm, karta: l.karta };
  if (satelliteOf) stand.satellite_of = satelliteOf;
  let rules = null;
  const said = (word2) => rules ? `${word2}
${rules}` : word2;
  try {
    rules = sliceIn(await call(tool("stand"), stand));
  } catch (e) {
    const why = e.message;
    const join25 = `${tool("case")}(action="join", room="${room}")`;
    return W4.notSeated(why, l.no, join25);
  }
  const place = placeName() || W4.ownSeat();
  try {
    await call(tool("case"), { action: "join", realm: l.realm, room });
  } catch (e) {
    return said(W4.notEntered(place, l.no, e.message));
  }
  return said(W4.entered(place, l.no));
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
  const seats = /* @__PURE__ */ new Map();
  let main = null;
  return {
    see(data) {
      const d = data ?? {};
      const key = typeof d.key === "string" && d.key ? d.key : null;
      const realm = typeof d.place?.realm === "string" ? d.place.realm.trim() : "";
      if ((d.kind === "held" || d.kind === "beside") && key && realm) {
        if (d.kind === "held") {
          if (main && main !== key) seats.delete(main);
          main = key;
        }
        seats.set(key, realm);
      } else if (typeof d.kind === "string" && ["beside-gone", "released", "stopped", "dead", "evicted"].includes(d.kind)) {
        if (key) seats.delete(key);
        else if (d.kind !== "beside-gone") seats.clear();
      }
    },
    realms: () => [...new Set(seats.values())],
    clear: () => {
      seats.clear();
      main = null;
    }
  };
}

// js/extension/home-copy.ts
import {
  accessSync,
  chmodSync,
  constants,
  readFileSync as readFileSync27,
  renameSync as renameSync8,
  unlinkSync as unlinkSync12,
  writeFileSync as writeFileSync17
} from "node:fs";
import { dirname as dirname10, resolve as resolve10 } from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";
var BRIDGE_PATH_ENV = envName("BRIDGE_PATH");
function newer(a, b) {
  const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
  if (pa.length !== 3 || pb.length !== 3 || [...pa, ...pb].some((n2) => !Number.isInteger(n2)))
    return 0;
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  return 0;
}
function packagedBridgePath() {
  return resolve10(
    dirname10(fileURLToPath2(import.meta.url)),
    "..",
    "skills",
    BRIDGE_SKILL,
    "scripts",
    BRIDGE_FILE
  );
}
function refreshHomeBridge(notify2, canSpeak) {
  if (process.env[BRIDGE_PATH_ENV]?.trim()) return;
  if (!canSpeak) return;
  const W4 = words(PI);
  let packagedPath;
  try {
    packagedPath = packagedBridgePath();
  } catch {
    return;
  }
  const homePath = homeBridgePath();
  let packaged;
  try {
    packaged = readFileSync27(packagedPath);
  } catch {
    return;
  }
  const vPackaged = versionIn(packaged.toString("utf8"));
  if (!vPackaged) {
    notify2(W4.versionUnreadable(), "warning");
    return;
  }
  if (!releaseBuildIn(packaged.toString("utf8"))) return;
  let home;
  try {
    home = readFileSync27(homePath);
  } catch {
    return;
  }
  if (home.equals(packaged)) return;
  const vHome = versionIn(home.toString("utf8"));
  if (vHome && newer(vHome, vPackaged) > 0) {
    notify2(W4.homeNewer(vHome, vPackaged), "warning");
    return;
  }
  if (vHome === vPackaged && !devBuildIn(home.toString("utf8"))) return;
  const was = vHome ?? W4.noVersion();
  const tmp = `${homePath}.tmp-${process.pid}`;
  try {
    writeFileSync17(tmp, packaged);
    chmodSync(tmp, 493);
    renameSync8(tmp, homePath);
    notify2(vHome === vPackaged ? W4.replacedSame(vPackaged) : W4.updated(was, vPackaged), "info");
  } catch (e) {
    try {
      unlinkSync12(tmp);
    } catch {
    }
    notify2(W4.replaceFailed(was, vPackaged, e.message), "warning");
  }
}
function findBridge() {
  const tried = [];
  const push = (p) => {
    if (!p) return;
    tried.push(p);
  };
  const named2 = process.env[BRIDGE_PATH_ENV]?.trim();
  push(named2 ? resolve10(named2) : null);
  try {
    push(packagedBridgePath());
  } catch {
  }
  push(homeBridgePath());
  for (const candidate of tried) {
    try {
      accessSync(candidate, constants.R_OK);
      return { path: candidate, tried };
    } catch {
    }
  }
  return { path: null, tried };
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
    tell(change) {
      if (dropped) return;
      const next = { ...word2, ...change };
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

// js/extension/pulse.ts
function endOf(messages) {
  const last = [...messages ?? []].reverse().find((m) => m?.role === "assistant");
  if (last?.stopReason === "aborted") return "interrupted";
  if (last?.stopReason === "error") return "failed";
  return "idle";
}
var seatedBy = (ev) => ev?.kind === "held" || ev?.kind === "attached" || ev?.kind === "resumed" || ev?.frame?.type === "hello";
function setupPulse(pi, live) {
  let line = wordLine(live);
  const tell3 = (change) => line.tell(change);
  const at2 = () => (/* @__PURE__ */ new Date()).toISOString();
  const acted = async () => tell3({ act_at: at2() });
  const output = async (event) => {
    if (event?.message?.role === "assistant") tell3({ act_at: at2() });
  };
  pi.on("agent_start", async () => tell3({ state: "busy" }));
  pi.on("agent_end", async (event) => tell3({ state: endOf(event.messages), turn_at: at2() }));
  pi.on("message_start", async (event) => {
    const m = event.message;
    if (m?.role === "custom" && m.customType === LOGGERS.channel) tell3({ read_at: at2() });
  });
  pi.on("tool_execution_start", acted);
  pi.on("tool_execution_update", acted);
  pi.on("tool_execution_end", acted);
  pi.on("message_update", output);
  pi.on("message_end", output);
  return {
    reset: () => {
      line.drop();
      line = wordLine(live);
    },
    seated: () => line.again(),
    stop: () => line.drop()
  };
}

// js/extension/usage.ts
var n = (v) => typeof v === "number" && Number.isFinite(v) ? v : 0;
var zero = () => ({ input: 0, output: 0, cache_read: 0, cache_write: 0 });
var add = (s, u) => {
  s.input += n(u.input);
  s.output += n(u.output);
  s.cache_read += n(u.cacheRead);
  s.cache_write += n(u.cacheWrite);
};
function spent(entries) {
  const s = zero();
  const by = {};
  for (const e of entries) {
    const m = e?.type === "message" && e.message?.role === "assistant" ? e.message : null;
    if (!m?.usage) continue;
    add(s, m.usage);
    if (typeof m.model === "string" && m.model) add(by[m.model] ??= zero(), m.usage);
  }
  const split = Object.keys(by).length ? { by_model: by } : {};
  return { tokens: s.input + s.output + s.cache_write, ...s, ...split };
}
function setupUsage(pi, live) {
  pi.on("turn_end", async (_event, ctx) => {
    const bridge = live();
    if (!bridge) return;
    const c = ctx.getContextUsage?.();
    const p = spent(ctx.sessionManager?.getEntries?.() ?? []);
    const model = ctx.model?.id;
    if (typeof model === "string" && model) p.model = model;
    if (typeof c?.tokens === "number") p.context = c.tokens;
    if (n(c?.contextWindow)) p.window = c.contextWindow;
    await bridge.request(method("usage"), p, { timeoutMs: 1e4 }).catch(() => {
    });
  });
}

// js/extension/tools.ts
var READY_WAIT_MS = Number(process.env[envName("MCP_READY_WAIT_MS")] || 2e4);
var HANDSHAKE_MS = Number(process.env[envName("MCP_HANDSHAKE_MS")] || 6e5);
var TICK_MS = 15e3;
var AUTH_POLL_MS = Number(process.env[envName("MCP_AUTH_POLL_MS")] || 3e3);
var AUTH_PENDING = /authorization required/i;
var PROTOCOL = "2025-06-18";
function textOrThrow(name, result) {
  const text4 = resultToContent(result).map((c) => c.type === "text" ? c.text : "[image]").join("\n");
  if (result?.isError) throw new Error(text4 || words(PLUGIN).refusalNoText(name));
  return text4;
}
async function hostEnv() {
  const env = {};
  try {
    const bridge = packagedBridgePath();
    if (existsSync8(bridge)) env[SKILLS_ROOT_ENV] = dirname11(dirname11(dirname11(bridge)));
  } catch {
  }
  try {
    const { VERSION: VERSION2 } = await import("@earendil-works/pi-coding-agent");
    if (typeof VERSION2 === "string" && VERSION2.trim()) env[HARNESS_VERSION_ENV] = VERSION2.trim();
  } catch {
  }
  return env;
}
var withModel = (name, args, ctx, seats) => name === tool("stand") ? withHarnessModel(args, ctx?.model?.id, seats.realms()) : args;
var callVia = (b, ctx, seats) => async (name, args) => textOrThrow(
  name,
  await b.request(
    "tools/call",
    { name, arguments: withModel(name, args, ctx, seats) },
    { service: true }
  )
);
function setupBridge(pi, onChannel) {
  const W4 = words(PI);
  const P4 = words(PLUGIN);
  let bridge = null;
  const offByUs = /* @__PURE__ */ new Set();
  const known = /* @__PURE__ */ new Set();
  let notify2 = () => {
  };
  let canSpeak = false;
  let heldName = null;
  const seats = createSeatRealms();
  let satellite = false;
  let sessionId = null;
  let sessionFile = null;
  const capsFlag = `${PRODUCT}-capabilities`;
  pi.registerFlag?.(capsFlag, {
    description: "Comma-separated bridge capability groups (e.g. oracle or oracle,case)",
    type: "string"
  });
  const activeCapabilities = () => {
    const flagVal = pi.getFlag?.(capsFlag);
    return typeof flagVal === "string" && flagVal.trim() || process.env[envName("BRIDGE_CAPABILITIES")]?.trim() || devOracleCapabilities(process.cwd()) || "";
  };
  async function raise(args = []) {
    refreshHomeBridge(notify2, canSpeak);
    const found = findBridge();
    if (!found.path) {
      notify2(P4.noBridge(found.tried.join(", ")), "error");
      return;
    }
    const caps = activeCapabilities();
    const spawnArgs = caps && !args.includes("--capabilities") ? [...args, "--capabilities", caps] : args;
    const env = {
      ...await hostEnv(),
      ...sessionId ? { [envName("HARNESS_SESSION")]: sessionId } : {},
      ...sessionFile ? { [envName("HARNESS_TRANSCRIPT")]: sessionFile } : {}
    };
    const b = new Bridge(
      found.path,
      (line) => notify2(P4.bridgeLine(line), "info"),
      (method2, params) => {
        if (method2 === "notifications/message" && params?.logger === LOGGERS.channel) {
          const name = params?.data?.kind === "held" ? params?.data?.place?.name : null;
          if (typeof name === "string" && name) heldName = name;
          seats.see(params?.data);
          onChannel(params);
          if (seatedBy(params?.data)) pulse.seated();
        }
        if (method2 === "notifications/tools/list_changed") void relist(b);
      },
      void 0,
      spawnArgs
    );
    bridge = b;
    satellite = spawnArgs.includes("--satellite");
    b.start(env);
    let toldLogin = false;
    let toldLinks = "";
    const deadline = Date.now() + HANDSHAKE_MS;
    const untilAuthed = async (ask2) => {
      for (; ; ) {
        try {
          return await ask2();
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          if (!AUTH_PENDING.test(message) || bridge !== b || Date.now() + AUTH_POLL_MS > deadline)
            throw e;
          const links = [/open in a browser: (\S+)/, /from another device: (\S+)/].map((re) => re.exec(message)?.[1] ?? "").join(" ");
          if (!toldLogin || links !== toldLinks) {
            toldLogin = true;
            toldLinks = links;
            notify2(W4.needLogin(message), "warning");
          }
          await new Promise((r) => setTimeout(r, AUTH_POLL_MS));
        }
      }
    };
    const init = await untilAuthed(
      () => b.request(
        "initialize",
        {
          protocolVersion: PROTOCOL,
          capabilities: {
            experimental: { ...FIELDS_CAPABILITIES.experimental, ...COMPACT_COUNTS }
          },
          clientInfo: { name: PI_CLIENT, version: "1" }
        },
        { timeoutMs: HANDSHAKE_MS }
      )
    );
    if (bridge !== b) return b.stop();
    b.notify("notifications/initialized");
    const tools = [];
    let cursor;
    do {
      const page = await untilAuthed(
        () => b.request("tools/list", cursor ? { cursor } : {}, {
          timeoutMs: HANDSHAKE_MS
        })
      );
      for (const t of page?.tools ?? []) tools.push(t);
      cursor = page?.nextCursor;
    } while (cursor);
    if (bridge !== b) return b.stop();
    function registerAll(list) {
      for (const t of list) known.add(String(t.name));
      for (const tool2 of list) {
        const name = String(tool2.name);
        pi.registerTool({
          name,
          label: name,
          description: String(tool2.description ?? ""),
          promptSnippet: snippet(String(tool2.description ?? "")),
          parameters: toParameters(tool2.inputSchema),
          async execute(_toolCallId, params, signal, onUpdate, c) {
            const live = bridge;
            if (!live) throw new Error(W4.notUp(name));
            const started = Date.now();
            onUpdate?.({ content: [{ type: "text", text: W4.calling(name) }], details: {} });
            const tick = setInterval(() => {
              onUpdate?.({
                content: [
                  {
                    type: "text",
                    text: W4.stillWaiting(name, Math.round((Date.now() - started) / 1e3))
                  }
                ],
                details: {}
              });
            }, TICK_MS);
            tick.unref?.();
            try {
              const result = await live.request(
                "tools/call",
                { name, arguments: withModel(name, params ?? {}, c, seats) },
                { signal }
                // no ceiling: the first call may go to the human's browser
              );
              if (result?.isError) textOrThrow(name, result);
              const content = resultToContent(result);
              return {
                content,
                details: { tool: name, structuredContent: result?.structuredContent }
              };
            } finally {
              clearInterval(tick);
            }
          }
        });
      }
    }
    async function relist(from) {
      if (bridge !== from) return;
      try {
        const fresh = [];
        let next;
        do {
          const page = await from.request("tools/list", next ? { cursor: next } : {}, {
            timeoutMs: HANDSHAKE_MS
          });
          for (const t of page?.tools ?? []) fresh.push(t);
          next = page?.nextCursor;
        } while (next);
        if (bridge !== from) return;
        const kept4 = new Set(fresh.map((t) => String(t.name)));
        const dropped = tools.map((t) => String(t.name)).filter((n2) => !kept4.has(n2));
        registerAll(fresh);
        const back = [...offByUs].filter((n2) => kept4.has(n2));
        for (const n2 of dropped) offByUs.add(n2);
        for (const n2 of back) offByUs.delete(n2);
        if (dropped.length || back.length)
          pi.setActiveTools([
            .../* @__PURE__ */ new Set([...pi.getActiveTools().filter((n2) => !dropped.includes(n2)), ...back])
          ]);
        tools.splice(0, tools.length, ...fresh);
        notify2(W4.serverChanged(fresh.length), "info");
      } catch (e) {
        if (bridge !== from) return;
        notify2(P4.relistFailed(e.message), "warning");
      }
    }
    const listed = new Set(tools.map((t) => String(t.name)));
    const gone = [...known].filter((n2) => !listed.has(n2));
    const returned = [...offByUs].filter((n2) => listed.has(n2));
    registerAll(tools);
    for (const n2 of gone) offByUs.add(n2);
    for (const n2 of returned) offByUs.delete(n2);
    if (gone.length || returned.length)
      pi.setActiveTools([
        .../* @__PURE__ */ new Set([...pi.getActiveTools().filter((n2) => !gone.includes(n2)), ...returned])
      ]);
    const server = init?.serverInfo;
    const raised = toldLogin ? W4.raisedSignedIn : W4.raised;
    notify2(raised(server?.name ?? W4.server(), server?.version ?? "", tools.length), "info");
  }
  let raising = Promise.resolve();
  const raiseLoud = (args = []) => raise(args).catch((e) => {
    notify2(P4.notRaised(e.message), "error");
    bridge?.stop();
    bridge = null;
  });
  let prompted = false;
  let pulse = { reset: () => {
  }, seated: () => {
  }, stop: () => {
  } };
  pi.on("input", async (event, ctx) => {
    if (prompted) return { action: "continue" };
    prompted = true;
    const l = parseLaunch(event.text);
    if (!l) return { action: "continue" };
    const of = l.of ?? (process.env[envName("SATELLITE_OF")]?.trim() || null);
    if (of && !satellite) {
      bridge?.stop();
      bridge = null;
      raising = raiseLoud(["--satellite"]);
    }
    await raising;
    const live = bridge;
    const word2 = live ? await enterCase(l, callVia(live, ctx, seats), of, () => heldName) : W4.launchNoBridge(String(l.no));
    return { action: "transform", text: withWord(event.text, word2) };
  });
  pi.on("session_start", async (_event, ctx) => {
    notify2 = ctx.hasUI ? (t, l) => ctx.ui.notify(t, l ?? "info") : () => {
    };
    canSpeak = Boolean(ctx.hasUI);
    bridge?.stop();
    bridge = null;
    pulse.reset();
    prompted = false;
    heldName = null;
    seats.clear();
    const id = ctx.sessionManager?.getSessionId?.();
    sessionId = typeof id === "string" && id.trim() ? id.trim() : null;
    const file2 = ctx.sessionManager?.getSessionFile?.();
    sessionFile = typeof file2 === "string" && file2.trim() ? file2.trim() : null;
    const work = raiseLoud();
    raising = work;
    let done2 = false;
    void work.then(() => {
      done2 = true;
    });
    await Promise.race([
      work,
      new Promise((r) => {
        const t = setTimeout(() => {
          if (!done2) notify2(W4.stillRaising(), "info");
          r();
        }, READY_WAIT_MS);
        t.unref?.();
      })
    ]);
  });
  setupUsage(pi, () => heldName ? bridge : null);
  pulse = setupPulse(pi, () => bridge);
  pi.on("session_shutdown", async () => {
    pulse.stop();
    bridge?.stop();
    bridge = null;
  });
}

// js/extension/main.ts
function main_default(pi) {
  const broken = [];
  pi.on("session_start", async (_event, ctx) => {
    if (!broken.length || !ctx.hasUI) return;
    ctx.ui.notify(words(PI).broken(broken.join("; ")), "error");
  });
  let onChannel = () => {
  };
  try {
    onChannel = setupChannel(pi);
  } catch (e) {
    broken.push(words(PI).channelPart(e instanceof Error ? e.message : String(e)));
  }
  try {
    setupBridge(pi, (params) => onChannel(params));
  } catch (e) {
    broken.push(words(PI).toolsPart(e instanceof Error ? e.message : String(e)));
  }
  try {
    setupLifecycle(pi);
  } catch (e) {
    broken.push(words(PI).lifecyclePart(e instanceof Error ? e.message : String(e)));
  }
}
export {
  main_default as default
};
