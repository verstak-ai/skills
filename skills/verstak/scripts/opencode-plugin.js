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

// js/delivery/patterns/mind.ts
var MIND_ROW = /^\s+(\S[^\n]*?) \(#(\d+), [^\s,)]+([^)\n]*)\)(?: ([^\n]*))?$/;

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
  const read3 = !d.read || d.read === "unknown" ? "unknown" : d.read;
  return [head2, who, ...lastAct, ...fronts, `read: ${read3}`].join("; ");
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
    besideDone: (name, said2) => `Verstak: the seat ${name} was taken (4000) — the bridge stood beside on its own seat with hearing. ${said2}`,
    besideFailed: (name, base, said2) => `Verstak: the seat ${name} was taken (4000) and the bridge could not stand beside — no hearing: ${said2} The move — ${tool("stand")} with name=${base} without take: it stands beside as ${base}.N with hearing.`,
    evictedRefusal: (name, base) => `Refused (bridge): the seat ${name} was taken (4000) and the bridge has not stood beside yet — the write would go under the holder's signature; not sent. ${tool("stand")} with name=${base} without take stands beside as ${base}.N with hearing; then repeat the call.`,
    besideOther: (place, ok, said2) => ok ? `The seat of another graph ${place} was on the taken channel — it stands again on the new one. ${said2}` : `The seat ${place} of another graph was on the taken channel and did not stand again — no hearing there: ${said2} ${tool("stand")} in that graph with the same name.`,
    takenBySession: () => "a new bridge of this same session took the seat — this instance lets the socket go, the hearing is the new one's",
    dead: (advice) => `DOER: ${advice}`,
    alive: (version) => `DOER: the socket keeps being cut while the service answers (${version}) — holding the seat, reopening less often; if it fails, ask about the token`
  }
};

