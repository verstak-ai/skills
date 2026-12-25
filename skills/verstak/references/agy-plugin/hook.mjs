// js/cli/agy-hook.ts
import { homedir as homedir5 } from "node:os";
import { join as join12 } from "node:path";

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
var SHARED_SERVER_ENV = envName("SHARED_SERVER");
var BRIDGE_NAME = `${PRODUCT}-bridge`;
var HOME_DIR = `.${BRIDGE_NAME}`;
var HOME_BRIDGE_FILE = `${BRIDGE_NAME}.mjs`;
var RUNTIME_PREFIX = PRODUCT;
var GLOBAL_PREFIX = `__${PRODUCT}`;
var BRIDGE_FILE = `${BRIDGE_NAME}.mjs`;
var PI_EXTENSION_FILE = `${PRODUCT}.js`;
var RUN_MARK_KEY = `${PRODUCT}_run`;
var PLUGIN_COPY_FILE = `${PRODUCT}.js`;
var APP_DIR = `${PRODUCT[0].toUpperCase()}${PRODUCT.slice(1)}`;
var BB_PLUGINS = [PRODUCT, `${PRODUCT}-wakeup`];
var DSH_PLUGIN = `@${PRODUCT}/dsh-plugin`;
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
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
var BUILD_TOOL_PREFIX = `${PRODUCT}_`;
var CONFIG_FILE = "config.json";
var configPath = () => join(process.env[envName("BRIDGE_AUTH_DIR")]?.trim() || join(homedir(), HOME_DIR), CONFIG_FILE);
var PREFIX_RE = /^[a-z][a-z0-9-]{0,30}_$/;
var KEYS = /* @__PURE__ */ new Set(["server", "tool_prefix"]);
var warn = (path, what) => {
  process.stderr.write(`${BRIDGE_NAME}: ${path}: ${what}
`);
};
function parseConfig(text2, say) {
  let raw;
  try {
    raw = JSON.parse(text2);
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
  let text2;
  try {
    text2 = readFileSync(path, "utf8");
  } catch {
    return {};
  }
  return parseConfig(text2, (what) => warn(path, what));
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
var COLLAB_KEY = `${PRODUCT}/collab`;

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
var AGY_COMPACT_BARE = {
  en: {
    bareNarrow: (secretary) => `Context compacted. Reload the verstak methods oracle, work${secretary ? ", collab" : ""} and call verstak_stand(realm=<your graph>, context_restored=true). Recover decisions through verstak_oracle${secretary ? " and verstak_collab" : ""}. Treat transcript.jsonl as a lead only.`,
    bare: () => `${COMPACTION.en.bare()} ${AGY_TAIL}`
  }
};

// js/shared/agy-cursor.ts
import { createHash as createHash2 } from "node:crypto";
import {
  closeSync,
  fstatSync,
  mkdirSync as mkdirSync2,
  openSync,
  readFileSync as readFileSync3,
  readSync,
  renameSync,
  writeFileSync as writeFileSync2
} from "node:fs";
import { join as join3 } from "node:path";

// js/shared/agy-transcript.ts
var STAND_TOOL = `${TOOL_PREFIX}stand`;
var STAND_LINE_RE = new RegExp(
  `^\\[${STAND_TOOL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\] `,
  "m"
);
var STANDING_REF_RE = /^standing_id:\s*([^\s]+)\s+holder_gen:\s*([0-9a-f]{16})\s*$/m;
var MAX_STANDING_REFS = 8;
var MAX_PENDING_STEPS = 16;
var zero = () => ({ input: 0, output: 0, cache_read: 0, cache_write: 0 });
var num = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0;
function emptyTranscriptState() {
  return {
    offset: 0,
    totals: zero(),
    by_model: {},
    last_model: "",
    last_context: null,
    standing_refs: [],
    pending_stand: [],
    pending_cmd: []
  };
}
function standCallOf(call) {
  if (!call || typeof call !== "object") return null;
  const c = call;
  const ok = c.name === STAND_TOOL || c.name === "call_mcp_tool" && c.args?.ToolName === STAND_TOOL;
  if (!ok) return null;
  return typeof c.id === "string" && c.id ? { id: c.id } : {};
}
function addTokens(dst, input, output, cr, cw) {
  dst.input += input;
  dst.output += output;
  dst.cache_read += cr;
  dst.cache_write += cw;
}
function recordStandingRef(state, id, gen) {
  const cleanId = id.trim();
  const cleanGen = gen.trim();
  if (!cleanId || !cleanGen) return;
  const rest = state.standing_refs.filter((r) => !(r.id === cleanId && r.gen === cleanGen));
  state.standing_refs = [{ id: cleanId, gen: cleanGen }, ...rest].slice(0, MAX_STANDING_REFS);
}
function commandCallOf(call) {
  if (!call || typeof call !== "object") return null;
  const c = call;
  if (c.name !== "run_command") return null;
  let raw = c.args?.CommandLine;
  if (typeof raw !== "string" || !raw.trim()) return null;
  if (raw.startsWith('"') && raw.endsWith('"')) {
    try {
      raw = String(JSON.parse(raw));
    } catch {
    }
  }
  return {
    command: String(raw),
    ...typeof c.id === "string" && c.id ? { id: c.id } : {}
  };
}
function applyTranscriptEntry(state, entry, completedCmds) {
  const type = entry.type;
  const stepIdx = typeof entry.step_index === "number" ? entry.step_index : -1;
  if (type === "PLANNER_RESPONSE" || type === "CHECKPOINT") {
    const hasIn = typeof entry.input_tokens === "number" && Number.isFinite(entry.input_tokens);
    const hasCr = typeof entry.cache_read_tokens === "number" && Number.isFinite(entry.cache_read_tokens);
    const input = num(entry.input_tokens);
    const output = num(entry.output_tokens);
    const cacheRead = num(entry.cache_read_tokens);
    const cacheWrite = num(entry.cache_write_tokens ?? entry.cache_creation_tokens);
    const model = typeof entry.model === "string" ? entry.model.trim() : "";
    if (input || output || cacheRead || cacheWrite) {
      addTokens(state.totals, input, output, cacheRead, cacheWrite);
      if (model)
        addTokens(state.by_model[model] ??= zero(), input, output, cacheRead, cacheWrite);
    }
    if (type === "CHECKPOINT") {
      state.checkpoints = (state.checkpoints ?? 0) + 1;
      state.compacted_pending = true;
    } else if (type === "PLANNER_RESPONSE") {
      state.compacted_pending = false;
      if (model) state.last_model = model;
      if (hasIn || hasCr) state.last_context = input + cacheRead;
      const calls = Array.isArray(entry.tool_calls) ? entry.tool_calls : [];
      if (stepIdx >= 0 && calls.length) {
        for (let k = 0; k < calls.length; k++) {
          const hit = standCallOf(calls[k]);
          if (hit) state.pending_stand.push({ step: stepIdx + 1 + k, ...hit });
          const cmd = commandCallOf(calls[k]);
          if (cmd) (state.pending_cmd ??= []).push({ step: stepIdx + 1 + k, ...cmd });
        }
        if (state.pending_stand.length > MAX_PENDING_STEPS) {
          state.pending_stand = state.pending_stand.slice(-MAX_PENDING_STEPS);
        }
        if (state.pending_cmd && state.pending_cmd.length > MAX_PENDING_STEPS) {
          state.pending_cmd = state.pending_cmd.slice(-MAX_PENDING_STEPS);
        }
      }
    }
    return;
  }
  if (stepIdx >= 0 && state.pending_cmd?.length) {
    const cmdHit = state.pending_cmd.find((p) => p.step === stepIdx);
    state.pending_cmd = state.pending_cmd.filter((p) => p.step > stepIdx);
    const cmdResId = typeof entry.tool_call_id === "string" ? entry.tool_call_id : void 0;
    if (cmdHit && (!cmdHit.id || !cmdResId || cmdHit.id === cmdResId) && type === "GENERIC" && entry.status === "DONE" && typeof entry.content === "string") {
      const exitMatch = /Command exited with code (-?\d+)/.exec(entry.content);
      const outIdx = entry.content.indexOf("Command output:\n");
      const output = outIdx >= 0 ? entry.content.slice(outIdx + "Command output:\n".length) : entry.content;
      const sink = completedCmds ?? (state.queued_cmds ??= []);
      sink.push({
        command: cmdHit.command,
        output,
        exit: exitMatch ? Number(exitMatch[1]) : entry.error ? 1 : 0
      });
      if (!completedCmds && sink.length > MAX_PENDING_STEPS) {
        state.queued_cmds = sink.slice(-MAX_PENDING_STEPS);
      }
    }
  }
  if (stepIdx < 0 || !state.pending_stand.length) return;
  const matched = state.pending_stand.find((p) => p.step === stepIdx);
  state.pending_stand = state.pending_stand.filter((p) => p.step > stepIdx);
  if (!matched || type !== "GENERIC" || entry.status !== "DONE" || entry.error) return;
  const resultId = typeof entry.tool_call_id === "string" ? entry.tool_call_id : void 0;
  if (matched.id && resultId && matched.id !== resultId) return;
  if (typeof entry.content !== "string" || !STAND_LINE_RE.test(entry.content)) return;
  const m = STANDING_REF_RE.exec(entry.content);
  if (m?.[1] && m[2]) recordStandingRef(state, m[1], m[2]);
}
function usageParamsOf(state, fallbackModel) {
  const s = state.totals;
  const spent = s.input + s.output + s.cache_write;
  const hasAnyTokens = spent > 0 || s.cache_read > 0;
  const fb = fallbackModel?.trim() ?? "";
  const model = state.last_model || (fb && fb !== "auto" ? fb : "");
  if (!hasAnyTokens && state.last_context === null && !model) return null;
  const out = {};
  if (hasAnyTokens) {
    out.tokens = spent;
    out.input = s.input;
    out.output = s.output;
    out.cache_read = s.cache_read;
    out.cache_write = s.cache_write;
  }
  if (model) out.model = model;
  if (state.last_context !== null) out.context = state.last_context;
  if (Object.keys(state.by_model).length) out.by_model = state.by_model;
  return out;
}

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
  const file = join2(run, "pipe");
  if (!create) return readFileSync2(file, "utf8").trim();
  mkdirSync(run, { recursive: true, mode: 448 });
  const tmp = `${file}.${process.pid}-${randomBytes(6).toString("hex")}`;
  try {
    writeFileSync(tmp, randomBytes(16).toString("hex"), { mode: 384 });
    linkSync(tmp, file);
  } catch {
  } finally {
    try {
      unlinkSync(tmp);
    } catch {
    }
  }
  for (let i = 0; i < 50; i++) {
    const word = readFileSync2(file, "utf8").trim();
    if (word) return word;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
  }
  throw new Error(`${file} stays empty — the pipe name is unknown`);
}
function seamSocketPath(authDir, create = true) {
  const key = seamKey(authDir);
  if (process.platform === "win32")
    return `\\\\.\\pipe\\${RUNTIME_PREFIX}-daemon-${key}-${pipeNonce(authDir, create)}`;
  const inRun = join2(seamRunDir(authDir), "daemon.sock");
  if (Buffer.byteLength(inRun) <= SUN_PATH_MAX) return inRun;
  return join2(shortSocketDir(), `daemon-${key}.sock`);
}

// js/shared/agy-cursor.ts
function agyCursorDir(authDir) {
  return join3(seamRunDir(authDir), "agy-cursors");
}
function agyCursorPath(authDir, conversationId) {
  const hash = createHash2("sha256").update(conversationId).digest("hex").slice(0, 16);
  return join3(agyCursorDir(authDir), `${hash}.json`);
}
function readAgyCursor(file) {
  try {
    return JSON.parse(readFileSync3(file, "utf8"));
  } catch {
    return null;
  }
}
function writeAgyCursor(file, dir, state) {
  try {
    mkdirSync2(dir, { recursive: true, mode: 448 });
    const tmp = `${file}.tmp-${process.pid}`;
    writeFileSync2(tmp, JSON.stringify(state), { mode: 384 });
    renameSync(tmp, file);
  } catch {
  }
}
function advanceTranscript(path, prev, completedCmds) {
  let state = prev ? structuredClone(prev) : emptyTranscriptState();
  if (completedCmds && state.queued_cmds?.length) {
    completedCmds.push(...state.queued_cmds);
    state.queued_cmds = [];
  }
  let fd;
  try {
    fd = openSync(path, "r");
  } catch {
    return state;
  }
  try {
    const size = fstatSync(fd).size;
    if (size < state.offset) state = emptyTranscriptState();
    if (size <= state.offset) return state;
    const len = size - state.offset;
    const buf = Buffer.allocUnsafe(len);
    let got = 0;
    while (got < len) {
      const n = readSync(fd, buf, got, len - got, state.offset + got);
      if (n <= 0) break;
      got += n;
    }
    const slice = buf.subarray(0, got);
    const lastNl = slice.lastIndexOf(10);
    if (lastNl < 0) return state;
    const text2 = slice.subarray(0, lastNl).toString("utf8");
    state.offset += lastNl + 1;
    for (const raw of text2.split("\n")) {
      const line = raw.trim();
      if (!line) continue;
      try {
        const parsed = JSON.parse(line);
        if (parsed && typeof parsed === "object")
          applyTranscriptEntry(state, parsed, completedCmds);
      } catch {
      }
    }
    return state;
  } finally {
    try {
      closeSync(fd);
    } catch {
    }
  }
}

// js/shared/flow-mode.ts
import { existsSync, mkdirSync as mkdirSync3, readFileSync as readFileSync4, renameSync as renameSync2, writeFileSync as writeFileSync3 } from "node:fs";
import { homedir as homedir2 } from "node:os";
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

// js/shared/flow-mode.ts
var SERVER_FLOW_MODE_FILE = "server-flow-mode.json";
var defaultAuthDir = () => envOf(envName("BRIDGE_AUTH_DIR"))?.trim() || join4(homedir2(), HOME_DIR);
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
    const text2 = readFileSync4(join4(authDir, "server"), "utf8").trim();
    return text2 || null;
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
function readServerFlowMode(authDir = defaultAuthDir(), expectedServerUrl) {
  const file = join4(authDir, SERVER_FLOW_MODE_FILE);
  if (!existsSync(file)) return void 0;
  try {
    const parsed = JSON.parse(readFileSync4(file, "utf8"));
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
import { join as join9 } from "node:path";

// js/shared/binding-read.ts
import { existsSync as existsSync3, readFileSync as readFileSync7 } from "node:fs";
import { homedir as homedir4 } from "node:os";
import { dirname as dirname2, join as join8, relative, resolve as resolve5, sep } from "node:path";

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
function fences(text2) {
  const lines = text2.replace(/^\uFEFF/, "").split(/\r?\n/);
  if (lines[0]?.trim() !== "---") return null;
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  return end < 0 ? null : { lines, end };
}
function frontMatter(text2) {
  const f = fences(text2);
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
function coverBlocks(text2) {
  const blocks = /* @__PURE__ */ new Map();
  const f = fences(text2);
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
var coverBlock = (text2, root) => coverBlocks(text2).get(root) ?? null;
var stamped = (block) => /^\d+$/.test(block.get("contract") ?? "") && !!block.get("stamp");
var foreignBlock = (text2, root) => [...coverBlocks(text2)].some(([k, b]) => k !== root && b.has("contract"));
var RITUALS = ["start", "push", "merge", "guard", "turn"];
function ritualsOf(block) {
  const field = block?.get("rituals");
  if (field === void 0) return { on: new Set(RITUALS), unknown: [] };
  const names = field.split(/\s+/).filter(Boolean);
  const known = (n) => RITUALS.includes(n);
  return { on: new Set(names.filter(known)), unknown: names.filter((n) => !known(n)) };
}

// js/shared/folderreg.ts
import { existsSync as existsSync2, mkdirSync as mkdirSync4, readFileSync as readFileSync6, realpathSync, writeFileSync as writeFileSync4 } from "node:fs";
import { dirname, join as join7, resolve as resolve4 } from "node:path";

// js/shared/standings.ts
import { homedir as homedir3 } from "node:os";
import { join as join6, resolve as resolve3 } from "node:path";

// js/shared/lang.ts
import { readFileSync as readFileSync5 } from "node:fs";
import { join as join5 } from "node:path";
var isLang = (v) => LANGS.includes(v ?? "");
function forcedLang() {
  const v = envOf(envName("BRIDGE_LANG"))?.trim().toLowerCase();
  return isLang(v) ? v : null;
}
function resolve2() {
  const forced = forcedLang();
  if (forced) return forced;
  const fromEnv = envOf(envName("BRIDGE_URL"))?.trim();
  if (fromEnv) return langOfServer(fromEnv);
  try {
    const text2 = readFileSync5(join5(authDirFromEnv(), "server"), "utf8").trim();
    if (text2) return langOfServer(text2);
  } catch {
  }
  return DEFAULT_LANG;
}
var S = scoped(() => ({ current: null }));
var lang = () => S.current ??= resolve2();
var wordsIn = (dict, l) => dict[l ?? lang()];

// js/shared/standings.ts
var defaultAuthDir2 = () => join6(homedir3(), HOME_DIR);
var authDirFromEnv = () => envOf(envName("BRIDGE_AUTH_DIR"))?.trim() || defaultAuthDir2();
var HOLD_RECORD_MAX_AGE_MS = 6 * 60 * 60 * 1e3;

// js/shared/folderreg.ts
function canonFolder(dir) {
  try {
    return realpathSync(dir);
  } catch {
    return resolve4(dir);
  }
}
function registryPath(authDir = authDirFromEnv(), file = COVER.registryFile) {
  return join7(authDir, file);
}
function loadStore(authDir = authDirFromEnv(), file = COVER.registryFile) {
  const path = registryPath(authDir, file);
  if (!existsSync2(path)) return {};
  try {
    const parsed = JSON.parse(readFileSync6(path, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
function readRegistryBinding(dir, authDir = authDirFromEnv(), file = COVER.registryFile) {
  const key = canonFolder(dir);
  const hit = loadStore(authDir, file).bindings?.[key];
  return hit && typeof hit === "object" ? { ...hit } : null;
}
function isOnboardMuted(dir, authDir = authDirFromEnv(), file = COVER.registryFile) {
  const store = loadStore(authDir, file);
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

// js/shared/binding-read.ts
var PAIR_RE = /^\s*('(?:[^']|'')*'|"(?:[^"\\]|\\.)*"|[^\s'"#][^:]*?)\s*:(?:\s+(.*))?$/;
var stripComment = (v) => unquote(
  /^['"]/.test(v.trim()) ? v.trim().replace(/^('(?:[^']|'')*'|"(?:[^"\\]|\\.)*")\s+#.*$/, "$1") : v.replace(/\s+#.*$/, "")
);
function parseBindingYaml(text2, rootKey = COVER.root) {
  const block = coverBlock(`---
${text2.replace(/^---\r?\n|\r?\n---\s*$/g, "")}
---`, rootKey);
  if (block && block.size > 0) return block;
  const map = /* @__PURE__ */ new Map();
  for (const line of text2.replace(/^\uFEFF/, "").split(/\r?\n/)) {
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
  const file = join8(dir, cover.bindingFile);
  if (existsSync3(file)) {
    try {
      const raw = parseBindingYaml(readFileSync7(file, "utf8"), cover.root);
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
  const home = resolve5(homedir4());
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

// js/shared/hook-client-caps.ts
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
  const parts = c.split(",").map((p) => p.trim()).filter(Boolean);
  return parts.length && parts.every((p) => GROUPS.has(p)) ? [...new Set(parts)].join(",") : void 0;
}
function isCommandBinding(b) {
  if (b?.source !== "file") return false;
  try {
    const y = readFileSync8(join9(b.dir, COVER.bindingFile), "utf8");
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

// js/delivery/questions.ts
var QUESTION_SCOPE = "repo";

// js/delivery/words/onboardstart.ts
var ONBOARD_START = {
  en: {
    start: () => ""
  }
};

// js/delivery/words/question-guard.ts
var QUESTION_GUARD = {
  en: {
    guard: () => "Use a case ask card, not the blocking question tool."
  }
};

// js/shared/reposigns-read.ts
import { readFileSync as readFileSync9, statSync } from "node:fs";
import { dirname as dirname3, join as join10, resolve as resolve6 } from "node:path";

// js/shared/cover-stamp.ts
var formsIn = (pairs, cover) => Object.entries(cover.forms).filter(([, f]) => pairs.has(f.graph) || pairs.has(f.role));
function stampOf(text2, cover = COVER) {
  const block = coverBlock(text2, cover.root);
  if (block && stamped(block) || Object.values(cover.forms).some((f) => f.stamp.test(text2)))
    return "own";
  if (block) return null;
  return foreignBlock(text2, cover.root) || cover.stampShape.test(text2) ? "foreign" : null;
}
function hasCover(text2, cover = COVER) {
  if (coverBlock(text2, cover.root)) return true;
  const pairs = frontMatter(text2);
  return !!pairs && formsIn(pairs, cover).length > 0;
}

// js/shared/reposigns-read.ts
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
    return readFileSync9(path, "utf8");
  } catch {
    return null;
  }
};
function repoRoot(dir) {
  let at = resolve6(dir);
  for (; ; ) {
    if (exists(join10(at, ".git"))) return at;
    const up = dirname3(at);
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
      "claude-code": startHook(text(join10(base, keys.settings)), keys.startMark),
      opencode: exists(join10(base, keys.rituals))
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
  const agents = text(join10(root, cover.file));
  const stamped2 = agents === null ? null : stampOf(agents, cover);
  const signs = {
    cover: agents !== null && stamped2 !== "foreign" && hasCover(agents, cover),
    stamp: stamped2 === "own",
    hooks: {
      "claude-code": startHook(text(join10(root, keys.settings)), keys.startMark),
      opencode: exists(join10(root, keys.rituals))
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

// js/shared/ritualcover-read.ts
import { readdirSync, readFileSync as readFileSync10 } from "node:fs";
import { join as join11 } from "node:path";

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

// js/delivery/words/ritualstart.ts
var RITUAL_START = {
  en: {
    start: ({ graph, holon, role: role2 }) => `Load the verstak skill (/verstak) and run its Start section before anything else. Binding (.verstak.yaml): graph ${graph}${holon ? `, holon #${holon}` : ""}${role2 ? `, role #${role2}` : ""}.`,
    guard: (graph, section = "Persistence") => `BLOCKED: local agent memory is forbidden entirely, not by category (AGENTS.md${section ? `, ${section}` : ""}). Route the fact: code facts and commands → AGENTS.md; this repo's rules, project state, servers and dated duties → the project graph ${graph}; a user-scoped fact no project owns → personal mind through the minding method of the verstak skill. This dir stays frozen: nothing is written here.`
  }
};

// js/shared/ritualcover-read.ts
function headings(text2) {
  const lines = text2.split("\n");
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
function bodyLang(text2) {
  const heads = headings(text2).map((h) => h.toLowerCase());
  return LANGS.find((l) => heads.some((h) => h.startsWith(RITES[l].lifecycle().toLowerCase())));
}
function sectionsOf(text2) {
  const heads = headings(text2);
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
        md = readFileSync10(join11(bound.dir, cover.file), "utf8");
      } catch {
        if (gitTop && gitTop !== bound.dir) {
          try {
            md = readFileSync10(join11(gitTop, cover.file), "utf8");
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
  let text2;
  try {
    text2 = readFileSync10(join11(root, cover.file), "utf8");
  } catch {
    return null;
  }
  if (stampOf(text2, cover) === "foreign") return null;
  const block = coverBlock(text2, cover.root);
  const graph = block?.get("graph");
  if (!block || !graph) return null;
  const holon = block.get("holon") || void 0;
  const role2 = block.get("agent_role") || void 0;
  const lang2 = bodyLang(text2);
  const { on } = ritualsOf(block);
  const sections = sectionsOf(text2);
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
function toTrunk(runs, output, cwd, quiet2 = false) {
  const printed = [...output.matchAll(REF_LINE)].map((m) => m[2] ?? "");
  if (printed.length) return printed.some((r) => TRUNK.test(r));
  const branch = () => cwd ? git(cwd, "symbolic-ref", "--short", "-q", "HEAD") : "";
  if (quiet2) return namesTrunk(runs) ? true : isTrunk(branch()) ? null : false;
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
function* read(text2) {
  let end = 0;
  for (const m of text2.matchAll(WORD)) {
    if (!BLANK.test(text2.slice(end, m.index))) return;
    end = m.index + m[0].length;
    yield { word: m[0], at: m.index, end };
  }
}
function program(text2) {
  for (const { word, at } of read(text2))
    if (word !== "env" && !ASSIGNED.test(word)) return text2.slice(at);
  return "";
}
function gitCommand(text2) {
  const command = program(text2);
  let [first, value] = [true, false];
  for (const { word, end } of read(command)) {
    if (first) {
      if (word !== "git") return null;
      first = false;
    } else if (value) value = false;
    else if (VALUED.has(word)) value = true;
    else if (ANSWERS.test(word)) return null;
    else if (!word.startsWith("-")) return { sub: word, args: command.slice(end) };
  }
  return null;
}
function gitArgs(text2, sub) {
  const g = gitCommand(text2);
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
var pushArgs = (text2) => gitArgs(text2, "push");
var forgeMerge = (forge) => (text2) => new RegExp(String.raw`^${forge} pr merge(?=[ \t]|$)([^]*)`).exec(text2)?.[1] ?? null;
function onTrunk(text2) {
  const g = gitCommand(text2);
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
  return segments(c.command).flatMap(({ text: text2 }) => pushArgs(text2) ?? []);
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
  const head = git(cwd, "rev-parse", "HEAD");
  const trunk = isTrunk(git(cwd, "rev-parse", "--abbrev-ref", "HEAD"));
  return head !== "" && head === git(cwd, "rev-parse", "@{push}") && (!trunk || namesTrunk(pushRuns(c)));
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

// js/shared/seam-hook-client.ts
import { connect } from "node:net";

// js/shared/seam-protocol.ts
var SEAM_PROTOCOL = 1;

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

// js/delivery/version.ts
var VERSION = "4.20.0";

// js/cli/agy-hook.ts
var SOCKET_TIMEOUT_MS = Number(process.env[envName("AGY_HOOK_TIMEOUT_MS")]) || 300;
var HOOK_BUILD = `v${VERSION}+agy-hook`;
var ORCHESTRA_WORKTREE_RE = /(?:^|[/\\])\.worktrees[/\\]orchestra-[^/\\]+(?:[/\\]|$)/i;
var SUBAGENT_TRANSCRIPT_RE = /(?:^|[/\\])(?:subagents[/\\]|agent-[^/\\]+$)/i;
var passThrough = (event) => event === "Stop" ? { decision: "stop" } : event === "PreToolUse" ? { decision: "allow" } : event === "SessionStart" ? { injectSteps: [] } : { injectSteps: [], terminationBehavior: "" };
var resolveEvent = (arg, input) => {
  const raw = arg || input.hookEventName || "";
  return raw === "SessionStart" || raw === "PreToolUse" || raw === "PreInvocation" || raw === "PostInvocation" || raw === "Stop" ? raw : "PostInvocation";
};
function resolveHookCwd(input) {
  if (typeof input.cwd === "string" && input.cwd.trim()) return input.cwd.trim();
  const clean = (input.workspacePaths ?? []).filter(
    (p) => typeof p === "string" && !!p.trim()
  );
  const primary = clean.find((p) => !p.includes("/.bb/thread-storage/")) ?? clean[0];
  return primary ? primary.trim() : process.cwd();
}
async function readStdin() {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(String(c)));
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}
async function main() {
  const input = await readStdin();
  const event = resolveEvent(process.argv[2], input);
  const fallback = passThrough(event);
  const out = (v) => process.stdout.write(JSON.stringify(v));
  try {
    const conv = typeof input.conversationId === "string" ? input.conversationId.trim() : "";
    const authDir = process.env[envName("BRIDGE_AUTH_DIR")] || join12(homedir5(), HOME_DIR);
    const cwd = resolveHookCwd(input);
    const hasExplicitTarget = Boolean(
      typeof input.cwd === "string" && input.cwd.trim() || Array.isArray(input.workspacePaths) && input.workspacePaths.length > 0
    );
    if (!conv && event !== "PreToolUse" && event !== "SessionStart") return void out(fallback);
    let standingRefs;
    let usage;
    let justCompacted = false;
    let cursorFile = "";
    let nextState = null;
    const completedCmds = [];
    if (conv) {
      cursorFile = agyCursorPath(authDir, conv);
      const prev = readAgyCursor(cursorFile);
      standingRefs = prev?.standing_refs?.length ? prev.standing_refs : void 0;
      if ((event === "PreInvocation" || event === "PostInvocation" || event === "Stop") && input.transcriptPath) {
        const next = advanceTranscript(
          input.transcriptPath,
          prev,
          event === "PostInvocation" ? completedCmds : void 0
        );
        nextState = next;
        standingRefs = next.standing_refs.length ? next.standing_refs : void 0;
        if (event === "PreInvocation") {
          justCompacted = Boolean(
            next.compacted_pending && next.checkpoints && next.notified_checkpoint !== next.checkpoints
          );
          if (!justCompacted && (!prev || next.offset !== prev.offset)) {
            writeAgyCursor(cursorFile, agyCursorDir(authDir), next);
          }
        } else {
          if (!prev || next.offset !== prev.offset || (prev.queued_cmds?.length ?? 0) !== (next.queued_cmds?.length ?? 0)) {
            writeAgyCursor(cursorFile, agyCursorDir(authDir), next);
          }
          usage = usageParamsOf(next, input.modelName) ?? void 0;
        }
      }
    }
    const lang2 = process.env[envName("BRIDGE_LANG")];
    const capabilities = envHookCapabilities(cwd, authDir);
    const delegated = Boolean(
      process.env[envName("SPAWNED_FOR")]?.trim() || ORCHESTRA_WORKTREE_RE.test(cwd) || input.transcriptPath && SUBAGENT_TRANSCRIPT_RE.test(input.transcriptPath)
    );
    const req = {
      harness: "antigravity",
      event,
      conversation_id: conv,
      cwd,
      stages: true,
      ...lang2 ? { lang: lang2 } : {},
      ...typeof input.toolCall?.name === "string" ? { tool_name: input.toolCall.name } : {},
      ...input.toolCall?.args && typeof input.toolCall.args === "object" ? { tool_input: input.toolCall.args } : {},
      ...completedCmds.length ? { shell_calls: completedCmds } : {},
      ...standingRefs ? { standing_refs: standingRefs } : {},
      ...usage ? { usage } : {},
      ...justCompacted ? { context_restored: true } : {},
      ...event === "Stop" && input.terminationReason ? { termination_reason: input.terminationReason } : {},
      ...capabilities ? { capabilities } : {},
      ...delegated ? { delegated: true } : {}
    };
    const daemonReply = await sendHook(
      seamSocketPath(authDir),
      cwd,
      HOOK_BUILD,
      req,
      SOCKET_TIMEOUT_MS
    );
    const canEvalOffline = hasExplicitTarget && (event === "SessionStart" || event === "PreToolUse" || event === "PostInvocation" && completedCmds.length > 0);
    const reply = daemonReply?.evaluated ? daemonReply : canEvalOffline ? {
      ...daemonReply,
      ...evaluateLifecycleCore(req, { authDir }) ?? {}
    } : daemonReply;
    if (event === "PreToolUse") {
      return void out(
        reply?.decision === "deny" ? { decision: "deny", ...reply.reason ? { reason: reply.reason } : {} } : { decision: "allow" }
      );
    }
    const sysSteps = (msgs) => (msgs ?? []).map((m) => ({ systemMessage: { systemMessage: m } }));
    if (event === "SessionStart") return void out({ injectSteps: sysSteps(reply?.messages) });
    if (event === "PreInvocation" && reply?.stop?.text) {
      return void out({
        injectSteps: [{ errorMessage: { userMessage: reply.stop.text } }],
        terminationBehavior: "terminate"
      });
    }
    if (event === "PreInvocation" && justCompacted && nextState) {
      nextState.notified_checkpoint = nextState.checkpoints;
      writeAgyCursor(cursorFile, agyCursorDir(authDir), nextState);
      const cover = hasExplicitTarget ? readRitualCover(cwd, COVER, authDir) : null;
      let msgs = reply?.messages ?? [];
      if (!msgs.length && cover) {
        const rawCaps = capabilities ?? (readServerFlowMode(authDir) === "mediated" ? "oracle,collab" : "");
        const capSet = rawCaps && rawCaps !== "raw" ? new Set(
          rawCaps.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
        ) : null;
        const narrow = Boolean(capSet?.has("oracle") && !capSet.has("graph"));
        const hasSec = Boolean(capSet?.has("collab") || capSet?.has("secretary"));
        const w = wordsIn(AGY_COMPACT_BARE, cover.lang);
        msgs = [narrow ? w.bareNarrow(hasSec) : w.bare()];
      }
      if (msgs.length) return void out({ injectSteps: sysSteps(msgs), terminationBehavior: "" });
      return void out(fallback);
    }
    if (event === "PostInvocation" && reply?.messages?.length) {
      return void out({ injectSteps: sysSteps(reply.messages), terminationBehavior: "" });
    }
    out(fallback);
  } catch {
    out(fallback);
  }
}
void main();
