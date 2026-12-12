// Deterministic user-scope projection of subagent role files without a static `model:` pin
// (graph @nks/nks-dev, nodes #12948, #12949, #11950): writes once into `$HOME/.claude/agents/`
// (and `$HOME/.config/opencode/agents/` when OpenCode is configured on the machine), never
// polluting repository trees and never overwriting user-authored custom agent files.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import {
  PRODUCT,
  ROLES,
  type RoleSpec,
  SUB_ENTRY_PREFIX,
  tool,
  TOOL_PREFIX,
} from "../delivery/index.ts";
import { type Lang, lang } from "../shared/lang.ts";
import { type Outcome } from "./preparehooks.ts";
import { readyEntry } from "./satform.ts";
import { parentBridges, TEMPLATE_PARENTS } from "./subagents.ts";

const ROLE_MARK = () => `<!-- ${PRODUCT}-role -->`;

export function renderClaudeRole(role: RoleSpec, l: Lang, disallowed: string[]): string {
  const entryName = `${SUB_ENTRY_PREFIX}-${role.name}`;
  return [
    "---",
    `name: ${role.name}`,
    `description: ${JSON.stringify(role.description[l])}`,
    readyEntry(entryName, disallowed, role.tail ? [...role.tail] : []),
    "---",
    "",
    ROLE_MARK(),
    role.body[l],
    "",
  ].join("\n");
}

export function renderOpencodeRole(role: RoleSpec, l: Lang): string {
  return [
    "---",
    `description: ${JSON.stringify(role.description[l])}`,
    "mode: subagent",
    ...(role.tail?.includes("--capabilities") && role.tail.includes("oracle")
      ? [
          "tools:",
          `  "${TOOL_PREFIX}*": false`,
          `  ${tool("oracle")}: true`,
          `  ${tool("stand")}: true`,
        ]
      : []),
    "---",
    "",
    ROLE_MARK(),
    role.body[l],
    "",
  ].join("\n");
}

function isOurs(existing: string, roleName: string): boolean {
  return existing.includes(ROLE_MARK()) || existing.includes(`${SUB_ENTRY_PREFIX}-${roleName}:`);
}

function writeRoleFile(
  path: string,
  roleName: string,
  content: string,
  out: Outcome,
  tag: string,
): void {
  if (existsSync(path)) {
    const existing = readFileSync(path, "utf8");
    if (!isOurs(existing, roleName)) {
      out.kept.push(`${tag}:${roleName}`);
      return;
    }
    if (existing === content) {
      out.kept.push(`${tag}:${roleName}`);
      return;
    }
  }
  writeFileSync(path, content);
  out.done.push(`${tag}:${roleName}`);
}

export function projectHomeRoles(
  root: string,
  out: Outcome,
  home = process.env.HOME || homedir(),
): void {
  const l = lang();
  const disallowed = [...new Set([...TEMPLATE_PARENTS, ...parentBridges(root)])];
  const claudeDir = join(home, ".claude", "agents");
  mkdirSync(claudeDir, { recursive: true });
  for (const role of ROLES) {
    writeRoleFile(
      join(claudeDir, `${role.name}.md`),
      role.name,
      renderClaudeRole(role, l, disallowed),
      out,
      "role.claude",
    );
  }
  const ocConfigDir = join(home, ".config", "opencode");
  if (existsSync(ocConfigDir)) {
    const ocAgentsDir = join(ocConfigDir, "agents");
    mkdirSync(ocAgentsDir, { recursive: true });
    for (const role of ROLES) {
      writeRoleFile(
        join(ocAgentsDir, `${role.name}.md`),
        role.name,
        renderOpencodeRole(role, l),
        out,
        "role.opencode",
      );
    }
  }
}
