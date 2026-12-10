// js/cli/rituals-hook.ts
import { readFileSync as readFileSync14 } from "node:fs";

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
var BRIDGE_FILE = `${BRIDGE_NAME}.mjs`;
var PI_EXTENSION_FILE = `${PRODUCT}.js`;
var RUN_MARK_KEY = `${PRODUCT}_run`;
var PLUGIN_COPY_FILE = `${PRODUCT}.js`;
var SUB_ENTRY_PREFIX = `${PRODUCT}-sub`;
var CLIENTS = {
  opencode: `opencode-${PRODUCT}`,
  pi: `pi-${PRODUCT}`,
  doctor: `${PRODUCT}-doctor`,
  watchdog: `${PRODUCT}-watchdog`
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
    confirmed: "The reread is confirmed for this seat and this recovery generation; writes are allowed again.",
    field: "Confirm explicitly that the verstak skill and the role's methods were reread after a context collapse. Only on the seat you already hold; local to the bridge — no register, no new seat.",
    alias: (given, canon) => `Confirmation not accepted: the bridge did not link the address "${given}" to its seat's graph (${canon}) without reading the graph list, and the gate reads no list. The write was not sent. Repeat with the full address: ${tool("stand")}(realm="${canon}", context_restored=true).`,
    storage: (why) => `The context recovery mark could not be saved or read: ${why}. The write was not sent; reads stay available. A storage failure does not confirm the reread.`,
    extra: (keys) => `Confirmation refused: extra parameters ${keys}. Remove them and retry; update status in a separate call.`
  }
};

// js/delivery/contract.ts
var CONTRACT_SUPPORT = { minimum: 11, target: 16 };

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

// js/delivery/spawned-for.ts
var SPAWNED_FOR_ENV = envName("SPAWNED_FOR");

// js/delivery/version.ts
var VERSION = "4.14.0";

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
  const read2 = !d.read || d.read === "unknown" ? "unknown" : d.read;
  return [head2, who, ...lastAct, ...fronts, `read: ${read2}`].join("; ");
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
    returned: (sessionID) => `Verstak: the role word after the compaction went into the system of the current request of session ${sessionID}`
  }
};

