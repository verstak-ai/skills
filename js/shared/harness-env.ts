// What the harness says of its own run (bridge/bbrun.ts): read by the session, never handed
// to a daemon the session raises — the daemon outlives that run. BB_CLI, BB_SERVER_URL and
// BB_HOST_DAEMON_PORT let a bb thread's bridge wake its own thread; the thread token
// (BB_THREAD_TOKEN) is never here and never crosses the seam (shared/seam.ts).
// OPENCODE_SESSION_ID says the process was raised in the shell of a session's tool call.
export const HARNESS_ENV: ReadonlySet<string> = new Set([
  "OPENCODE_CLIENT",
  "OPENCODE_SESSION_ID",
  "BB_THREAD_ID",
  "BB_CLI",
  "BB_SERVER_URL",
  "BB_HOST_DAEMON_PORT",
]);

// Where the person moved the homes a session's bridge reads: the skill lock and OpenCode's service
// record (shared/skilllock.ts, bridge/oracle-plan-opencode.ts), and the planner's harnesses
// (bridge/oracle-plan-*.ts). These do cross to the daemon.
export const HOME_ENV: readonly string[] = [
  "XDG_STATE_HOME",
  "XDG_CONFIG_HOME",
  "CLAUDE_CONFIG_DIR",
  "CODEX_HOME",
  "DSH_HOME",
  "PI_CODING_AGENT_DIR",
];
