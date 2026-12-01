// An mcp entry of this delivery beside the OpenCode plugin (graph @nks/nks-dev, node
// #5553, class #4283): its tools go namespaced and its bridge is shared by the
// service's sessions. Where the config lies and how it is read — surface #5559.
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import { HARNESS, type HarnessWords } from "../delivery/index.ts";
import { parseJsonc } from "../shared/jsonc.ts";
import { words } from "../shared/lang.ts";
import { looksLikeBridge, mcpEntryKind } from "../shared/mcp-entry.ts";

const hw = (): HarnessWords => words(HARNESS);

export function openCodeMcpEntries(out: (s: string) => void): void {
  const dirFiles = (d: string): string[] => [
    join(d, "opencode.json"),
    join(d, "opencode.jsonc"),
    join(d, ".opencode", "opencode.json"),
    join(d, ".opencode", "opencode.jsonc"),
  ];
  const upwards: string[] = [];
  // With the project layer disabled OpenCode reads no tree files, so they are not advised on.
  if (!process.env.OPENCODE_CONFIG_PROJECT_DISABLE)
    for (let d = process.cwd(); ;) {
      upwards.push(...dirFiles(d));
      const up = dirname(d);
      if (up === d) break;
      d = up;
    }
  // These variables showed no effect on `opencode mcp list` (#5559): read anyway, on the
  // safe side — an extra line is cheaper than silence about an entry the service takes.
  const files = [
    ...(process.env.OPENCODE_CONFIG ? [process.env.OPENCODE_CONFIG] : []),
    // Whether this directory belongs to the switchable project layer was not observed (#5559).
    ...(process.env.OPENCODE_CONFIG_DIR ? dirFiles(process.env.OPENCODE_CONFIG_DIR) : []),
    ...dirFiles(join(homedir(), ".config", "opencode")),
    ...upwards,
  ];
  // Two kinds of own entry: a local bridge of this delivery (namespaced tools, a bridge
  // shared by the service's sessions) and a native http entry on the production address
  // (around the bridge, no standing). A foreign server under a path with the product name is not ours.
  let unreadable = 0;
  const sources: [string, string][] = [];
  for (const f of new Set(files)) {
    if (!existsSync(f)) continue;
    // An unreadable file on the way up must not drop the whole report.
    try {
      sources.push([f, readFileSync(f, "utf8")]);
    } catch {
      unreadable++;
      out(hw().ocUnreadable(f));
    }
  }
  if (process.env.OPENCODE_CONFIG_CONTENT)
    sources.unshift(["OPENCODE_CONFIG_CONTENT", process.env.OPENCODE_CONFIG_CONTENT]);
  let found = 0;
  for (const [file, text] of sources) {
    try {
      const cfg = parseJsonc(text) as { mcp?: Record<string, unknown> };
      const mcp = cfg.mcp ?? {};
      const entries = mcp.servers && typeof mcp.servers === "object" ? mcp.servers : mcp;
      for (const [name, v] of Object.entries(entries)) {
        const kind = mcpEntryKind(v);
        if (!kind) continue;
        found++;
        if (
          (v as { enabled?: boolean; disabled?: boolean }).enabled === false ||
          (v as { disabled?: boolean }).disabled === true
        ) {
          out(hw().ocDisabled(name, file));
          continue;
        }
        out(
          kind === "bridge"
            ? hw().ocBridge(name, file, looksLikeBridge(v))
            : hw().ocHttp(name, file),
        );
      }
    } catch {
      unreadable++;
      out(hw().ocUnreadable(file));
    }
  }
  // No clean report without a named reach: doctor walks up from ITS directory, so an
  // entry in another project tree was not seen (graph @nks/nks-dev, node #4279).
  if (!found) out(hw().ocNone(unreadable, process.cwd()));
}
