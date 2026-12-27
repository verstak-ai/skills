// Mechanical read-only fence on personal mind and account/org/admin settings for delegated
// sessions: satellite_of subagents (--satellite) and spawned_for background workers (#13171, #13173, #13174).
import {
  COVER,
  MIND_FENCE,
  REALITY_DELTA_HEADER_RE,
  REALITY_NOT_FOUND_RE,
  tool,
} from "../delivery/index.ts";
import { findBindingUpward } from "../shared/binding.ts";
import { words } from "../shared/lang.ts";
import { sessionCwd } from "../shared/scope.ts";
import { isEmptySpawnPlaceholder, parseSpawn } from "../shared/spawned-for.ts";
import { callTool } from "./call.ts";
import { CFG } from "./config.ts";
import {
  type ActorTier,
  actorTier,
  isMindRealm,
  isMindRealmSync,
  isOrchestraWorktree,
  realmKind,
} from "./mind-realm.ts";
import { isCompanionLookCard } from "./reality-parse.ts";
import { emit } from "./streams.ts";
import { state } from "./transport.ts";
import type { JsonRpcMessage } from "./types.ts";

export { type ActorTier, actorTier, isMindRealm, isMindRealmSync, isOrchestraWorktree };

const COMPANION_SLICE = "companion";

function sliceOfAttrs(raw: unknown): string {
  if (!raw) return "";
  if (typeof raw === "string") {
    try {
      return sliceOfAttrs(JSON.parse(raw));
    } catch {
      return "";
    }
  }
  if (typeof raw === "object" && !Array.isArray(raw)) {
    const val = (raw as Record<string, unknown>).slice;
    return typeof val === "string" ? val.trim().toLowerCase() : "";
  }
  return "";
}

export function hasCompanionSliceAttr(args: Record<string, unknown>): boolean {
  if (sliceOfAttrs(args.attrs) === COMPANION_SLICE) return true;
  if (Array.isArray(args.operations)) {
    for (const op of args.operations) {
      const p = (op as { params?: unknown })?.params;
      if (p && typeof p === "object" && !Array.isArray(p)) {
        if (hasCompanionSliceAttr(p as Record<string, unknown>)) return true;
      }
    }
  }
  return false;
}

function collectMutatedNodeIds(name: string, args: Record<string, unknown>): string[] {
  const ids: string[] = [];
  const histAct =
    name === tool("history") || name === "history" ? String(args.action ?? "").trim() : "";
  if (
    name === tool("update") ||
    name === tool("delete_node") ||
    name === "update" ||
    name === "update_node" ||
    name === "delete_node" ||
    histAct === "restore_node"
  ) {
    const id = String(args.node_id ?? "").trim();
    ids.push(id || "?");
  } else if ((name === tool("batch") || name === "batch") && Array.isArray(args.operations)) {
    for (const op of args.operations) {
      const row = op as { action?: unknown; params?: unknown };
      if (
        row &&
        typeof row.action === "string" &&
        row.params &&
        typeof row.params === "object" &&
        !Array.isArray(row.params)
      ) {
        ids.push(...collectMutatedNodeIds(row.action, row.params as Record<string, unknown>));
      }
    }
  }
  return ids;
}

function collectRevertEvents(name: string, args: Record<string, unknown>): unknown[] {
  const out: unknown[] = [];
  if (
    (name === tool("history") || name === "history") &&
    String(args.action ?? "").trim() === "revert"
  ) {
    out.push(args.event_id ?? args.to_event ?? "");
  } else if (
    (name === tool("batch") || name === "batch") &&
    args.compensates !== undefined &&
    args.compensates !== null
  ) {
    out.push(args.compensates);
  }
  return out;
}

