// Narrow-mediator lifecycle gate and startup ritual helpers (#12974, #12992–#12994, #13003),
// layered inside `evaluateLifecycleHook` so the standalone Antigravity `hook.mjs` stays under 64 KB.
import { resolve, sep } from "node:path";

import {
  BRIDGE_SKILL,
  COVER,
  envName,
  type NarrowBriefMode,
  ORACLE_WORDS,
  PRODUCT,
  REPO_SIGNS,
} from "../delivery/index.ts";
import { devOracleCapabilities } from "./dev-oracle.ts";
import { type Lang, wordsIn } from "./lang.ts";
import type { LifecycleCoreDeps } from "./lifecycle-core.ts";
import { type HookHarness, repoSigns } from "./reposigns.ts";
import { ritualCover } from "./ritualcover.ts";
import { envOf } from "./scope.ts";
import type { SeamHookResponse, SeamLifecycleHookRequest } from "./seam.ts";
import { seatByDir } from "./seatbydir.ts";
import { latchSessionCapabilities, resolveSessionCapabilities } from "./session-caps.ts";

export function parseCapSet(raw: string | undefined): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

export const isNarrowMediatorCaps = (raw: string | undefined): boolean => {
  const set = parseCapSet(raw);
  return set.has("oracle") && !set.has("graph");
};

export function isMediatorCaps(raw: string | undefined): boolean {
  const set = parseCapSet(raw);
  return set.has("oracle") || set.has("collab") || set.has("secretary");
}

export function isCollabOnlyCaps(raw: string | undefined): boolean {
  const set = parseCapSet(raw);
  return (set.has("collab") || set.has("secretary")) && !set.has("case");
}

export function narrowBriefMode(raw: string | undefined): NarrowBriefMode | undefined {
  const set = parseCapSet(raw);
  if (!set.size) return undefined;
  const hasOracle = set.has("oracle") && !set.has("graph");
  const hasCollab = (set.has("collab") || set.has("secretary")) && !set.has("case");
  if (hasOracle && hasCollab) return "oracle_collab";
  if (hasOracle) return "oracle_case";
  if (hasCollab) return "graph_collab";
  return undefined;
}

const DEFAULT_SINGLE_DOOR = String(BRIDGE_SKILL) === String(PRODUCT);

// Applied workflows use the mediators even in the optional restricted profile (#15084).
const RAW_GRAPH_NAMES = "entry|recall|writing|methodology-work|product-roadmap";
const RAW_CASE_NAMES = "standing|assistant|lead|collaborate|code-work";
const RAW_DOOR_REFS =
  "cases|leading|session-reading|measure|forks|phrasebook|phrasebook-2|door-cases|collaborate-[a-z0-9-]+";

const GRAPH_SKILL_NAME_MULTI_RE = new RegExp(String.raw`^(?:${RAW_GRAPH_NAMES})$`, "i");
const GRAPH_SKILL_NAME_SINGLE_RE = new RegExp(String.raw`^(?:${RAW_GRAPH_NAMES})$`, "i");
const FULL_RAW_SKILL_NAME_MULTI_RE = new RegExp(
  String.raw`^(?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})$`,
  "i",
);
const FULL_RAW_SKILL_NAME_SINGLE_RE = new RegExp(
  String.raw`^(?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})$`,
  "i",
);

