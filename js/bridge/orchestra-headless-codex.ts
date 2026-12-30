// Codex without a window (graph @nks/nks-dev, nodes #12904, #12901 — codex-cli 0.153.4):
// `codex exec --json` in the run's tree, stdin /dev/null. Codex takes no thread id at its start:
// thread.started names it. Our bridge is its MCP server by `-c mcp_servers.<n>.…`, and since Codex
// hands an MCP server only the environment its config names (#12905), the call's pair rides
// `-c mcp_servers.<n>.env.<pair variable>=` — observed live reaching the server, on resume too.
// The launch's mark is `-c <run key>="<mark>"`: Codex takes an unknown key silently (observed
// live). The turn ends with turn.completed (exit 0) or turn.failed (exit 1). The continuation is
// `codex exec resume <id> <word>`; resume has no -s, -C or --add-dir — the sandbox rides
// `-c sandbox_mode=`, the shared git-dir `-c sandbox_workspace_write.writable_roots=`.
import { PLUGIN_NAME, RUN_MARK_KEY } from "../delivery/index.ts";
import { modelFlag } from "./orchestra-defaults.ts";
import { ownBridge } from "./orchestra-headless-bridge.ts";
import type { HeadlessKind, TurnRead } from "./orchestra-headless-types.ts";

/** -s's choices as codex-cli 0.153.4 names them. */
const SANDBOXES = ["read-only", "workspace-write", "danger-full-access"];
const DEFAULT_SANDBOX = "workspace-write";
/** A TOML basic string: a JSON string literal of printable text is one. */
const toml = (v: string): string => JSON.stringify(v);
const server = `mcp_servers.${PLUGIN_NAME}`;

export const CODEX: HeadlessKind = {
  keys: ["sandbox"],
  extras(offer) {
    const v = offer.sandbox;
    if (v === undefined) return { sandbox: null };
    return typeof v === "string" && SANDBOXES.includes(v.trim()) ? { sandbox: v.trim() } : null;
  },
  model: (m) => m !== "" && !/\s/.test(m),
  ready() {
    const own = ownBridge();
    return own ? { found: own } : { code: "codex_bridge_missing" };
  },
  presetSession: false,
  markFlag: "-c",
  mark: (value) => `${RUN_MARK_KEY}=${toml(value)}`,
  argv({ spec, found, model, brief, session, resume, mark, gitDir, temporary, bridge }) {
    const outsideGit = temporary ? ["--skip-git-repo-check"] : [];
    const sandbox = spec.sandbox ?? DEFAULT_SANDBOX;
    // Codex hands its server only the env its config names (#12905): the bridge's whole env —
    // without its server named, the bridge would fall to the default server.
    const config = [
      `${server}.command=${toml(found.node)}`,
      `${server}.args=[${toml(found.bridge)}]`,
      // `codex exec` runs under approval policy never: a tool of a server not approved outright
      // is refused at every call (LAB). Our server's tools are approved (codex-cli 0.153.4:
      // auto | prompt | writes | approve, observed parsed by -c).
      `${server}.default_tools_approval_mode=${toml("approve")}`,
      ...Object.entries(bridge).map(([k, v]) => `${server}.env.${k}=${toml(v)}`),
      mark,
    ].flatMap((c) => ["-c", c]);
    if (resume)
      return [
        "exec",
        "resume",
        "--json",
        ...outsideGit,
        ...modelFlag(model, "-m"),
        "-c",
        `sandbox_mode=${toml(sandbox)}`,
        ...(gitDir ? ["-c", `sandbox_workspace_write.writable_roots=[${toml(gitDir)}]`] : []),
        ...config,
        String(session),
        brief,
      ];
    return [
      "exec",
      "--json",
      ...outsideGit,
      ...modelFlag(model, "-m"),
      "-s",
      sandbox,
      ...(gitDir ? ["--add-dir", gitDir] : []),
      ...config,
      brief,
    ];
  },
  turn(events) {
    const out: TurnRead = {};
    for (const e of events) {
      const id = typeof e.thread_id === "string" ? e.thread_id.slice(0, 128) : "";
      if (e.type === "thread.started" && id && !out.session) out.session = id;
      if (e.type === "turn.completed") out.final = "completed";
      if (e.type === "turn.failed") out.final = "failed";
    }
    return out;
  },
};