async function nodeIdTouchesCompanion(realm: string, rawId: string): Promise<boolean> {
  const trimmed = rawId.trim().replace(/^#/, "");
  if (!trimmed || trimmed === "?") return true;
  const ref = /^\d+$/.test(trimmed) ? `#${trimmed}` : trimmed;
  const looked = await callTool(tool("look"), { realm, node_id: ref });
  if (looked.isError) return !REALITY_NOT_FOUND_RE.test(looked.text);
  return isCompanionLookCard(looked.text);
}

async function revertTouchesCompanion(realm: string, eventId: unknown): Promise<boolean> {
  const ev = String(eventId ?? "").trim();
  if (!ev) return true;
  const delta = await callTool(tool("history"), { realm, action: "delta", event_id: eventId });
  if (delta.isError) return true;
  const cleanLines = delta.text
    .split(/\r?\n/)
    .filter((l) => !REALITY_DELTA_HEADER_RE.test(l))
    .join("\n");
  if (/"slice"\s*:\s*"companion"|\bslice:\s*companion\b/i.test(cleanLines)) return true;
  const ids = new Set<string>();
  for (const m of cleanLines.matchAll(/#(\d+)\b/g)) {
    if (m[1] && m[1] !== ev) ids.add(m[1]);
  }
  for (const m of cleanLines.matchAll(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
  )) {
    if (m[0]) ids.add(m[0]);
  }
  for (const id of ids) {
    if (await nodeIdTouchesCompanion(realm, id)) return true;
  }
  return false;
}

export async function targetsExistingCompanionNode(
  realm: string,
  name: string,
  args: Record<string, unknown>,
): Promise<boolean> {
  if (!realm) return false;
  for (const rawId of collectMutatedNodeIds(name, args)) {
    if (await nodeIdTouchesCompanion(realm, rawId)) return true;
  }
  for (const ev of collectRevertEvents(name, args)) {
    if (await revertTouchesCompanion(realm, ev)) return true;
  }
  return false;
}

const ME_READ = new Set([
  "whoami",
  "orgs",
  "kartas",
  "usage",
  "readiness",
  "invitations",
  "list",
  "get",
  "?",
]);
const ADMIN_READ = new Set([
  "list",
  "get",
  "list_members",
  "access",
  "search_users",
  "list_webhooks",
  "user_webhooks",
  "version",
  "metrics",
  "?",
]);
const ORG_READ = new Set(["list", "get", "realms", "members", "list_members", "list_grants", "?"]);
const CASE_READ = new Set(["read", "history", "mine", "at", "?"]);
const CHANNEL_READ = new Set(["list", "agents", "?"]);
const REALM_READ = new Set(["list", "care_debt", "care_recheck", "?"]);
const HIST_READ = new Set(["realm", "node", "delta", "invert", "?"]);
const ARROW_READ = new Set(["?"]);
const ADD_KINDS = [
  "add_phenomenon",
  "add_vimarsha",
  "add_kriya",
  "add_karta",
  "add_holon",
  "add_bianhua",
] as const;

function hasSpawnArg(v: unknown): boolean {
  if (v === undefined || v === null || isEmptySpawnPlaceholder(v)) return false;
  try {
    return Boolean(parseSpawn(v));
  } catch {
    return true;
  }
}

export async function refuseDelegatedMindWrite(msg: JsonRpcMessage): Promise<boolean> {
  if (msg.method !== "tools/call" || msg.id === undefined || msg.id === null) return false;
  const name = String(msg.params?.name ?? "");
  const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
  const baseTier = actorTier(
    name === tool("stand") && typeof args.cwd === "string" ? args.cwd : undefined,
  );
  const tier: ActorTier =
    baseTier !== "root"
      ? baseTier
      : (name === tool("stand") || name === tool("channel")) && hasSpawnArg(args.spawned_for)
        ? "spawned_worker"
        : "root";
  const act = String(args.action ?? "").trim();
  if (act === "?") return false;

  if (tier === "root") {
    const isHistNodeMut = name === tool("history") && (act === "revert" || act === "restore_node");
    const isNodeMut =
      ADD_KINDS.some((k) => name === tool(k)) ||
      name === tool("update") ||
      name === tool("delete_node") ||
      name === tool("batch") ||
      isHistNodeMut;
    if (!isNodeMut) return false;
    const hasAttr = hasCompanionSliceAttr(args);
    const needsLook =
      !hasAttr &&
      (name === tool("update") ||
        name === tool("delete_node") ||
        name === tool("batch") ||
        isHistNodeMut);
    if (!hasAttr && !needsLook) return false;
    const target = String(args.realm ?? "").trim() || state.standing?.realm || "";
    if (!target || !(await isMindRealm(target))) return false;
    if (hasAttr || (await targetsExistingCompanionNode(target, name, args))) {
      const text = words(MIND_FENCE).refuseCompanionPromptWrite(name);
      emit({
        jsonrpc: "2.0",
        id: msg.id,
        result: { isError: true, content: [{ type: "text", text }] },
      });
      return true;
    }
    return false;
  }

  const deny = (text = words(MIND_FENCE).refuseWrite(name, tier)): true => {
    emit({
      jsonrpc: "2.0",
      id: msg.id,
      result: { isError: true, content: [{ type: "text", text }] },
    });
    return true;
  };

  if (name === tool("me")) return !ME_READ.has(act) ? deny() : false;
  if (name === tool("admin")) return !ADMIN_READ.has(act) ? deny() : false;
  if (name === tool("org")) return !ORG_READ.has(act) ? deny() : false;
  if (name === tool("realm")) {
    if (act === "create") {
      return (String(args.slug || "").trim() || String(args.name || "").trim()).toLowerCase() ===
        "mind"
        ? deny()
        : false;
    }
    if (REALM_READ.has(act)) return false;
    const target = String(args.realm ?? "").trim() || state.standing?.realm || "";
    return (await isMindRealm(target)) ? deny() : false;
  }
  if (name === tool("stand")) {
    const standDir =
      typeof args.cwd === "string" && args.cwd.trim() ? args.cwd.trim() : sessionCwd();
    const target =
      String(args.realm ?? "").trim() ||
      findBindingUpward(standDir, { ...COVER, noMigrate: true }, CFG.authDir)?.data.graph?.trim() ||
      state.standing?.realm ||
      "";
    if (!target) return false;
    const kind = await realmKind(target);
    if (kind === "unknown") return deny(words(MIND_FENCE).unconfirmed(target));
    return kind === "mind" ? deny() : false;
  }
  const isMut =
    ADD_KINDS.some((k) => name === tool(k)) ||
    name === tool("update") ||
    name === tool("delete_node") ||
    name === tool("batch") ||
    (name === tool("arrow") && !ARROW_READ.has(act)) ||
    (name === tool("history") && !HIST_READ.has(act)) ||
    (name === tool("case") && !CASE_READ.has(act)) ||
    (name === tool("channel") && !CHANNEL_READ.has(act));
  if (!isMut) return false;
  const target = String(args.realm ?? "").trim() || state.standing?.realm || "";
  return (await isMindRealm(target)) ? deny() : false;
}