const GRAPH_ONTOLOGY_MULTI_RE = new RegExp(
  String.raw`(?:[/\\]skills[/\\](?:${RAW_GRAPH_NAMES}|${PRODUCT})(?:[/\\]|$)|[/\\]skills[/\\][a-z0-9-]+[/\\]methods[/\\](?:${RAW_GRAPH_NAMES})\.md\b)`,
  "i",
);
const GRAPH_ONTOLOGY_SINGLE_RE = new RegExp(
  String.raw`(?:[/\\]skills[/\\](?:${RAW_GRAPH_NAMES})(?:[/\\]|$)|[/\\]skills[/\\][a-z0-9-]+[/\\]methods[/\\](?:${RAW_GRAPH_NAMES})\.md\b)`,
  "i",
);
const FULL_RAW_MULTI_RE = new RegExp(
  String.raw`(?:[/\\]skills[/\\](?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES}|${PRODUCT})(?:[/\\]|$)|[/\\]skills[/\\][a-z0-9-]+[/\\]methods[/\\](?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})\.md\b|[/\\]skills[/\\][a-z0-9-]+[/\\]references[/\\](?:${RAW_DOOR_REFS})(?:\.md\b|[/\\]|$))`,
  "i",
);
const FULL_RAW_SINGLE_RE = new RegExp(
  String.raw`(?:[/\\]skills[/\\](?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})(?:[/\\]|$)|[/\\]skills[/\\][a-z0-9-]+[/\\]methods[/\\](?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})\.md\b|[/\\]skills[/\\][a-z0-9-]+[/\\]references[/\\](?:${RAW_DOOR_REFS})(?:\.md\b|[/\\]|$))`,
  "i",
);
const GRAPH_ONTOLOGY_SHELL_MULTI_RE = new RegExp(
  String.raw`(?:[/\\]skills[/\\](?:${RAW_GRAPH_NAMES})\b|[/\\]skills[/\\]${PRODUCT}[/\\](?:SKILL\.md|references(?:[/\\]|$))|[/\\]methods[/\\](?:${RAW_GRAPH_NAMES})\.md\b|\bls\b[^\n;|]*[/\\]skills[/\\]?(?:\s|;|\||2>|$))`,
  "i",
);
const GRAPH_ONTOLOGY_SHELL_SINGLE_RE = new RegExp(
  String.raw`(?:[/\\]skills[/\\](?:${RAW_GRAPH_NAMES})\b|[/\\]methods[/\\](?:${RAW_GRAPH_NAMES})\.md\b|\bls\b[^\n;|]*[/\\]skills[/\\]?(?:\s|;|\||2>|$))`,
  "i",
);
const FULL_RAW_SHELL_MULTI_RE = new RegExp(
  String.raw`(?:[/\\]skills[/\\](?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})\b|[/\\]skills[/\\]${PRODUCT}[/\\](?:SKILL\.md|references(?:[/\\]|$))|[/\\]methods[/\\](?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})\.md\b|[/\\]references[/\\](?:${RAW_DOOR_REFS})(?:\.md\b|[/\\]|$)|\bls\b[^\n;|]*[/\\]skills[/\\]?(?:\s|;|\||2>|$))`,
  "i",
);
const FULL_RAW_SHELL_SINGLE_RE = new RegExp(
  String.raw`(?:[/\\]skills[/\\](?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})\b|[/\\]methods[/\\](?:${RAW_GRAPH_NAMES}|${RAW_CASE_NAMES})\.md\b|[/\\]references[/\\](?:${RAW_DOOR_REFS})(?:\.md\b|[/\\]|$)|\bls\b[^\n;|]*[/\\]skills[/\\]?(?:\s|;|\||2>|$))`,
  "i",
);
// Mask only the door's files; leave the rest of a command for the ordinary fence.
const DOOR_READ_RE = new RegExp(
  String.raw`[/\\]skills[/\\]${PRODUCT}[/\\](?:SKILL\.md(?![a-z0-9._/-])|references(?![a-z0-9._-])(?!(?:[/\\][^\s"'|;&]*)?[/\\]\.\.(?:[/\\]|$))(?:[/\\][a-z0-9._/-]+)?)`,
  "gi",
);
const withoutDoorReads = (text: string): string => text.replace(DOOR_READ_RE, "/door-file");

function insideWorkspace(target: string, workspaceDir?: string): boolean {
  if (!workspaceDir) return false;
  const root = resolve(workspaceDir);
  const abs = resolve(root, target);
  return abs === root || abs.startsWith(`${root}${sep}`);
}

export function touchesHiddenSkill(
  toolName: string,
  input: Record<string, unknown> | undefined,
  allowCaseSkills: boolean,
  workspaceDir?: string,
  singleDoor = DEFAULT_SINGLE_DOOR,
): boolean {
  if (!input) return false;
  const lower = toolName.toLowerCase();
  const nameRe = allowCaseSkills
    ? singleDoor
      ? GRAPH_SKILL_NAME_SINGLE_RE
      : GRAPH_SKILL_NAME_MULTI_RE
    : singleDoor
      ? FULL_RAW_SKILL_NAME_SINGLE_RE
      : FULL_RAW_SKILL_NAME_MULTI_RE;
  const pathRe = allowCaseSkills
    ? singleDoor
      ? GRAPH_ONTOLOGY_SINGLE_RE
      : GRAPH_ONTOLOGY_MULTI_RE
    : singleDoor
      ? FULL_RAW_SINGLE_RE
      : FULL_RAW_MULTI_RE;
  const shellRe = allowCaseSkills
    ? singleDoor
      ? GRAPH_ONTOLOGY_SHELL_SINGLE_RE
      : GRAPH_ONTOLOGY_SHELL_MULTI_RE
    : singleDoor
      ? FULL_RAW_SHELL_SINGLE_RE
      : FULL_RAW_SHELL_MULTI_RE;
  if (lower === "skill") {
    const rawName = String(input.skill ?? input.id ?? input.name ?? "").trim();
    const name = rawName.includes(":") ? rawName.slice(rawName.indexOf(":") + 1) : rawName;
    if (!name) return false;
    return nameRe.test(name);
  }
  if (lower === "read" || lower === "read_file") {
    const p = String(input.path ?? input.file_path ?? input.filePath ?? input.Path ?? "");
    if (!p || insideWorkspace(p, workspaceDir)) return false;
    if (
      new RegExp(
        String.raw`(?:^|[/\\])skills[/\\]${PRODUCT}[/\\](?:SKILL\.md$|references(?:[/\\]|$))`,
        "i",
      ).test(resolve(workspaceDir ?? process.cwd(), p))
    )
      return false;
    return pathRe.test(p);
  }
  if (lower === "grep" || lower === "glob") {
    for (const candidate of [input.path, input.Path, input.include, input.pattern]) {
      const p = typeof candidate === "string" ? candidate.trim() : "";
      if (!p || insideWorkspace(p, workspaceDir)) continue;
      const inspected = withoutDoorReads(p);
      if (pathRe.test(inspected) || shellRe.test(inspected)) return true;
    }
    return false;
  }
  if (lower === "bash" || lower === "shell" || lower === "run_command") {
    const rawCmd = String(input.command ?? input.CommandLine ?? "");
    const root = workspaceDir ? resolve(workspaceDir) : "";
    const cmd = root
      ? rawCmd.replaceAll(`${root}${sep}`, "./workspace/").replaceAll(root, "./workspace")
      : rawCmd;
    const inspected = withoutDoorReads(cmd);
    return pathRe.test(inspected) || shellRe.test(inspected);
  }
  return false;
}

