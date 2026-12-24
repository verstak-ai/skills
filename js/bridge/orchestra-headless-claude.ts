// Claude Code without a window (graph @nks/nks-dev, nodes #12904, #12900 — Claude Code 2.1.339):
// `claude -p --output-format stream-json --verbose` in the run's tree, the session id ours
// (--session-id), our bridge its only MCP server (--mcp-config under --strict-mcp-config). Never
// --bare (drops the plugin's hooks) nor --safe-mode (drops --mcp-config). The first event is
// system/init with the session id; the turn ends with `result`, is_error false for a clean one
// (an API error is is_error true and exit 1). The continuation is `--resume <id>`.
import { PLUGIN_NAME } from "../delivery/index.ts";
import { modelFlag } from "./orchestra-defaults.ts";
import { ownBridge } from "./orchestra-headless-bridge.ts";
import type { HeadlessKind, TurnRead } from "./orchestra-headless-types.ts";

/** --permission-mode's choices as Claude Code 2.1.339 names them. */
const MODES = ["acceptEdits", "auto", "bypassPermissions", "manual", "dontAsk", "plan"];
const DEFAULT_MODE = "acceptEdits";

/** Our bridge as the run's MCP server: the daemon's own runtime and file, and its whole env. */
const mcpConfig = (node: string, bridge: string, env: Record<string, string>): string =>
  JSON.stringify({ mcpServers: { [PLUGIN_NAME]: { command: node, args: [bridge], env } } });

export const CLAUDE: HeadlessKind = {
  keys: ["permission_mode"],
  extras(offer) {
    const v = offer.permission_mode;
    if (v === undefined) return { permission_mode: null };
    return typeof v === "string" && MODES.includes(v.trim()) ? { permission_mode: v.trim() } : null;
  },
  model: (m) => m !== "" && !/\s/.test(m),
  ready() {
    const own = ownBridge();
    return own ? { found: own } : { code: "claude_bridge_missing" };
  },
  // -n/--name is the session's display name: the launch's mark rides there (Claude Code 2.1.339
  // takes it with --resume too).
  markFlag: "--name",
  mark: (value) => value,
  presetSession: true,
  argv: ({ spec, found, model, brief, session, resume, mark, bridge }) => [
    "-p",
    "--output-format",
    "stream-json",
    "--verbose",
    ...(resume ? ["--resume", String(session)] : ["--session-id", String(session)]),
    "--name",
    mark,
    ...modelFlag(model),
    "--permission-mode",
    spec.permission_mode ?? DEFAULT_MODE,
    "--mcp-config",
    mcpConfig(found.node, found.bridge, bridge),
    "--strict-mcp-config",
    brief,
  ],
  turn(events) {
    const out: TurnRead = {};
    for (const e of events) {
      const id = typeof e.session_id === "string" ? e.session_id.slice(0, 128) : "";
      if (e.type === "system" && e.subtype === "init" && id && !out.session) out.session = id;
      if (e.type === "result")
        out.final =
          e.is_error === false
            ? "completed"
            : typeof e.subtype === "string" && e.subtype !== "success"
              ? e.subtype.slice(0, 64)
              : "error";
    }
    return out;
  },
};
