// The product name and everything derived from it: two deliveries on one machine do
// not collide while every name here comes from its own PRODUCT — home and grant,
// environment variables, sockets and pipes, files, clients.
import { DEFAULT_LANG, type Lang } from "./lang.ts";

/** The product name, lower case, as in the home, file and client names. */
export const PRODUCT = "verstak";
/** The product name in variable names. */
export const OPENCLAW_SESSION_KEY = `agent:main:${PRODUCT}`;
const UPPER = PRODUCT.toUpperCase();

/** Prefix of the delivery's environment variables; the daemon takes a session's env by it. */
export const ENV_PREFIX = `${UPPER}_`;
/** A delivery environment variable: `envName("BRIDGE_URL")` is `VERSTAK_BRIDGE_URL`. */
export const envName = (suffix: string): string => `${ENV_PREFIX}${suffix}`;
/**
 * The OpenCode plugin sets "1" in the environment of each of its bridges when its process is the
 * machine's shared server (`opencode serve --service`, graph @nks/nks-dev, node #14886): a BB thread
 * in that environment is then not this session's. By its prefix it is a session key; a daemon the
 * bridge raises does not inherit it (shared/seam.ts).
 */
export const SHARED_SERVER_ENV = envName("SHARED_SERVER");

/** The bridge's name: MCP client, user-agent, home directory. */
export const BRIDGE_NAME = `${PRODUCT}-bridge`;
/** Home directory under the user's home: grant, sockets, the bridge's home copy. */
export const HOME_DIR = `.${BRIDGE_NAME}`;
/** The home copy's file name — a contract with harness configs. */
export const HOME_BRIDGE_FILE = `${BRIDGE_NAME}.mjs`;
/** Short private socket directory in /tmp and Windows pipes: `<prefix>-…`. */
export const RUNTIME_PREFIX = PRODUCT;
/** Key of the process registries on globalThis (two plugins in one OpenCode process). */
export const GLOBAL_PREFIX = `__${PRODUCT}`;

/**
 * The skill carrying the bridge and the bridge file in its `scripts/`: the set root is
 * recognised by them — `verstak/SKILL.md` beside `verstak/scripts/verstak-bridge.mjs`,
 * the one skill of the set.
 */
export const BRIDGE_SKILL = PRODUCT;
export const BRIDGE_FILE = `${BRIDGE_NAME}.mjs`;
/**
 * The delivery's dsh profile patch inside the bridge-carrying skill of a flat install: the orchestrator raises dsh with it
 * when a launcher description names no `patch` (graph @nks/nks-dev, node #10777).
 */
export const DSH_PROFILE: string | null = "references/dsh-profile.yml";
/** The OpenCode plugin in the delivery (beside the bridge) and its copy's name in OpenCode's `plugins/`. */
/**
 * The delivery's pi extension in `extensions/` of its root — the set's pi git package and a working
 * copy: the orchestrator raises pi without a window by it (`-e`) when the description names no
 * `extension` (graph @nks/nks-dev, node #12904).
 */
export const PI_EXTENSION_FILE = `${PRODUCT}.js`;
/**
 * The Codex config key carrying the orchestrator's launch mark (`-c <key>="<mark>"`, #12904):
 * Codex takes an unknown key silently (observed on 0.153.4), and the whole token in argv proves its
 * own process after a daemon change.
 */
export const RUN_MARK_KEY = `${PRODUCT}_run`;
export const PLUGIN_FILE = "opencode-plugin.js";
export const PLUGIN_COPY_FILE = `${PRODUCT}.js`;
/**
 * Stamp mask of the set from its root: `*` is a skill directory, then a file path inside
 * the skill or `**` for all its files. Every file of the skill is measured, so an edit
 * under methods/, references/ or templates/ moves the stamp too.
 */
export const SKILL_STAMP_MASK = "*/**";
/** The delivery's skill set: the releases repository, from whose tag the bridge lays the flat set. */
export const SKILL_SET = "verstak-ai/skills";
/** The list of the set's files with their git hashes at the release's root; the release build writes it (#14570). */
export const SKILL_MANIFEST_FILE = "skills-manifest.json";
/** The record of the skills the bridge laid — a file in the bridge's home (#14570). */
export const SKILL_LEDGER_FILE = "skills.json";
/** The record of the rest of what was laid — the bridge, the command, the plugin, the roles, the PATH edits (#14570). */
export const INSTALL_LEDGER_FILE = "install.json";

/** The command in PATH — for the human; agents, hooks and MCP entries do not get it (#14570). */
export const COMMAND = PRODUCT;
/** The Windows application directory under `%LOCALAPPDATA%\Programs`: `Verstak`. */
export const APP_DIR = `${PRODUCT[0].toUpperCase()}${PRODUCT.slice(1)}`;

/** Claude Code and Codex plugin: `<name>@<marketplace>`; the MCP entry key is the product name too. */
export const PLUGIN_NAME = PRODUCT;
/**
 * This delivery's BB plugins: the present name and the one before 4.17.1. BB takes them for two
 * plugins, and together they wake a thread twice.
 */
export const BB_PLUGINS: readonly string[] = [PRODUCT, `${PRODUCT}-wakeup`];
/** The package of the delivery's dsh plugin, as a profile names it. */
export const DSH_PLUGIN = `@${PRODUCT}/dsh-plugin`;
/** A subagent's satellite bridge entry: `<prefix>-<role>`. */
export const SUB_ENTRY_PREFIX = `${PRODUCT}-sub`;
/**
 * An MCP entry leading to this delivery, by name or command (doctor). The old http entry
 * pointed at the lab instance; a bare `nks` is not taken, so a neighbouring delivery's
 * doctor and ours never both claim the same entry.
 */
export const CONNECTOR_PATTERN = /verstak|nks\.lab\.mirari/i;

/** MCP client names the delivery's parts introduce themselves by. */
export const CLIENTS = {
  opencode: `opencode-${PRODUCT}`,
  pi: `pi-${PRODUCT}`,
  doctor: `${PRODUCT}-doctor`,
  watchdog: `${PRODUCT}-watchdog`,
  dsh: `dsh-${PRODUCT}`,
} as const;

/**
 * Server addresses. One production address; the core names it as its English one.
 * The endpoint is the root path. The default the bridge goes to is DEFAULT_SERVER_URL
 * (config.ts): this build address unless the machine's config.json names another.
 */
export const SERVER_URLS: Readonly<Record<Lang, string>> = {
  en: "https://mcp.verstak.ai/",
};
export const BUILD_SERVER_URL = SERVER_URLS[DEFAULT_LANG];

/**
 * The `node -e` code of the one satellite-bridge entry form: home path from homedir,
 * the path into argv[1], import of the bridge. The copies in role files and the
 * delegation reference are held equal to this one.
 */
export const SATELLITE_CODE =
  "const p=require('path').join(require('os').homedir(),'.verstak-bridge','verstak-bridge.mjs');process.argv.splice(1,0,p);import(require('url').pathToFileURL(p).href)";
/** The hooks section heading in the delivery's bootstrap skill, per language of the words. */
export const HOOKS_SECTION: Readonly<Record<Lang, string>> = { en: "Step 4 — Hooks" };