export function resolveEffectiveCaps(
  reqCaps: string | undefined,
  dir: string,
  authDir?: string,
  mixedForBoundHook = false,
): string | undefined {
  if (reqCaps === "raw") return undefined;
  return (
    reqCaps ||
    envOf(envName("BRIDGE_CAPABILITIES")) ||
    devOracleCapabilities(dir, authDir, undefined, mixedForBoundHook)
  );
}

export function evaluateMediatorLifecycle(
  req: SeamLifecycleHookRequest,
  deps: LifecycleCoreDeps,
  reqLang: Lang | undefined,
): Partial<SeamHookResponse> | null {
  const dir = req.cwd || process.cwd();
  const authDir = deps.authDir;
  // Bound hooks teach the mixed catalog before the account cache exists (#15084).
  const fallback = () => resolveEffectiveCaps(req.capabilities, dir, authDir, true);
  const isStart = req.event === "SessionStart" && req.source !== "compact";
  const id = req.session_id?.trim() || req.conversation_id?.trim() || undefined;
  const caps =
    isStart || req.capabilities !== undefined
      ? fallback()
      : resolveSessionCapabilities(id, fallback, authDir);
  if (isStart && id) latchSessionCapabilities(id, caps ?? "raw", authDir);
  if (!caps) return null;
  const capSet = parseCapSet(caps);

  if (req.event === "PreToolUse") {
    if (!isNarrowMediatorCaps(caps)) return null;
    const toolName = String(req.tool_name ?? "");
    if (touchesHiddenSkill(toolName, req.tool_input, capSet.has("case"), dir)) {
      const cover = ritualCover(dir, COVER, authDir);
      return {
        decision: "deny",
        reason: wordsIn(ORACLE_WORDS, cover?.lang ?? reqLang).guardHiddenSkill(),
      };
    }
    return null;
  }

  if (req.event === "SessionStart") {
    if (!isMediatorCaps(caps)) return null;
    const source = req.source || "startup";
    const cover = ritualCover(dir, COVER, authDir);
    const effectiveLang = cover?.lang ?? reqLang;
    const addr = {
      graph: cover?.graph ?? "",
      holon: cover?.holon,
      role: cover?.role,
      hasSecretary: capSet.has("secretary") || capSet.has("collab"),
      hasGraph: capSet.has("graph"),
      hasOracle: capSet.has("oracle"),
    };
    if (source === "compact") {
      if (!capSet.has("oracle")) return null;
      const seat = seatByDir(authDir ?? "", dir, req.harness);
      if (!cover && !seat) {
        const { verdict } = repoSigns(dir, req.harness as HookHarness, REPO_SIGNS, COVER, authDir);
        if (verdict !== "aligned" && verdict !== "partial") return {};
      }
      return {
        messages: [
          wordsIn(ORACLE_WORDS, effectiveLang).oracleCompact({
            ...addr,
            graph: seat?.realm || addr.graph,
            role: seat?.karta || addr.role,
            seatName: seat?.name,
          }),
        ],
      };
    }
    if (!cover) return null;
    const skip = deps.skipRite?.(cover.root, source, "start") ?? false;
    if (!cover.on.has("start") || skip) return {};
    return { messages: [wordsIn(ORACLE_WORDS, effectiveLang).oracleStart(addr)] };
  }

  return null;
}