// js/delivery/words/launch.ts
var LAUNCH = {
  en: {
    notSeated: (why, no, join36) => `Verstak: launch line — not seated: ${why}. A subagent stands only as a satellite of its launcher's seat: if the launcher holds one, repeat ${tool("stand")} and enter case #${no}: ${join36}; if not, the launcher takes a seat and relaunches you; until then work without the graph, the result as a word to the launcher.`,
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
    noParent: (text4) => `${text4}
(the plugin does not know the parent — nobody to give the outcome to)`,
    noLiveAncestor: (text4) => `${text4}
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

// js/delivery/words/mcpentry.ts
var MCP_ENTRY = {
  en: {
    removed: (names2) => `Verstak MCP entries ${names2} are switched off in this OpenCode session: the one path to the graph is the delivery plugin. The config file still holds them — remove them there (the bridge's doctor names the file).`,
    kept: () => "Verstak: the plugin's bridge answered without graph tools — Verstak MCP entries of the config stay on as the path to the graph."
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
    statusBridge: (path) => `bridge: ${path}`,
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
    childGone: (frame, id, text4) => `Verstak: ${frame} for the seat of child session ${id}, which no longer exists — not readdressing it to the root; a case record stays in the case (${tool("case")} history), a direct word did not reach the root; the child session's seat is extra on a channel where the root stands on: whether to revoke it, decide knowing the cost (standing) —${text4}`,
    childEnded: (frame, id, text4) => `Verstak: ${frame} not delivered — the subagent of session ${id} has ended, its session is not woken any more; a case record stays in the case (${tool("case")} history) — ${text4}`,
    sessionClosed: (id, frame) => `Verstak: session ${id} is closed or archived — the ${frame} was not delivered`,
    sessionUnknown: (id, frame) => `Verstak: session ${id} — not known to be live: the host did not answer — the ${frame} is held in the plugin's memory until the host tells; no turn opens`,
    holdFull: (id, frame) => `Verstak: session ${id} — too many frames held while the host is silent about it; the oldest (${frame}) was not delivered`,
    nowhere: (frame, text4) => `Verstak: ${frame} HAS NOWHERE TO GO — the plugin has seen no live root session; a case record stays in the case (${tool("case")} history), a direct word did not arrive — ` + text4,
    halted: (frame, id) => `Verstak: ${frame} not delivered — session ${id} was stopped by taking its seat off; it is not woken until it takes a seat again explicitly`,
    haltedTurn: (id) => `Verstak: the turn of session ${id} is refused — a channel word queued before its seat was taken off opened it; the session is stopped and is not woken until it takes a seat again explicitly`,
    pulseOverflow: (id, waiting2) => `Verstak: ${waiting2} frames laid into session ${id} wait for its turn — OpenCode does not take them; the pulse keeps them all`,
    haltUnwritten: (id, message) => `Verstak: the stop of session ${id} was not written to disk (${message}) — only the live plugin instances of this process keep the ban, it will not survive a reload`,
    haltUnlifted: (id, message, kept4) => `Verstak: session ${id} holds a seat again and its ban is lifted, but the stop's record on disk was not removed (${message}) — ` + (kept4 ? "rewriting it as lifted failed too: after a plugin reload the session will count as stopped again" : "it is rewritten as lifted"),
    delivered: (frame, id) => `Verstak: ${frame} delivered into session ${id}`,
    notDelivered: (frame, id, message) => `Verstak: ${frame} was not delivered into session ${id}: ${message}`,
    sessionLeftOpen: (id, why) => `Verstak: session ${id} is stopped but its window is left open — ${why ?? "the plugin finds no client of this session"}; close it in OpenCode`,
    clientClosed: (id, pid) => `Verstak: session ${id} is stopped, its client closed (pid ${pid})`,
    clientKept: (id, pid, places) => `Verstak: session ${id} is stopped, the client is not closed: it still holds the seats ${places} (pid ${pid})`,
    held: (key) => `Verstak: the bridge holds the standing ${key}`,
    released: (key, text4) => `Verstak: the bridge released the standing ${key} — ${text4}`,
    endUnrevoked: (seats) => `Verstak: the session is deleted but its seat is not revoked (${seats}) — the hold record is kept; the machine's bridge repeats the revoke after the window, else the seat goes by the platform's term`,
    endUnconfirmed: (seats) => `Verstak: the session is deleted, its seat's revoke is not confirmed (${seats}) — the reply reads as gone but carries no data; the hold record is kept, the machine's bridge checks after the window`
  }
};

// js/delivery/words/opencode-keep.ts
var OPENCODE_KEEP = {
  en: {
    resumed: (key) => `Verstak: the bridge returned the seat ${key} by its own hold record, without your move. If it is someone else's (neither the name derived for this session nor its own name.N), release it with ${tool("channel")}(action="leave") (not revoke: the platform refuses it for the channel's founding seat) and take your own with one ${tool("stand")}; check the author of any write already made on it in the node's history — under another name the bridge still answers success.`,
    resumedOwn: (key) => `Verstak: the bridge came up and returned the seat ${key} itself — your own, this session stood on it; without your move.`,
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
    noId: (answer, title) => `Verstak: the directory was kept alive, but the service session's id was not parsed from the create answer (${answer}) — it stays a child session of the seat "${title}", remove it by hand`,
    notRemoved: (id) => `Verstak: the directory was kept alive, the service session ${id} was not removed — retrying on the next tact`,
    tickFailed: (message) => `Verstak: the directory keepalive tact failed — ${message}`,
    lostWord: (hhmm, where) => `Verstak: hearing was lost at ${hhmm} — the plugin was stopped (restart, directory eviction) with a holding bridge: ${where}. The seat returns from disk by itself — wait, the waiting frames come as a batch; call ${tool("stand")} only if the hearing watchdog says the return failed.`,
    movedWhy: (name) => `this child session's errand ended with the parent's move to another folder: its seat${name ? ` ${name}` : ""} is revoked, the bridge is down; a write from here would go under the parent's seat`,
    revokedMoved: (name) => `Verstak: ${name} is a subagent ended by the parent's move: the previous instance put its bridge down and revoked its seat, the outcome reached the parent as the word "moved"; no revoke is needed and none was sent.`,
    twinUp: (dir) => `Verstak: the instance of directory ${dir} was raised again — it returned the seat`,
    markerUntaken: (seconds) => `nobody took the marker of its seats within ${seconds} s`,
    unloaded: (dir, named2, why) => `Verstak: directory ${dir} was unloaded with a seat (${named2}) and not raised — ${why}`,
    thisSession: () => "of this session",
    seatLost: (key, dir, why) => `Verstak: the seat ${key} was released — the plugin instance of directory ${dir} was unloaded and did not come up (${why}). Return the seat: ${tool("stand")}.`,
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
    stopped: (text4) => `Verstak: ${text4}`,
    stoppedTurn: (stopped) => `${stopped}. This holds while the seat is off; stand again only on the user's word, by an explicit ${tool("stand")} call.`,
    stoppedAny: () => "Verstak: the seat was taken off — you are stopped: end the work, do not take the seat",
    evicted: (code2) => `Verstak: the channel was closed with code ${code2} — the seat was taken, another holder listens. The bridge stands beside on its own seat name.N with hearing, not taking the other; the outcome follows, ${tool("stand")} with the same call tells the seat and the watchdog command. Evicting that session (take=true): ${TAKE.en.rule()}.`,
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

// js/delivery/words/prepare.ts
var RITE = (what) => `the repository's own ${what} in .claude/settings.json — the delivery carries the rituals and keeps silent beside its own: take it off, and in a script with branches of other kinds only this one's branch (the verstak skill, references/establish-mcp-hooks.md)`;
var PREPARE = {
  en: {
    usage: () => "usage: prepare [--dir <folder>] [--graph <@handle/slug|rN>] [--holon N] [--agent-role N] [--mode repo|stealth|registry] [--ensure] [--roles] [--name <name>] [--mute-onboard|--unmute-onboard] [--global] [--json]\n",
    badArg: (flag, value) => `${flag}: "${value}" is not the right form; see prepare --help`,
    notRepo: (dir) => `${dir} is not an existing directory: nothing to prepare, nothing written`,
    foreign: (file2) => `${file2} carries another delivery's cover: switching deliveries is the person's call, nothing written`,
    unparsed: (file2) => `${file2} does not parse: nothing written`,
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
    unread: (item, hook) => item === "hook.guard" ? `"${hook}" stands, and prepare could not tell whether it is the memory guard — none of its own was put beside it: read the script; if it is, do nothing; if not, check it against the verstak skill's references/establish-mcp-hooks.md` : `"${hook}" stands, and prepare could not tell whether it is the start hook: read the script; if it is, take it off once the delivery's replacement is verified (the delivery carries the start and keeps silent beside its own); if not, do nothing`,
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
    manual: (file2, reason2) => `${file2}: ${{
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
    noRecord: (key, cwd) => `there is no own hold record ${key ? `with the key ${key}` : `for the directory ${cwd ?? "?"}`}`,
    rejoin: () => `the seat may have expired and left its cases — after ${via}, join again the cases that wait for you: ${tool("case")}(action="join", room="#N")`,
    foreignDir: (foreign2) => `the directory holds records of seats this session never stood on (${foreign2}); not taken by directory alone — ${via} takes the seat`,
    neighbourKey: (keys2) => `another session stood on the seat ${keys2} — a return does not take a neighbour's seat; ${via} will take your own`,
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
    reopened: (pending3) => pending3 === null ? "the socket is reopened, hello did not come in 4 s" : `the socket is reopened: frames waiting — ${pending3}`,
    busyRestored: (kept4) => `; busy line restored: ${kept4}`,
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
    progress: (key, done2, verdict2, note2, author) => `[${key}] [${done2}] = ${verdict2}${note2} · ${author}`,
    opened: (author) => `case opened by ${author}`,
    joined: (who) => `entered ${who}`,
    left: (who, reason2) => `left ${who}${reason2 ? `; reason: ${reason2}` : ""}`,
    invite: (author, who) => `${author} invites ${who} to the case`,
    withdraw: (author) => `invitation withdrawn by ${author}`,
    retract: (author, answer, afterAck) => `answer [${answer}] retracted${afterAck ? " after acceptance" : ""} by ${author}`,
    node: (seq, name, realm, reasoning) => `node #${seq} ${name} (${realm}) in the case${reasoning}`,
    nodeUpdated: (seq, name, reasoning) => `node #${seq} ${name} updated${reasoning}`,
    nodeDeleted: (seq, name, reasoning) => `node #${seq} ${name} deleted${reasoning}`,
    nodeUndeleted: (seq, name, reasoning) => `node #${seq} ${name} restored${reasoning}`,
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
    noForm: (file2, keys2) => `the front matter of ${file2} has none of the slots ${keys2}`,
    manyForms: (file2, keys2) => `the cover of ${file2} mixes languages: ${keys2} at once`,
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

// js/delivery/words/spawned-for.ts
var SPAWNED_FOR = {
  en: {
    invalid: () => "spawned_for requires {invite: positive safe integer, room: UUID}; invalid JSON, a duplicate key or conflicting sources. Do not take a seat.",
    echo: () => "Register did not confirm the same spawned_for pair. The launch is not confirmed; do not start work.",
    initial: () => "spawned_for: an empty prior session context did not prove this is the initial prompt. The history is nonempty, unavailable or of an unknown shape; no seat was taken.",
    kept: (seat) => `spawned_for: this attempt did not prove seat ${seat} fresh; the previous seat is not revoked. The seat may remain.`,
    connect: () => `Raw channel connect does not accept spawned_for. Use ${tool("stand")}: connect without the field, then register with the pair. No seat was taken.`,
    unbound: () => "spawned_for: the taken seat is not yet bound to this session again after a passing refusal; the bridge retries before the next call. This call did not run; another seat or a call without the pair does not replace it.",
    schema: () => "The launch basis: the invitation's number within its case and the case's UUID. Register must confirm the same pair; a refusal is not bypassed with another name or take.",
    taken: (realm, room, invite) => `You were taken for invitation ${invite} of case ${room} in graph ${realm}: register confirmed the pair. Before any work, join that case — ${tool("case")}(action="join", realm="${realm}", room="${room}") — and read its assignment; not joined — do not work, and say why.`,
    gaveUp: (tries, room, invite) => `spawned_for: register did not confirm invitation ${invite} of case ${room} ${tries} times; this plugin instance stops trying and takes no seat. The launch failed — only a new invitation retries it.`,
    held: (place, realm, room, invite) => `This session already stands on seat ${place} for invitation ${invite} of case ${room}: the pair is confirmed, no second seat is registered. Join the case — ${tool("case")}(action="join", realm="${realm}", room="${room}") — before any work.`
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
    logged: (session, text4) => `the turn's end word of session ${session} — to the log, the plugin opens no turn: ${text4}`
  }
};

// js/delivery/words/unnamed.ts
var UNNAMED = {
  en: {
    refused: (action) => `Refused (bridge): ${action} without a seat name — the bridge does not take a role seat with an empty name (its address would coincide with the user's seat, and nothing could take it off); the call was not sent. Name the seat explicitly: name (lower-case Latin letters, digits, ".", "_", "-"). The user's own unnamed seat is karta="me" with VERSTAK_BRIDGE_OWNER_ROLE=1 in the bridge's environment, set by the user.`
  }
};

// js/delivery/case-label.ts
function caseRealm(label, realm) {
  return realm ? `${label} (realm=${JSON.stringify(realm)})` : label;
}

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
function buildOfFile(path) {
  try {
    const src = readFileSync2(path);
    const v = versionIn(src.toString("utf8")) ?? "?";
    return `v${v}+${createHash("sha256").update(src).digest("hex").slice(0, 8)}`;
  } catch {
    return null;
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
import { join as join2, resolve } from "node:path";
var shortSocketDir = () => join2(
  "/tmp",
  `${RUNTIME_PREFIX}-${typeof process.getuid === "function" ? process.getuid() : "u"}`
);

// js/shared/standings.ts
var defaultAuthDir = () => join3(homedir2(), HOME_DIR);
var authDirFromEnv = () => envOf(envName("BRIDGE_AUTH_DIR"))?.trim() || defaultAuthDir();
var standingsDirOf = (authDir2) => join3(authDir2, "standings");
var hashOf = (key) => createHash2("sha256").update(key).digest("hex").slice(0, 16);
function socketPathOf(authDir2, key) {
  if (process.platform === "win32") return `\\\\.\\pipe\\${RUNTIME_PREFIX}-${hashOf(key)}`;
  const near = join3(standingsDirOf(authDir2), `${hashOf(key)}.sock`);
  if (Buffer.byteLength(near) <= SOCKET_PATH_MAX) return near;
  return join3(shortSocketDir(), `${hashOf(resolve2(authDir2) + "\0" + key)}.sock`);
}
var SOCKET_PATH_MAX = 103;
var HOLD_RECORD_MAX_AGE_MS = 6 * 60 * 60 * 1e3;
var holdFilePathOf = (authDir2, key) => join3(standingsDirOf(authDir2), `${hashOf(key)}.hold`);
var baseFilePathOf = (authDir2, key) => join3(standingsDirOf(authDir2), `${hashOf(key)}.base`);
var takingFilePathOf = (authDir2, key) => join3(standingsDirOf(authDir2), `${hashOf(key)}.taking`);
var spoolFilePathOf = (authDir2, key) => join3(standingsDirOf(authDir2), `${hashOf(key)}.spool`);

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
  const W6 = words(ASK);
  const form = str(fields.form);
  if (form === "yes_no") return W6.yesNo();
  if (form === "free") return W6.free();
  if (form !== "choice" || !Array.isArray(fields.options)) return "";
  const options = fields.options.map((o) => {
    const x = obj(o);
    const ctx = str(x.context);
    return `${str(x.id)} ${quote(str(x.label))}${ctx ? ` (${ctx})` : ""}`;
  }).join(", ");
  return W6.choice(need(options));
}
function askValues(kind2, line, fields) {
  if (kind2 !== "ask")
    return { reply: [str(fields.choice), quote(str(line.done))].filter(Boolean).join("; ") };
  const W6 = words(ASK);
  const to = toOf(fields);
  const k = obj(to.karta);
  const seat = addresseeOf(to.standing);
  const place = seat?.addr[0] ?? seat?.label ?? "";
  const rec4 = obj(fields.recommendation);
  return {
    to: str(k.name) || (str(k.seq) ? `#${str(k.seq)}` : ""),
    to_place: place ? W6.place(need(place)) : "",
    form: formOf(fields),
    advice: str(rec4.option) || str(rec4.why) ? W6.advice(need(str(rec4.option) || "—"), opt(" — ", rec4.why)) : ""
  };
}
function askText(kind2, cause, v) {
  const W6 = words(ASK);
  const invite = cause ? pick(INVITE_CAUSES, cause) : void 0;
  if (invite) return W6[invite](need(v.who), need(v.standing));
  if (kind2 === "progress" && str(v.withdraws))
    return W6.withdrawn(
      need(v.withdraws),
      need(v.key),
      need(v.done),
      need(v.verdict),
      need(v.author)
    );
  if (kind2 === "ask")
    return W6.ask(
      need(v.author),
      need(v.to),
      opt(" ", v.to_place),
      need(v.key),
      need(v.done),
      opt("; ", v.form),
      opt("; ", v.advice)
    );
  if (kind2 === "answer") return W6.answer(need(v.author), need(v.refers_to), need(v.reply));
  if (kind2 === "ack") return W6.ack(need(v.refers_to), opt(": ", v.reply), need(v.author));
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
  const W6 = words(ROOM);
  const who = personOf(sign);
  if (!relayed) return W6.onBehalf(seat || "?", who);
  const person = who ? `${who} (${W6.whoHuman("")})` : W6.noHandle();
  return `${person}${W6.forwardedBy(seat || "?")}`;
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
function kindText(kind2, v, f, pending3, aborted) {
  const W6 = words(ROOM);
  const n2 = (k) => need(v[k]);
  const lapsed = obj(obj(f.line).author).kind === "platform";
  if (pending3) return W6.saidPending(n2("author"));
  if (aborted) return lapsed ? W6.bodyLapsed(n2("refers_to")) : W6.bodyAborted(n2("refers_to"));
  if (kind2 === "auto")
    return pick(words(ROOM_AUTO), str(v.code))?.(n2("room")) ?? W6.auto(n2("code"), n2("room"));
  const ask2 = askText(kind2, str(v.cause), v);
  if (ask2 !== void 0) return ask2;
  const reasoning = opt("; ", v.reasoning);
  const op = kind2 === "node" ? pick(NODE_OPS, str(v.op)) : void 0;
  if (op) return W6[op](n2("seq"), n2("name"), reasoning);
  switch (kind2) {
    case "said":
      return W6.said(n2("author"));
    case "body":
      return W6.body(n2("refers_to"), n2("author"));
    case "closing":
      return W6.closing(n2("author"), n2("ends_at"), str(v.evidence));
    case "closed":
      return W6.closed(n2("reason"));
    case "objection":
      return W6.objection(n2("author"), n2("reason"));
    case "late_objection":
      return W6.lateObjection(n2("author"));
    case "progress":
      return W6.progress(n2("key"), n2("done"), n2("verdict"), opt(" — ", v.note), n2("author"));
    case "opened":
      return W6.opened(n2("author"));
    case "joined":
      return W6.joined(n2("who"));
    case "left":
      return W6.left(n2("who"), str(v.reason));
    case "invite":
      return W6.invite(n2("author"), n2("who"));
    case "withdraw":
      return W6.withdraw(n2("author"));
    case "retract":
      return W6.retract(n2("author"), n2("refers_to"), v.after_ack === true);
    case "node":
      return W6.node(n2("seq"), n2("name"), n2("realm"), reasoning);
    case "link":
      return W6.link(n2("room"), n2("rel"));
    case "taken":
      return W6.taken(n2("refers_to"));
    case "refused":
      return W6.refused(n2("refers_to"), str(v.reason) || str(f.reason) || "?");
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
  const W6 = words(ROOM);
  const rule = RULES[kind2];
  const author = str(values.author);
  if (!rule)
    return {
      kind: kind2,
      rule: "batch",
      words: W6.unknown(need(kind2)),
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
    const run = (n2) => n2 === 0 ? W6.asideBody(by, addressee, id) : n2 > 1 ? W6.asideRun(by, addressee, W6.messages(n2), id) : W6.aside(by, addressee, id);
    const aside = { pair, counts, run };
    const words4 = run(counts ? 1 : 0);
    return { kind: kind2, rule: "batch", words: words4, author, phase: null, known: true, aside };
  }
  const pending3 = kind2 === "said" && f.body_pending === true && !str(f.body) && !str(line.done);
  const aborted = kind2 === "body" && fields.aborted === true;
  let text4 = kindText(kind2, values, f, pending3, aborted);
  if (kind2 === "closing") {
    const may = Array.isArray(fields.may_object) ? fields.may_object.map((m) => typeof m === "string" ? m : str(obj(m).id)) : [];
    const myId = str(f.to_standing_id);
    const mayI = !!myId && may.includes(myId);
    text4 += "; " + (mayI ? W6.closingMay(need(values.entry_id)) : W6.closingNot());
  }
  const stack = rule === "stack" ? f.stack === "defer" ? "batch" : "interrupt" : rule === "mine" ? inviteMine(f) ? "interrupt" : "batch" : rule === "addressed" ? addressedMine(f) ? "interrupt" : "batch" : rule;
  const phase = pending3 ? "pending" : aborted ? "aborted" : null;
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
var idOf = (v) => typeof v === "number" || typeof v === "string" && v ? String(v) : "";
function superseded(frames) {
  const last = /* @__PURE__ */ new Map();
  const out2 = /* @__PURE__ */ new Set();
  frames.forEach((f, i) => {
    const r = f;
    const line = rec2(r.line);
    const key = typeof line.key === "string" ? line.key : "";
    if (line.kind !== "progress" || !key || line.verdict === "bad" || addressedToMine(f)) return;
    const k = `${idOf(rec2(r.room).id) || idOf(rec2(r.room).seq)}|${key}`;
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
var SEEN_KEEP = 5e3;
var SEEN_SLACK = 1e3;
var graphMarks = /* @__PURE__ */ new WeakMap();
function carryGraphMarks(frame, keys2) {
  if (!frame || !isGraphInbox(frame) || !keys2?.length) return;
  const all = [.../* @__PURE__ */ new Set([...graphMarks.get(frame) ?? [], ...keys2])];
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
  const room = idOf2(objOf(f.room).id);
  const line = objOf(f.line);
  const entry = idOf2(f.entry_id ?? line.entry_id);
  return room && entry && line.kind !== "body" ? `rec:${room}|${entry}` : "";
}
var objOf = (v) => v && typeof v === "object" ? v : {};
var idOf2 = (v) => typeof v === "number" || typeof v === "string" && v ? String(v) : "";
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
  const keys2 = !asText(frame) ? [ev, `evs:${n2}`] : stale ? [ev, `evs:${n2}`, `cev:${n2}`, `cevs:${n2}`] : [ev, `cev:${n2}`];
  return keys2.some(has);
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
    const texts2 = kept4.filter((f) => {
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
    const next = texts2.filter((f) => asText(f) || !eventIn(f, local));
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
    return new Set(readFileSync4(seenPath, "utf8").split("\n").filter(Boolean));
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
  writeFileSync(tmp, tail2.join("\n") + "\n");
  renameSync(tmp, seenPath);
  seen2.clear();
  for (const x of tail2) seen2.add(x);
}

// js/shared/hints.ts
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
  const W6 = words(HINTS);
  const lines = [];
  for (const h of by.values()) {
    lines.push(`— ${hintLine(h, repeats.has(h.id))}`);
    if (h.nodes.length && !/#\d/.test(h.text)) lines.push(W6.nodes(h.nodes.map(node).join(", ")));
  }
  const body = lines.join("\n");
  const mark = /^[0-9a-f]{1,8}$/.test(stamp3) ? `${stamp3}-` : "";
  return `${W6.head()} ⟨${mark}${seal(mark + body)}⟩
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
function withoutHintBlock(text4) {
  const b = sealed(text4);
  return b ? text4.slice(0, b.at) : text4;
}
var sealOf = (text4) => sealed(text4)?.seal ?? null;
var withHintBlock = (text4, block) => block && text4 && !text4.includes(block) ? `${text4}
${block}` : text4;
function hinted(frame, ev) {
  frame[HINTS_KEY] = ev.hints ?? "";
  return frame;
}
var heldHints = (frames) => [...frames].reverse().map((f) => f[HINTS_KEY]).find((h) => typeof h === "string");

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
    const words4 = rk ? rk.words : W().legacy(need(f.kind), typeof f.stack === "string" ? f.stack : "");
    const author = rk?.author && !words4.includes(rk.author) ? rk.author : "";
    const who = rk || origin2 === "platform" ? "" : whoOf2(frame, false);
    const by = [author, who].filter(Boolean).join(", ");
    const withReply = !rk || !CAPTION_REPLY.has(rk.kind);
    const label = [withCase ? caseHead(frame, true, realm) : "", entry ? `[${entry}]` : ""];
    const head2 = `${[...label.filter(Boolean), words4].join(" ")}${by ? ` — ${by}` : ""}${tail(frame, withReply)}`;
    const lines2 = [head2];
    if (text4 && (signOf(frame) || !words4.includes(text4.trim()))) lines2.push(text4);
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
  const head2 = withCase ? caseHead(frame, withZachin, realm) : "";
  const pre = head2 ? `${head2} ` : "";
  if (rk?.aside) return pre + (run === void 0 ? rk.words : rk.aside.run(run));
  const line = rec3(f.line);
  const e = f.entry_id ?? line.entry_id ?? f.id;
  const entry = typeof e === "number" || typeof e === "string" ? e : "?";
  const words4 = (rk?.words ?? T().frame(typeof f.id === "string" ? f.id : "?")).replace(/\s+/g, " ").trim();
  const author = rk?.author && !words4.includes(rk.author) ? ` — ${rk.author}` : "";
  const text4 = textOf(frame).replace(/\s+/g, " ").trim();
  const dup = !!text4 && !signOf(frame) && words4.includes(text4);
  return `${pre}[${entry}] ${words4}${author}${tail(frame, !rk || !CAPTION_REPLY.has(rk.kind))}${text4 && !dup ? `: ${text4}` : ""}`;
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
  const head2 = caseHead(frames[0], true);
  const cursor = withCursor ? cursorOf(frames) : null;
  const n2 = frames.length - gone;
  return T().count(head2, n2, mineN) + (gone ? T().supersededLines(gone) : "") + frames.map(closingOf).join("") + (cursor ? ` · realm=${JSON.stringify(cursor.realm)}, since=${cursor.since}` : "");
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
var W2 = () => words(BRIDGE_CLIENT);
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
    proc.on("error", (e) => this.die(new Error(W2().failedToStart(e.message))));
    proc.on("exit", (code2, signal2) => this.die(new Error(W2().exited(code2, signal2, this.why()))));
  }
  why() {
    return this.tail.length ? W2().lastFromBridge(this.tail.slice(-3).join(" | ")) : "";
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
      const resolve14 = settle2(res);
      const reject = settle2(rej);
      function onAbort() {
        reject(new Error(W2().aborted()));
      }
      this.pending.set(id, { resolve: resolve14, reject });
      if (opts.signal) {
        if (opts.signal.aborted) return onAbort();
        opts.signal.addEventListener("abort", onAbort, { once: true });
      }
      const ms = opts.timeoutMs;
      if (ms) {
        timer = setTimeout(() => {
          this.pending.delete(id);
          reject(new Error(W2().noAnswer(method2, ms, this.why())));
        }, ms);
        timer.unref?.();
      }
      if (!this.proc?.stdin?.writable) return reject(new Error(W2().noWrites()));
      this.proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method: method2, params }) + "\n");
    });
  }
  stop() {
    this.die(new Error(W2().sessionClosed()));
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
      text: structured ? JSON.stringify(structured) : W2().emptyAnswer()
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
import { mkdirSync, readFileSync as readFileSync5, unlinkSync, writeFileSync as writeFileSync2 } from "node:fs";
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
function recorded(file2, since) {
  try {
    const r = JSON.parse(readFileSync5(file2, "utf8"));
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
    const file2 = fileOf(dir(), s);
    try {
      unlinkSync(file2);
    } catch (e) {
      if (code(e) === "ENOENT") return;
      let kept4 = false;
      try {
        const record2 = JSON.stringify({ session: s, lifted: (/* @__PURE__ */ new Date()).toISOString() });
        writeFileSync2(file2, record2, { mode: 384 });
      } catch {
        kept4 = true;
      }
      unlifted(s, e.message, kept4);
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
        mkdirSync(dir(), { recursive: true, mode: 448 });
        const at2 = (/* @__PURE__ */ new Date()).toISOString();
        const record2 = JSON.stringify({ session, at: at2, id, word: word2, ...alone ? { alone } : {}, full });
        writeFileSync2(fileOf(dir(), session), record2, { mode: 384 });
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
  const all = [...parents];
  const found = [];
  const seen2 = /* @__PURE__ */ new Set([session]);
  for (let i = -1; i < found.length; i++) {
    const of = i < 0 ? session : found[i];
    for (const [child, parent] of all)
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
  const answered2 = outcome2(capped.signal).then(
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
  return Promise.race([answered2, cap]).finally(() => {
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
          const all = await Promise.all(next.map((id) => outcomeOf(id, d.stopOf, own.signal)));
          for (const code2 of all)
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
    forget(id, stands = false) {
      cutDone.delete(id);
      cutFails.delete(id);
      if (archived.delete(id) && stands)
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
var HARNESS_VERSION_ENV = envName("HARNESS_VERSION");
var SKILLS_ROOT_ENV = envName("SKILLS_ROOT");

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
  const opened = new RegExp(
    `(?:^|[\\s/\\\\])opencode(?:\\.exe)?\\s(?:.*\\s)?(?:--session|-s)(?:=|\\s+)${id}(?:\\s|$)`
  );
  const hits = processes().filter(
    (p) => p.uid === uid && p.pid !== process.pid && (own !== null ? p.pid === own : opened.test(p.command))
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
  const key = `${client.pid} ${client.born}`;
  const was = closing().get(key);
  if (was) return was;
  const close = signal(client, current).finally(() => {
    if (closing().get(key) === close) closing().delete(key);
  });
  closing().set(key, close);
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
  mkdirSync as mkdirSync2,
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
function withAsked(initParams, key) {
  const p = obj2(initParams);
  const caps = obj2(p.capabilities);
  const exp = obj2(caps.experimental);
  if (key in exp) return p;
  return { ...p, capabilities: { ...caps, experimental: { ...exp, [key]: {} } } };
}
var withFieldsAsked = (initParams) => withAsked(initParams, FIELDS_CAPABILITY);

// js/shared/home.ts
import { homedir as homedir3 } from "node:os";
import { join as join6 } from "node:path";
var homeBridgePath = () => join6(homedir3(), HOME_DIR, HOME_BRIDGE_FILE);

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
  const W6 = words(OPENCODE);
  return W6.builds(buildOfFile(bridgePath) ?? W6.unreadable(), buildOf(pluginUrl));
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
    if ((readCacheFile()?.askedAt ?? 0) > askedAt) return;
    mkdirSync2(join8(cachePath(), ".."), { recursive: true, mode: 448 });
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
              [HINTS_WAKE_KEY]: {}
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
async function applyList(state3, list, askedAt, reload) {
  if (state3.askedAt > askedAt) return "older";
  const was = { listed: state3.listed, askedAt: state3.askedAt, source: state3.source };
  Object.assign(state3, { askedAt, source: words(OPENCODE).fromServer() });
  if (JSON.stringify(list) === JSON.stringify(state3.listed)) {
    writeCache(list, askedAt);
    return "same";
  }
  state3.listed = list;
  try {
    await reload();
  } catch (e) {
    if (state3.askedAt === askedAt && state3.listed === list) Object.assign(state3, was);
    throw e;
  }
  writeCache(list, askedAt);
  return "changed";
}

// js/opencode/marker.ts
import { createHash as createHash4 } from "node:crypto";
import { mkdirSync as mkdirSync3, readdirSync as readdirSync3, readFileSync as readFileSync8, statSync as statSync3, unlinkSync as unlinkSync2, writeFileSync as writeFileSync4 } from "node:fs";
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
  const at2 = Date.parse(out2);
  return Number.isNaN(at2) ? null : at2;
}
function processStart(pid) {
  try {
    return process.platform === "linux" ? linuxStart(pid) : psStart(pid);
  } catch {
    return null;
  }
}

// js/opencode/records.ts
var entryOf = (e) => ({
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
    ...e.leaving ? { leaving: e.leaving } : {}
  } : {}
});

// js/opencode/marker.ts
var PREFIX2 = "opencode-lost";
var LEGACY_MS = 2 * 6e4;
var START_SLACK_MS = 1e3;
var hash = (s) => createHash4("sha256").update(s).digest("hex").slice(0, 12);
var tagOf = (home) => home ? hash(`${home.directory}\0${home.workspace ?? ""}`) : "any";
var tagIn = (f) => /^opencode-lost\.@([^.]+)\./.exec(f)?.[1] ?? null;
var otherLive = (f, path) => {
  const pid = Number(/\.(\d+)\.[^.]+\.json$/.exec(f)?.[1]);
  if (!pid || pid === process.pid) return false;
  const started = processStart(pid);
  if (started === null) return false;
  try {
    return started <= statSync3(path).mtimeMs + START_SLACK_MS;
  } catch {
    return false;
  }
};
function stoodAtOf(authDir2, key) {
  try {
    const at2 = JSON.parse(readFileSync8(holdFilePathOf(authDir2, key), "utf8"))?.stoodAt;
    return typeof at2 === "number" ? at2 : void 0;
  } catch {
    return void 0;
  }
}
function writeLostMarker(authDir2, slots, home) {
  const entries = [...slots].filter((s) => s.holding && s.session).map(
    (s) => entryOf({
      ...s,
      session: s.session,
      of: s.satelliteOf,
      name: s.place?.name,
      stoodAt: s.key ? stoodAtOf(authDir2, s.key) : void 0
    })
  );
  if (!entries.length) return [];
  try {
    mkdirSync3(authDir2, { recursive: true, mode: 448 });
    const lost = { at: (/* @__PURE__ */ new Date()).toISOString(), entries };
    const rand = Math.random().toString(36).slice(2, 8);
    const name = `${PREFIX2}.@${tagOf(home)}.${process.pid}.${rand}.json`;
    writeFileSync4(join9(authDir2, name), JSON.stringify(lost), { mode: 384 });
    return entries;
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
function readOwn(path, tag, home) {
  const drop2 = () => {
    try {
      unlinkSync2(path);
    } catch {
    }
  };
  let lost = null;
  try {
    const text4 = readFileSync8(path, "utf8");
    if (tag !== null) drop2();
    lost = JSON.parse(text4);
  } catch {
  }
  if (tag === null && !(Date.now() - Date.parse(lost?.at ?? "") < LEGACY_MS)) drop2();
  if (!lost) return null;
  const mine = (e) => tag !== null || !home || !e.dir || e.dir === home.directory;
  return { at: lost.at, entries: (lost.entries ?? []).filter(mine) };
}
function takeLostMarker(authDir2, home) {
  const entries = [];
  let at2 = "";
  let files;
  try {
    files = readdirSync3(authDir2).filter((f) => f.startsWith(PREFIX2) && f.endsWith(".json"));
  } catch {
    return null;
  }
  const mine = tagOf(home);
  const read3 = [];
  for (const f of files) {
    const tag = tagIn(f);
    if (tag !== null && tag !== mine) continue;
    if (otherLive(f, join9(authDir2, f))) continue;
    const lost = readOwn(join9(authDir2, f), tag, home);
    if (lost) read3.push({ tagged: tag !== null, lost });
  }
  const eraOf2 = (e, lost) => e.stoodAt ?? (Date.parse(lost.at) || 0);
  const best = /* @__PURE__ */ new Map();
  for (const { tagged, lost } of read3) {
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
    if (lost.at > at2) at2 = lost.at;
    entries.push(entryOf(e));
  }
  if (!entries.length) return null;
  const when = new Date(at2);
  const hhmm = Number.isNaN(when.getTime()) ? at2 : when.toTimeString().slice(0, 5);
  const word2 = (of) => {
    const where = of.filter((e) => !e.child && !e.moved).map((e) => e.key ?? e.dir ?? e.session).join(", ");
    return where ? words(OPENCODE_KEEP).lostWord(hhmm, where) : null;
  };
  return {
    text: word2(entries),
    // the log gets all
    entries,
    wordFor: (s) => word2(entries.filter((e) => e.session === s))
  };
}

// js/opencode/replynotes.ts
var KEPT = 5;
var waiting = () => globalThis[`${GLOBAL_PREFIX}ReplyNotes`] ??= /* @__PURE__ */ new Map();
function putNote(session, text4) {
  const got = (waiting().get(session) ?? []).filter((t) => t !== text4);
  waiting().set(session, [...got, text4].slice(-KEPT));
}
var toldAside = (say) => (session, text4) => {
  say(text4, "warning");
  putNote(session, text4);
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
    const note2 = words4.join("\n\n");
    const result = t.result;
    const content = result.content;
    const next = {
      ...result,
      content: typeof content === "string" ? content ? `${content}

${note2}` : note2 : [...content ?? [], { type: "text", text: note2 }]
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
function seatClaim(root, settled, owner) {
  const held = seatings().get(root) ?? /* @__PURE__ */ new Set();
  seatings().set(root, held);
  const seating = { owner, settled };
  held.add(seating);
  return () => {
    held.delete(seating);
    if (!held.size && seatings().get(root) === held) seatings().delete(root);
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
  const W6 = words(OPENCODE_KEEP);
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
  async function wake2(h, entries) {
    const roots = entries.filter((e) => !e.child && !e.moved && e.session);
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
        d.say(W6.twinUp(h.directory), "info");
        return;
      }
      why = W6.markerUntaken(Math.round(WAKE_MS / 1e3));
    }
    if (gone) return;
    const named2 = roots.map((e) => e.key ?? e.session).join(", ");
    d.say(W6.unloaded(h.directory, named2, why), "error");
    for (const e of roots)
      toldAside(d.say)(e.session, W6.seatLost(e.key ?? W6.thisSession(), h.directory, why));
  }
  return {
    /** The instance stops — out of the registry, nobody to wake it and no need. */
    leave() {
      gone = true;
      registry().delete(me);
    },
    /** A stop with seats entries (the marker landed): a live twin wakes this spelling. */
    left(entries) {
      if (!home || !entries.length) return;
      const live2 = [...registry()].filter((t) => t.home);
      if (live2.some((t) => sameSpelling(t.home, home))) return;
      live2.find((t) => folderOf(t.home) === folderOf(home))?.wake(home, entries);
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
import { existsSync as existsSync2, lstatSync, readdirSync as readdirSync4, realpathSync as realpathSync3 } from "node:fs";
import { homedir as homedir6 } from "node:os";
import { basename as basename3, dirname as dirname2, isAbsolute, join as join11, relative, resolve as resolve6 } from "node:path";

// js/shared/skilllock.ts
import { existsSync, readFileSync as readFileSync9, realpathSync as realpathSync2 } from "node:fs";
import { homedir as homedir5 } from "node:os";
import { basename as basename2, dirname, join as join10, resolve as resolve5 } from "node:path";
var canon = (p) => {
  try {
    return realpathSync2(p);
  } catch {
    return resolve5(p);
  }
};
function lockPlaces(root, stateHome = process.env.XDG_STATE_HOME) {
  const places = [];
  if (stateHome && canon(root) === canon(join10(homedir5(), ".agents", "skills")))
    places.push(join10(stateHome, "skills", ".skill-lock.json"));
  places.push(join10(dirname(root), ".skill-lock.json"));
  if (basename2(root) === "skills" && basename2(dirname(root)) === ".agents")
    places.push(join10(dirname(dirname(root)), "skills-lock.json"));
  return places;
}
var hasSkillLock = (root, stateHome = process.env.XDG_STATE_HOME) => lockPlaces(root, stateHome).some((p) => existsSync(p));
function skillLock(root, stateHome = process.env.XDG_STATE_HOME) {
  const place = lockPlaces(root, stateHome).find((p) => existsSync(p));
  if (!place) return null;
  try {
    const lock = JSON.parse(readFileSync9(place, "utf8"));
    return lock.skills ?? {};
  } catch {
    return null;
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
    return lstatSync(p, { throwIfNoEntry: false }) === void 0;
  } catch {
    return false;
  }
};
function canonReach(p) {
  const tail2 = [];
  let at2 = p;
  for (; ; ) {
    const c = canon2(at2);
    if (c) return tail2.length ? join11(c, ...tail2.reverse()) : c;
    if (!absent(at2)) return null;
    const name = basename3(at2);
    const up = dirname2(at2);
    if (up === at2 || name === "." || name === "..") return null;
    tail2.push(name);
    at2 = up;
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
  const path = typeof s?.path === "string" ? s.path : null;
  if (s?.id !== BRIDGE_SKILL || !path || !isAbsolute(path)) return null;
  const dir = dirname2(path);
  if (basename3(dir) !== BRIDGE_SKILL || !existsSync2(join11(dir, "scripts", BRIDGE_FILE))) return null;
  return dirname2(dir);
}
async function skillDirs(ctx) {
  const res = await ctx.skill.list();
  const list = Array.isArray(res) ? res : res?.data ?? [];
  const listed = [];
  for (const s of list) {
    const path = typeof s?.path === "string" ? s.path : null;
    if (!path || !isAbsolute(path)) continue;
    const dir = canon2(dirname2(path));
    const id = String(s?.id ?? "");
    if (dir && basename3(dir) === id) listed.push({ id, dir });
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
    const lock = sets.get(dirname2(dir));
    if (!lock) return id === BRIDGE_SKILL && lockless.has(dirname2(dir));
    const source = lock[BRIDGE_SKILL]?.source;
    return typeof source === "string" && lock[id]?.source === source;
  }).map(({ dir }) => dir);
}
function leadsOut(dir) {
  const stack = [dir];
  let seen2 = 0;
  while (stack.length) {
    const d = stack.pop();
    let entries;
    try {
      entries = readdirSync4(d, { withFileTypes: true });
    } catch {
      return true;
    }
    for (const e of entries) {
      if (++seen2 > WALK) return true;
      const p = join11(d, e.name);
      if (e.isSymbolicLink()) {
        const c = canon2(p);
        if (!c || !within(c, dir)) return true;
      } else if (e.isDirectory()) stack.push(p);
    }
  }
  return false;
}
function absolute(p, base) {
  if (p === "~" || p.startsWith("~/")) return join11(homedir6(), p.slice(1));
  if (isAbsolute(p)) return p;
  return base ? resolve6(base, p) : null;
}
var dotted = (p) => p.split(/[\\/]/).some((s) => s === "." || s === "..");
function reached(call, resources, base) {
  const out2 = [];
  for (const r of resources) {
    const dir = resourceDir(String(r));
    if (!dir || dotted(dir)) return null;
    out2.push(dir);
  }
  const input = call.input ?? {};
  for (const key of ["path", "filePath"]) {
    const p = input[key];
    if (p === void 0) continue;
    const abs = typeof p === "string" && !(isAbsolute(p) && dotted(p)) ? absolute(p, base) : null;
    if (!abs) return null;
    out2.push(abs);
  }
  for (const key of ["pattern", "include"]) {
    if (call.tool === "grep" && key === "pattern") continue;
    const pat = input[key];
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
    const call = typeof id === "string" ? calls.get(id) : void 0;
    if (!call || !READERS.has(call.tool) || typeof e.sessionID !== "string") return false;
    if (e.sessionID !== call.session) return false;
    const paths = reached(call, Array.isArray(e.resources) ? e.resources : [], base);
    if (!paths) return false;
    const roots = await skillDirs(ctx);
    const walked = /* @__PURE__ */ new Set();
    for (const p of paths) {
      const c = canonReach(p);
      const root = c ? roots.find((r) => within(c, r)) : void 0;
      if (!root) return false;
      walked.add(root);
    }
    return call.tool === "read" || ![...walked].some(leadsOut);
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
  const W6 = words(OPENCODE);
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
      tell3(W6.sessionLeftOpen(id, "archive_missing"));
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
      tell3(W6.sessionLeftOpen(id, "archive_refused"));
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
      tell3(W6.sessionLeftOpen(id, null));
      throw new Error("client_unbound");
    }
    await new Promise((r) => setTimeout(r, CLOSE_AFTER_MS));
    if (!current()) return;
    const kept4 = seatsOfClient(id, client.pid);
    if (kept4.length) return tell3(W6.clientKept(id, client.pid, kept4.join(", ")));
    const closed = await closeClient(client, current);
    if (!current()) return;
    tell3(
      closed ? W6.clientClosed(id, client.pid) : W6.sessionLeftOpen(id, "client_exit_unconfirmed")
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
  const note2 = (session) => {
    if (archived.has(session) || readers.has(session)) return;
    archived.add(session);
    set(session, "closed", born);
  };
  const enter = (session) => {
    if (stopArchived(session)) return;
    readers.delete(session);
    if (archived.has(session)) return;
    if (known.get(session) !== true) return note2(session);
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
      const read3 = ctx.session.get({ sessionID: session }).then(
        (info) => {
          if (known.get(session) !== read3) return;
          known.set(session, true);
          if (archivedIn(info) && !stopArchived(session)) note2(session);
        },
        () => void (known.get(session) === read3 && known.delete(session))
      );
      known.set(session, read3);
      return read3;
    },
    /** The directory a root seats in; an archived or reading session has none (rootseat.ts). */
    async directoryOf(session) {
      if (readers.has(session)) return null;
      const info = await ctx.session.get({ sessionID: session }).catch(() => null);
      if (info) known.set(session, true);
      if (archivedIn(info)) {
        note2(session);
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
      if (ev.type === "session.created" && archivedIn(ev.data)) return note2(session);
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
function secretOf(url) {
  try {
    const m = /\/channel\/(?:ws|status)\/([^/?#]+)$/.exec(new URL(url).pathname);
    return m ? decodeURIComponent(m[1]) : null;
  } catch {
    return null;
  }
}
var muxUrlOf = (socketUrl) => `${areaRoot(apiBase(socketUrl), "places").replace(/^http/, "ws")}/channel/mux`;

// js/shared/dev-oracle.ts
import { existsSync as existsSync6, mkdirSync as mkdirSync5, readFileSync as readFileSync13, rmSync, writeFileSync as writeFileSync8 } from "node:fs";
import { homedir as homedir8 } from "node:os";
import { join as join15 } from "node:path";

// js/shared/binding.ts
import { existsSync as existsSync5, readFileSync as readFileSync12, writeFileSync as writeFileSync7 } from "node:fs";
import { homedir as homedir7 } from "node:os";
import { dirname as dirname4, join as join14, relative as relative2, resolve as resolve8, sep as sep2 } from "node:path";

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
  const names2 = field.split(/\s+/).filter(Boolean);
  const known = (n2) => RITUALS2.includes(n2);
  return { on: new Set(names2.filter(known)), unknown: names2.filter((n2) => !known(n2)) };
}

// js/shared/covermigrate.ts
import { spawnSync } from "node:child_process";
import { existsSync as existsSync4, lstatSync as lstatSync2, readFileSync as readFileSync11, unlinkSync as unlinkSync3, writeFileSync as writeFileSync6 } from "node:fs";
import { join as join13 } from "node:path";

// js/shared/folderreg.ts
import { existsSync as existsSync3, mkdirSync as mkdirSync4, readFileSync as readFileSync10, realpathSync as realpathSync4, writeFileSync as writeFileSync5 } from "node:fs";
import { dirname as dirname3, join as join12, resolve as resolve7 } from "node:path";
function canonFolder(dir) {
  try {
    return realpathSync4(dir);
  } catch {
    return resolve7(dir);
  }
}
function registryPath(authDir2 = authDirFromEnv(), file2 = COVER.registryFile) {
  return join12(authDir2, file2);
}
function loadStore(authDir2 = authDirFromEnv(), file2 = COVER.registryFile) {
  const path = registryPath(authDir2, file2);
  if (!existsSync3(path)) return {};
  try {
    const parsed = JSON.parse(readFileSync10(path, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
function saveStore(store, authDir2 = authDirFromEnv(), file2 = COVER.registryFile) {
  const path = registryPath(authDir2, file2);
  mkdirSync4(dirname3(path), { recursive: true, mode: 448 });
  writeFileSync5(path, `${JSON.stringify(store, null, 2)}
`, { mode: 384 });
}
function readRegistryBinding(dir, authDir2 = authDirFromEnv(), file2 = COVER.registryFile) {
  const key = canonFolder(dir);
  const hit = loadStore(authDir2, file2).bindings?.[key];
  return hit && typeof hit === "object" ? { ...hit } : null;
}
function writeRegistryBinding(dir, data, authDir2 = authDirFromEnv(), file2 = COVER.registryFile) {
  const store = loadStore(authDir2, file2);
  const key = canonFolder(dir);
  store.bindings = { ...store.bindings ?? {}, [key]: { ...data } };
  saveStore(store, authDir2, file2);
}
function isOnboardMuted(dir, authDir2 = authDirFromEnv(), file2 = COVER.registryFile) {
  const store = loadStore(authDir2, file2);
  if (store.muteAll === true) return true;
  const muted = store.muted;
  if (!muted) return false;
  let at2 = canonFolder(dir);
  for (; ; ) {
    if (muted[at2] === true) return true;
    const up = dirname3(at2);
    if (up === at2) return false;
    at2 = up;
  }
}
function recordCoverMigrationNotice(dir, dropped, authDir2 = authDirFromEnv(), file2 = COVER.registryFile) {
  const store = loadStore(authDir2, file2);
  store.migratedCover = { ...store.migratedCover ?? {}, [canonFolder(dir)]: { dropped } };
  saveStore(store, authDir2, file2);
}
function consumeCoverMigrationNotice(dir, authDir2 = authDirFromEnv(), file2 = COVER.registryFile) {
  const store = loadStore(authDir2, file2);
  const key = canonFolder(dir);
  const hit = store.migratedCover?.[key];
  if (!hit) return null;
  const next = { ...store.migratedCover ?? {} };
  delete next[key];
  store.migratedCover = Object.keys(next).length ? next : void 0;
  saveStore(store, authDir2, file2);
  return { dropped: Array.isArray(hit.dropped) ? hit.dropped : [] };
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
    return lstatSync2(join13(dir, ".git")).isFile();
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
function migrateLegacyCover(dir, cover = COVER, authDir2) {
  if (!cover.bindingFile || cover.noMigrate || !cover.allowLinkedWorktree && isLinkedWorktree(dir))
    return false;
  const target = join13(dir, cover.bindingFile);
  if (existsSync4(target)) return false;
  const agentsPath = join13(dir, cover.file);
  let text4;
  try {
    text4 = readFileSync11(agentsPath, "utf8");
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
  const repository = existsSync4(join13(dir, ".git")) ? originRepository(dir) : null;
  if (repository && !data.repository) data.repository = repository;
  const boundSet = new Set(BINDING_FIELDS);
  const dropped = [...block.keys()].filter((k) => !boundSet.has(k));
  try {
    writeFileSync6(target, renderBindingYaml(data), { flag: "wx" });
  } catch {
    return false;
  }
  try {
    writeFileSync6(agentsPath, stripBlock(text4, cover.root));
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
function readDirectBinding(dir, cover = COVER, authDir2) {
  if (!cover.bindingFile) return null;
  migrateLegacyCover(dir, cover, authDir2);
  const file2 = join14(dir, cover.bindingFile);
  if (existsSync5(file2)) {
    try {
      const raw = parseBindingYaml(readFileSync12(file2, "utf8"), cover.root);
      return { source: "file", data: mapToBindingData(raw), raw };
    } catch {
      return { source: "file", data: {} };
    }
  }
  const reg = readRegistryBinding(dir, authDir2);
  return reg ? { source: "registry", data: reg, raw: bindingDataToMap(reg) } : null;
}
function findBindingUpward(dir, cover = COVER, authDir2, ceiling) {
  const start = resolve8(dir);
  const stop = ceiling ? resolve8(ceiling) : null;
  const home = resolve8(homedir7());
  let at2 = start;
  for (; ; ) {
    if (!stop && at2 !== start && (at2 === home || at2 === dirname4(at2))) return null;
    const stepCover = !stop && at2 !== start ? { ...cover, noMigrate: true } : cover;
    const hit = readDirectBinding(at2, stepCover, authDir2);
    if (hit) {
      const rel = at2 === start ? "" : relative2(at2, start).split(sep2).join("/");
      return {
        dir: at2,
        source: hit.source,
        data: hit.data,
        ...rel ? { inheritedSubpath: rel } : {}
      };
    }
    if (stop && at2 === stop) return null;
    const up = dirname4(at2);
    if (up === at2) return null;
    at2 = up;
  }
}
function writeBindingFile(dir, data, bindingFile = COVER.bindingFile) {
  const path = join14(dir, bindingFile);
  writeFileSync7(path, renderBindingYaml(data));
  return path;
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

// js/shared/dev-oracle.ts
var defaultAuthDir2 = () => process.env[envName("BRIDGE_AUTH_DIR")]?.trim() || join15(homedir8(), HOME_DIR);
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
function readDevOracleStore(authDir2 = defaultAuthDir2()) {
  const file2 = join15(authDir2, DEV_FLAG_FILE);
  if (!existsSync6(file2)) return {};
  try {
    const parsed = JSON.parse(readFileSync13(file2, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
function devOracleCapabilities(dir, authDir2 = defaultAuthDir2()) {
  const envVal = parseSwitchValue(process.env[envName("DEV_ORACLE")]);
  if (envVal === null) return void 0;
  try {
    const bound2 = findBindingUpward(dir, { ...COVER, noMigrate: true }, authDir2);
    let command = false;
    if (bound2?.source === "file") {
      try {
        const yaml = readFileSync13(join15(bound2.dir, COVER.bindingFile), "utf8");
        command = /^\s*role_tier:\s*["']?command\b/im.test(yaml);
        const list = /^(?:command_roles):\s*\[([^\]]*)\]/m.exec(yaml)?.[1] ?? /^(?:command_roles):\s*\n((?:[ \t]+-[^\n]*\n?)*)/m.exec(yaml)?.[1] ?? "";
        const role2 = bound2.data.agent_role?.replace(/^#/, "");
        if (role2 && list.split(/[\s,[\]"']+/).some((s) => s.replace(/^#/, "") === role2))
          command = true;
      } catch {
      }
    }
    const store = readDevOracleStore(authDir2);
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

// js/shared/server-choice.ts
import { readFileSync as readFileSync14 } from "node:fs";
import { join as join16 } from "node:path";
var serverChoicePath = (authDir2) => join16(authDir2, "server");
function readServerChoice(authDir2) {
  try {
    const text4 = readFileSync14(serverChoicePath(authDir2), "utf8").trim();
    return text4 ? new URL(text4).href : null;
  } catch {
    return null;
  }
}
function selectedServer(authDir2) {
  const env = envOf(envName("BRIDGE_URL"))?.trim();
  const file2 = env ? null : readServerChoice(authDir2);
  return {
    url: env || file2 || DEFAULT_SERVER_URL,
    source: env ? "env" : file2 ? "file" : "default"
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
async function withCapabilities(msg, heard, once2) {
  const upstream = msg?.method === "initialize" ? upstreamCapabilities(true) : null;
  if (!upstream) return once2(msg, heard, null);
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
    await once2(msg, named2, upstream);
    if (rpcRefused && fallback !== void 0) {
      log(`server has no ${upstream} capability yet — falling back to ${fallback ?? "default"}`);
      await once2(msg, heard, fallback);
    }
  } catch (e) {
    if (!(e instanceof UpstreamError) || e.kind !== "http" || e.outcome !== UpstreamError.NOT_SENT)
      throw e;
    if (fallback !== void 0) {
      log(`server has no ${upstream} capability yet — falling back to ${fallback ?? "default"}`);
      await once2(msg, heard, fallback);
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
    const code2 = msg.error.code;
    const named2 = typeof code2 === "number" || typeof code2 === "string" && code2.length <= 32;
    return { kind: "error", code: named2 ? code2 : "?" };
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

// js/bridge/store.ts
import { createHash as createHash5 } from "node:crypto";
import {
  appendFileSync as appendFileSync2,
  mkdirSync as mkdirSync6,
  readFileSync as readFileSync15,
  renameSync as renameSync3,
  statSync as statSync4,
  unlinkSync as unlinkSync4,
  writeFileSync as writeFileSync9
} from "node:fs";
import { join as join17 } from "node:path";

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
var sha256 = (s) => createHash5("sha256").update(s).digest();
var sleep3 = (ms) => new Promise((r) => setTimeout(r, ms));
function storePath() {
  const u = new URL(CFG.serverUrl);
  const h = b64url(sha256(u.origin + u.pathname)).slice(0, 10);
  return join17(CFG.authDir, `${u.hostname}_${h}.json`);
}
function loadStore2() {
  try {
    return JSON.parse(readFileSync15(storePath(), "utf8"));
  } catch {
    return {};
  }
}
function saveStore2(patch) {
  mkdirSync6(CFG.authDir, { recursive: true, mode: 448 });
  const next = {
    ...loadStore2(),
    ...patch,
    server_url: CFG.serverUrl,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  };
  const tmp = `${storePath()}.tmp-${process.pid}`;
  try {
    writeFileSync9(tmp, JSON.stringify(next, null, 2), { mode: 384 });
    renameSync3(tmp, storePath());
  } catch (e) {
    try {
      unlinkSync4(tmp);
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
    return JSON.parse(readFileSync15(serverCachePath(), "utf8"));
  } catch {
    return {};
  }
}
function saveServerCache(patch) {
  try {
    mkdirSync6(CFG.authDir, { recursive: true, mode: 448 });
    const tmp = `${serverCachePath()}.tmp-${process.pid}`;
    writeFileSync9(tmp, JSON.stringify({ ...loadServerCache(), ...patch }), { mode: 384 });
    renameSync3(tmp, serverCachePath());
  } catch {
  }
}
function grantLogPath() {
  return join17(CFG.authDir, "grant.log");
}
function grantLog(msg) {
  appendJournal(grantLogPath(), msg);
}
function rotateJournal(path, max) {
  try {
    if (statSync4(path).size > max) renameSync3(path, `${path}.1`);
  } catch {
  }
}
function appendJournal(path, msg) {
  try {
    const lines = foldInto(path, msg);
    if (!lines.length) return;
    mkdirSync6(CFG.authDir, { recursive: true, mode: 448 });
    rotateJournal(path, 128e3);
    const at2 = `${(/* @__PURE__ */ new Date()).toISOString()} pid=${process.pid} ${BUILD}`;
    appendFileSync2(path, lines.map((l) => `${at2} ${l}
`).join(""), { mode: 384 });
  } catch {
  }
}
function standingsLogPath() {
  return join17(CFG.authDir, "standings.log");
}
function standingLog(msg) {
  appendJournal(standingsLogPath(), msg);
}
function grantStatePath() {
  return storePath() + ".grant-state";
}
function loadGrantState() {
  try {
    return JSON.parse(readFileSync15(grantStatePath(), "utf8"));
  } catch {
    return {};
  }
}
function saveGrantState(patch) {
  try {
    mkdirSync6(CFG.authDir, { recursive: true, mode: 448 });
    const next = { ...loadGrantState(), ...patch };
    const tmp = `${grantStatePath()}.tmp-${process.pid}`;
    writeFileSync9(tmp, JSON.stringify(next), { mode: 384 });
    renameSync3(tmp, grantStatePath());
  } catch {
  }
}
function clearGrantState() {
  try {
    unlinkSync4(grantStatePath());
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
    const rec4 = JSON.parse(readFileSync15(downPath(), "utf8"));
    return Number.isFinite(rec4?.step) && Number.isFinite(rec4?.notBefore) ? rec4 : null;
  } catch {
    return null;
  }
}
function saveDown(rec4) {
  try {
    mkdirSync6(CFG.authDir, { recursive: true, mode: 448 });
    const tmp = `${downPath()}.tmp-${process.pid}`;
    writeFileSync9(tmp, JSON.stringify(rec4), { mode: 384 });
    renameSync3(tmp, downPath());
  } catch {
  }
}
function clearDown() {
  try {
    unlinkSync4(downPath());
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
import { randomBytes } from "node:crypto";
import { linkSync, mkdirSync as mkdirSync7, readFileSync as readFileSync16, renameSync as renameSync4, unlinkSync as unlinkSync5, writeFileSync as writeFileSync10 } from "node:fs";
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
    return JSON.parse(readFileSync16(path, "utf8"));
  } catch {
    return null;
  }
};
function takeFileLock(path, staleMs) {
  const token = `${process.pid}-${randomBytes(8).toString("hex")}`;
  const body = JSON.stringify({ pid: process.pid, token, started_at: Date.now() });
  const release2 = () => {
    if (readLock(path)?.token === token) {
      try {
        unlinkSync5(path);
      } catch {
      }
    }
  };
  const claim2 = () => {
    const tmp = `${path}.${token}`;
    writeFileSync10(tmp, body, { mode: 384 });
    try {
      linkSync(tmp, path);
      return true;
    } catch (e) {
      if (e.code === "EEXIST") return false;
      throw e;
    } finally {
      try {
        unlinkSync5(tmp);
      } catch {
      }
    }
  };
  try {
    if (claim2()) return { held: true, release: release2 };
    const held = readLock(path);
    if (held && ownPidAlive(held.pid) && Date.now() - held.started_at < staleMs)
      return { held: false, fault: null, holder: { pid: held.pid, started_at: held.started_at } };
    const mistake = carryAwayStale(path, held?.token);
    if (mistake) return { held: false, fault: mistake.putBack ? null : mistake.word };
    return claim2() ? { held: true, release: release2 } : { held: false, fault: null };
  } catch (e) {
    return { held: false, fault: `${path}: ${e.message}` };
  }
}
function carryAwayStale(path, staleToken) {
  const away = `${path}.stale-${process.pid}-${randomBytes(6).toString("hex")}`;
  try {
    renameSync4(path, away);
  } catch {
    return null;
  }
  if (readLock(away)?.token !== staleToken) {
    try {
      linkSync(away, path);
    } catch {
      return {
        putBack: false,
        word: `a live lock was carried away by mistake and could not be put back (${path} is taken again); it is left as ${away}`
      };
    }
    try {
      unlinkSync5(away);
    } catch {
    }
    return {
      putBack: true,
      word: `a live lock was carried away by mistake and put back — ${path} is held`
    };
  }
  try {
    unlinkSync5(away);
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
    const pause3 = Math.max(Math.random() * downStepMs(rec4?.step ?? 0), retryAfterMs2);
    saveDown({ step: (rec4?.step ?? 0) + 1, notBefore: now2 + pause3, since: rec4?.since ?? now2 });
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
var boundByHandshake = (answer) => {
  const sign = (answer?.result?.capabilities?.experimental ?? {})[STANDING_CAPABILITY];
  return sign?.bound === true && sign.opened !== true;
};

// js/bridge/hints.ts
import { randomBytes as randomBytes2 } from "node:crypto";
import { readFileSync as readFileSync19, rmSync as rmSync2, writeFileSync as writeFileSync12 } from "node:fs";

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
  const { shown: frames, kept: kept4, keys: keys2 } = splitBatch(all, STALE_BURST_KEEP, has);
  const count = kept4.length;
  if (!count) return { text: "", keys: keys2 };
  const body = {
    // Headless or not, a batch that did not fit whole says what was left out.
    head: headed || count > frames.length ? words(STALE).head(count, frames.length) : "",
    shown: frames.map((f) => all.indexOf(f)),
    incomplete: count > frames.length
  };
  return { text: batchBodyText(all, body, ridingOf(riding, frames, has)), keys: keys2, body };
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
import { mkdirSync as mkdirSync8, readdirSync as readdirSync5, readFileSync as readFileSync17, unlinkSync as unlinkSync6, writeFileSync as writeFileSync11 } from "node:fs";
import { dirname as dirname5, join as join18 } from "node:path";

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
    return readFileSync17(baseFilePathOf(CFG.authDir, key), "utf8").trim() || null;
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
    const r = JSON.parse(readFileSync17(holdFilePathFor(key), "utf8"));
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
  const dir = dirname5(holdFilePathFor("_"));
  try {
    return readdirSync5(dir).filter((f) => f.endsWith(".hold")).map((f) => {
      try {
        return JSON.parse(readFileSync17(join18(dir, f), "utf8"));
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
    unlinkSync6(holdFilePathFor(key));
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
import { existsSync as existsSync7, readdirSync as readdirSync6, readFileSync as readFileSync18, statSync as statSync5, unlinkSync as unlinkSync7 } from "node:fs";
import { connect as connectLocal } from "node:net";
function localSocketAlive(sock) {
  return new Promise((resolve14) => {
    if (process.platform !== "win32" && !existsSync7(sock)) return resolve14(false);
    const probe = connectLocal(sock);
    const done2 = (v) => {
      probe.destroy();
      resolve14(v);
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
      if (open.length) writeFileSync12(p, JSON.stringify(open), { mode: 384 });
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
    randomBytes2(3).toString("hex")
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
import { randomBytes as randomBytes3 } from "node:crypto";

// js/bridge/oauth/authlock.ts
import {
  mkdirSync as mkdirSync9,
  readdirSync as readdirSync7,
  readFileSync as readFileSync20,
  renameSync as renameSync5,
  unlinkSync as unlinkSync8,
  writeFileSync as writeFileSync13
} from "node:fs";
import { connect } from "node:net";
import { basename as basename4, dirname as dirname6, join as join19 } from "node:path";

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
    const said2 = answer.error_description ?? answer.message ?? "";
    throw new DeviceRefusal(
      `POST ${url} -> ${res.status} ${error ?? ""} ${said2}`.trim(),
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
  return new Promise((resolve14) => {
    if (!Number.isInteger(port)) return resolve14(false);
    const sock = connect({ host: "127.0.0.1", port });
    const done2 = (v) => {
      sock.destroy();
      resolve14(v);
    };
    sock.setTimeout(timeoutMs, () => done2(false));
    sock.once("connect", () => done2(true));
    sock.once("error", () => done2(false));
  });
}
function readAuthLock() {
  try {
    return JSON.parse(readFileSync20(authLockPath(), "utf8"));
  } catch {
    return null;
  }
}
function writeAuthLock(fields) {
  mkdirSync9(CFG.authDir, { recursive: true, mode: 448 });
  const tmp = `${authLockPath()}.tmp-${process.pid}`;
  const body = JSON.stringify({
    ...fields,
    pid: fields.pid ?? process.pid,
    started_at: fields.started_at ?? Date.now()
  });
  try {
    writeFileSync13(tmp, body, { mode: 384 });
    renameSync5(tmp, authLockPath());
  } catch {
    try {
      unlinkSync8(tmp);
    } catch {
    }
    writeFileSync13(authLockPath(), body, { mode: 384 });
  }
}
function releaseAuthLock(owns) {
  try {
    const l = readAuthLock();
    if (owns && (!l || !owns(l))) return;
    unlinkSync8(authLockPath());
  } catch {
  }
}
var tabMarkPath = (state3) => `${authLockPath()}.tab-${state3}`;
function claimTab(state3) {
  try {
    mkdirSync9(CFG.authDir, { recursive: true, mode: 448 });
    writeFileSync13(tabMarkPath(state3), "", { flag: "wx", mode: 384 });
    return true;
  } catch {
    return false;
  }
}
function sweepTabMarks() {
  const prefix = `${basename4(authLockPath())}.tab-`;
  try {
    for (const f of readdirSync7(dirname6(authLockPath()))) {
      if (f.startsWith(prefix)) unlinkSync8(join19(dirname6(authLockPath()), f));
    }
  } catch {
  }
}

// js/bridge/oauth/callback.ts
import { createServer } from "node:http";
var PAGE_HOLD_MS = 2e4;
function bindCallback(port) {
  return new Promise((resolve14, reject) => {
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
    const server2 = createServer((req, res) => {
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
    server2.once("error", reject);
    server2.listen(port, "127.0.0.1", () => {
      server2.removeListener("error", reject);
      server2.on("error", (e) => log(`callback server: ${e.message}`));
      resolve14({
        port,
        report: (failure2) => tellBrowser(
          failure2 ? words(CALLBACK).failed(esc5(failure2)) : words(CALLBACK).authenticated()
        ),
        close: () => {
          tellBrowser(words(CALLBACK).abandoned());
          server2.close();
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
import { readFileSync as readFileSync21, renameSync as renameSync6, writeFileSync as writeFileSync14 } from "node:fs";
var freshPath = () => `${authLockPath()}.device`;
function callerCode(state3) {
  try {
    const f = JSON.parse(readFileSync21(freshPath(), "utf8"));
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
function keepCallerCode(state3, code2) {
  const tmp = `${freshPath()}.tmp-${process.pid}`;
  try {
    writeFileSync14(tmp, JSON.stringify({ state: state3, code: code2 }), { mode: 384 });
    renameSync6(tmp, freshPath());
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
import { spawn as spawn2 } from "node:child_process";
import { join as join20 } from "node:path";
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
    const child = spawn2(cmd, args, { stdio: "ignore", detached: true });
    child.on("error", manually);
    child.unref();
  } catch (e) {
    manually(e);
  }
}
function windowsOpener(url) {
  const powershell = join20(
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
  const run = async () => {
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
var firstCode = (first) => new Promise((resolve14) => {
  const t = setTimeout(() => resolve14(void 0), DEVICE_FIRST_WAIT_MS);
  t.unref?.();
  void first.then((c) => {
    clearTimeout(t);
    resolve14(c ?? void 0);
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
    const record2 = readAuthLock();
    const client = loadStore2().client;
    if (record2?.state === login.state && client && client.client_id === record2.client_id)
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
      answered2();
      device.stop();
      const record2 = readAuthLock();
      const clientId = (record2?.state === login.state ? record2.client_id : void 0) || CFG.staticClientId || loadStore2().client?.client_id || "";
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
      if (message.startsWith("authorization refused:")) answered2();
      const record2 = readAuthLock();
      const clientId = record2?.state === login.state ? record2.client_id : void 0;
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
  await new Promise((resolve14, reject) => {
    g.waiters.push({ resolve: resolve14, reject });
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
  let release2;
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
    state.active = new Promise((resolve14) => {
      release2 = resolve14;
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
        await new Promise((resolve14) => setTimeout(resolve14, Math.max(1, e.waitMs)));
      }
    }
  } finally {
    if (serial) {
      state.active = null;
      release2?.();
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
var gateOf = (server2) => {
  let g2 = gates.get(server2);
  if (!g2) gates.set(server2, g2 = { probe: null, waiting: 0, returns: 0, out: 0, turns: [] });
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
async function throughGate(server2, knock, kind2 = "return") {
  const g2 = gateOf(server2);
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
  const server2 = CFG.serverUrl;
  const mine = [...kept2.values()].filter((c) => c.server === server2);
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

// js/shared/satname.ts
var NAME_MAX = 48;
var SUB_RE = /\.sub-([1-9]\d*)$/;
var satelliteName = (base, n2) => base.slice(0, NAME_MAX - `.sub-${n2}`.length).replace(/[-._]+$/, "") + `.sub-${n2}`;
function isSatelliteOf(base, name) {
  const m = SUB_RE.exec(name);
  return !!m && satelliteName(base, Number(m[1])) === name;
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
    const code2 = errorCode(e);
    const message = errorMessage(e);
    const tls = TLS_REFUSALS.has(code2 ?? "");
    const reason2 = timedOut ? `no answer within ${CFG.timeoutMs}ms` : (code2 && !message.includes(code2) ? `${message} (${code2})` : message) + (tls ? " — the server's certificate is not trusted on this machine (a corporate TLS inspection?); give the bridge the organisation's CA in NODE_EXTRA_CA_CERTS" : "");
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
  opened: is.bool
};

// js/shared/mindslice.ts
var LIMIT2 = 100;
var NODE_ROW = /^\s+\S.* \(#\d+, /;
var SLICE_ARGS = {
  q: "",
  attrs_filter: "slice:agents,ways",
  limit: LIMIT2,
  include_description: true
};
var C2 = scoped(() => ({
  entries: /* @__PURE__ */ new WeakMap(),
  listing: null,
  realms: /* @__PURE__ */ new Map()
}));
function rememberListedRealms(text4) {
  const shorts = [];
  const slugs = /* @__PURE__ */ new Map();
  for (const [, canon4, short3] of text4.matchAll(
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
var cacheFor = (key) => {
  let cache2 = C2.entries.get(key);
  if (!cache2) {
    cache2 = { listing: null, handle: "", result: null, expires: 0 };
    C2.entries.set(key, cache2);
  }
  return cache2;
};
async function ownMind(call, key, options) {
  const cache2 = cacheFor(key);
  if (!cache2.handle && options.handle) cache2.handle = options.handle;
  if (!cache2.handle) {
    const who = await call(tool("me"), { action: "whoami" });
    if (who.isError) throw new Error(who.text);
    cache2.handle = /\bhandle @([A-Za-z0-9_.-]+)/.exec(who.text)?.[1] ?? "";
    if (!cache2.handle) throw new Error("account handle unknown");
  }
  const address = `@${cache2.handle}/mind`;
  if (cache2.result !== null && Date.now() < cache2.expires) return cache2.result ? address : null;
  cache2.listing = C2.listing && Date.now() - (C2.listing.at ?? 0) < 1e4 ? C2.listing : null;
  if (!cache2.listing) {
    const listing2 = options.list ? await options.list() : await call(tool("realm"), { action: "list" });
    if (!listing2) throw new Error("realm list unread");
    if ("isError" in listing2 && listing2.isError) throw new Error(listing2.text);
    cache2.listing = listing2;
  }
  const { text: text4, structured } = cache2.listing;
  rememberListedRealms(text4);
  C2.listing = null;
  cache2.listing = null;
  const data = structured;
  let addresses;
  if (data?.action === "list" && Array.isArray(data.realms)) {
    addresses = data.realms.flatMap(
      (r) => typeof r?.ref === "string" ? [r.ref] : []
    );
  } else {
    if (!/^\s*[^\n]*\(\d+\).*@owner\/slug/m.test(text4)) throw new Error("realm list unknown");
    addresses = [...text4.matchAll(/^\s{4}(@[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\s{2}r\d+\s{2}/gm)].map(
      (m) => m[1]
    );
  }
  cache2.result = addresses.includes(address);
  cache2.expires = Date.now() + (cache2.result ? 6 * 60 * 6e4 : 10 * 6e4);
  return cache2.result ? address : null;
}
var brief = (s) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > 120 ? `${t.slice(0, 119)}…` : t || "-";
};
var RELEASED = /\b[A-Z][a-z]\/[A-Z][a-z]\/Vs\b/;
var fragment = (tail2) => {
  const t = tail2.trimStart();
  if (t.startsWith("— ")) return t.slice(2);
  const at2 = t.indexOf(" — ");
  return at2 < 0 ? "" : t.slice(at2 + 3);
};
async function mindSlice(call, options = {}) {
  const W6 = words(MIND_SLICE);
  const unread = (text4) => {
    if (options.strict) throw new Error(brief(text4));
    options.onUnread?.();
    return W6.unread(brief(text4));
  };
  try {
    const realm = await ownMind(call, options.cacheKey ?? call, options);
    if (!realm) return W6.absent();
    const got = await call(tool("search"), { ...SLICE_ARGS, realm });
    if (got.isError) return unread(got.text);
    const listed = got.text.split("\n").filter((l) => NODE_ROW.test(l)).length;
    const rows = got.text.split("\n").flatMap((l) => {
      const [, name, seq, head2, tail2] = MIND_ROW.exec(l) ?? [];
      if (!name || RELEASED.test(head2)) return [];
      const line = tail2 ? fragment(tail2) : "";
      return [`  ${name} (#${seq})${line ? ` — ${line}` : ""}`];
    });
    if (!rows.length) return listed >= LIMIT2 ? `${W6.empty()}
${W6.foot(true, LIMIT2)}` : W6.empty();
    return [W6.head(rows.length), ...rows, W6.foot(listed >= LIMIT2, LIMIT2)].join("\n");
  } catch (e) {
    if (options.strict) throw e;
    return unread(e.message);
  }
}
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
function dropExtra(key, reason2, forget2, as, ended2 = false) {
  const p = extras.get(key);
  if (!p) return;
  extras.delete(key);
  const former = formerKeysOf(key);
  const handover = !forget2 && !as ? handoverReason() : null;
  if (handover) {
    p.door.broadcast({ kind: "handover", key, text: handover });
    p.door.handedOver = true;
    p.door.close();
    return standingLog(`handed over ${key} beside the channel: ${handover}`);
  }
  if (as === "own") {
    if (ended2) p.door.dropBatches();
    else p.door.flushBatches();
    p.door.broadcast({ kind: "released", key, text: reason2, own: true, ...ended2 && { ended: ended2 } });
  } else if (as === "beside")
    p.door.broadcast({ kind: "released", key, text: reason2, beside: true });
  p.door.close();
  if (forget2) {
    dropHoldRecord(key);
    state2.places = state2.places.filter((s) => keyOfPlace(s) !== key);
  }
  standingLog(`released ${key}: ${reason2}${forget2 ? " (record dropped)" : ""}`);
  if (!handoverReason())
    for (const k of [key, ...former]) besideWord({ kind: "beside-gone", key: k, text: reason2 });
}
function dropAllExtras(reason2, forget2, own = false, ended2 = false) {
  for (const k of [...extras.keys()])
    dropExtra(k, reason2, forget2, own || ended2 ? "own" : void 0, ended2);
  if (forget2) state2.places = [];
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
var entryOf2 = (channel, id, fields) => ({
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
  for (const id of seats) h.m.ticker.put(entryOf2(s.channel, id, fields), lost);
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
  const expired = new Promise((resolve14) => {
    timer = setTimeout(() => resolve14(late2()), ms);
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
var LIMIT3 = 64;
var obj3 = (v) => v && typeof v === "object" ? v : {};
function trimToWord(text4, max) {
  const chars = [...text4];
  const head2 = chars.slice(0, max - 1).join("");
  const cut = chars[max - 1] === " " ? head2.length : head2.lastIndexOf(" ");
  return (cut > 0 ? head2.slice(0, cut) : head2).trimEnd() + "…";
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
  const doing = told ?? trimToWord(sent, LIMIT3);
  const message = typeof w.message === "string" ? w.message.trim() : "";
  return { doing, trimmed: trimOf(sent, doing, message) };
}
function byTick(url, text4, scope) {
  if (!tickFor(url, scope, { status: text4 })) return null;
  if ([...text4].length <= LIMIT3) return { ok: true, body: "", doing: text4 };
  const doing = trimToWord(text4, LIMIT3);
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
  const signal2 = AbortSignal.timeout(left);
  const post3 = () => namedFetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(
      typeof standingId === "string" ? { text: text4, standing_id: standingId } : { text: text4 }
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
import { dirname as dirname7, join as join21, resolve as resolve9 } from "node:path";
var BRIDGE_IN_SET = join21(BRIDGE_SKILL, "scripts", BRIDGE_FILE);
var R2 = scoped(() => ({ identity: "", root: null, missing: "" }));

// js/bridge/skillwatch.ts
var W3 = scoped(() => ({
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
import { readFileSync as readFileSync22 } from "node:fs";
import { join as join22 } from "node:path";
var LIST_MS = Number(process.env[envName("BRIDGE_REALMS_MS")]) || 15e3;
var seen = scoped(() => ({ url: null }));
var keptFile = () => join22(CFG.authDir, "api-base.json");
var kept3 = scoped(() => ({ api: null }));
function keptApi() {
  try {
    const k = JSON.parse(readFileSync22(keptFile(), "utf8"));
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
var sameServer = (server2) => serverOf(server2) !== null && serverOf(server2) === serverOf(CFG.serverUrl);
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
import { readFileSync as readFileSync24, statSync as statSync6 } from "node:fs";
import { dirname as dirname8, join as join24, resolve as resolve10 } from "node:path";

// js/shared/cover.ts
import { readFileSync as readFileSync23 } from "node:fs";
import { join as join23 } from "node:path";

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
  const W6 = words(ROOT_SEAT);
  const listed = (keys2) => keys2.map((k) => `'${k}'`).join(", ");
  const found = formsIn(pairs, cover);
  if (found.length > 1)
    return { why: W6.manyForms(cover.file, listed(found.map(([, f]) => f.graph))) };
  const [lang2, form] = found[0] ?? [];
  const all = [cover.root, ...Object.values(cover.forms).map((f) => f.graph)];
  if (!lang2 || !form) return { why: W6.noForm(cover.file, listed(all)) };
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
  const W6 = words(ROOT_SEAT);
  const key = (f) => flatKeys ? f : `${cover.root}.${f}`;
  const graph = block.get("graph")?.trim();
  if (!graph) return { why: W6.noKey(cover.file, key("graph")) };
  if (!/^(?:r\d+|@[\w.-]+\/[\w.-]*\w)$/.test(graph))
    return { why: W6.noGraph(cover.file, key("graph")) };
  const role2 = block.get("agent_role")?.trim();
  if (!role2) return { why: W6.noKey(cover.file, key("agent_role")) };
  if (!/^\d+$/.test(role2)) return { why: W6.notNumber(cover.file, key("agent_role")) };
  return { realm: graph, karta: role2 };
}
function seatOfPairs(pairs, cover = COVER) {
  const W6 = words(ROOT_SEAT);
  const of = formOf2(pairs, cover);
  if ("why" in of) return of;
  const keys2 = of.form;
  const graph = pairs.get(keys2.graph)?.trim();
  if (!graph) return { why: W6.noKey(cover.file, keys2.graph) };
  const role2 = pairs.get(keys2.role)?.trim();
  if (!role2) return { why: W6.noKey(cover.file, keys2.role) };
  const g2 = graphOfSlot(graph.replace(LEAD2, ""), keys2.graphJoins ?? []);
  if (!g2) return { why: W6.noGraph(cover.file, keys2.graph) };
  if ("many" in g2) return { why: W6.manyGraphs(cover.file, keys2.graph, g2.many.join(", ")) };
  const r = role2.replace(LEAD2, "");
  const roles = distinct(roleRef(keys2.roleQuotes, "g"), r);
  if (roles.length > 1)
    return { why: W6.manyRoles(cover.file, keys2.role, roles.map((n2) => `#${n2}`).join(", ")) };
  const first = roleRef(keys2.roleQuotes).exec(r);
  if (!first)
    return {
      why: W6.noRoleRef(cover.file, keys2.role, `#N ${keys2.roleQuotes[0]}…${keys2.roleQuotes[1]}`)
    };
  return { realm: g2.realm, karta: first[1] };
}
function readCover(dir, cover = COVER) {
  if (cover.bindingFile) {
    const bound2 = readDirectBinding(dir, cover, authDirFromEnv());
    if (bound2) {
      const file2 = bound2.source === "file" ? cover.bindingFile : "folders.json";
      return seatOfBlock(bound2.raw ?? bindingDataToMap(bound2.data), { ...cover, file: file2 }, true);
    }
  }
  let text4;
  try {
    text4 = readFileSync23(join23(dir, cover.file), "utf8");
  } catch {
    return null;
  }
  if (stampOf2(text4, cover) === "foreign") return { foreign: true };
  const block = coverBlock(text4, cover.root);
  if (block) return seatOfBlock(block, cover);
  const pairs = frontMatter(text4);
  if (!pairs) return { why: words(ROOT_SEAT).noFrontmatter(cover.file) };
  return seatOfPairs(pairs, cover);
}

// js/shared/reposigns.ts
var exists = (path) => {
  try {
    statSync6(path);
    return true;
  } catch {
    return false;
  }
};
var text3 = (path) => {
  try {
    return readFileSync24(path, "utf8");
  } catch {
    return null;
  }
};
function repoRoot(dir) {
  let at2 = resolve10(dir);
  for (; ; ) {
    if (exists(join24(at2, ".git"))) return at2;
    const up = dirname8(at2);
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
function scopedBinding(dir, ceiling, cover, authDir2) {
  if (!cover.bindingFile) return null;
  if (ceiling) migrateLegacyCover(ceiling, cover, authDir2);
  return findBindingUpward(dir, cover, authDir2, ceiling);
}
function repoSigns(dir, harness, keys2 = REPO_SIGNS, cover = COVER, authDir2) {
  const root = repoRoot(dir);
  const hooks = { "claude-code": false, opencode: false };
  const bound2 = scopedBinding(dir, root, cover, authDir2);
  if (bound2) {
    const base = root ?? bound2.dir;
    const hooked2 = {
      "claude-code": startHook(text3(join24(base, keys2.settings)), keys2.startMark),
      opencode: exists(join24(base, keys2.rituals))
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
  const agents = text3(join24(root, cover.file));
  const stamped3 = agents === null ? null : stampOf2(agents, cover);
  const signs = {
    cover: agents !== null && stamped3 !== "foreign" && hasCover(agents, cover),
    stamp: stamped3 === "own",
    hooks: {
      "claude-code": startHook(text3(join24(root, keys2.settings)), keys2.startMark),
      opencode: exists(join24(root, keys2.rituals))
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

// js/shared/standardslice.ts
var LIMIT4 = 50;
var NODE_ROW2 = /^\s+\S.* \(#\d+, /;
var HOLON_ROW = /\(#(\d+), holon, ([^)]+)\)/;
var INACTIVE = /\b(?:Bd\/[A-Z][a-z]\/[A-Z][a-z]|[A-Z][a-z]\/(?:At|Vk|Ns)\/[A-Z][a-z]|[A-Z][a-z]\/[A-Z][a-z]\/(?:Vi|Vs))\b/;
var fragment2 = (tail2) => {
  const t = tail2.trimStart();
  if (t.startsWith("— ")) return t.slice(2);
  const at2 = t.indexOf(" — ");
  return at2 < 0 ? "" : t.slice(at2 + 3);
};
var C4 = scoped(() => ({ byRealm: /* @__PURE__ */ new Map() }));
async function standardsSlice(call, realm) {
  const target = realm.trim();
  if (!target) return null;
  const cached = C4.byRealm.get(target);
  if (cached && Date.now() < cached.expires) return cached.block;
  try {
    const holons = await call(tool("search"), {
      realm: target,
      q: "",
      node_type: "holon",
      attrs_filter: "kind:standards",
      limit: 10
    });
    if (holons.isError) return null;
    let holonSeq = null;
    for (const line of holons.text.split("\n")) {
      const m = HOLON_ROW.exec(line);
      if (m?.[1] && !INACTIVE.test(m[2] ?? "")) {
        holonSeq = m[1];
        break;
      }
    }
    if (!holonSeq) {
      C4.byRealm.set(target, { block: null, expires: Date.now() + 10 * 6e4 });
      return null;
    }
    const rules = await call(tool("search"), {
      realm: target,
      q: "",
      node_type: "phenomenon",
      context_holon: `#${holonSeq}`,
      limit: LIMIT4,
      include_description: true
    });
    if (rules.isError) return null;
    const listed = rules.text.split("\n").filter((l) => NODE_ROW2.test(l)).length;
    const rows = rules.text.split("\n").flatMap((l) => {
      const [, name, seq, head2, tail2] = MIND_ROW.exec(l) ?? [];
      if (!name || !seq || INACTIVE.test(head2 ?? "")) return [];
      const line = tail2 ? fragment2(tail2) : "";
      return [`  ${name} (#${seq})${line ? ` — ${line}` : ""}`];
    });
    const W6 = words(STANDARDS_SLICE);
    const block = rows.length ? [
      W6.head(target, holonSeq, rows.length),
      ...rows,
      W6.foot(target, holonSeq, listed >= LIMIT4, LIMIT4)
    ].join("\n") : null;
    C4.byRealm.set(target, { block, expires: Date.now() + 10 * 6e4 });
    return block;
  } catch {
    return null;
  }
}

// js/bridge/seatorigin.ts
import { AsyncLocalStorage as AsyncLocalStorage2 } from "node:async_hooks";
var origin = new AsyncLocalStorage2();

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

// js/shared/spawned-for.ts
var sameSpawn = (a, b) => a.invite === b.invite && a.room === b.room;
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
function spawnLine(text4, role2) {
  try {
    const keys2 = [...text4.matchAll(/("(?:\\.|[^"\\])*")\s*:/g)].map(
      (m) => JSON.parse(m[1])
    );
    if (keys2.length !== new Set(keys2).size) return invalid();
    const v = JSON.parse(text4);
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
function firstLineSpawn(text4) {
  const first = text4.split(/\r?\n/, 1)[0];
  if (!first.startsWith(SPAWN_LINE)) return void 0;
  const body = first.slice(SPAWN_LINE.length);
  const at2 = body.indexOf("{");
  if (at2 < 0 || body.slice(0, at2).trim() !== "") return invalid();
  let end = -1;
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let i = at2; i < body.length; i++) {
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
  const { pair, karta } = spawnLine(body.slice(at2, end + 1), true);
  const role2 = karta === void 0 ? {} : { karta };
  const below = (() => {
    if (text4.length === first.length) return "";
    return text4.slice(first.length + (text4.charCodeAt(first.length) === 10 ? 1 : 2));
  })();
  const after2 = body.slice(end + 1);
  if (after2 === "") return { pair, rest: below, ...role2 };
  if (after2[0] !== " " && after2[0] !== "	") return invalid();
  const brief2 = after2.replace(/^[ \t]+/, "");
  if (!brief2) return invalid();
  return { pair, rest: below ? `${brief2}
${below}` : brief2, ...role2 };
}
function spawnReceipt(structured, expected, identity) {
  if (!structured || typeof structured !== "object") return null;
  const s = structured;
  if (s.action !== "register" || s.incomplete === true || s.dropped !== void 0 && s.dropped !== 0 || !Array.isArray(s.seats))
    return null;
  if (!identity.seat_id && !identity.standing && !identity.name) return null;
  const seats = s.seats;
  if (seats.some(
    (v2) => !v2 || typeof v2 !== "object" || typeof v2.seat_id !== "string" || !v2.seat_id || typeof v2.standing !== "string" || !seatName(v2.standing)
  ))
    return null;
  const matches = seats.filter((v2) => {
    if (identity.seat_id) return v2.seat_id === identity.seat_id;
    if (identity.standing) return v2.standing === identity.standing;
    return seatName(v2.standing) === identity.name;
  });
  if (matches.length !== 1) return null;
  const v = matches[0];
  if (identity.standing && v.standing !== identity.standing) return null;
  if (identity.name && seatName(v.standing) !== identity.name) return null;
  try {
    const pair = parseSpawn(v.spawned_for);
    return sameSpawn(pair, expected) ? { seat_id: v.seat_id, standing: v.standing, spawned_for: pair } : null;
  } catch {
    return null;
  }
}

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
import { mkdirSync as mkdirSync10, readFileSync as readFileSync25, unlinkSync as unlinkSync9, writeFileSync as writeFileSync15 } from "node:fs";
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
    const t = JSON.parse(readFileSync25(pathOf(key), "utf8"));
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
function announceEvicted(code2, text4) {
  log(text4);
  const ev = { kind: "evicted", code: code2, text: text4 };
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
async function standBeside(key, s, name, beside, once2 = false) {
  let moved2 = false;
  let reopened = false;
  let retry = once2;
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
async function yieldPlace(key, url, code2) {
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
    return announceEvicted(code2, holdWords().evicted(code2));
  const base = baseOf2(s.realm, s.karta, name);
  announceEvicted(code2, holdWords().evictedBeside(code2, name, base));
  F.failed = null;
  await besideAndSay(key, s, name, base, beside, [...state2.places]);
}
async function besideAndSay(key, s, name, base, beside, extras3, once2 = false) {
  const r = await standBeside(key, s, name, beside, once2);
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
whenEvicted((key, url, code2) => {
  F.pending = yieldPlace(key, url, code2).finally(() => {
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
import { execFileSync as execFileSync3 } from "node:child_process";
import { createHash as createHash6 } from "node:crypto";
import {
  closeSync,
  existsSync as existsSync8,
  mkdirSync as mkdirSync11,
  openSync,
  readdirSync as readdirSync8,
  readFileSync as readFileSync26,
  readSync,
  renameSync as renameSync7,
  statSync as statSync7,
  writeFileSync as writeFileSync16
} from "node:fs";
import { homedir as homedir9 } from "node:os";
import { join as join25 } from "node:path";
var MAX_TURNS = 10;
var TAIL_BYTES = 48e3;
function oracleSessionKey(dir) {
  const raw = envOf(envName("HARNESS_SESSION"))?.trim() || envOf("BB_THREAD_ID")?.trim() || `cwd:${dir}:${sessionParentPid()}`;
  return createHash6("sha256").update(raw).digest("hex").slice(0, 24);
}
var ledgerPath = (key) => join25(CFG.authDir, "oracle-sessions", `${key}.json`);
function loadOracleHistory(key) {
  try {
    const parsed = JSON.parse(readFileSync26(ledgerPath(key), "utf8"));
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
  const folder = join25(homedir9(), ".claude", "projects", slug2);
  try {
    if (!existsSync8(folder)) return null;
    if (sess) {
      const exact = join25(folder, `${sess}.jsonl`);
      if (existsSync8(exact)) return exact;
    }
    let newestPath = null;
    let newestMtime = -1;
    for (const f of readdirSync8(folder)) {
      if (!f.endsWith(".jsonl") || f.startsWith("agent-")) continue;
      const full = join25(folder, f);
      const st = statSync7(full);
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
  if (fromArg && existsSync8(fromArg)) return fromArg;
  const explicit = envOf(envName("HARNESS_TRANSCRIPT"))?.trim();
  if (explicit && existsSync8(explicit)) return explicit;
  const sess = envOf(envName("HARNESS_SESSION"))?.trim();
  if (sess) {
    const piRoot = join25(homedir9(), ".pi", "agent", "sessions");
    try {
      for (const sub of readdirSync8(piRoot, { withFileTypes: true })) {
        if (!sub.isDirectory()) continue;
        const folder = join25(piRoot, sub.name);
        const hit = readdirSync8(folder).find((f) => f.includes(sess) && f.endsWith(".jsonl"));
        if (hit) return join25(folder, hit);
      }
    } catch {
    }
  }
  return dir ? discoverClaudeProjectTranscript(dir, sess) : null;
}
function readTranscriptTailBytes(path, maxBytes = TAIL_BYTES) {
  try {
    const size = statSync7(path).size;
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
  const sessionKey = oracleSessionKey(dir);
  const bound2 = findBindingUpward(dir, COVER, CFG.authDir);
  const binding = bound2?.data ?? {};
  const explicitRealm = typeof argRealm === "string" && argRealm.trim() ? argRealm.trim() : null;
  const realm = explicitRealm ?? binding.graph ?? state2.standing?.realm ?? null;
  const holon = binding.holon ?? null;
  const role2 = binding.agent_role ?? (state2.standing?.karta != null ? String(state2.standing.karta) : null);
  const seat = state2.standing?.name ? `${state2.standing.realm} #${state2.standing.karta} ${state2.standing.name}` : null;
  const tw = readHarnessTranscriptWindow(explicitTranscript, dir);
  return {
    sessionKey,
    dir,
    binding,
    realm,
    holon,
    role: role2,
    seat,
    history: loadOracleHistory(sessionKey),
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
import { linkSync as linkSync2, mkdirSync as mkdirSync12, readFileSync as readFileSync27, unlinkSync as unlinkSync10, writeFileSync as writeFileSync17 } from "node:fs";
var REFRESH_LOCK_STALE_MS = 45e3;
function refreshLockPath() {
  return storePath() + ".refreshing";
}
function acquireRefreshLock() {
  const claim2 = () => {
    const tmp = `${refreshLockPath()}.${process.pid}`;
    writeFileSync17(tmp, JSON.stringify({ pid: process.pid, started_at: Date.now() }), {
      mode: 384
    });
    try {
      linkSync2(tmp, refreshLockPath());
      return true;
    } finally {
      try {
        unlinkSync10(tmp);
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
    mkdirSync12(CFG.authDir, { recursive: true, mode: 448 });
    return claim2();
  } catch (e) {
    notHeld(e);
  }
  let held = null;
  try {
    held = JSON.parse(readFileSync27(refreshLockPath(), "utf8"));
  } catch {
  }
  if (held && pidAlive(held.pid) && Date.now() - held.started_at < REFRESH_LOCK_STALE_MS) {
    return false;
  }
  debug("breaking a refresh lock nobody is holding");
  try {
    unlinkSync10(refreshLockPath());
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
    const l = JSON.parse(readFileSync27(refreshLockPath(), "utf8"));
    if (l.pid === process.pid) unlinkSync10(refreshLockPath());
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
                const pause3 = Math.max(left, 0) + 100;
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
  const ids2 = new Set(list.data.map((m) => m.id));
  catalogCache.set(base, { at: Date.now(), ids: ids2 });
  return ids2;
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
import { appendFileSync as appendFileSync3, mkdirSync as mkdirSync13 } from "node:fs";
import { join as join26 } from "node:path";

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
    mkdirSync13(CFG.authDir, { recursive: true, mode: 448 });
    appendFileSync3(join26(CFG.authDir, "oracle-traces.jsonl"), JSON.stringify(row) + "\n", {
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
import { appendFileSync as appendFileSync4, mkdirSync as mkdirSync14, readFileSync as readFileSync28, unlinkSync as unlinkSync11 } from "node:fs";
import { dirname as dirname9 } from "node:path";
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
    mkdirSync14(dirname9(path), { recursive: true, mode: 448 });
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
  const done2 = new Promise((resolve14) => {
    const end = (why, after2) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      closeSpool(path);
      log(`place ${key} handed over: ${why}`);
      void Promise.resolve(after2).then(() => resolve14());
    };
    timer = setTimeout(() => {
      const cleared = statusUrl2 ? clearBusy(key, statusUrl2, door) : void 0;
      end(`no successor took the socket in ${HANDOFF_MS / 1e3}s — closed`, cleared);
      holder.close("the successor did not take the place");
    }, HANDOFF_MS);
    holder.handOff(
      (raw) => spoolFrame(path, raw),
      (code2) => end(
        code2 === EVICTED_CODE ? "the successor took the socket (close 4000)" : `the socket closed (${code2})`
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
function letGo2(holder, keepFor, reason2, statusUrl2 = null) {
  if (holder && keepFor) return keepUntilEvicted(holder, keepFor, statusUrl2);
  if (holder?.alive) E.pulse?.("last", holder);
  holder?.close(reason2);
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
function releaseStanding(reason2, forget2 = false, keepBeside = false, own = false, keepBusy = false, ended2 = false) {
  if (forget2 && H2.currentKey) dropOwnHoldRecord(H2.currentKey, H2.currentUrl);
  if (!keepBeside) dropAllExtras(reason2, forget2, own, ended2);
  if (!H2.holder && !H2.door) return;
  void (ended2 ? H2.door?.dropBatches() : H2.door?.flushBatches());
  const key = H2.currentKey ?? void 0;
  const handover = handoverReason();
  if (handover && !forget2) {
    standingLog(`handed over ${H2.currentKey ?? "?"}: ${handover}`);
    broadcast({ kind: "handover", key, text: handover });
  } else {
    standingLog(`released ${H2.currentKey ?? "?"}: ${reason2}${forget2 ? " (record dropped)" : ""}`);
    const released2 = {
      kind: "released",
      key,
      text: reason2,
      ...own && { own },
      ...ended2 && { ended: ended2 }
    };
    broadcast(released2);
    notify("info", released2);
  }
  const busy = keepBusy ? null : H2.currentStatusUrl;
  letGo2(H2.holder, handover && !forget2 ? key ?? null : null, reason2, busy);
  Object.assign(H2, { holder: null, proven: false });
  for (const w of [...H2.helloWaiters]) w(null);
  H2.door?.close();
  H2.door = null;
  Object.assign(H2, { parked: false, unheard: false, currentKey: null, currentUrl: null });
  Object.assign(H2, { currentStatusUrl: null, evictedKey: null, evictedEvent: null });
}

// js/shared/graph-receipt.ts
import { lstatSync as lstatSync3, realpathSync as realpathSync5 } from "node:fs";
import { basename as basename5, dirname as dirname10, isAbsolute as isAbsolute2, resolve as resolve11 } from "node:path";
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
    const { path, root } = receipt2;
    if (!isAbsolute2(path) || dirname10(resolve11(path)) !== resolve11(standingsDirOf(root)) || !/^[a-f0-9]{16}(?:\.[a-f0-9]{8})?\.seen$/.test(basename5(path)) || realpathSync5(dirname10(path)) !== resolve11(realpathSync5(root), "standings"))
      throw new Error("graph receipt outside its bridge standings directory");
    try {
      if (lstatSync3(path).isSymbolicLink()) throw new Error("graph receipt path is a link");
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
    const keys2 = paths.get(path) ?? /* @__PURE__ */ new Set();
    for (const k of deliveryKeys(f)) keys2.add(k);
    paths.set(path, keys2);
  }
  for (const [path, keys2] of paths) {
    const seen2 = seenIds(path);
    for (const k of keys2) noteSeenStrict(path, k, seen2);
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

// js/opencode/childended.ts
var str3 = (v) => typeof v === "string" && v ? v : null;
function childEndedOf(frame) {
  const f = frame ?? {};
  const p = f.provenance;
  if (f.type !== "message" || p?.via !== "platform" || p.notice !== "child_ended") return null;
  const d = p.notice_data && typeof p.notice_data === "object" ? p.notice_data : {};
  const n2 = {
    standing_id: str3(d.standing_id),
    standing: str3(d.standing),
    by: str3(d.by),
    reason: str3(d.reason)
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
function rideEnds(id, text4) {
  const riding = keys(id).flatMap((k) => pending2.get(k) ?? []).filter((body) => !text4.includes(body));
  return riding.length ? `${text4}

${riding.join("\n\n")}` : text4;
}
function laidEnds(id, text4) {
  for (const k of keys(id)) {
    const list = pending2.get(k);
    if (!list) continue;
    const left = list.filter((body) => !text4.includes(body));
    if (left.length) pending2.set(k, left);
    else pending2.delete(k);
  }
  return text4;
}

// js/opencode/digests.ts
function digestHolds(piles, occupied, note2, send2) {
  const held = /* @__PURE__ */ new Map();
  function flush(id) {
    const items = held.get(id);
    if (!items) return;
    held.delete(id);
    for (const value of items.values()) {
      const p = piles.get(`${value.child ? "child" : "root"}:${id}`);
      if (!p) continue;
      note2(p, deliveryKeys(value.frame));
      send2(id, value, p);
    }
  }
  return {
    offer(id, child, frame, ev) {
      const key = `${child ? "child" : "root"}:${id}`;
      let p = piles.get(key);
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
        piles.set(key, p);
      }
      if (eventIn(frame, (k) => p.marks.has(k))) return;
      let items = held.get(id);
      if (!items) held.set(id, items = /* @__PURE__ */ new Map());
      const sender = digestSender(frame);
      const old = items.get(sender);
      if (old) note2(p, deliveryKeys(old.frame));
      items.set(sender, { frame, raw: ev.raw ?? "", hints: ev.hints, child });
      if (!occupied(id)) flush(id);
    },
    flush,
    gone: (id) => held.delete(id),
    stop: () => held.clear()
  };
}

// js/bridge/oracle-tool.ts
var ORACLE_TOOL_NAME = tool("oracle");
var str4 = (description) => ({ type: "string", description });
var oracleTool = () => {
  const w = words(ORACLE_WORDS);
  return {
    name: ORACLE_TOOL_NAME,
    description: w.description(),
    inputSchema: {
      type: "object",
      properties: {
        what: str4(w.what()),
        why: str4(w.why()),
        provenance: str4(w.provenance()),
        realm: str4(w.realm()),
        show_refs: { type: "boolean", description: w.showRefs() }
      },
      required: ["what", "why", "provenance"]
    }
  };
};

// js/opencode/adopt.ts
function createAdopt(d) {
  const moved2 = /* @__PURE__ */ new Map();
  function take(entries) {
    d.keeper.hint(entries);
    for (const e of entries) {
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
var W4 = () => words(LEAD);
var unrevokedWord = (who, failed2) => failed2 === null ? W4().unrevokedUnknown(who) : W4().unrevoked(who, failed2.join(", "), String(failed2[0]));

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
        return void await d.leads.fail(e.session, W4().reloadUnreadable());
      if (!e.key) return void await d.leads.fail(e.session, W4().reloadNoKey());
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
        own.refused?.length ? W4().reloadStale(own.refused.join(", ")) : W4().reloadNotBack()
      );
  }
  async function pause3() {
    const held = [...d.slots.values()].filter(
      (s) => s.child && s.satelliteOf && s.holding && s.session
    );
    for (const s of held) {
      const was = d.leads.snapshot(s.session);
      s.noted = was.noted;
      if (was.leaving) s.leaving = was.leaving;
    }
    await Promise.all(
      held.map(
        (s) => s.bridge.request(method("suspend"), {}, { timeoutMs: PAUSE_MS2, service: true }).catch(() => {
        })
      )
    );
  }
  const settled = async (session) => {
    await handedOver(session);
    await narrowing.get(session)?.catch(() => {
    });
    return coming.get(session)?.catch(() => {
    });
  };
  return { childSlot, narrowOracle, back, pause: pause3, settled };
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
  const W6 = words(OPENCODE_KEEP);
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
    doors3.tell(root, W6.notBack(place, why));
  }
  function tellLost(root, text4) {
    if (lostTold.has(root)) return;
    lostTold.add(root);
    doors3.tell(root, text4);
  }
  function stillLost(root, place, why) {
    if (!lostSeats.has(root)) return;
    roots.add(root);
    tellLost(root, W6.lostNotBack(place, why));
  }
  const unlost = (root) => void (lostSeats.delete(root), lostTold.delete(root));
  function stoppedRoot(root, word2) {
    roots.delete(root);
    retrying.delete(root);
    unlost(root);
    doors3.say(typeof word2 === "string" ? word2 : W6.noWhy(), "warning");
    return "none";
  }
  function selector(slot2) {
    const session = slot2.session ? { session: slot2.session } : {};
    if (slot2.child) return slot2.key ? { key: slot2.key, ...session } : session;
    const key = slot2.key ?? (slot2.session ? hints.get(slot2.session) : void 0);
    return { ...key ? { key } : {}, ...slot2.dir ? { cwd: slot2.dir } : {}, ...session };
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
        if (mark) notBack(root, mark, W6.noKeyNoDir());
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
        const why = typeof r?.word === "string" ? r.word : W6.noAnswer();
        if (mark) notBack(root, mark, why);
        else if (elsewhere2) {
          if (!quiet4) doors3.tell(root, elsewhereWord(elsewhere2), slot2.child);
        } else if (Array.isArray(r?.legacy) && r.legacy.length && typeof r.word === "string")
          doors3.tell(root, W6.legacy(r.word), slot2.child);
        else stillLost(root, slot2.key ?? slot2.dir ?? root, why);
        return elsewhere2 ? "elsewhere" : "none";
      }
      slot2.holding = true;
      slot2.stood = true;
      slot2.provisional = r.provisional === true;
      if (typeof r.key === "string") slot2.key = r.key;
      roots.add(root);
      unlost(root);
      doors3.say(W6.sessionResumed(root, r.word), "info");
      return "held";
    } catch (e) {
      const why = e.message;
      marked3.delete(root);
      doors3.say(W6.resumeFailed(root, why), "warning");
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
        doors3.tell(root, W6.retryFailed(place, r?.word ?? W6.noWhy()), slot2.child);
    }
    retrying.delete(root);
    if (r?.resumed) {
      doors3.say(W6.watchResumed(root, r.word), "info");
    } else if (r?.reopened) doors3.say(W6.watchReopened(root, r.word), "warning");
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
        const text4 = W6.watchFailed(root, e.message);
        doors3.say(text4, "warning");
        tellLost(root, text4);
      });
    schedule(WATCH_MS * (0.8 + 0.4 * Math.random()));
  };
  schedule(WATCH_MS * Math.random());
  return {
    hint(entries) {
      for (const e of entries) {
        if (!e.session || e.child) continue;
        if (e.key) hints.set(e.session, e.key);
        marked3.set(e.session, e);
      }
    },
    async resumeLost(entries, wordFor) {
      const seen2 = /* @__PURE__ */ new Set();
      for (const e of entries) {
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
var IDLE_MS = Number(process.env[envName("BRIDGE_IDLE_MS")] || 30 * 6e4);
if (IDLE_MS <= WATCH_MS)
  process.stderr.write(`[${PRODUCT}/warning] ${words(OPENCODE).idleShort(IDLE_MS, WATCH_MS)}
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
  const W6 = words(OPENCODE);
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
      o.say(W6.raised(list.length), "info");
      return;
    } catch (e) {
      if (o.stopped()) return;
      o.missed();
      if (first.bridge.failure) {
        if (first.session === null) o.say(W6.died(e.message), "warning");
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
  delete(key) {
    const slot2 = this.get(key);
    const had = super.delete(key);
    if (slot2) release(key, this, slot2);
    return had;
  }
  clear() {
    for (const key of [...this.keys()]) this.delete(key);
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
function sameSeat2(seat, realm, karta) {
  if (seat.karta.trim().replace(/^#/, "") !== karta.trim().replace(/^#/, "")) return false;
  const [x, y] = [seat.realm.trim(), realm.trim()];
  if (short2(x) || short2(y)) return short2(x) && short2(y) && x === y;
  if (canonical(x) && canonical(y)) return x === y;
  if (canonical(x) && slug(y)) return x.slice(x.indexOf("/") + 1) === y;
  if (slug(x) && canonical(y)) return x === y.slice(y.indexOf("/") + 1);
  return slug(x) && slug(y) && x === y;
}

// js/opencode/rootseat-by.ts
function heldSeat(d, slot2, session) {
  if (slot2.place) return { ...slot2.place };
  const rec4 = d.recorded?.(slot2, session);
  if (rec4) return rec4;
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
  const entries = writeLostMarker(authDir(), [{ ...slot2, dir: to.directory, moved: true }], to);
  if (entries.length) keeper.hint(entries);
  adoptIn(to);
}
function claimResume(root, slot2, slots) {
  if (!slot2.resume) return;
  const withdraw = seatClaim(
    root,
    slot2.resume.then(
      () => {
      },
      () => {
      }
    ),
    slots
  );
  void slot2.resume.then(withdraw, withdraw);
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
  const seat = await heldAs({}, slot2, session, realm, karta);
  return seat?.same ? words(OPENCODE_KEEP).alreadyStanding(seat.own.name, seat.own.realm, seat.own.karta) : null;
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
  const W6 = words(OPENCODE_KEEP);
  const title = keepaliveTitle();
  let last = Date.now();
  let busy = false;
  const leftover = /* @__PURE__ */ new Set();
  let noRemoveSaid = false;
  let capSaid = false;
  async function removeOnce(id) {
    const fn = ctx.session.remove;
    if (typeof fn !== "function") {
      if (!noRemoveSaid) d.say(W6.noRemove(title), "error");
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
  function remember(id) {
    leftover.add(id);
    if (leftover.size <= LEFTOVER_MAX) return;
    const oldest = leftover.values().next().value;
    leftover.delete(oldest);
    if (!capSaid) d.say(W6.cap(LEFTOVER_MAX, title), "error");
    capSaid = true;
  }
  async function touch(session) {
    let s;
    try {
      s = await ctx.session.create({ parentID: session, title });
    } catch (e) {
      d.say(W6.notCreated(e.message));
      return null;
    }
    const id = s?.id ?? s?.data?.id;
    if (typeof id === "string") return id;
    d.say(W6.noId(JSON.stringify(s ?? null).slice(0, 160), title), "error");
    return null;
  }
  async function tidy(fresh) {
    for (const id of [...leftover]) if (await removeOnce(id)) leftover.delete(id);
    if (!fresh) return;
    if (await removeOnce(fresh) || await removeOnce(fresh)) return;
    remember(fresh);
    if (!noRemoveSaid) d.say(W6.notRemoved(fresh));
  }
  async function tick() {
    let fresh = null;
    const held = Date.now() - last >= EVERY_MS ? d.holders() : [];
    if (held.length) {
      last = Date.now();
      fresh = await touch(held[0]);
    }
    await tidy(fresh);
  }
  const timer = setInterval(
    () => {
      if (busy) return;
      busy = true;
      void tick().catch((e) => d.say(W6.tickFailed(e.message))).finally(() => busy = false);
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
function parseLaunch(text4) {
  const [, realm, karta, no, of] = LINE.exec(text4) ?? [];
  return realm && karta && no ? { realm, karta, no, of: of ?? null } : null;
}
async function enterCase(l, call, satelliteOf, placeName) {
  const W6 = words(LAUNCH);
  const room = `#${l.no}`;
  const stand = { realm: l.realm, karta: l.karta };
  if (satelliteOf) stand.satellite_of = satelliteOf;
  let rules = null;
  const said2 = (word2) => rules ? `${word2}
${rules}` : word2;
  try {
    rules = sliceIn(await call(tool("stand"), stand));
  } catch (e) {
    const why = e.message;
    const join36 = `${tool("case")}(action="join", room="${room}")`;
    return W6.notSeated(why, l.no, join36);
  }
  const place = placeName() || W6.ownSeat();
  try {
    await call(tool("case"), { action: "join", realm: l.realm, room });
  } catch (e) {
    return said2(W6.notEntered(place, l.no, e.message));
  }
  return said2(W6.entered(place, l.no));
}

// js/opencode/launch.ts
function createLauncher(d) {
  const prompted = /* @__PURE__ */ new Set();
  return {
    forget: (id) => void prompted.delete(id),
    async launch(sessionID, text4) {
      if (prompted.has(sessionID)) return null;
      prompted.add(sessionID);
      const l = parseLaunch(text4);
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
  const text4 = textOf2(got);
  if (got?.isError) throw new Error(text4.slice(0, 200) || "refused");
  const rows = text4.split("\n").filter((l) => MINE_ROW.test(l)).length;
  if (rows) return rows;
  if (MINE_NONE.test(text4)) return 0;
  throw new Error(`unread answer: ${text4.slice(0, 120)}`);
}

// js/opencode/leadends.ts
import { createHash as createHash7 } from "node:crypto";
import { mkdirSync as mkdirSync15, readFileSync as readFileSync29, unlinkSync as unlinkSync12, writeFileSync as writeFileSync18 } from "node:fs";
import { join as join27 } from "node:path";
var fileOf2 = (dir, session) => join27(
  dir,
  `opencode-ended.${createHash7("sha256").update(session).digest("hex").slice(0, 16)}.json`
);
var ended = () => globalThis[`${GLOBAL_PREFIX}Ended`] ??= /* @__PURE__ */ new Set();
var lifted2 = () => globalThis[`${GLOBAL_PREFIX}EndLiftedAt`] ??= /* @__PURE__ */ new Map();
function recorded2(file2, since) {
  try {
    const r = JSON.parse(readFileSync29(file2, "utf8"));
    return !r.lifted && !(since !== void 0 && Date.parse(r.at ?? "") <= since);
  } catch (e) {
    return e.code !== "ENOENT";
  }
}
function createEnds(dir, unwritten, unlifted) {
  return {
    end(session) {
      const key = `${dir()}\0${session}`;
      ended().add(key);
      lifted2().delete(key);
      try {
        mkdirSync15(dir(), { recursive: true, mode: 448 });
        const record2 = JSON.stringify({ session, at: (/* @__PURE__ */ new Date()).toISOString() });
        writeFileSync18(fileOf2(dir(), session), record2, { mode: 384 });
      } catch (e) {
        unwritten(session, e.message);
      }
    },
    lift(session) {
      const key = `${dir()}\0${session}`;
      ended().delete(key);
      lifted2().set(key, Date.now());
      const file2 = fileOf2(dir(), session);
      try {
        unlinkSync12(file2);
      } catch (e) {
        if (e.code === "ENOENT") return;
        try {
          writeFileSync18(file2, JSON.stringify({ session, lifted: (/* @__PURE__ */ new Date()).toISOString() }), {
            mode: 384
          });
        } catch {
          unlifted(session, e.message);
        }
      }
    },
    has: (session) => {
      const key = `${dir()}\0${session}`;
      return ended().has(key) || recorded2(fileOf2(dir(), session), lifted2().get(key));
    }
  };
}
var channelEnds = (dir, say) => createEnds(
  dir,
  (id, message) => say(W4().endUnwritten(id, message), "warning"),
  (id, message) => say(W4().endUnlifted(id, message), "warning")
);

// js/opencode/stopturn.ts
import { createHash as createHash8 } from "node:crypto";
import { mkdirSync as mkdirSync16, readFileSync as readFileSync30, unlinkSync as unlinkSync13, writeFileSync as writeFileSync19 } from "node:fs";
import { join as join28 } from "node:path";

// js/opencode/hook-context.ts
var record = (x) => typeof x === "object" && x !== null;
function checkpoint(m) {
  if (!record(m.metadata) || typeof m.metadata.keepID !== "string") return null;
  if (!Array.isArray(m.content) || m.content.length !== 1) return null;
  const part = m.content[0];
  return record(part) && part.type === "text" && typeof part.text === "string" && part.text.startsWith("<conversation-checkpoint>\n") && part.text.endsWith("</conversation-checkpoint>") ? m.metadata.keepID : null;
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
        put(text4) {
          if (!text4 || !current()) return;
          const byMessage = pending3.get(s) ?? /* @__PURE__ */ new Map();
          byMessage.set(message, [...byMessage.get(message) ?? [], text4]);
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
  const at2 = pendingPerson.get(session);
  if (!at2 || !bridge) return;
  try {
    await bridge.request(method("person_said"), { observed_at: at2 }, { timeoutMs: 1500 });
    if (pendingPerson.get(session) === at2) pendingPerson.delete(session);
  } catch {
  }
}
async function personSaid(p, launch, closed, bridge, ride) {
  ride();
  const session = String(p.sessionID);
  const key = `${session}
${String(p.messageID)}`;
  const at2 = observed.get(key) ?? (/* @__PURE__ */ new Date()).toISOString();
  observed.delete(key);
  if (launch !== p.prompt.text || p.metadata?.[CHANNEL_PROMPT] === true) return;
  pendingPerson.set(session, at2);
  if (!closed) await flushPersonSaid(session, bridge);
}
var KEPT3 = 1e3;
var laid = () => globalThis[`${GLOBAL_PREFIX}ChannelTurnsBySession`] ??= /* @__PURE__ */ new Map();
var running = () => globalThis[`${GLOBAL_PREFIX}ChannelTurnsRunning`] ??= /* @__PURE__ */ new Map();
var idsOf = (m) => [m.id, checkpoint(m)].filter((x) => typeof x === "string");
var fileOf3 = (session) => join28(
  authDir(),
  `opencode-stopped-input.${createHash8("sha256").update(session).digest("hex").slice(0, 16)}.json`
);
function loaded(session) {
  try {
    const r = JSON.parse(readFileSync30(fileOf3(session), "utf8"));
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
    mkdirSync16(authDir(), { recursive: true, mode: 448 });
    writeFileSync19(fileOf3(session), JSON.stringify({ session, ids: [...mine] }), { mode: 384 });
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
  const mine = laid().get(session) ?? loaded(session) ?? /* @__PURE__ */ new Set();
  laid().set(session, mine);
  mine.add(message);
  for (const old of mine) if (mine.size > KEPT3) mine.delete(old);
  return persistTurns(session);
}
function channelTurn(session, messages) {
  const last = [...messages ?? []].reverse().find((m) => m?.role === "user");
  const mine = laid().get(session) ?? loaded(session);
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
    unlinkSync13(fileOf3(session));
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
      return { failed: got.failed ?? [], revoked };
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
      (s, message) => say(W4().endUnwritten(s, message), "warning"),
      (s, message) => say(W4().endUnlifted(s, message), "warning")
    )
  };
}
async function parentOf(ctx, child) {
  const s = await ctx.session.get({ sessionID: child });
  return s?.parentID ?? s?.data?.parentID ?? null;
}
function teller(ctx, say, closed = () => false) {
  return async (sessionID, text4, wake2) => {
    const s = ctx.session;
    const delivery = "steer";
    for (const seen2 = /* @__PURE__ */ new Set(); closed(sessionID) || !await live(ctx, sessionID); wake2 = false) {
      seen2.add(sessionID);
      const up = await parentOf(ctx, sessionID).catch(() => null);
      if (!up || seen2.has(up)) return say(W4().noLiveAncestor(text4), "warning");
      sessionID = up;
    }
    if (closed(sessionID)) return say(W4().noLiveAncestor(text4), "warning");
    text4 = markFrame(text4);
    const metadata = { [CHANNEL_PROMPT]: true };
    try {
      if (typeof s.synthetic === "function")
        await s.synthetic({ sessionID, text: text4, delivery, resume: wake2, metadata });
      else await s.prompt({ sessionID, text: text4, delivery, resume: wake2, metadata });
      say(W4().tellDone(sessionID), "info");
    } catch (e) {
      say(W4().tellFailed(sessionID, e.message), "error");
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
var WINDOW_MS2 = Number(process.env[envName("CASCADE_MS")]) || 3e3;
function createCascade() {
  const cut = /* @__PURE__ */ new Map();
  return {
    note(ev) {
      const s = ev?.data?.sessionID;
      if (ev?.type !== "session.execution.interrupted" || ev.data?.reason !== "user") return;
      if (typeof s !== "string") return;
      const now2 = Date.now();
      for (const [k, at2] of cut) if (now2 - at2 > 2 * WINDOW_MS2) cut.delete(k);
      cut.set(s, now2);
    },
    async byParent(parent, t) {
      const p = await parent.catch(() => null);
      if (!p) return false;
      const near = () => {
        const at2 = cut.get(p);
        return at2 !== void 0 && Math.abs(at2 - t) <= WINDOW_MS2;
      };
      while (!near() && Date.now() - t < WINDOW_MS2) await sleep(50);
      return near();
    }
  };
}

// js/opencode/leads.ts
var roomNo2 = (room) => String(room ?? "").replace(/^\s*[#№]\s*|\s+$/g, "");
var names = (place, child, s) => s === child || !!place?.name && (s === place.name || s.endsWith(`:${place.name}`));
function createLeads(d) {
  const leads = /* @__PURE__ */ new Map();
  const gone = /* @__PURE__ */ new Map();
  const over = d.ends;
  const cascade = createCascade();
  const who = (l, child) => l.place?.name ?? W4().sessionOf(child);
  const parentOf2 = (child) => d.parentOf(child).catch(() => null);
  async function finish2(child, why, ended2 = true, wake2 = true, kind2 = "end", own = false) {
    const l = leads.get(child);
    if (!l) return null;
    leads.delete(child);
    over.end(child);
    const kept4 = ended2 && kind2 === "end" ? d.ownPlace(child) : null;
    if (kept4) d.say(W4().keptSaid(who(l, child), kept4), "warning");
    if (ended2 && !kept4) d.seal(child);
    const parent = await l.parent;
    const tell3 = async (text4, wakes) => {
      if (parent) await d.tell(parent, text4, wakes);
      else d.say(W4().noParent(text4), "warning");
    };
    d.say(W4().endSaid(who(l, child), why), "info");
    if (kind2 === "lost") await tell3(W4().lost(who(l, child), why), wake2);
    if (!ended2 || kept4) return null;
    const run = await d.close(child).catch(() => null);
    await d.end(child).catch((e) => d.say(W4().notDown(who(l, child), e.message), "warning"));
    const failed3 = run?.failed ?? null;
    if (kind2 !== "lost" && !own && (failed3 === null || failed3.length))
      await tell3(unrevokedWord(who(l, child), failed3), false);
    return run;
  }
  async function failed2(child, l, error) {
    if (l.failing) return;
    l.failing = true;
    l.noted = true;
    const e = error;
    const why = String(e?.message ?? e?.type ?? "").trim().slice(0, 400) || W4().noError();
    const p = await l.parent;
    if (p && leads.get(child) === l) await d.tell(p, W4().failed(who(l, child), why), true);
  }
  function leave(child, l, why) {
    l.leaving = why;
    if (!l.running) void finish2(child, why);
  }
  async function lastLeave(child, l, room, realm) {
    const at2 = l.moves;
    const left = await d.sits(child, realm).catch((e) => e);
    if (leads.get(child) !== l || l.moves !== at2 || l.leaving) return;
    if (left === 0) return leave(child, l, W4().leftCase(room));
    if (typeof left === "number") return;
    const text4 = W4().lastUnknown(who(l, child), room, left.message);
    const parent = await l.parent;
    if (parent) await d.tell(parent, text4, false);
    else d.say(W4().noParent(text4), "warning");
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
      if (name === tool("channel")) leave(child, l, W4().leftSeat());
      else if (room === "") leave(child, l, W4().leftCases());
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
        const run = await finish2(child, W4().releasedByLauncher(), true, true, "end", true);
        const asked = String(args.realm ?? "").trim();
        const realm = asked && !asked.startsWith("@") && run?.revoked.length ? await canon4(asked) : asked;
        const seat = place && {
          realm: realm || place.realm,
          karta: args.karta == null ? place.karta : String(args.karta),
          name: place.name
        };
        const off = !!seat && !!run?.revoked.some((k) => sameSeat(k, seat));
        return { word: W4().release(who(l, child)), place, off };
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
        gone.set(child, evicted ? W4().placeEvictedRefusal() : W4().placeClosedRefusal());
        void finish2(child, evicted ? W4().placeEvicted() : W4().placeClosed(), true, false);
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
      if (was.name && was.of) l.place ??= { ...was.of, name: was.name };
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
            if (p) await d.tell(p, W4().cascade(who(l, child)), false);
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
            if (p && leads.has(child)) await d.tell(p, W4().turn(l.place?.name ?? child), false);
          });
          return;
        case "session.deleted":
          void finish2(child, W4().deleted(), false);
          return;
      }
    }
  };
}

// js/opencode/login.ts
function elsewhere(device) {
  const W6 = words(OPENCODE_KEEP);
  return device && /^https?:/.test(device) ? W6.elsewhereDevice(device) : W6.elsewhereTunnel(device ?? "");
}
function createLogin(say) {
  const W6 = words(OPENCODE_KEEP);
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
      W6.needLoginError(url ? O.openInBrowser(url) : O.finishInBrowser(), elsewhere(device))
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
        W6.needLogin(next ? W6.openAndFinish(next) : W6.finishItInBrowser(), elsewhere(device)),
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

// js/opencode/models.ts
var idOf5 = (m) => typeof m?.id === "string" && m.id.trim() ? m.id.trim() : null;
function createModels(ctx) {
  const stepped = /* @__PURE__ */ new Map();
  const seats = /* @__PURE__ */ new WeakMap();
  const seatsOf2 = (of2) => {
    const s = seats.get(of2) ?? createSeatRealms();
    seats.set(of2, s);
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
      seatsOf2(bridge).see(data);
      return data?.kind;
    },
    of,
    async name(args, session, bridge) {
      if (!args.satellite_of || args.context_restored === true) return;
      const next = withHarnessModel(args, await of(session), seatsOf2(bridge).realms());
      delete args.model;
      Object.assign(args, next);
    }
  };
}

// js/opencode/moves.ts
var ADOPT_MS = Number(process.env[envName("MOVE_ADOPT_MS")]) || 1e3;
function createMoves(ctx, say) {
  const W6 = words(OPENCODE_KEEP);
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
  const left = /* @__PURE__ */ new Map();
  function moved2(d, s, to) {
    if (!home || !to?.directory || d.slots.get(s)?.child) return;
    if (to.directory !== home.directory) {
      const root = d.slots.get(s);
      if (!root) return;
      writeLostMarker(authDir(), [{ ...root, dir: to.directory, moved: true }], to);
      d.say(W6.movedAway(s, to.directory), "info");
      left.set(s, to);
      handRoot(s, d.slots, to, spellingUp(to));
      return d.forget(s, "away");
    }
    left.delete(s);
    void d.rootOf(s).then((root) => root === s ? d.slotFor(s, false) : null);
    setTimeout(() => d.adopt(), ADOPT_MS).unref?.();
  }
  function relay(on, say2) {
    return (s, params, child) => {
      if (params?.data?.kind !== "evicted" || !home || !s || child) return on(s, params, child);
      void ours(s).then((mine) => mine ? on(s, params, child) : say2(W6.takenFromNew(s), "info"));
    };
  }
  function guard(root, session) {
    if (root === session || !left.has(root)) return;
    throw new Error(W6.parentMoved());
  }
  async function farRoot(root) {
    const held = heldInProcess(root);
    if (held) return held;
    const dir = home ? await directoryOf(root) : null;
    return home && dir && dir !== home.directory ? "foreign" : null;
  }
  const farRefusal = async (root) => root && await farRoot(root) === "foreign" ? W6.farRefusal() : null;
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
    movedTo: (s) => left.get(s) ?? null
  };
}

// js/shared/mediator-lifecycle.ts
import { resolve as resolve12, sep as sep3 } from "node:path";

// js/shared/ritualcover.ts
import { readdirSync as readdirSync9, readFileSync as readFileSync31 } from "node:fs";
import { join as join29 } from "node:path";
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
function boundInScope(dir, ceiling, cover, authDir2) {
  if (ceiling) migrateLegacyCover(ceiling, cover, authDir2);
  return findBindingUpward(dir, cover, authDir2, ceiling);
}
function ritualCover(dir, cover = COVER, authDir2) {
  const gitTop = repoRoot(dir);
  if (cover.bindingFile) {
    const bound2 = boundInScope(dir, gitTop, cover, authDir2);
    if (bound2) {
      const graph2 = bound2.data.graph;
      if (!graph2) return null;
      const holon2 = bound2.data.holon || void 0;
      const role3 = bound2.data.agent_role || void 0;
      let md = "";
      try {
        md = readFileSync31(join29(bound2.dir, cover.file), "utf8");
      } catch {
        if (gitTop && gitTop !== bound2.dir) {
          try {
            md = readFileSync31(join29(gitTop, cover.file), "utf8");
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
    text4 = readFileSync31(join29(root, cover.file), "utf8");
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
function ownRitualsPlugin(root) {
  try {
    return readdirSync9(join29(root, ".opencode", "plugins")).some((f) => /ritual/i.test(f));
  } catch {
    return false;
  }
}

// js/shared/session-caps.ts
import {
  closeSync as closeSync2,
  mkdirSync as mkdirSync17,
  openSync as openSync2,
  readFileSync as readFileSync32,
  renameSync as renameSync8,
  statSync as statSync8,
  unlinkSync as unlinkSync14,
  writeFileSync as writeFileSync20
} from "node:fs";
import { homedir as homedir10 } from "node:os";
import { join as join30 } from "node:path";
var cache = /* @__PURE__ */ new Map();
var auth = (dir) => dir ?? (process.env[envName("BRIDGE_AUTH_DIR")]?.trim() || join30(homedir10(), HOME_DIR));
var file = (dir) => join30(auth(dir), "run", "session-caps.json");
function read2(dir) {
  try {
    const data = JSON.parse(readFileSync32(file(dir), "utf8"));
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
    mkdirSync17(join30(auth(dir), "run"), { recursive: true, mode: 448 });
    const deadline = Date.now() + 5e3;
    while (!locked) {
      try {
        const fd = openSync2(lock, "wx", 384);
        try {
          writeFileSync20(fd, token);
        } finally {
          closeSync2(fd);
        }
        locked = true;
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
        try {
          const age = Date.now() - statSync8(lock).mtimeMs;
          const pid = Number(readFileSync32(lock, "utf8").split(":")[0]);
          let dead = !pid;
          if (pid) {
            try {
              process.kill(pid, 0);
            } catch (e) {
              dead = e.code === "ESRCH";
            }
          }
          if (age > 3e4 || age > 2e3 && dead) unlinkSync14(lock);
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
    writeFileSync20(tmp, JSON.stringify(Object.fromEntries(Object.entries(entries).slice(-200))), {
      mode: 384
    });
    renameSync8(tmp, target);
  } catch {
  } finally {
    if (locked) {
      try {
        if (readFileSync32(lock, "utf8") === token) unlinkSync14(lock);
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
  const root = resolve12(workspaceDir);
  const abs = resolve12(root, target);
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
    const root = workspaceDir ? resolve12(workspaceDir) : "";
    const cmd = root ? rawCmd.replaceAll(`${root}${sep3}`, "./workspace/").replaceAll(root, "./workspace") : rawCmd;
    return pathRe.test(cmd) || shellRe.test(cmd);
  }
  return false;
}
function resolveEffectiveCaps(reqCaps, dir, authDir2) {
  return reqCaps || process.env[envName("BRIDGE_CAPABILITIES")] || devOracleCapabilities(dir, authDir2);
}

// js/opencode/oracle-guard.ts
function rootAllowsOracle(root, dir, auth2, listed) {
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
  const rootAllows = rootAllowsOracle(o.root, await o.rootDir(), o.auth, o.hasOracleListed);
  if (o.root === o.caller)
    return rootAllows ? { slot: slot2 } : { slot: slot2, refusal: words(ORACLE_WORDS).commandRootOracle() };
  if (o.agent === "oracle-architect") {
    if (slot2.capabilities !== "oracle") slot2 = await o.children.narrowOracle(o.caller, o.rootSlot);
  } else if (!rootAllows) return { slot: slot2, refusal: words(ORACLE_WORDS).subagentOracleOnly() };
  return { slot: slot2 };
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
    const left = word2 === "end" && got ? unrevoked(got) : null;
    const maybe = word2 === "end" ? unconfirmed(got) : null;
    if (left) process.stderr.write(`[${PRODUCT}/warning] ${words(OPENCODE).endUnrevoked(left)}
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
      if (slot2.holding || slot2.busy > 0 || now2 - slot2.lastCall < IDLE_MS) continue;
      slot2.ownStop = true;
      slot2.bridge.stop();
      slots.delete(session);
    }
    const idle = spare.get();
    if (idle && !idle.holding && now2 - idle.lastCall >= IDLE_MS && serverSeen()) {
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
async function revokeAsLauncher(freed, args, call) {
  if (freed.off) return freed.word;
  const p = freed.place;
  const full = {
    ...args,
    ...args.realm == null && p?.realm ? { realm: p.realm } : {},
    ...args.karta == null && p?.karta ? { karta: p.karta } : {}
  };
  try {
    await call(full);
    return freed.word;
  } catch (e) {
    if (seatGone(e)) return freed.word;
    const why = reason(e.message);
    throw new Error(W4().unreleased(p?.name ?? String(args.standing ?? ""), why), { cause: e });
  }
}

// js/opencode/relist.ts
var doors2 = () => globalThis[`${GLOBAL_PREFIX}CatalogDoors`] ??= /* @__PURE__ */ new Set();
function fullSlot(s, root, slots, spare) {
  if (!s.child && !s.bridge.failure) return s;
  const held = root ? heldInProcess(root) : null;
  if (held && !held.bridge.failure) return held;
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
  const publish = (list, askedAt) => {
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
    settle(list, askedAt, always = false) {
      const settled = pendingAt > 0 && pendingAt <= askedAt;
      if (settled) pendingAt = 0;
      if (settled || always) void publish(list, askedAt);
    }
  };
  doors2().add(self);
  const landed = (list, askedAt, via2) => {
    const owner = via2 ? slotOwners().get(via2) : void 0;
    for (const o of doors2()) {
      if (o === self) continue;
      if (!o.live()) doors2().delete(o);
      else if (owner && o.slots === owner) o.settle(list, askedAt, true);
      else if (o.grant === self.grant) o.settle(list, askedAt);
    }
    return publish(list, askedAt);
  };
  let fetching = false;
  let next = null;
  const run = async (s) => {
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
    if (again) await run(again);
  };
  return {
    landed,
    relist(s) {
      void catalogSlot(s, d.slots, d.spare(), d.rootOf).then((b) => b ? run(b) : mark());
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
        if (b) return run(b);
        if (!pendingAt) pendingAt = since;
      })();
    }
  };
}

// js/opencode/rootseat-tools.ts
import { readFileSync as readFileSync33 } from "node:fs";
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
  const recorded3 = (slot2, session) => {
    if (!slot2.key) return null;
    try {
      const rec4 = JSON.parse(readFileSync33(holdFilePathOf(d.authDir(), slot2.key), "utf8"));
      return rec4.session === session && rec4.key === slot2.key && typeof rec4.realm === "string" && typeof rec4.name === "string" ? { name: rec4.name, karta: String(rec4.karta), realm: rec4.realm } : null;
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
      const left = writeLostMarker(d.authDir(), slots, home);
      if (spare) {
        spare.ownStop = true;
        spare.bridge.stop();
      }
      const going = slots.filter((slot2) => !(slot2.session && attempts.get(slot2.session)?.onWire));
      for (const slot2 of going) slot2.ownStop = true;
      d.slots.clear();
      awaying = Promise.all(going.map((slot2) => putDown(slot2, "away"))).then(() => {
      });
      return left;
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
            recorded: recorded3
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
  return W4().identity(name, action);
}
function childWriteRefusal(of, name, args, asks) {
  const notYours = identityRefusal(name, args, asks);
  if (notYours) return notYours;
  if (readsOnly(name, args, asks)) {
    asChildRead(name, args);
    return null;
  }
  return of ? W4().writeUnderParent(name, of) : W4().writeNoParent();
}
function createRunEnds() {
  const ended2 = /* @__PURE__ */ new Map();
  const released2 = /* @__PURE__ */ new Set();
  const whys = /* @__PURE__ */ new Map();
  const sealed2 = /* @__PURE__ */ new Set();
  return {
    end(session, of, forget2, final = false, why) {
      if (forget2) forget2(session);
      else sealed2.add(session);
      ended2.set(session, of ?? null);
      if (final) released2.add(session);
      if (why) whys.set(session, why);
    },
    clear(session, gone = false) {
      sealed2.delete(session);
      if (gone) released2.delete(session);
      if (!released2.has(session)) ended2.delete(session);
      if (!ended2.has(session)) whys.delete(session);
    },
    guard(session, name, args, asks) {
      const final = released2.has(session);
      if ((final || sealed2.has(session)) && !READ_TOOLS2.has(name) && !READ_ACTIONS[name]?.has(String(args.action ?? "")))
        throw new Error(
          W4().finalRefusal(
            whys.get(session) ?? (final ? W4().releasedChild() : W4().endedChild()),
            name
          )
        );
      if (!ended2.has(session) || name === STAND_TOOL2 || READ_TOOLS2.has(name)) return;
      const action = String(args.action ?? "");
      if (asks && action === "?" || READ_ACTIONS[name]?.has(action)) return;
      const of = ended2.get(session)?.name ?? W4().launcherSeat();
      throw new Error(
        W4().endedRefusal(whys.get(session) ?? W4().endedSatellite(), name, action, of)
      );
    }
  };
}

// js/opencode/service.ts
async function inSlot(slot2, call) {
  slot2.busy++;
  try {
    return await call();
  } finally {
    slot2.busy--;
    slot2.lastCall = Date.now();
  }
}

// js/opencode/status.ts
var STATUS_TOOL = tool("bridge");
var statusTool = (text4) => ({
  name: STATUS_TOOL,
  description: words(OPENCODE).statusDescription(),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the SDK's input schema has no type
  input: { type: "object", properties: {}, additionalProperties: false },
  async execute() {
    return { content: text4() };
  }
});
function statusLines(path, builds, login, state3, sessions, spare) {
  const W6 = words(OPENCODE);
  return [
    W6.statusBridge(path),
    builds,
    login.pending ? W6.statusLoginPending(
      login.url ? W6.openInBrowser(login.url) : W6.finishInBrowser(),
      elsewhere(login.device)
    ) : state3.serverSeen ? W6.statusLoginDone() : W6.statusLoginWaiting(),
    W6.statusTools(state3.listed.length, state3.source),
    W6.statusBridges(sessions + spare, sessions)
  ].join("\n");
}

// js/opencode/tools.ts
async function setupTools(ctx, say, onChannel, rootOf, flushUsage2 = async () => {
}, closed = () => false, halted = async () => null, launchBasis2 = () => void 0, claiming = () => false, verifyClaim = () => {
}) {
  const W6 = words(OPENCODE);
  const P4 = words(PLUGIN);
  const found = findBridge();
  if (!found.path) {
    say(P4.noBridge(found.tried.join(", ")), "error");
    return idleHalf();
  }
  const path = found.path;
  const builds = buildsLine(path, import.meta.url);
  const hostEnv = await hostEnvOf(ctx);
  await wireNotes(ctx);
  const slots = new OwnedSlots();
  const unasked = /* @__PURE__ */ new WeakSet();
  let spare = null;
  let stopped = false;
  const login = createLogin(say);
  const { shake, readyFor } = slotReady(login);
  function spawn4(args = []) {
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
      path,
      (line) => say(P4.bridgeLine(line), "info"),
      (method2, params) => {
        if (method2 === "notifications/tools/list_changed") return relists.relist(slot2);
        if (method2 !== "notifications/message" || params?.logger !== LOGGERS.channel) return;
        if (slot2.ownStop) return;
        const kind2 = models.seen(slot2, params?.data);
        if (seats.observe(slot2, kind2, params?.data))
          params = { ...params, data: { ...params.data, automatic: true } };
        if (kind2 === "stopped" && slot2.session) keeper.forget(slot2.session);
        const lead = !!slot2.child && !!slot2.satelliteOf && !!slot2.session;
        const session = slot2.session;
        if (kind2 === "stopped") {
          relay(slot2.session, params, !!slot2.child);
          const answered2 = answerHalt(
            slot2.bridge,
            params?.data,
            (signal2) => halted(slot2.session, signal2)
          );
          if (lead) void answered2.then(() => leads.heard(session, kind2, slot2.place));
          return;
        }
        const over = lead && leads.heard(session, kind2, slot2.place);
        if (!over) relay(slot2.session, params, !!slot2.child);
      },
      (e) => {
        if (slot2.ownStop || stopped || !slot2.holding) return;
        slot2.holding = false;
        if (slot2.session && !slot2.child) keeper.seatLost(slot2.session);
        const text4 = W6.hearingLost((/* @__PURE__ */ new Date()).toTimeString().slice(0, 5), e.message);
        say(text4, "warning");
      },
      args
    );
    slot2.bridge.start({ ...hostEnv, [SPAWNED_FOR_ENV]: void 0 });
    shake(slot2);
    return slot2;
  }
  const mv = createMoves(ctx, say);
  const { home, directoryOf, canReturn } = mv;
  const relay = mv.relay(onChannel, say);
  const models = createModels(ctx);
  const runEnds = createRunEnds();
  const endChild = (c, out2 = forget2) => runEnds.end(c, slots.get(c)?.satelliteOf, out2, leads.released(c), leads.goneWhy(c));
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
  const endRun = (s, live3 = true) => live3 ? void flushUsage2(s).finally(() => runEnds.end(s, null, forget2)) : runEnds.end(s, null, nothing2);
  const children = createChildren({
    slots,
    spawn: spawn4,
    keeper,
    leads,
    exists: canReturn,
    // an archived child ended: its seat is not returned to it
    endRun,
    stopped: () => stopped
  });
  const handoff = createHandoff({ slots, leads, forget: forget2 });
  const adopt = createAdopt({
    keeper,
    authDir,
    home,
    back: (e) => children.back(e),
    endKid: (s, of, why) => runEnds.end(s, of, nothing2, false, why)
  });
  const seats = createSeatLife({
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
    seats.guard(sessionID);
    const root = await rootOf(sessionID);
    if (root !== sessionID) return slotOf(sessionID, root, touch, null);
    const own = (r) => slotOf(sessionID, root, touch, r);
    return rootSlot(root, slots, home, own, touch).then((s) => (seats.guard(sessionID), s));
  }
  async function slotOf(sessionID, root, touch, r) {
    if (root !== sessionID && !slots.has(sessionID)) {
      adopt.now();
      await children.settled(sessionID);
    }
    seats.guard(sessionID);
    const own = root !== sessionID ? slots.get(sessionID) : void 0;
    if (own) {
      const live3 = own.bridge.failure ? children.childSlot(sessionID) : own;
      if (touch) live3.lastCall = Date.now();
      return live3;
    }
    mv.guard(root, sessionID);
    const far = root !== sessionID && !slots.get(root)?.place ? await mv.farRoot(root) : null;
    seats.guard(sessionID);
    if (far && far !== "foreign") return far;
    const dead = slots.get(root)?.bridge.failure ? slots.get(root) : void 0;
    if (dead) slots.delete(root);
    let slot2 = slots.get(root);
    if (!slot2) {
      slot2 = spare && !spare.bridge.failure ? spare : spawn4();
      spare = null;
      slot2.session = root;
      slot2.dir = dead?.dir ?? slot2.dir;
      slot2.key = dead?.key ?? slot2.key;
      slots.set(root, slot2);
      owned(slot2, slots);
      unasked.add(slot2);
    }
    const s = slot2;
    if (r) await ownerSet(r, s, slots, unasked.has(s));
    if (far !== "foreign" && !seats.reader(root) && unasked.delete(s) && !closed(root)) {
      s.resume = (claiming(root) ? awaitReady(s).then(() => s.bridge.request(method("resume"), { session: root })) : keeper.resume(s, root)).finally(() => s.resume = null);
      claimResume(root, s, slots);
    }
    if (touch) slot2.lastCall = Date.now();
    return slot2;
  }
  const reap = startReaper(
    slots,
    { get: () => spare, set: (s) => spare = s },
    () => state3.serverSeen
  );
  const state3 = {
    listed: readCache() ?? [],
    source: W6.fromCache(),
    askedAt: 0,
    // when the catalog's list was asked (bridge-io.ts applyList)
    serverSeen: false
  };
  const [reload, live2] = [() => ctx.tool.reload(), () => !stopped];
  const relists = createRelist({ slots, spare: () => spare, rootOf, state: state3, reload, say, live: live2 });
  const statusText = () => statusLines(path, builds, login, state3, slots.size, spare ? 1 : 0);
  await ctx.tool.transform((editor) => {
    editor.add(statusTool(statusText));
    const has = (k) => state3.listed.some((t) => t.name === tool(k));
    const listed = has("collab") && !has("oracle") ? [...state3.listed, oracleTool()] : state3.listed;
    for (const t of listed) {
      const name = String(t.name);
      const asks = declaresAction(t.inputSchema);
      editor.add({
        name,
        description: String(t.description ?? ""),
        input: toParameters(t.inputSchema),
        async execute(input, tool2) {
          if (!readsOnly(name, input ?? {}, asks)) await flushUsage2(String(tool2.sessionID));
          return seats.explicit(String(tool2.sessionID), name, input ?? {}, async () => {
            const caller = String(tool2.sessionID);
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
            await children.settled(String(tool2.sessionID));
            runEnds.guard(String(tool2.sessionID), name, input ?? {}, asks);
            const initial = await slotFor(String(tool2.sessionID));
            const root = await rootOf(caller);
            const resolved = await resolveOracleExecution({
              root,
              caller,
              agent: String(tool2.agent ?? ""),
              name,
              slot: initial,
              rootSlot: slots.get(root),
              rootDir: async () => slots.get(root)?.dir ?? await directoryOf(root),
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
    seats.guard(sessionID, service, name, input ?? {});
    const args = { ...input ?? {} };
    const held = launchBasis2(sessionID, name, args, !!slot2.holding);
    if (held) return { content: held };
    const kept4 = await keptStand(name, slot2, sessionID, args, slots);
    if (kept4) return { content: kept4 };
    if (standsBy(name, args) && slot2.session !== sessionID) {
      if (!slot2.place)
        throw new Error(
          await mv.farRefusal(slot2.session) ?? childWriteRefusal(null, name, args, false) ?? ""
        );
      slot2 = children.childSlot(sessionID, slot2);
      await awaitReady(slot2);
      seats.guard(sessionID, service);
    }
    const busy = name === STAND_TOOL2 && asSatellite(args, slot2.satelliteOf, !!slot2.place);
    if (name === STAND_TOOL2) await models.name(args, sessionID, slot2);
    if (name === STAND_TOOL2 && args.context_restored !== true && !args.cwd) {
      const dir = slot2.dir ??= await directoryOf(slot2.session ?? sessionID);
      if (dir) args.cwd = dir;
    }
    seats.guard(sessionID, service);
    const epoch = seats.epoch(sessionID);
    if (!service && slot2.child && slot2.satelliteOf && slot2.session === sessionID)
      leads.dispatched(sessionID, name, args);
    const result = await slot2.bridge.request("tools/call", { name, arguments: args }, { service });
    relists.afterCall(slot2);
    verifyClaim(sessionID, args, result);
    if (slot2.session === sessionID && foreign(slot2, slots))
      return foreignAnswer(result, name);
    const out2 = seats.answer(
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
  const cold = !state3.listed.length;
  if (!cold) say(W6.cached(state3.listed.length), "info");
  let missed = false;
  const firstListed = listInBackground({
    spawn: spawn4,
    shake,
    spare: { get: () => spare, set: (s) => spare = s },
    stopped: () => stopped,
    state: state3,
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
  function forget2(session, word2 = null, event) {
    runEnds.clear(session);
    launcher.forget(session);
    keeper.forget(session);
    seats.forget(session, word2, event);
  }
  if (cold) await waitListed(firstListed, () => login.pending || missed);
  return {
    launch: launcher.launch,
    ...seats.half,
    bridgeOf: (s) => bridgeOf(s, slots),
    // a moved root's — its holder's (#11463)
    forget(s, event) {
      seats.cancel(s);
      forget2(s, "end", event);
      runEnds.clear(s, true);
    },
    archived: (s, how) => seats.hold(s, how),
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
    moved: (s, to) => handoff(s, to, home) || mv.moved({ say, slots, rootOf, forget: forget2, slotFor, adopt: adoptNow }, s, to),
    children: () => [...slots.values()].flatMap((x) => x.child && x.holding && x.session ? [x.session] : []),
    halt(child) {
      const slot2 = slots.get(child);
      if (!slot2?.child || !slot2.holding) return;
      slot2.holding = false;
      keeper.forget(child);
      if (!(slot2.satelliteOf && leads.heard(child, "stopped", slot2.place))) forget2(child);
    },
    listed: firstListed.then(() => listedKind(state3.serverSeen, state3.listed)),
    async stop() {
      stopped = true;
      reap();
      keeper.stop();
      await children.pause();
      const left = seats.stopSlots(home, spare);
      spare = null;
      await seats.awayed();
      return left;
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
function createHolds(ctx, say, W6) {
  const holds = /* @__PURE__ */ new Map();
  const dropped = (w, session) => w.child ? say(W6.childGone(w.frame, session ?? "?", w.text.slice(0, 120)), "error") : say(W6.sessionClosed(session ?? "?", w.frame), "warning");
  function hold(session, w) {
    const h = holds.get(session) ?? { words: [], tries: 0, timer: null, asking: false };
    holds.set(session, h);
    const got = new Promise((done2) => h.words.push({ w, done: done2 }));
    while (h.words.length > HOLD_CAP) {
      const old = h.words.shift();
      say(W6.holdFull(session, old.w.frame), "warning");
      old.done(false);
    }
    say(W6.sessionUnknown(session, w.frame), "warning");
    if (!h.timer && !h.asking) schedule(session, h);
    return got;
  }
  function settle2(h, go) {
    for (const { done: done2 } of h.words.splice(0)) done2(go);
  }
  function schedule(session, h) {
    if (h.tries >= HOLD_CHECKS) return;
    h.timer = setTimeout(() => void ask2(session), HOLD_MS * 2 ** h.tries++);
    h.timer.unref?.();
  }
  async function ask2(session) {
    const h = holds.get(session);
    if (!h || h.asking) return;
    if (h.timer) clearTimeout(h.timer);
    h.timer = null;
    h.asking = true;
    const standing = await accepting(ctx, session);
    h.asking = false;
    if (holds.get(session) !== h) return;
    if (standing === "unknown") return schedule(session, h);
    holds.delete(session);
    if (standing === "ended") for (const { w } of h.words) dropped(w, session);
    settle2(h, standing === "live");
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
      const standing = await accepting(ctx, session);
      if (standing === "live") return true;
      if (standing === "unknown") return hold(session, w);
      dropped(w, session);
      return false;
    },
    poke(session) {
      if (session && holds.has(session)) void ask2(session);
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
var withCut = (cut, text4) => [...cut, text4].filter(Boolean).join("\n\n");
var HINTS_ASK_MS = 2e3;
function pileText(t, frames, bridge, order) {
  const text4 = withCut(t.cut, batchText([...t.kept, ...frames], frames));
  const held = heldHints(frames);
  const ask2 = () => !bridge ? Promise.resolve(held) : bridge.request(method("hints"), {}, { timeoutMs: HINTS_ASK_MS, service: true }).then(
    (r) => typeof r?.hints === "string" ? r.hints : held,
    () => held
  );
  const mine = (order.texts ?? Promise.resolve()).then(ask2).then((h) => withHintBlock(text4, h));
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
  if ((frame.origin ?? classifyOrigin(frame)) === "human" && !rk?.phase && !rk?.aside && !askFromPerson(frame))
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
  const [cut, kept4] = [outs.flatMap((o) => o.cut), outs.flatMap((o) => o.kept)];
  return withHintBlock(withCut(cut, rideWith(kept4, frame, raw)), hints);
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
  const text4 = (withCase) => frameToText(frame, raw, withCase);
  return countsWithShown(got, [...batchShown(got), { frame, text: text4 }]).join("\n");
}
function ridersInBatch(p, ev) {
  const frames = ev.frames ?? [];
  const waiting2 = p?.riders.filter((f) => !isGraphInbox(f)) ?? [];
  if (!Array.isArray(ev.frames) || !ev.body) return withHintBlock(ev.text ?? "", ev.hints);
  const out2 = p && ridesIn(waiting2, frames, ev.body) ? takeRiders(p, false) : null;
  const text4 = withCut(out2?.cut ?? [], batchBodyText(frames, ev.body, out2?.kept ?? []));
  return withHintBlock(text4, ev.hints);
}
function freshRiders(p, frames) {
  const unit = [.../* @__PURE__ */ new Set([...p.riders.filter(isGraphInbox), ...frames])];
  const kept4 = new Set(splitBatch(unit, Infinity, (k) => p.marks.has(k)).kept);
  return frames.filter((f) => kept4.has(f));
}
function takeRiders(p, graph) {
  const all = p.riders.splice(0);
  if (!graph) p.riders.push(...all.filter(isGraphInbox));
  const events = new Set(all.filter(isGraphInbox).map(eventKeyOf));
  const copies = graph ? p.held.filter((f) => events.has(eventKeyOf(f))) : [];
  if (copies.length) p.held = p.held.filter((f) => !copies.includes(f));
  const unit = graph ? [...all, ...copies] : all.filter((f) => !isGraphInbox(f));
  const out2 = splitBatch(
    [...p.riders.filter(isGraphInbox), ...unit],
    Infinity,
    (k) => p.marks.has(k)
  );
  const kept4 = graph ? out2.kept : out2.kept.filter((f) => !isGraphInbox(f));
  return { ...out2, kept: kept4, cut: (p.cuts ?? []).splice(0) };
}
function handRiders(ps, put, note2) {
  const batches = ps.map((p) => {
    const preview = { ...p, riders: [...p.riders], held: [...p.held], cuts: [...p.cuts ?? []] };
    return { p, preview, out: takeRiders(preview, true) };
  });
  const got = batches.flatMap((b) => b.out.kept);
  const cut = batches.flatMap((b) => b.out.cut);
  if (!got.length && !cut.length) return;
  put(withCut(cut, got.length ? batchText(got) : ""));
  receiptGraph(got);
  for (const { p, preview, out: out2 } of batches) {
    p.riders = preview.riders;
    p.held = preview.held;
    p.cuts = preview.cuts;
    note2(p, out2.keys);
  }
}

// js/opencode/tacts.ts
var WAKE_HOLD_MS = Number(process.env[envName("OPENCODE_WAKE_HOLD_MS")]) || 6 * 36e5;
function setupTacts(send2, takenEarly, freshestRoot, say) {
  const W6 = words(OPENCODE);
  const busy = /* @__PURE__ */ new Set();
  const queued = /* @__PURE__ */ new Map();
  const held = /* @__PURE__ */ new Map();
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
    const t = held.get(id);
    if (!t) return;
    held.delete(id);
    clearTimeout(t.timer);
    put(t.session, t.child, t.ev, W6.tact());
  }
  return {
    offer(session, child, ev, what) {
      const id = session ?? freshestRoot();
      if (!id || !ev.frames?.some(isTact)) return false;
      const prev = held.get(id);
      const at2 = tactAt(ev.frames);
      const was = prev ? tactAt(prev.ev.frames) : "";
      const older2 = !!at2 && !!was && at2 < was;
      if (!onlyTacts(ev.frames) || !occupied(id)) {
        if (prev && !older2) {
          clearTimeout(prev.timer);
          held.delete(id);
        }
        put(session, child, ev, what);
        return true;
      }
      if (older2) return true;
      const timer = prev?.timer ?? setTimeout(() => release2(id), WAKE_HOLD_MS);
      timer.unref?.();
      held.set(id, { session, child, ev, timer });
      say(prev ? W6.tactWaitsFolded() : W6.tactWaits(), "info");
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
      clearTimeout(held.get(session)?.timer);
      held.delete(session);
    },
    stop() {
      for (const id of [...held.keys()]) release2(id);
    },
    occupied
  };
}

// js/opencode/wakehints.ts
function wakeText(text4, joins) {
  const seal2 = sealOf(text4);
  if (!seal2) return { text: text4, seal: null };
  if (joins) return { text: withoutHintBlock(text4).trimEnd(), seal: null };
  return { text: text4, seal: seal2 };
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
  const W6 = words(OPENCODE);
  const P4 = words(PLUGIN);
  const unshare = shareLineage(parents);
  const halts = createHalts(
    (s) => parents.get(s) ?? processParent(s),
    authDir,
    (id, message) => say(W6.haltUnwritten(id, message), "warning"),
    (id, message, kept4) => say(W6.haltUnlifted(id, message, kept4), "warning")
  );
  const ends = channelEnds(authDir, say);
  const holds = createHolds(ctx, say, W6);
  async function deliver2(session2, text4, frame = W6.frame(), delivery = "steer", child = false) {
    let id = session2;
    if (id && ends.has(id)) return null;
    if (!await holds.admit({ session: id, text: text4, frame, delivery, child })) return null;
    id ??= freshestRoot();
    if (id && id !== session2 && !await live(ctx, id)) id = null;
    if (!id) {
      say(W6.nowhere(frame, text4.slice(0, 120)), "error");
      return null;
    }
    if (ends.has(id)) return null;
    if (halts.halted(id)) {
      say(W6.halted(frame, id), "warning");
      return null;
    }
    if (child && leads.ended(id)) {
      say(W6.childEnded(frame, id, text4.slice(0, 120)), "info");
      return null;
    }
    const wake2 = wakeText(text4, delivery === "steer" && tacts.occupied(id));
    text4 = rideEnds(id, wake2.text);
    try {
      const metadata = { [CHANNEL_PROMPT]: true };
      const p = { sessionID: id, text: markFrame(text4), delivery, metadata };
      const r = await ctx.session.prompt(p);
      say(W6.delivered(frame, id), "info");
      const inbox = r?.id ?? r?.data?.id;
      const got = { session: id, inbox: typeof inbox === "string" ? inbox : null };
      prompted(got.session, got.inbox, delivery, laidEnds(id, text4));
      wakes.laid(got.session, got.inbox, wake2.seal);
      return got;
    } catch (e) {
      say(W6.notDelivered(frame, id, e.message), "error");
      return null;
    }
  }
  const piles = /* @__PURE__ */ new Map();
  const wakes = createWakeAcks((s) => leads.bridgeOf?.(s));
  const takenEarly = /* @__PURE__ */ new Set();
  const tacts = setupTacts(
    (session2, text4, what, child) => deliver2(session2, text4, what, "queue", child),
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
  async function flush(p, ask2 = true) {
    if (p.timer) clearTimeout(p.timer);
    p.timer = null;
    settleCuts(p);
    const frames = fresh(p, p.held.splice(0));
    if (!frames.length) return;
    if (!frames.some((f) => addressedToMine(f))) return toRiders(p, frames, RIDERS_MAX);
    const at2 = Date.now();
    p.pending = { session: "", inbox: null, at: at2 };
    const t = takeRiders(p, false);
    const text4 = await pileText(t, frames, ask2 ? leads.bridgeOf?.(p.session ?? "") : null, p);
    void deliver2(p.session, text4, W6.caseBatch(frames.length), "queue", p.child).then((got) => {
      const inbox = got?.inbox && !takenEarly.delete(got.inbox) ? got.inbox : null;
      p.pending = got && inbox ? { session: got.session, inbox, at: at2 } : null;
      if (p.held.length) schedule(p);
    });
  }
  function pile(session2, child, frame) {
    if (session2 && halts.halted(session2)) {
      const what = frame.id != null ? W6.frameId(String(frame.id)) : W6.frameNoId();
      return say(W6.halted(what, session2), "warning");
    }
    const key = `${child ? "child" : "root"}:${session2 ?? ""}`;
    let p = piles.get(key);
    if (!p)
      piles.set(
        key,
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
      const text4 = ridingOf2([p], frame, raw, hints);
      void deliver2(id, text4, W6.frameId(String(frame.id ?? "?")), "queue", child);
    }
  );
  function noteOwn(p, keys2) {
    if (!p) return;
    for (const k of keys2 ?? []) p.marks.add(k);
    for (const old of p.marks) if (p.marks.size > MARKS_KEPT) p.marks.delete(old);
  }
  const fresh = freshRiders;
  function loud(session2, text4, child = false) {
    say(text4, "error");
    void deliver2(session2, text4, W6.frame(), "steer", child);
  }
  function batch(session2, child, ev, what) {
    const parts2 = separateGraphBatch(ev);
    for (const frame of parts2.graph) pile(session2, child, frame);
    const lead = launcherWordIn(session2, child, parts2.rest.frames);
    const key = `${child ? "child" : "root"}:${session2 ?? ""}`;
    if (!lead && pileCounts(
      parts2.rest,
      (f) => pile(session2, child, f),
      () => piles.get(key)
    ))
      return;
    const own = piles.get(key);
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
  function dropPile(key) {
    const p = piles.get(key);
    if (p?.timer) clearTimeout(p.timer);
    piles.delete(key);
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
    refused: (id, why, last) => say(W6.notDelivered(W6.frame(), id, why), last ? "error" : "warning"),
    archive: archiver(ctx, (text4) => say(text4, "warning"))
  });
  const cut = cuts.cut;
  function stopped(session2, text4, child, ev) {
    say(text4, "error");
    dropPile(`${child ? "child" : "root"}:${session2 ?? ""}`);
    if (!session2) return;
    digests.gone(session2);
    ends.end(session2);
    const alone = ev.reason === "revoked:silent";
    const full = typeof ev.order === "string";
    halts.stop(session2, child ? null : text4, alone, full);
    for (const s of [session2, ...covered(descendantsOf(session2, parents))]) {
      const unkept = persistTurns(s);
      if (unkept) say(W6.haltUnwritten(s, unkept), "warning");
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
            halts.halted(session2) ? W6.halted(W6.frame(), session2) : W6.sessionClosed(session2, W6.frame()),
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
                W6.halted(frame.id != null ? W6.frameId(String(frame.id)) : W6.frameNoId(), id),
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
            frame?.id != null ? W6.frameId(String(frame.id)) : W6.frameNoId(),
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
          return batch(session2, child, ev, W6.staleBatch());
        case "backlog":
          return batch(session2, child, ev, W6.wakeBatch(ev.frames?.length ?? 0));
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
            const label = ev.kind === "return_failed" ? W6.returnFailedLabel() : W6.resumedLabel();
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
          say(W6.held(ev.key ?? ""), "info");
          return;
        case "released":
          say(W6.released(ev.key ?? "", ev.text ?? ""), "warning");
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
import { randomUUID as randomUUID2 } from "node:crypto";
import { readFileSync as readFileSync34, realpathSync as realpathSync6 } from "node:fs";
import { dirname as dirname11 } from "node:path";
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
    const path = typeof s?.path === "string" ? s.path : null;
    if (!id || !path) continue;
    const root = canon3(dirname11(dirname11(path)));
    if (!root || !roots.has(root)) continue;
    const source = roots.get(root);
    if (source && skillLock(root)?.[id]?.source !== source) continue;
    let text4;
    try {
      text4 = readFileSync34(path, "utf8");
    } catch {
      continue;
    }
    if (!slashOf(text4)) continue;
    out2.push({ id, description: snippet(String(s?.description ?? "")) });
  }
  return out2.sort((a, b) => a.id.localeCompare(b.id));
}
async function listSkills(ctx) {
  const res = await ctx.skill.list();
  return skillCommands(Array.isArray(res) ? res : res?.data ?? []);
}
async function setupCommands(ctx, say) {
  const state3 = { commands: await listSkills(ctx) };
  const key = `${PRODUCT}:command`;
  const pending3 = /* @__PURE__ */ new Map();
  await ctx.command.transform((editor) => {
    for (const { id, description } of state3.commands) {
      editor.add({
        name: id,
        description,
        async execute({ sessionID, prompt, delivery }) {
          const nonce = randomUUID2();
          pending3.set(nonce, {
            session: sessionID,
            word: words(OPENCODE).commandHead(id)
          });
          try {
            await ctx.session.prompt({
              ...prompt,
              sessionID,
              text: String(prompt?.text ?? ""),
              metadata: { ...prompt?.metadata, [key]: nonce, [CHANNEL_PROMPT]: false },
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
  if (state3.commands.length) say(words(OPENCODE).commandsCount(state3.commands.length), "info");
  return {
    word(session, metadata) {
      const nonce = metadata?.[key];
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
      const same2 = next.length === state3.commands.length && next.every((c, i) => c.id === state3.commands[i]?.id);
      state3.commands = next;
      if (!same2) await ctx.command.reload();
    }
  };
}

// js/opencode/compaction.ts
var FAILED = "session.compaction.failed";
function createCompaction(doors3) {
  const W6 = () => words(COMPACTION);
  const pending3 = /* @__PURE__ */ new Map();
  const seated2 = (s) => doors3.closed(s) ? null : doors3.placeOf(s);
  const read3 = (s) => {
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
      req.system.push({ type: "text", text: W6().keep(p.karta, p.name, p.realm) });
      if (!pending3.has(s)) pending3.set(s, { rules: read3(s) });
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
      if (generation.rules === void 0) generation.rules = read3(s);
      const rules = generation.rules;
      let text4;
      try {
        text4 = rules ? await rules : null;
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
      const block = [{ type: "text", text: W6().back(p.karta, p.name, p.realm) }];
      if (text4) block.push({ type: "text", text: text4 });
      req.system.push(...block);
      pending3.delete(s);
      doors3.say(W6().returned(s), "info");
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
    const call = calls.get(id);
    calls.delete(id);
    if (!call || opts.bridgeOf(call.session) !== call.bridge) return;
    const ok = t.status === "completed" && !t.result?.isError;
    await call.bridge.request(
      method("usage"),
      {
        recovery: { phase: "end", id, skill: call.skill, ok }
      },
      { timeoutMs: 3e3 }
    ).catch(() => {
    });
  });
}

// js/opencode/direct.ts
var DIRECT_READ_NAMES = ["look", "orient", "search", "semantic_search", "history"].map(tool);
var directWord = (tools) => tools?.execute && DIRECT_READ_NAMES.some((name) => name in tools) ? words(DIRECT_READ_WORD).word(DIRECT_READ_NAMES.join(", ")) : null;
var standDirect = (ctx) => ctx.tool.transform((editor) => {
  for (const id of DIRECT_READ_NAMES)
    editor.update(id, (t) => void (t.options = { codemode: false }));
});

// js/shared/mcp-entry.ts
import { homedir as homedir11 } from "node:os";
import { isAbsolute as isAbsolute3, join as join31, resolve as resolve13 } from "node:path";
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
function isDeliveryBridge(v, loaded2, cwd) {
  const suffix = `/skills/${BRIDGE_SKILL}/scripts/${BRIDGE_FILE}`;
  const entryCwd = v?.cwd;
  const base = typeof entryCwd === "string" && entryCwd ? resolve13(cwd, entryCwd.startsWith("~/") ? join31(homedir11(), entryCwd.slice(2)) : entryCwd) : null;
  return commandParts(v).some((part) => {
    const expanded = part.startsWith("~/") ? join31(homedir11(), part.slice(2)) : part;
    if (!isAbsolute3(expanded) && !base) return false;
    const path = resolve13(base ?? cwd, expanded);
    return loaded2 !== null && path === resolve13(loaded2) || path === resolve13(homeBridgePath()) || path.replaceAll("\\", "/").endsWith(suffix);
  });
}
function mcpEntryKind(v, server2) {
  const e = v ?? {};
  if (e.type !== "remote" && looksLikeBridge(v)) return "bridge";
  if (e.type === "local" || typeof e.url !== "string") return null;
  const urls = server2 ? [server2] : LANGS.map((l) => SERVER_URLS[l]);
  return urls.some((url) => normalize(url) === normalize(e.url)) ? "http" : null;
}

// js/opencode/mcp-entries.ts
function server() {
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
    const selected = server();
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
var SLICE_MS = 1e4;
async function armCompaction(bridge) {
  await bridge?.request(method("context-restored"), {}, { timeoutMs: 1e4, service: true }).catch(() => {
  });
}
async function sliceBy(bridge, options = {}) {
  const call = async (name, args) => {
    const got = await bridge.request(
      "tools/call",
      { name, arguments: args },
      { timeoutMs: SLICE_MS, service: true }
    );
    return { isError: !!got?.isError, text: textOf2(got), structured: got?.structuredContent };
  };
  const personal = await mindSlice(call, { ...options, cacheKey: bridge });
  const dir = await options.dir;
  const bound2 = dir ? findBindingUpward(dir, COVER, options.authDir) : null;
  const standards = bound2?.data.graph ? await standardsSlice(call, bound2.data.graph) : null;
  const role2 = options.seatedRole?.replace(/^#/, "");
  const steward = bound2?.data.agent_role ? String(bound2.data.agent_role).replace(/^#/, "") : "";
  const mig = !options.strict && bound2 && COVER.bindingFile && role2 && role2 === steward ? consumeCoverMigrationNotice(bound2.dir, options.authDir) : null;
  const migWord = mig && COVER.bindingFile ? words(COVER_MIGRATE).notice(COVER.bindingFile, COVER.file, mig.dropped.join(", ")) : null;
  return [migWord, standards, personal].filter(Boolean).join("\n\n");
}
function createRulesReader(d) {
  return (s, strict = false) => {
    if (!d.satellite(s)) {
      const bridge = d.bridgeOf(s);
      return bridge ? sliceBy(bridge, {
        strict,
        dir: d.directoryOf(s),
        authDir: d.authDir(),
        seatedRole: strict ? null : d.heldRole(s)
      }) : null;
    }
    return d.rootOf(s).then((root) => {
      const bridge = root !== s ? d.bridgeOf(root) : null;
      if (bridge) return sliceBy(bridge, { strict, dir: d.directoryOf(s) });
      d.noSatelliteSlice(s);
      return "";
    });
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
function annotate(req, nameOf2) {
  const seen2 = /* @__PURE__ */ new Set();
  for (const text4 of texts(req.messages ?? []))
    for (const [, child] of text4.matchAll(COMPLETED)) {
      if (!child || seen2.has(child)) continue;
      seen2.add(child);
      const name = nameOf2(child);
      if (name) req.system.push({ type: "text", text: W4().notice(child, name) });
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
  const tell3 = (session, change) => {
    if (stopped) return;
    let line = lines.get(session);
    if (!line) lines.set(session, line = wordLine(() => opts.bridgeOf(session)));
    line.tell(change);
  };
  const at2 = () => (/* @__PURE__ */ new Date()).toISOString();
  const ended2 = (session, to) => {
    const was = lines.get(session)?.word().state;
    if (to !== "idle" || was === "busy") return tell3(session, { state: to, turn_at: at2() });
    tell3(session, was === void 0 ? { state: "idle" } : {});
  };
  return {
    onEvent(ev) {
      const session = ev?.data?.sessionID;
      if (typeof session !== "string") return;
      const type = ev?.type;
      if (ACTS.has(type)) return tell3(session, { act_at: at2() });
      const end = ENDS2.get(type);
      if (end) return ended2(session, end);
      switch (type) {
        case "session.execution.started":
          return tell3(session, { state: "busy" });
        case "session.status": {
          const s = ev.data?.status?.type;
          if (typeof s !== "string") return;
          if (s === "idle") ended2(session, "idle");
          else tell3(session, { state: "busy" });
          return;
        }
        case "session.idle":
          return ended2(session, "idle");
        case "session.inbox.delivered": {
          const inbox = ev.data?.inboxID;
          if (typeof inbox === "string" && inboxes.delivered(session, inbox))
            tell3(session, { read_at: at2() });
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
      if (inbox && inboxes.prompted(session, inbox)) tell3(session, { read_at: at2() });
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
var kindOf3 = (f) => typeof f.event_kind === "string" && f.event_kind.startsWith("room.") ? f.event_kind.slice(5) : String(lineOf2(f).kind ?? "");
var callKey = (f) => `${caseKey(f)}|${String(lineOf2(f).key ?? "")}`;
var entryOf3 = (f) => Number(lineOf2(f).entry_id ?? f.entry_id) || 0;
var callsMySeat = (f) => {
  const seat = obj(lineOf2(f).fields).standing;
  if (Object.keys(obj(seat)).length > 0 || str(seat)) return seatIs(f, seat) !== false;
  return mineOf(f).includes(after(str(lineOf2(f).key), "invite:"));
};
function quiet(frames, spawned) {
  const withdrawn = /* @__PURE__ */ new Map();
  for (const f of frames)
    if (kindOf3(f) === "withdraw")
      withdrawn.set(callKey(f), Math.max(withdrawn.get(callKey(f)) ?? 0, entryOf3(f)));
  return new Set(
    frames.filter((f) => {
      const kind2 = kindOf3(f);
      if (kind2 === "withdraw") return true;
      if (kind2 !== "invite") return false;
      if (entryOf3(f) < (withdrawn.get(callKey(f)) ?? 0)) return true;
      return spawned && !callsMySeat(f);
    })
  );
}
function quietCalls(ev, spawned) {
  if (ev.kind !== "stale" || !ev.frames?.length) return ev;
  const drop2 = quiet(ev.frames, spawned);
  if (!drop2.size) return ev;
  const kept4 = ev.frames.filter((f) => !drop2.has(f));
  const text4 = kept4.length ? staleBatch(kept4, () => false, [], false).text : "";
  return { ...ev, frames: kept4, text: text4, body: void 0 };
}

// js/shared/covercontract.ts
import { readFileSync as readFileSync35 } from "node:fs";
import { join as join32 } from "node:path";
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
    return contractWarning(contractOf(readFileSync35(join32(root, COVER.file), "utf8")), lang2);
  } catch {
    return null;
  }
}

// js/shared/memory-hook-spawn.ts
import { spawn as spawn3 } from "node:child_process";
import { existsSync as existsSync9 } from "node:fs";
import { homedir as homedir12 } from "node:os";
import { join as join33 } from "node:path";
var defaultAuthDir3 = () => process.env[envName("BRIDGE_AUTH_DIR")]?.trim() || join33(homedir12(), HOME_DIR);
function locateBridgeBinary(authDir2) {
  const fromEnv = process.env[envName("BRIDGE_SCRIPT")]?.trim();
  if (fromEnv && existsSync9(fromEnv)) return fromEnv;
  const pluginRoot = process.env.CLAUDE_PLUGIN_ROOT?.trim();
  if (pluginRoot) {
    const inPlugin = join33(pluginRoot, "skills", BRIDGE_SKILL, "scripts", BRIDGE_FILE);
    if (existsSync9(inPlugin)) return inPlugin;
  }
  const inAuth = join33(authDir2, HOME_BRIDGE_FILE);
  if (existsSync9(inAuth)) return inAuth;
  const inHome = join33(homedir12(), HOME_DIR, HOME_BRIDGE_FILE);
  if (existsSync9(inHome)) return inHome;
  return null;
}
function spawnDetachedMemorySync(payload) {
  const authDir2 = payload.authDir || defaultAuthDir3();
  const binary = locateBridgeBinary(authDir2);
  if (!binary) return false;
  const rt = bridgeRuntime();
  try {
    const child = spawn3(rt.bin, [binary, "memory-sync"], {
      cwd: payload.cwd,
      detached: true,
      stdio: ["pipe", "ignore", "ignore"],
      windowsHide: true,
      env: { ...rt.env, [envName("BRIDGE_AUTH_DIR")]: authDir2 }
    });
    child.stdin?.write(`${JSON.stringify({ ...payload, authDir: authDir2 })}
`);
    child.stdin?.end();
    child.unref();
    return true;
  } catch {
    return false;
  }
}

// js/shared/memorypath.ts
import { lstatSync as lstatSync4, readlinkSync } from "node:fs";
import { homedir as homedir13 } from "node:os";
import { dirname as dirname12, isAbsolute as isAbsolute4, join as join34, parse } from "node:path";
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
      r = dirname12(r);
      continue;
    }
    const q = join34(r, c);
    let link = false;
    try {
      link = lstatSync4(q).isSymbolicLink();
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
    if (isAbsolute4(l)) r = parse(l).root;
    rest = [...parts(l), ...rest];
  }
  return r;
}
function inLocalMemory(path, base) {
  const home = join34(homedir13(), ".claude", "projects");
  const projects = slash(real(home) ?? home).toLowerCase();
  const inMemory = (p) => {
    const x = `${slash(p)}/`.toLowerCase();
    return /\/\.claude\/projects\/.*\/memory\//.test(x) || x.startsWith(`${projects}/`) && /\/memory\//.test(x.slice(projects.length));
  };
  const abs = isAbsolute4(path) ? path : `${base || process.cwd()}/${path}`;
  const r = real(abs, inMemory);
  return r === null || inMemory(abs) || inMemory(r);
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
import { execFileSync as execFileSync4 } from "node:child_process";
var TRUNK = /^(?:refs\/heads\/)?(?:main|master)$/;
var REF_LINE = /^ ([ *+-]) \S+(?: \S+)*? +\S+ -> (\S+)/gm;
var words3 = (args) => args.match(/(?:\\.|'[^']*'|"(?:[^"\\]|\\.)*"|[^ '"\\])+/g) ?? [];
function git(cwd, ...a) {
  try {
    const stdio = ["ignore", "pipe", "ignore"];
    return execFileSync4("git", a, { cwd, encoding: "utf8", stdio, windowsHide: true }).trim();
  } catch {
    return "";
  }
}
function targets(args) {
  const pos = [];
  let skip = false;
  for (const t of words3(args)) {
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
function toTrunk(runs, output, cwd, quiet4 = false) {
  const printed = [...output.matchAll(REF_LINE)].map((m) => m[2] ?? "");
  if (printed.length) return printed.some((r) => TRUNK.test(r));
  const branch = () => cwd ? git(cwd, "symbolic-ref", "--short", "-q", "HEAD") : "";
  if (quiet4) return namesTrunk(runs) ? true : isTrunk(branch()) ? null : false;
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
var quiet2 = (c) => pushRuns(c).some((args) => {
  const ws = words3(args);
  return !ws.some((w) => w === "-h" || w === "--help") && ws.some((w) => w === "-q" || w === "--quiet");
});
function ran(c, head2, noop, said2) {
  const re = new RegExp(String.raw`^${head2}(?=[ \t]|$)`);
  const noops = new Set(noop.split("|"));
  const found = segments(c.command.trimEnd()).filter((s) => {
    const m = re.exec(s.text);
    return m && !words3(s.text.slice(m[0].length)).some((w) => noops.has(w));
  });
  if (!found.length) return false;
  const last = found.some((s) => s.next === "&&" || s.next === "");
  return (c.exit ?? 0) === 0 && last || said2.test(c.output);
}
function tagOnly(args) {
  let skip = false;
  let tags = false;
  let broad = false;
  const pos = [];
  for (const t of words3(args)) {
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
  const kinds2 = pushRuns(c).map(tagOnly);
  return kinds2.length > 0 && !kinds2.includes("no") && (!kinds2.includes("bare") || TAGS_OUT.test(`
${c.output}`));
}
function quietLanded(c, cwd) {
  if (!cwd) return false;
  const head2 = git(cwd, "rev-parse", "HEAD");
  const trunk = isTrunk(git(cwd, "rev-parse", "--abbrev-ref", "HEAD"));
  return head2 !== "" && head2 === git(cwd, "rev-parse", "@{push}") && (!trunk || namesTrunk(pushRuns(c)));
}
function exitRefused(c) {
  return c.exit != null && c.exit !== 0 && segments(c.command.trimEnd()).some(
    (s) => s.next === "" && pushHead.test(s.text) && !words3(s.text).some((w) => w === "-h" || w === "--help")
  ) && !PUSH_REPORT.test(c.output);
}
function pushed(c, cwd) {
  if (REFUSED.test(c.output) || tagsOnly(c) || exitRefused(c)) return false;
  if (ran(c, PUSH, "-h|--help", PUSH_REPORT)) return true;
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
  return ran(c, "gh pr merge", noop, /(Merged|Squashed and merged|Rebased and merged) pull request/) || ran(c, "fj pr merge", noop, /Merged PR #/) || (c.exit ?? 0) === 0 && c.command.includes("pull") && (() => {
    let checkout = false;
    for (const s of segments(c.command)) {
      if (checkout && pullHead.test(s.text)) return true;
      const match = checkoutHead.exec(s.text);
      if (match && !words3(s.text.slice(match[0].length)).some((w) => w === "-h" || w === "--help"))
        checkout = true;
      if (!["&&", ";", "\n"].includes(s.next)) checkout = false;
    }
    return false;
  })();
}

// js/shared/ritenotes.ts
function shellNotes(cover, call, dir, skip = () => false) {
  const W6 = wordsIn(RITES, cover.lang);
  const { on, holon, sections } = cover;
  const push = on.has("push") && !skip("push") ? pushedTo(call, dir) : null;
  const said2 = [];
  if (push === "branch") said2.push((pushedAgain(call) ? W6.again : W6.push)(sections.check));
  if (push === "trunk" || on.has("merge") && !skip("merge") && merged(call))
    said2.push(W6.merge(holon, ...mergeHeads(sections, push === "trunk")));
  return said2;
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
var marked2 = (text4) => text4.trimStart().startsWith(FRAME_MARK);
var WATCHED_MS = 30 * 6e4;
var RECEIPT_MAX = 280;
var receipt = (text4) => [...text4.trim()].length <= RECEIPT_MAX && !text4.includes("?");
var lostWord = (t, now2 = Date.now()) => t.framed && !t.human && !t.spoke && !!t.text.trim() && !receipt(t.text) && !(t.heard !== null && now2 - t.heard < WATCHED_MS);

// js/opencode/rites.ts
var SAID_KEY = "__deliveryRitesSaid";
var said = globalThis[SAID_KEY] ??= /* @__PURE__ */ new Set();
var once = (key) => typeof key !== "string" || !said.has(key) && !!said.add(key);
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
function createRites(ctx, resolveAuthDir) {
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
      return [warning, start].filter(Boolean).join("\n\n") || null;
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
        trigger,
        userPrompt,
        previousAssistantReply
      });
    },
    /** The guard before a writing call and the push and merge lines after a shell call. */
    async wire() {
      const tool2 = ctx.tool;
      if (typeof tool2?.hook !== "function") return false;
      await tool2.hook("execute.before", async (t) => {
        const c = await coverOf(String(t.sessionID));
        if (c) {
          const devCaps = resolveSessionCapabilities(
            t.sessionID,
            () => resolveEffectiveCaps(void 0, c.dir, resolveAuthDir?.()),
            resolveAuthDir?.()
          );
          if (isNarrowMediatorCaps(devCaps) && touchesHiddenSkill(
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
        const call = {
          command: String(t.input?.command ?? ""),
          output,
          exit
        };
        const c = await coverOf(String(t.sessionID));
        if (!c) return;
        if (pushed(call, c.dir)) {
          const top = repoRoot(c.dir);
          if (top) backfillLocalOrigin(top);
        }
        const note2 = shellNotes(c.cover, call, c.dir).join("\n\n");
        if (!note2 || !once(t.id)) return;
        const next = {
          ...result,
          content: typeof content === "string" ? `${content}

${note2}` : [...content ?? [], { type: "text", text: note2 }]
        };
        t.result = next;
      });
      return true;
    }
  };
}

// js/shared/rootseat-say.ts
var W5 = () => words(ROOT_SEAT);
var oneLine = (text4) => {
  const t = text4.replace(/\s+/g, " ").trim();
  return t.length > 300 ? `${t.slice(0, 299)}…` : t;
};
var notSeatedWord = (why) => W5().notSeated(why);
var refusedWord2 = (text4) => W5().notSeated(W5().refused(oneLine(text4)));
var lateWord = (ms) => W5().notSeated(W5().late(Math.round(ms / 100) / 10));
var realignWord = (why) => W5().realign(why, COVER.bindingFile || COVER.file);
function heldWord(r, realm, karta) {
  if ("other" in r) {
    const { name, karta: k, realm: held } = r.other;
    return r.uncompared ? W5().heldUncompared(name, k, held || W5().unknownRealm(), r.uncompared) : W5().ownOther(name, k, held || W5().unknownRealm());
  }
  return (r.provisional === true ? W5().seated : W5().ownSeated)(
    r.place,
    karta,
    r.realm ?? realm,
    COVER.bindingFile || COVER.file
  );
}

// js/opencode/rootseat-again.ts
import { statSync as statSync9 } from "node:fs";
import { join as join35 } from "node:path";

// js/shared/coverin.ts
import { realpathSync as realpathSync7 } from "node:fs";
function atRepoRoot(where) {
  const root = repoRoot(where);
  if (root === null) return false;
  try {
    return realpathSync7(root) === realpathSync7(where);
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
      const st = statSync9(fullPath);
      return `${st.mtimeMs}:${st.size}:${st.ino}`;
    } catch {
      return "";
    }
  };
  return [
    statPath(join35(where, COVER.bindingFile)),
    statPath(join35(where, COVER.file)),
    statPath(join35(authDirFromEnv(), "folders.json"))
  ].join("|");
}
function createRealign(halted) {
  const waiting2 = /* @__PURE__ */ new Map();
  const left = /* @__PURE__ */ new Map();
  return {
    /** sig — the stamp taken before the defective read: a write in between is not missed. */
    arm(session, where, why, sig) {
      waiting2.set(session, { where, why, sig });
    },
    has: (session) => waiting2.has(session),
    drop(session) {
      waiting2.delete(session);
      left.delete(session);
    },
    clear() {
      waiting2.clear();
      left.clear();
    },
    /** Moved away: the wait is kept aside, not looked at, until the session comes back; none — false. */
    leave(session) {
      const w = waiting2.get(session);
      waiting2.delete(session);
      if (w) left.set(session, { where: w.where, why: w.why });
      return !!w;
    },
    /** Back in the folder it waited in: it waits again, the cover read at the next look. */
    back(session, where) {
      const w = left.get(session);
      left.delete(session);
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
  const told = /* @__PURE__ */ new Set();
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
      if (told.has(session)) {
        const a = seatings2.get(session);
        if (a?.retry && !(a.done && a.said)) return retried(session, a);
        const next = again.check(session, true);
        if (!next) return null;
        return "why" in next ? realignWord(next.why) : retried(session, void 0, next.seat);
      }
      told.add(session);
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
        const fresh = !stopped && !dead.has(session) && !told.has(session);
        if (again.back(session, fresh ? here : "")) told.add(session);
        return;
      }
      if (!again.leave(session)) return;
      told.delete(session);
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
      told.delete(session);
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
async function watchCover(ctx, seats, say, rootOf) {
  try {
    const tool2 = ctx.tool;
    if (typeof tool2?.hook === "function")
      await tool2.hook("execute.after", async (ev) => {
        if (ev.sessionID) await seats.touched(await rootOf(String(ev.sessionID)));
      });
  } catch (e) {
    say(words(OPENCODE).realignDown(e.message), "error");
  }
}
function startWords(seats, invitation, closed) {
  return async (session) => {
    const [seat, invited] = await Promise.all([seats.word(session), invitation(session)]);
    const invite = invited && !closed(session) ? invited : null;
    const out2 = seat && !(invite && seats.aligning(session)) ? [seat] : [];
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
    let at2 = -1;
    for (const [id, t] of seen2) {
      if (t <= at2) continue;
      best = id;
      at2 = t;
    }
    return best;
  }
  return { roots, seen: seen2, parents, rootOf, freshestRoot };
}

// js/opencode/spawn-admission.ts
function spawnAdmission(starts, readContext, before = async () => {
}) {
  return async (session, text4, message) => {
    if (text4.startsWith(FRAME_MARK)) return text4;
    const spawn4 = firstLineSpawn(text4);
    const pair = spawn4?.pair;
    let entry = starts.get(session);
    if (!pair) {
      await entry?.pending?.catch(() => {
      });
      if (!starts.has(session)) starts.set(session, {});
      return text4;
    }
    const initialError = () => new Error(words(SPAWNED_FOR).initial());
    if (!entry) {
      await before(pair);
      entry = starts.get(session);
    }
    if (entry?.error) throw entry.error;
    if (entry && !entry.pair) throw initialError();
    const stripped = () => spawn4 ? spawn4.rest : text4;
    const compare = (own2) => {
      try {
        mergeSpawn(own2.pair, pair);
        if (own2.karta !== spawn4?.karta) throw new Error(words(SPAWNED_FOR).invalid());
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
      ...spawn4.karta === void 0 ? {} : { karta: spawn4.karta },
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
var keyOf3 = (p) => `${p.room}#${p.invite}`;
function createSpawnRetries(loud) {
  const tally = /* @__PURE__ */ new Map();
  const gaveUp = (p) => words(SPAWNED_FOR).gaveUp(SPAWN_TRIES, p.room, p.invite);
  return {
    /** Before a seating with this pair: the try is taken, then its pause; past the bound — the refusal. */
    async before(p) {
      const t = tally.get(keyOf3(p)) ?? { tries: 0, at: 0, said: false };
      tally.set(keyOf3(p), t);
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
      const t = tally.get(keyOf3(p));
      if (t) t.at = Math.max(t.at, Date.now());
    },
    confirmed(p) {
      tally.delete(keyOf3(p));
    }
  };
}

// js/opencode/spawned-for.ts
var targetOf = (args) => `${String(args.realm)}#${String(args.karta).replace(/^#/, "")}`;
var STAND_ACTS = ["status", "room", "room_karta", "take", "mute_siblings", "repeat_knock"];
var takenWord = (e) => e?.pair && e.claimed && e.realm && !e.told ? words(SPAWNED_FOR).taken(e.realm, e.pair.room, e.pair.invite) : null;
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
    start(session, run) {
      const entry = starts.get(session);
      if (!entry?.pair || entry.claimed) return run();
      return entry.start ??= Promise.resolve().then(run);
    },
    guard(session) {
      const e = starts.get(session);
      if (e?.error) throw e.error;
      if (e?.pair && !e.claimed) throw new Error(words(SPAWNED_FOR).echo());
    },
    verify(session, args, result) {
      if (!args.spawned_for) return;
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
        entry.target ??= targetOf(args);
        entry.realm = typeof args.realm === "string" && args.realm ? args.realm : void 0;
      }
    },
    /** After the confirmed claim, until delivered: the case the seat was taken for — join it before work. */
    taken(session) {
      return takenWord(starts.get(session));
    },
    /** The word went into a model request: told, not before — a lost request leaves it for the next. */
    delivered(session, sent) {
      const e = starts.get(session);
      const word2 = takenWord(e);
      if (e && word2 && sent.includes(word2)) e.told = true;
    },
    prompt: spawnAdmission(starts, readContext, (pair) => retries.before(pair)),
    /**
     * The pair onto a taking call; a word instead of the call when this session's seat already
     * holds that pair (`holding` — its bridge still holds a seat): no second registration.
     */
    apply(session, name, args, holding = true) {
      const entry = starts.get(session);
      if (entry?.error) throw entry.error;
      if (!(name === tool("stand") || name === tool("channel") && ["connect", "register", "mint"].includes(String(args.action))))
        return;
      if (entry?.pending) throw new Error(words(SPAWNED_FOR).initial());
      const target = targetOf(args);
      const explicit = Object.hasOwn(args, "spawned_for") ? parseSpawn(args.spawned_for) : void 0;
      const pair = mergeSpawn(
        explicit,
        !entry?.target || entry.target === target ? entry?.pair : void 0
      );
      if (!pair) return;
      if (holding && entry?.claimed && entry.place && entry.pair && sameSpawn(pair, entry.pair)) {
        if (name === tool("stand") && STAND_ACTS.some((k) => Object.hasOwn(args, k))) return;
        return words(SPAWNED_FOR).held(
          entry.place,
          entry.realm ?? String(args.realm),
          pair.room,
          pair.invite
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

// js/shared/quietframe.ts
var flat2 = (s) => s.replace(/\s+/g, "");
var esc4 = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var HEAD2 = "";
var ARGS = "";
var N2 = 1234567;
var NUM = new RegExp(String(N2), "g");
var eitherQuote = (pattern, value) => pattern.replaceAll(`="${value}"`, `="?${value}"?`);
function countLine(lang2) {
  const T5 = FRAME_TEXT[lang2];
  const call = eitherQuote(esc4(flat2(T5.caseHistory(ARGS, N2))), String(N2)).replace(ARGS, `[^()]*`).replace(NUM, String.raw`-?\d+`);
  const cases = `(?:${call}(?:;${call})*|${esc4(flat2(T5.myCases()))})`;
  const count = esc4(flat2(T5.count(HEAD2, N2, 0))).replace(HEAD2, ".+?").replace(NUM, String.raw`\d+`);
  return `${count}[^()]*?${esc4(flat2(T5.noneYours()))}${esc4(flat2(T5.inFull(ARGS))).replace(ARGS, cases)}\\.`;
}
var head = (lang2) => [false, true].flatMap((legacy) => [STALE[lang2].head(1, 1, legacy), STALE[lang2].head(2, 1, legacy)]).map((h) => esc4(flat2(h)).replace(/\d+/g, String.raw`\d+`));
var LINE2 = `(?:${LANGS.map(countLine).join("|")})`;
var QUIET = new RegExp(`^(?:${LANGS.flatMap(head).join("|")})?(?:${LINE2})+$`);
function compact2(lang2) {
  const T5 = FRAME_TEXT[lang2];
  const realm = String.raw`(?:\(realm="(?:[^"\\]|\\.)*"\))?`;
  const caseHead2 = esc4(flat2(ROOM[lang2].case(HEAD2))).replace(HEAD2, "[^«»():;]+") + realm + "(?:«[^»]*»)?";
  const count = esc4(flat2(T5.count(HEAD2, N2, 0))).replace(HEAD2, caseHead2).replace(NUM, String.raw`\d+`);
  const gone = esc4(flat2(T5.supersededLines(N2))).replace(NUM, String.raw`\d+`);
  const history = eitherQuote(esc4(flat2(T5.inFull(T5.caseHistory(ARGS, N2)))), String(N2)).replace(ARGS, "[^()]*").replace(NUM, String.raw`-?\d+`);
  const template = ["N", "S"].reduce(
    (p, v) => eitherQuote(p, v),
    esc4(flat2(T5.inFull(T5.caseHistory('realm=R, action="history", room="N"', "S"))))
  );
  const fallback = esc4(flat2(T5.inFull("")));
  const cursor = String.raw`·realm="(?:[^"\\]|\\.)*",since=\d+`;
  const line = `${count}(?:${gone})?`;
  return `(?:${line}(?:${cursor})?;(?:${history}|${fallback})\\.|(?:${line}(?:${cursor})?){2,}(?:${template}|${fallback})\\.)`;
}
var COMPACT = new RegExp(
  `^(?:${LANGS.flatMap(head).join("|")})?(?:${LANGS.map(compact2).join("|")})$`
);
var CARDS = new RegExp(
  `(?:${LANGS.flatMap((lang2) => {
    const T5 = FRAME_TEXT[lang2];
    const count = [false, true].flatMap((legacy) => [
      esc4(flat2(T5.openCards(null, null, false, legacy))),
      esc4(flat2(T5.openCards(null, null, true, legacy))),
      esc4(flat2(T5.openCards(N2, null, false, legacy))).replace(NUM, String.raw`\d+`),
      esc4(flat2(T5.openCards(N2, ARGS, false, legacy))).replace(NUM, String.raw`\d+`).replace(ARGS, String.raw`[0-9T:.+Z-]+`)
    ]);
    const askers = [
      [ARGS, N2],
      [ARGS, null],
      [null, N2],
      [null, null]
    ];
    const card2 = askers.map(
      ([standing, karta]) => esc4(
        flat2(
          T5.openCard({ room: `№${N2}${HEAD2}`, entry: N2, key: ARGS, standing, karta, askedAt: ARGS })
        )
      ).replace(NUM, String.raw`\d+`).replace(HEAD2, String.raw`(?:\(realm="(?:[^"\\]|\\.)*"\))?`).replaceAll(ARGS, ".+?")
    );
    const malformed = esc4(flat2(T5.cardsMalformed(N2))).replace(NUM, String.raw`\d+`);
    return [`(?:${count.join("|")})(?:${card2.join("|")})*(?:${malformed})?`];
  }).join("|")})$`
);
var unmarked = (text4) => {
  const t = flat2(text4);
  return t.startsWith(FRAME_MARK) ? t.slice(FRAME_MARK.length) : t;
};
function quiet3(text4) {
  const whole = unmarked(text4);
  const body = unmarked(withoutHintBlock(text4));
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
  async function end(s) {
    const t = turns.get(s);
    turns.delete(s);
    if (!t) return;
    if (t.text.trim()) {
      const m = mem(s);
      m.lastAssistant = t.text.trim();
      if (!m.calledOracle && m.lastHuman) m.unsynced = true;
    }
    if (!lostWord({ ...t, heard: heard.get(s) ?? null })) return;
    if (opts.skip(s) || !await opts.on(s) || opts.skip(s)) return;
    opts.say(words(TURN).logged(s, words(TURN).wake()));
    putNote(s, words(TURN).wake());
  }
  return {
    laid(session, inbox, text4) {
      if (quiet3(text4)) return;
      if (!inbox || frames.prompted(session, inbox)) turn2(session).framed = true;
    },
    prompt(session, text4) {
      if (marked2(text4)) return;
      turn2(session).human = true;
      heard.set(session, Date.now());
      const m = mem(session);
      const prevAssistant = m.lastAssistant;
      m.lastHuman = text4;
      m.calledOracle = false;
      m.unsynced = false;
      if (!opts.skip(session)) opts.onHumanPrompt?.(session, text4, prevAssistant);
    },
    flushEnd(session) {
      const m = memory.get(session);
      if (!m || !m.unsynced || m.calledOracle || opts.skip(session)) return;
      if (!m.lastHuman.trim() && !m.lastAssistant.trim()) return;
      m.unsynced = false;
      opts.onSessionEnd?.(session, m.lastHuman, m.lastAssistant);
    },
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
        const said2 = ev.data?.text;
        if (typeof said2 !== "string" || !said2.trim()) return;
        const t = turn2(s);
        t.text = t.text ? `${t.text}
${said2}` : said2;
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
  const more = n2 > 0 ? W4().more(n2) : "";
  const what = cut.length ? `${action}: ${cut.join("; ")}${more}` : action;
  return W4().ask(who, what);
};
var interruptWord = (who, reason2) => W4().interrupt(who, reason2);
function createWaits(ctx, d) {
  const home = homeOf(ctx);
  const answered2 = /* @__PURE__ */ new Set();
  const told = toldInProcess();
  const once2 = (key) => {
    if (told.has(key)) return false;
    told.add(key);
    if (told.size > 1e3) told.delete(told.values().next().value);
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
    if (typeof id !== "string" || typeof sessionID !== "string" || told.has(id)) return;
    await sleep(WAIT_MS3);
    if (stopped || answered2.has(id)) return;
    const kid = await childOf(sessionID, ev);
    if (!kid || answered2.has(id) || !once2(id)) return;
    const list = Array.isArray(resources) ? resources.map(String) : [];
    await d.tell(kid.parent, askWord(kid.who, String(action ?? W4().action()), list), true);
  }
  async function interrupted(ev) {
    const { sessionID, reason: reason2 } = ev?.data ?? {};
    if (typeof sessionID !== "string" || typeof reason2 !== "string" || reason2 === "user") return;
    if (d.isLead(sessionID)) return;
    const kid = await childOf(sessionID, ev);
    const key = typeof ev?.id === "string" ? ev.id : `${sessionID}@${ev?.created ?? reason2}`;
    if (!kid || stopped || d.isLead(sessionID) || !once2(key)) return;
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
          answered2.add(ev.data.requestID);
          if (answered2.size > 1e3) answered2.delete(answered2.values().next().value);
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
  const W6 = words(OPENCODE);
  const say = (text4, level) => {
    process.stderr.write(`[${PRODUCT}${level === "info" ? "" : "/" + level}] ${text4}
`);
  };
  const { roots, seen: seen2, parents, rootOf, freshestRoot } = createRoots(ctx);
  const createdHere = /* @__PURE__ */ new Set();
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
    overflow: (s, n2) => say(W6.pulseOverflow(s, n2), "warning")
  });
  const rites = createRites(ctx, authDir);
  const turns = createTurnEnds(ctx, {
    skip: (s) => parents.has(s) || roots.has(s) && roots.get(s) !== s || closed(s),
    on: (s) => rites.turnOn(s),
    say: (text4) => say(text4, "warning"),
    onHumanPrompt: (s, text4, prev) => void rites.memorySync(s, "user_word", text4, prev),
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
      (s, inbox, _delivery, text4) => {
        pulse.prompted(s, inbox);
        turns.laid(s, inbox, text4);
      }
    );
    ch = c0;
    onChannel = (s, p, c) => c0.onEvent(s, p?.data ? { ...p, data: quietCalls(p.data, !!s && spawnStarts.has(s)) } : p, c);
  } catch (e) {
    say(W6.channelDown(e.message), "error");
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
      (s, name, args, holding) => spawnStarts.apply(s, name, args, holding),
      (s) => spawnStarts.has(s),
      (s, args, result) => spawnStarts.verify(s, args, result)
    );
    await standDirect(ctx);
  } catch (e) {
    say(words(PLUGIN).notRaised(e.message), "error");
  }
  listed(half.listed);
  const archive = createArchive(ctx, {
    end: (s, still) => ended2(s, "session_closed", still),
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
    steer: (s, text4) => teller(ctx, say, closed)(s, text4, false)
  });
  await watchCover(ctx, rootSeats, say, rootOf);
  const onboard = createOnboardStart(
    ctx,
    (s) => parents.has(s) || roots.has(s) && roots.get(s) !== s,
    closed
  );
  const started = startWords(rootSeats, (s) => onboard.prompt(s), closed);
  const rulesOf = createRulesReader({
    satellite: (s) => half.satellite(s),
    bridgeOf: (s) => half.bridgeOf(s),
    heldRole: (s) => half.held(s)?.place?.karta ?? null,
    rootOf,
    directoryOf: (s) => archive.directoryOf(s),
    authDir,
    noSatelliteSlice: (s) => say(W6.satelliteNoSlice(s), "info")
  });
  const hookContext = createHookContext(closed);
  cancelContext = () => {
    hookContext.sweep();
    cancelCompaction();
  };
  try {
    await rites.wire();
    await turns.wire();
  } catch (e) {
    say(W6.ritesDown(e.message), "error");
  }
  try {
    await ctx.session.hook("prompt", async (p) => {
      const sid = String(p.sessionID);
      const unkept = admitted(sid, String(p.messageID), p.metadata);
      if (unkept) say(W6.haltUnwritten(sid, unkept), "warning");
      const ready = hookContext.prepare(sid, String(p.messageID));
      ready.put(commands.word(sid, p.metadata));
      turns.prompt(sid, p.prompt.text);
      const root = await rootOf(sid) === sid;
      try {
        const launch = await spawnStarts.prompt(sid, p.prompt.text, String(p.messageID));
        const word2 = await half.launch(sid, launch);
        ready.put(word2);
        const rite = root && !closed(sid) ? await rites.word(sid) : null;
        ready.put(rite);
        const start = root ? await spawnStarts.start(sid, () => started(sid)) : [];
        spawnStarts.guard(sid);
        for (const w of start) ready.put(w);
        ready.put(spawnStarts.taken(sid));
        if (start.length && createdHere.has(sid)) ready.put(await (rulesOf(sid) ?? null));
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
    say(W6.launchDown(e.message), "error");
  }
  const compaction = createCompaction({
    placeOf: (s) => half.held(s)?.place ?? null,
    closed,
    slice: (s) => rulesOf(s, true),
    say
  });
  cancelCompaction = () => compaction.sweep();
  try {
    for (const hook of ["context", "compaction"])
      await ctx.session.hook(hook, async (req) => {
        const sid = String(req.sessionID);
        if (stops2.halted(sid) && channelTurn(sid, req.messages)) throw Error(W6.haltedTurn(sid));
        if (hook === "context" && !stops2.halted(sid)) turnStarted(sid, req.messages);
        annotate(req, (s) => half.leadOf(s));
        if (hook === "compaction") {
          await armCompaction(half.bridgeOf(sid));
          hookContext.compact(sid);
          compaction.instruct(req);
        } else await compaction.tell(req);
        if (hook === "context") {
          try {
            spawnStarts.guard(sid);
          } catch (e) {
            await spawnStarts.cleanup(sid, () => half.releaseSeat(sid));
            throw e;
          }
          if (spawnStarts.has(sid)) half.finishSeat(sid);
          const ready = hookContext.take(sid, req.messages);
          const direct = directWord(req.tools);
          for (const text4 of new Set(direct ? [...ready.words, direct] : ready.words))
            req.system.push({ type: "text", text: text4 });
          spawnStarts.delivered(sid, ready.words);
          if (ready.ride)
            ch?.ride(sid, (counts) => req.system.push({ type: "text", text: markFrame(counts) }));
        }
        const stop = hook === "context" ? ch?.stopWord(String(req.sessionID)) : null;
        if (stop) req.system.push({ type: "text", text: stop });
      });
  } catch (e) {
    say(W6.noticeDown(e.message), "error");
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
    say(W6.commandsDown(e.message), "error");
  }
  try {
    if (!await setupSkillReads(ctx)) say(W6.noPermissionHooks(), "warning");
  } catch (e) {
    say(W6.skillReadsDown(e.message), "error");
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
  function ended2(id, event, still = () => true) {
    turns.flushEnd(id);
    for (const x of [hookContext, spawnStarts, commands, pulse, turns, compaction, rootSeats])
      x.forget(id);
    for (const x of [onboard, rites]) x.forget(id);
    for (const m of [roots, seen2, createdHere, parents]) m.delete(id);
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
        if (id && unkept) say(W6.haltUnwritten(id, unkept), "warning");
        archive.onEvent(ev);
        switch (ev?.type) {
          case "session.compaction.failed":
            if (id) hookContext.failed(id);
            break;
          case "session.deleted":
            if (!id) break;
            archive.forget(id);
            ended2(id, "session_deleted");
            break;
          case "session.created": {
            if (!id) break;
            if (ev.data?.title === keepaliveTitle()) break;
            createdHere.add(id);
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