// js/delivery/words/contract.ts
var CONTRACT_WORDS = {
  en: {
    unsupported: (n) => `The folder carries an old cover (contract ${n}); old hooks have not been removed. The folder's binding is ${COVER.bindingFile}: \`prepare --ensure\` and the bridge carry the old block over themselves; verstak align only at the person's word`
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

// js/delivery/words/mindslice.ts
var LOOK = `${tool("look")}(realm="mind", node_id="#N")`;

// js/delivery/words/onboardstart.ts
var ONBOARD_START = {
  en: {
    start: () => ""
  }
};

// js/delivery/words/ritualstart.ts
var RITUAL_START = {
  en: {
    start: ({ graph, holon, role: role2 }) => `Load the verstak skill (/verstak) and run its Start section before anything else. Binding (.verstak.yaml): graph ${graph}${holon ? `, holon #${holon}` : ""}${role2 ? `, role #${role2}` : ""}.`,
    guard: (graph, section = "Persistence") => `BLOCKED: local agent memory is forbidden entirely, not by category (AGENTS.md${section ? `, ${section}` : ""}). Route the fact: repo conventions / code facts → AGENTS.md; project state, this repo's servers and dated duties → the project graph ${graph}; a user-scoped fact no project owns → personal mind through the minding method of the verstak skill. This dir stays frozen: nothing is written here.`
  }
};

// js/delivery/words/questions.ts
var QUESTIONS = {
  en: {
    claude: () => "AskUserQuestion is refused by the verstak delivery: a blocking question stalls the session. Ask in words someone answering now; a question that outlives the turn goes into the case as an ask card (verstak_case, action ask).",
    guard: () => "question is refused by the verstak delivery: a blocking question stalls the session. Ask in words someone answering now; a question that outlives the turn goes into the case as an ask card (verstak_case, action ask).",
    permissions: () => ".claude/settings.json: permissions must be an object — repair it by hand",
    denyArray: () => ".claude/settings.json: permissions.deny must be an array of strings — repair it by hand",
    manual: (file, reason) => `${file}: ${{
      both: "both opencode.json and opencode.jsonc exist — keep one, by hand",
      parse: "does not parse — repair it by hand",
      shape: "unsupported shape (an object with a policies array expected) — repair it by hand",
      missing: 'no policy { "action": "tool.use", "resource": "question:*", "effect": "deny" } — add it by hand (a .jsonc is never rewritten)'
    }[reason]}`,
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
    noFile: (file) => `there is no ${file}`,
    noFrontmatter: (file) => `${file} carries no YAML front matter`,
    noKey: (file, key) => `the front matter of ${file} has no '${key}' slot`,
    noForm: (file, keys) => `the front matter of ${file} has none of the slots ${keys}`,
    manyForms: (file, keys) => `the cover of ${file} mixes languages: ${keys} at once`,
    noGraph: (file, key) => `'${key}' in ${file} does not start with a full graph address or rN`,
    manyGraphs: (file, key, list) => `'${key}' in ${file} names several graphs: ${list}`,
    noRoleRef: (file, key, ref) => `'${key}' in ${file} does not start with a ${ref} reference`,
    manyRoles: (file, key, list) => `'${key}' in ${file} names several roles: ${list}`,
    notNumber: (file, key) => `'${key}' in ${file} is not a number`,
    seated: (place, karta, realm, file) => `Verstak: provisional seat ${place} — role #${karta} in ${realm} (${file}); your writes sign with it. A watch or your own name: ${tool("stand")}, no take needed.`,
    /** Seated on the session's own seat returned from disk — not provisional. */
    ownSeated: (place, karta, realm, file) => `Verstak: own seat ${place} — role #${karta} in ${realm} (${file}); your writes sign with it. Another name: ${tool("stand")} with take.`,
    cancelled: () => "The instance or session is stopped; no new seating is allowed.",
    archivedReads: () => "The session was created archived: it may only read the graph; it takes no seat and writes nothing.",
    cleanupFailed: (place, why) => `Cancelled seating ${place}: could not revoke the seat (${why}); the bridge is closing, the seat may remain until the server's idle expiry.`,
    unproven: () => "the bridge did not prove this attempt took a provisional seat; revoke is not authorized",
    notSeated: (why) => `Verstak: the session is not seated — ${why}; a seat comes by the human's word or ${tool("stand")}.`,
    realign: (why, file) => `Verstak: the session is not seated — ${why}. Align the repository by the verstak skill's align method; do not guess the graph or the role. Seating repeats by itself once the cover ${file} is unambiguous.`,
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

// js/shared/covercontract.ts
import { readFileSync as readFileSync7 } from "node:fs";
import { join as join8 } from "node:path";

// js/shared/binding.ts
import { existsSync as existsSync3, readFileSync as readFileSync5, writeFileSync as writeFileSync3 } from "node:fs";
import { homedir as homedir3 } from "node:os";
import { dirname as dirname2, join as join6, relative, resolve as resolve4, sep } from "node:path";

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
    const at2 = line.search(/\S/);
    if (!kv || line[at2] === "-") continue;
    const name = unquote(kv[1]);
    if (at2 === 0) block = TOP.test(line) ? { root: name, at: -1 } : null;
    else if (!block || block.at >= 0 && block.at !== at2) continue;
    else block.at = at2;
    const key = at2 === 0 ? name : `${block?.root}.${name}`;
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

// js/shared/covermigrate.ts
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync as readFileSync2, unlinkSync, writeFileSync } from "node:fs";
import { join as join2 } from "node:path";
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
    return lstatSync(join2(dir, ".git")).isFile();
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
function migrateLegacyCover(dir, cover = COVER) {
  if (!cover.bindingFile || cover.noMigrate || isLinkedWorktree(dir)) return false;
  const target = join2(dir, cover.bindingFile);
  if (existsSync(target)) return false;
  const agentsPath = join2(dir, cover.file);
  let text3;
  try {
    text3 = readFileSync2(agentsPath, "utf8");
  } catch {
    return false;
  }
  if (!hasOnlySafeFlatChildren(text3, cover.root) || repeatedKeys(text3).length > 0) return false;
  const block = coverBlock(text3, cover.root);
  if (!block) return false;
  const contractRaw = block.get("contract")?.trim();
  if (contractRaw && /^\d+$/.test(contractRaw) && Number(contractRaw) < CONTRACT_SUPPORT.minimum) {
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
  const repository = existsSync(join2(dir, ".git")) ? originRepository(dir) : null;
  if (repository && !data.repository) data.repository = repository;
  try {
    writeFileSync(target, renderBindingYaml(data), { flag: "wx" });
  } catch {
    return false;
  }
  try {
    writeFileSync(agentsPath, stripBlock(text3, cover.root));
    return true;
  } catch {
    try {
      unlinkSync(target);
    } catch {
    }
    return false;
  }
}

// js/shared/folderreg.ts
import { existsSync as existsSync2, mkdirSync, readFileSync as readFileSync4, realpathSync, writeFileSync as writeFileSync2 } from "node:fs";
import { dirname, join as join5, resolve as resolve3 } from "node:path";

// js/shared/standings.ts
import { homedir as homedir2 } from "node:os";
import { join as join4, resolve as resolve2 } from "node:path";

// js/shared/lang.ts
import { readFileSync as readFileSync3 } from "node:fs";
import { join as join3 } from "node:path";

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
    const text3 = readFileSync3(join3(authDirFromEnv(), "server"), "utf8").trim();
    if (text3) return langOfServer(text3);
  } catch {
  }
  return DEFAULT_LANG;
}
var S = scoped(() => ({ current: null }));
var lang = () => S.current ??= resolve();
var words = (dict) => dict[lang()];
var wordsIn = (dict, l) => dict[l ?? lang()];

// js/shared/standings.ts
var defaultAuthDir = () => join4(homedir2(), HOME_DIR);
var authDirFromEnv = () => envOf(envName("BRIDGE_AUTH_DIR"))?.trim() || defaultAuthDir();
var standingsDirOf = (authDir) => join4(authDir, "standings");
var shortSocketDir = () => join4(
  "/tmp",
  `${RUNTIME_PREFIX}-${typeof process.getuid === "function" ? process.getuid() : "u"}`
);
var HOLD_RECORD_MAX_AGE_MS = 6 * 60 * 60 * 1e3;

// js/shared/folderreg.ts
function canonFolder(dir) {
  try {
    return realpathSync(dir);
  } catch {
    return resolve3(dir);
  }
}
function registryPath(authDir = authDirFromEnv(), file = COVER.registryFile) {
  return join5(authDir, file);
}
function loadStore(authDir = authDirFromEnv(), file = COVER.registryFile) {
  const path = registryPath(authDir, file);
  if (!existsSync2(path)) return {};
  try {
    const parsed = JSON.parse(readFileSync4(path, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
function saveStore(store, authDir = authDirFromEnv(), file = COVER.registryFile) {
  const path = registryPath(authDir, file);
  mkdirSync(dirname(path), { recursive: true, mode: 448 });
  writeFileSync2(path, `${JSON.stringify(store, null, 2)}
`, { mode: 384 });
}
function readRegistryBinding(dir, authDir = authDirFromEnv(), file = COVER.registryFile) {
  const key = canonFolder(dir);
  const hit = loadStore(authDir, file).bindings?.[key];
  return hit && typeof hit === "object" ? { ...hit } : null;
}
function writeRegistryBinding(dir, data, authDir = authDirFromEnv(), file = COVER.registryFile) {
  const store = loadStore(authDir, file);
  const key = canonFolder(dir);
  store.bindings = { ...store.bindings ?? {}, [key]: { ...data } };
  saveStore(store, authDir, file);
}
function isOnboardMuted(dir, authDir = authDirFromEnv(), file = COVER.registryFile) {
  const store = loadStore(authDir, file);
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

// js/shared/binding.ts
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
  for (const k of ["graph", "repository", "subpath", "holon", "agent_role"]) {
    const v = map.get(k)?.trim();
    if (v) out[k] = v;
  }
  const rituals = map.get("rituals");
  if (rituals !== void 0) out.rituals = rituals;
  return out;
}
function bindingDataToMap(data) {
  const map = /* @__PURE__ */ new Map();
  for (const k of ["graph", "repository", "subpath", "holon", "agent_role", "rituals"]) {
    if (data[k] !== void 0) map.set(k, data[k]);
  }
  return map;
}
function readDirectBinding(dir, cover = COVER, authDir) {
  if (!cover.bindingFile) return null;
  migrateLegacyCover(dir, cover);
  const file = join6(dir, cover.bindingFile);
  if (existsSync3(file)) {
    try {
      const raw = parseBindingYaml(readFileSync5(file, "utf8"), cover.root);
      return { source: "file", data: mapToBindingData(raw), raw };
    } catch {
      return { source: "file", data: {} };
    }
  }
  const reg = readRegistryBinding(dir, authDir);
  return reg ? { source: "registry", data: reg, raw: bindingDataToMap(reg) } : null;
}
function findBindingUpward(dir, cover = COVER, authDir, ceiling) {
  const start = resolve4(dir);
  const stop = ceiling ? resolve4(ceiling) : null;
  const home = resolve4(homedir3());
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
  const path = join6(dir, bindingFile);
  writeFileSync3(path, renderBindingYaml(data));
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

// js/shared/graphslot.ts
var SLUG = String.raw`@[\w.-]+\/[\w.-]*\w`;
var ADDRESS = String.raw`(?:${SLUG}(?=[.-]*(?:$|[\s)\x60'",;.:]))|r\d+(?=$|[\s)\x60'",;.:]))`;
var FRAME = String.raw`[\s\x60'"]*`;
var HEAD = new RegExp(String.raw`^(${ADDRESS})(?:${FRAME}\(${FRAME}(${ADDRESS})${FRAME}\))?`);
var ANY = new RegExp(String.raw`${SLUG}|(?<![\w/])r\d+(?!\w)`, "gu");
var PROSE = new RegExp("^[—–\\-:.(]*\\s*(?!r\\d)\\p{L}", "u");

// js/shared/cover.ts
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

// js/shared/reposigns.ts
import { readFileSync as readFileSync6, statSync } from "node:fs";
import { dirname as dirname3, join as join7, resolve as resolve5 } from "node:path";
var exists = (path) => {
  try {
    statSync(path);
    return true;
  } catch {
    return false;
  }
};
var text = (path) => {
  try {
    return readFileSync6(path, "utf8");
  } catch {
    return null;
  }
};
function repoRoot(dir) {
  let at2 = resolve5(dir);
  for (; ; ) {
    if (exists(join7(at2, ".git"))) return at2;
    const up = dirname3(at2);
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
  if (ceiling) migrateLegacyCover(ceiling, cover);
  return findBindingUpward(dir, cover, authDir, ceiling);
}
function repoSigns(dir, harness, keys = REPO_SIGNS, cover = COVER, authDir) {
  const root = repoRoot(dir);
  const hooks = { "claude-code": false, opencode: false };
  const bound = scopedBinding(dir, root, cover, authDir);
  if (bound) {
    const base = root ?? bound.dir;
    const hooked2 = {
      "claude-code": startHook(text(join7(base, keys.settings)), keys.startMark),
      opencode: exists(join7(base, keys.rituals))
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
  const agents = text(join7(root, cover.file));
  const stamped2 = agents === null ? null : stampOf(agents, cover);
  const signs = {
    cover: agents !== null && stamped2 !== "foreign" && hasCover(agents, cover),
    stamp: stamped2 === "own",
    hooks: {
      "claude-code": startHook(text(join7(root, keys.settings)), keys.startMark),
      opencode: exists(join7(root, keys.rituals))
    }
  };
  const hooked = signs.hooks["claude-code"] || signs.hooks.opencode;
  const any = signs.cover || signs.stamp || hooked;
  const block = agents === null ? null : coverBlock(agents, cover.root);
  const carried = !!block?.get("graph") && !!block.get("holon") && !!block.get("agent_role");
  const complete = signs.cover && signs.stamp && (harness === null || harness === "dsh" || harness === "antigravity" || carried || signs.hooks[harness]);
  const verdict = stamped2 === "foreign" && !hooked ? "foreign" : !any ? cover.bindingFile && isOnboardMuted(dir, authDir) ? "outside" : "invite" : complete ? "aligned" : "partial";
  return { root, ...signs, verdict };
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
    return contractWarning(contractOf(readFileSync7(join8(root, COVER.file), "utf8")), lang2);
  } catch {
    return null;
  }
}

// js/shared/ritualcover.ts
import { readdirSync, readFileSync as readFileSync8 } from "node:fs";
import { join as join9 } from "node:path";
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
function boundInScope(dir, ceiling, cover, authDir) {
  if (ceiling) migrateLegacyCover(ceiling, cover);
  return findBindingUpward(dir, cover, authDir, ceiling);
}
function ritualCover(dir, cover = COVER, authDir) {
  const gitTop = repoRoot(dir);
  if (cover.bindingFile) {
    const bound = boundInScope(dir, gitTop, cover, authDir);
    if (bound) {
      const graph2 = bound.data.graph;
      if (!graph2) return null;
      const holon2 = bound.data.holon || void 0;
      const role3 = bound.data.agent_role || void 0;
      let md = "";
      try {
        md = readFileSync8(join9(bound.dir, cover.file), "utf8");
      } catch {
        if (gitTop && gitTop !== bound.dir) {
          try {
            md = readFileSync8(join9(gitTop, cover.file), "utf8");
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
    text3 = readFileSync8(join9(root, cover.file), "utf8");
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
var REF_LINE = /^ ([ *+-]) \S+(?: \S+)*? +\S+ -> (\S+)/gm;
var words2 = (args) => args.match(/(?:\\.|'[^']*'|"(?:[^"\\]|\\.)*"|[^ '"\\])+/g) ?? [];
function git(cwd, ...a) {
  try {
    const stdio = ["ignore", "pipe", "ignore"];
    return execFileSync("git", a, { cwd, encoding: "utf8", stdio, windowsHide: true }).trim();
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
  const out = [];
  let tag = false;
  for (const r of pos.slice(1)) {
    if (tag) tag = false;
    else if (r === "tag") tag = true;
    else out.push(r.replace(/^\+/, "").split(":").at(-1) || "HEAD");
  }
  return out.length ? out : ["HEAD"];
}
var isTrunk = (branch) => TRUNK.test(branch);
var namesTrunk = (runs) => runs.some((args) => (targets(args) ?? []).some((r) => TRUNK.test(r)));
var refFlags = (output) => [...output.matchAll(REF_LINE)].map((m) => m[1] ?? "");
var REF_LIKE = /^ ?[ *+\-!=][\t ](?=.* -> |\s*\[|\s*[0-9a-f]{4,}\.\.)/;
var unreadRefLines = (output) => output.split("\n").filter((l) => REF_LIKE.test(l) && !new RegExp(REF_LINE.source).test(l)).length;
function toTrunk(runs, output, cwd, quiet2 = false) {
  const printed2 = [...output.matchAll(REF_LINE)].map((m) => m[2] ?? "");
  if (printed2.length) return printed2.some((r) => TRUNK.test(r));
  const branch = () => cwd ? git(cwd, "symbolic-ref", "--short", "-q", "HEAD") : "";
  if (quiet2) return namesTrunk(runs) ? true : isTrunk(branch()) ? null : false;
  return runs.some(
    (args) => (targets(args) ?? []).some((r) => TRUNK.test(r === "HEAD" ? branch() : r))
  );
}

// js/shared/ritualjudge.ts
var ARG = String.raw`(?:>&|\\.|'[^']*'|"(?:[^"\\]|\\.)*"|[^;&|)\n'"\\])*`;
var ENV = String.raw`(?:env +)?(?:[A-Za-z_]+=\S+ +)*`;
var PUSH = String.raw`${ENV}git(?: -C \S+)* push`;
var at = (head2, noop) => String.raw`(?:^|[;&|(\n] *)${head2}(?=[ ;&|)\n]|$)(?!${ARG} (?:${noop})(?:[ ;&|)\n]|$))`;
var PULL = new RegExp(
  at(String.raw`${ENV}git(?: -C \S+)* (?:checkout|switch)`, "-h|--help") + String.raw` (?:main|master)(?=[ ;&|)\n]|$)` + String.raw`(?:${ARG}(?:&&|;|\n))+ *${ENV}git(?: -C \S+)* pull(?=[ ;&|)\n]|$)`
);
var REFUSED = /^(?:fatal:|error:| ! \[(?:remote )?rejected\])/m;
var PUSH_REPORT = /To [^\n]+(?:\n [!=] .*)*\n [ *+-]/;
var HELD = /^(?:[Ee]rror:|fatal:|GraphQL:|X )|not mergeable|merge failed/m;
var TAGS_OUT = /^(?=[\s\S]*\n [*] \[new tag\])(?![\s\S]*\n (?:[ +-] |\* (?!\[new tag\])))/;
var QUIET = new RegExp(
  String.raw`^(?:${ARG}[;&|(\n] *)*` + PUSH + String.raw`(?=[ ;&|)\n]|$)(?!${ARG} (?:-h|--help)(?:[ ;&|)\n]|$))` + ARG + String.raw` (?:-q|--quiet)(?=[ ;&|)\n]|$)`
);
function ran(c, head2, noop, said) {
  if (!new RegExp(at(head2, noop)).test(c.command)) return false;
  const last = new RegExp(at(head2, noop) + ARG + String.raw`\s*(?:&&|$)`).test(c.command);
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
  const all = new RegExp(String.raw`(?:^|[;&|(\n] *)${PUSH}(?=[ ;&|)\n]|$)(${ARG})`, "g");
  return [...c.command.matchAll(all)].map((m) => m[1] ?? "");
};
function tagsOnly(c) {
  const kinds = pushRuns(c).map(tagOnly);
  return kinds.length > 0 && !kinds.includes("no") && (!kinds.includes("bare") || TAGS_OUT.test(`
${c.output}`));
}
function quietLanded(c, cwd) {
  if (!cwd) return false;
  const head2 = git(cwd, "rev-parse", "HEAD");
  const trunk = isTrunk(git(cwd, "rev-parse", "--abbrev-ref", "HEAD"));
  return head2 !== "" && head2 === git(cwd, "rev-parse", "@{push}") && (!trunk || namesTrunk(pushRuns(c)));
}
function exitRefused(c) {
  const last = new RegExp(at(PUSH, "-h|--help") + ARG + String.raw`\s*$`);
  return c.exit != null && c.exit !== 0 && last.test(c.command) && !PUSH_REPORT.test(c.output);
}
function pushed(c, cwd) {
  if (REFUSED.test(c.output) || tagsOnly(c) || exitRefused(c)) return false;
  if (ran(c, PUSH, "-h|--help", PUSH_REPORT)) return true;
  return QUIET.test(c.command) && !c.command.includes("<<") && quietLanded(c, cwd);
}
function pushedTo(c, cwd) {
  if (!pushed(c, cwd)) return null;
  const to = toTrunk(pushRuns(c), c.output, cwd, QUIET.test(c.command));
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
  return ran(c, "gh pr merge", noop, /(Merged|Squashed and merged|Rebased and merged) pull request/) || ran(c, "fj pr merge", noop, /Merged PR #/) || (c.exit ?? 0) === 0 && PULL.test(c.command);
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
var QUESTION_TOOLS = /* @__PURE__ */ new Set(["AskUserQuestion", "question", "ask_question"]);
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
    return { decision: "deny", reason: wordsIn(QUESTIONS, cover?.lang ?? reqLang).guard() };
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
      const top = repoRoot(dir);
      if (top) backfillLocalOrigin(top, authDir);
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
          (kind) => deps.skipRite?.(cover.root, "Bash", kind) ?? false
        )
      );
    }
    return messages.length ? { messages } : {};
  }
  return null;
}

// js/shared/memorypath.ts
import { lstatSync as lstatSync2, readlinkSync } from "node:fs";
import { homedir as homedir4 } from "node:os";
import { dirname as dirname4, isAbsolute, join as join10, parse } from "node:path";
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
      r = dirname4(r);
      continue;
    }
    const q = join10(r, c);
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
    if (isAbsolute(l)) r = parse(l).root;
    rest = [...parts(l), ...rest];
  }
  return r;
}
function inLocalMemory(path, base) {
  const home = join10(homedir4(), ".claude", "projects");
  const projects = slash(real(home) ?? home).toLowerCase();
  const inMemory = (p) => {
    const x = `${slash(p)}/`.toLowerCase();
    return /\/\.claude\/projects\/.*\/memory\//.test(x) || x.startsWith(`${projects}/`) && /\/memory\//.test(x.slice(projects.length));
  };
  const abs = isAbsolute(path) ? path : `${base || process.cwd()}/${path}`;
  const r = real(abs, inMemory);
  return r === null || inMemory(abs) || inMemory(r);
}

// js/shared/seatbydir.ts
import { readdirSync as readdirSync2, readFileSync as readFileSync9 } from "node:fs";
import { join as join11 } from "node:path";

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
      const r = JSON.parse(readFileSync9(join11(standingsDirOf(authDir), f), "utf8"));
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
var marked = (text3) => text3.trimStart().startsWith(FRAME_MARK);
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
  const core = evaluateLifecycleCore(req, { ...deps, authDir });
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

// js/shared/seam-entrance.ts
import { createHash, randomBytes } from "node:crypto";
import { linkSync, mkdirSync as mkdirSync2, readFileSync as readFileSync10, renameSync, unlinkSync as unlinkSync2, writeFileSync as writeFileSync4 } from "node:fs";
import { dirname as dirname5, join as join12, resolve as resolve6 } from "node:path";
var seamKey = (authDir) => createHash("sha256").update(resolve6(authDir)).digest("hex").slice(0, 16);
var seamRunDir = (authDir) => join12(resolve6(authDir), "run");
var SUN_PATH_MAX = 103;
function pipeNonce(authDir, create = true) {
  const run = seamRunDir(authDir);
  const file = join12(run, "pipe");
  if (!create) return readFileSync10(file, "utf8").trim();
  mkdirSync2(run, { recursive: true, mode: 448 });
  const tmp = `${file}.${process.pid}-${randomBytes(6).toString("hex")}`;
  try {
    writeFileSync4(tmp, randomBytes(16).toString("hex"), { mode: 384 });
    linkSync(tmp, file);
  } catch {
  } finally {
    try {
      unlinkSync2(tmp);
    } catch {
    }
  }
  for (let i = 0; i < 50; i++) {
    const word2 = readFileSync10(file, "utf8").trim();
    if (word2) return word2;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
  }
  throw new Error(`${file} stays empty — the pipe name is unknown`);
}
function seamSocketPath(authDir, create = true) {
  const key = seamKey(authDir);
  if (process.platform === "win32")
    return `\\\\.\\pipe\\${RUNTIME_PREFIX}-daemon-${key}-${pipeNonce(authDir, create)}`;
  const inRun = join12(seamRunDir(authDir), "daemon.sock");
  if (Buffer.byteLength(inRun) <= SUN_PATH_MAX) return inRun;
  return join12(shortSocketDir(), `daemon-${key}.sock`);
}

// js/shared/seam-hook-client.ts
import { connect } from "node:net";

// js/shared/seam.ts
var SEAM_PROTOCOL = 1;
var REPLAY_ID_PREFIX = `${ID_PREFIX}thin-replay-`;
var DAEMON_ENV = envName("BRIDGE_DAEMON");
var NO_DAEMON_ENV = envName("BRIDGE_NO_DAEMON");
var TOKEN_ENV = envName("BRIDGE_TOKEN");
var HARNESS_SESSION_ENV = envName("HARNESS_SESSION");

// js/shared/seam-hook-client.ts
function sendHook(socketPath, cwd, build, req, timeoutMs) {
  return new Promise((resolve7) => {
    let done = false;
    const finish = (v) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      so.destroy();
      resolve7(v);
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
import { readFileSync as readFileSync12 } from "node:fs";
import { join as join14 } from "node:path";

// js/cli/preparescripts.ts
import { readFileSync as readFileSync11, statSync as statSync2 } from "node:fs";
import { isAbsolute as isAbsolute2, join as join13 } from "node:path";
var SCRIPT = /\.(sh|bash|zsh|js|cjs|mjs|ts|py|rb|pl)$/;
var PROJECT = /\$\{?CLAUDE_PROJECT_DIR\}?/g;
var INTERPRETER = /(^|\/)(sh|bash|zsh|dash|node|bun|deno|tsx|python3?|ruby|perl)$/;
function scriptsOf(root, command) {
  const words3 = command.split(/\s+/).map((t) => t.replace(/["']/g, ""));
  const at2 = (t) => {
    const p = t.replace(PROJECT, root);
    return isAbsolute2(p) ? p : join13(root, p);
  };
  return words3.filter(
    (t, i) => SCRIPT.test(t) || t.includes("CLAUDE_PROJECT_DIR") || i > 0 && INTERPRETER.test(words3[i - 1] ?? "") && /^[\w.~]/.test(t) || t.includes("/") && isFile(at2(t))
  ).map(at2);
}
function isFile(path) {
  try {
    return statSync2(path).isFile();
  } catch {
    return false;
  }
}
function text2(path) {
  try {
    return isFile(path) ? readFileSync11(path, "utf8") : "";
  } catch {
    return "";
  }
}
function knownHook(root, command, known) {
  return known(command) || scriptsOf(root, command).some((p) => known(text2(p)));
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
var onAny = (...targets2) => (m) => targets2.some((t) => covers(m, t));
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
    known: (c) => c.includes("git(?: -C [^ ]+)* push"),
    on: onAny("Bash")
  },
  "hook.merge": {
    event: "PostToolUse",
    known: (c) => c.includes("gh pr merge"),
    on: onAny("Bash")
  }
};
var hooksOf = (s, event, on = () => true) => (s.hooks?.[event] ?? []).filter((e) => on(e.matcher)).flatMap((e) => e.hooks ?? []);
var cmd = (h) => h.command ?? "";
var knownOf = (root, s, kind, target) => {
  const k = KNOWN[kind];
  const on = target === void 0 ? k.on : onAny(target);
  return hooksOf(s, k.event, on).filter((h) => knownHook(root, cmd(h), k.known));
};
function read(path) {
  try {
    const s = JSON.parse(readFileSync12(path, "utf8"));
    return s && typeof s === "object" && !Array.isArray(s) ? s : {};
  } catch {
    return {};
  }
}
function standingRites(root, target) {
  const files = ["settings.json", "settings.local.json"].map((f) => read(join14(root, ".claude", f)));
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
import { readFileSync as readFileSync13 } from "node:fs";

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
var QUIET2 = new RegExp(`^(?:${LANGS.flatMap(head).join("|")})?(?:${LINE})+$`);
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
function quiet(text3) {
  const whole = unmarked(text3);
  const body = unmarked(withoutHintBlock(text3));
  const withoutCards = body.replace(CARDS, "");
  return withoutCards !== whole && !withoutCards || QUIET2.test(withoutCards) || COMPACT.test(withoutCards);
}

// js/cli/turnread.ts
var WATCH = /\bwatchdog(?:-exit)?\b/;
var EXITS = /\bwatchdog-exit\b/;
var NOTICE = /^\s*<task-notification>/;
var OWN = [...LANGS.map((l) => WATCHDOG[l].listening("").trim()), "[Monitor "];
var ownEvent = (event) => event.split("\n").map((l) => l.trim()).filter(Boolean).every((l) => OWN.some((p) => l.startsWith(p)) || /^\{.*"type":"hello"/.test(l) || quiet(l));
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
  if (event !== void 0) return !ownEvent(event) && !quiet(event);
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
  if (marked(text3)) return quiet(text3) ? "other" : "frame";
  return origin === void 0 ? "human" : "other";
}
var ended = (e) => {
  const r = e.message?.stop_reason;
  return e.type === "assistant" && typeof r === "string" && r !== "tool_use";
};
function lastTurn(path) {
  let entries;
  try {
    entries = readFileSync13(path, "utf8").split("\n").filter((l) => l.trim()).map((l) => {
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
    if (!process.stdin.isTTY) return JSON.parse(readFileSync14(0, "utf8")) ?? {};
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
  if (raw === "PreToolUse" || raw === "SessionStart" || raw === "PostToolUse" || raw === "Stop")
    return raw;
  const tool2 = String(input.tool_name ?? "");
  return tool2 === "AskUserQuestion" || /^(?:Write|Edit|MultiEdit|NotebookEdit)$/.test(tool2) ? "PreToolUse" : "SessionStart";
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
    const req = {
      harness: "claude-code",
      event,
      cwd: dir,
      source,
      ...lang2 ? { lang: lang2 } : {},
      ...typeof input.tool_name === "string" ? { tool_name: input.tool_name } : {},
      ...input.tool_input && typeof input.tool_input === "object" ? { tool_input: input.tool_input } : {},
      ...shellCalls ? { shell_calls: shellCalls } : {},
      ...typeof input.transcript_path === "string" ? { transcript_path: input.transcript_path } : {},
      ...input.stop_hook_active === true ? { stop_hook_active: true } : {},
      ...sessionId ? { session_id: sessionId, ancestors: ancestors() } : {}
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
