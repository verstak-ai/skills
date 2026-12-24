// Deterministic user-scope projection of subagent role files without a static `model:` pin
// (graph @nks/nks-dev, nodes #12948, #12949, #11950): writes once into `$HOME/.claude/agents/`
// (and `$HOME/.config/opencode/agents/` when OpenCode is configured on the machine), never
// polluting repository trees and never overwriting user-authored custom agent files.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { layFile } from "../bridge/homewriter.ts";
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
import { parentBridges, projectRoot, TEMPLATE_PARENTS } from "./subagents.ts";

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

/** A role file this delivery laid: by its mark, or by the entry older releases wrote. */
export function ourRole(existing: string, roleName: string): boolean {
  return existing.includes(ROLE_MARK()) || existing.includes(`${SUB_ENTRY_PREFIX}-${roleName}:`);
}

function writeRoleFile(
  path: string,
  roleName: string,
  content: string,
  out: Outcome,
  tag: string,
): void {
  const ours = !existsSync(path) || ourRole(readFileSync(path, "utf8"), roleName);
  const laid = ours && layFile(path, content) === "laid";
  (laid ? out.done : out.kept).push(`${tag}:${roleName}`);
}

/** The bridges a role is rendered to hide: of the project around, and of none. */
export const roleParents = (root = projectRoot()): string[][] => [
  [...new Set([...TEMPLATE_PARENTS, ...parentBridges(root)])],
  [...TEMPLATE_PARENTS],
];

/** Under the home writer's lock (bridge/homewriter.ts). */
export function projectHomeRoles(
  root: string,
  out: Outcome,
  home = process.env.HOME || homedir(),
): void {
  const l = lang();
  const [disallowed] = roleParents(root);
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
