// Steward-only write gate for the ways of verification of a holon (graph @nks/nks-dev, nodes
// #12886, #12889; the mark — #14574): a kriya `attrs.slice === "agents"` with `attrs.stage ===
// "verify"`, and the former `attrs.slice === "reality"`. Foreign roles can read such nodes and
// pose `vimarsha` questions on them, but cannot create, update, delete, rewire arrows, restore,
// or revert them when they belong to another steward's holon (fail-closed across direct & batch).
import {
  COVER,
  REALITY_DELTA_HEADER_RE,
  REALITY_GUARD,
  REALITY_NOT_FOUND_RE,
  tool,
} from "../delivery/index.ts";
import { findBindingUpward } from "../shared/binding.ts";
import { words } from "../shared/lang.ts";
import { scoped, sessionCwd } from "../shared/scope.ts";
import { callTool } from "./call.ts";
import { CFG } from "./config.ts";
import { extraIn } from "./places.ts";
import { type ParsedLook, parseLookCard } from "./reality-parse.ts";
import { canonRealm, otherRealm } from "./realms.ts";
import { replyText } from "./standing.ts";
import { emit } from "./streams.ts";
import { state } from "./transport.ts";
import type { JsonRpcMessage } from "./types.ts";

const S = scoped(() => ({
  nodes: new Map<string, ParsedLook>(),
  stewardsOfRole: new Map<string, Set<string>>(),
}));

/** A number or a text stands for a node; anything else names none (an object is not "#[object Object]""). */
const normId = (v: unknown): string =>
  (typeof v === "string" || typeof v === "number" ? String(v) : "").trim().replace(/^#/, "");
const isNodeId = (id: string): boolean =>
  /^\d+$/.test(id) || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
const lookRef = (id: string): string => (/^\d+$/.test(id) ? `#${id}` : id);
const realmKey = (realm: string): string => canonRealm(realm) || realm.trim();
const nodeKey = (realm: string, id: string): string => `${realmKey(realm)}#${id}`;

/** The attrs of a way of verification: the current pair, or the former slice. */
const isRealityAttrs = (attrs: unknown): boolean => {
  if (!attrs || typeof attrs !== "object" || Array.isArray(attrs)) return false;
  const a = attrs as Record<string, unknown>;
  return a.slice === "reality" || (a.slice === "agents" && a.stage === "verify");
};
/** What a refusal names when it is about no node: the filter of the ways of verification. */
const WAY = "slice:agents;stage:verify";
/** Whether a text names the mark of a way of verification: a history delta, as JSON or as printed. */
const namesRealityMark = (text: string): boolean =>
  /"slice"\s*:\s*"reality"|\bslice:\s*reality\b/.test(text) ||
  (/(?:"slice"\s*:\s*"agents"|\bslice:\s*agents\b)/.test(text) &&
    /(?:"stage"\s*:\s*"verify"|\bstage:\s*verify\b)/.test(text));

export function observeRealityReply(msg: JsonRpcMessage, reply: JsonRpcMessage): void {
  if (msg.method !== "tools/call" || msg.params?.name !== tool("look")) return;
  if (reply.error || reply.result?.isError) return;
  const realm = String(msg.params?.arguments?.realm ?? "").trim();
  if (!realm) return;
  const parsed = parseLookCard(replyText(reply));
  const seq = normId(msg.params?.arguments?.node_id) || parsed.seq || "";
  if (seq) S.nodes.set(nodeKey(realm, seq), parsed);
  if (parsed.seq && parsed.seq !== seq) S.nodes.set(nodeKey(realm, parsed.seq), parsed);
}

type InspectResult = { info: ParsedLook | null; failed: boolean };

async function inspectNode(realm: string, id: string, fresh = false): Promise<InspectResult> {
  if (!id || !isNodeId(id)) return { info: null, failed: false };
  const key = nodeKey(realm, id);
  if (!fresh) {
    const cached = S.nodes.get(key);
    if (cached) return { info: cached, failed: false };
  }
  const looked = await callTool(tool("look"), { realm, node_id: lookRef(id), breadcrumb: true });
  if (looked.isError) {
    const notFound = REALITY_NOT_FOUND_RE.test(looked.text);
    return { info: null, failed: !notFound };
  }
  const parsed = parseLookCard(looked.text);
  S.nodes.set(key, parsed);
  if (parsed.seq) S.nodes.set(nodeKey(realm, parsed.seq), parsed);
  return { info: parsed, failed: false };
}

function heldKartaIn(realm: string): string | null {
  if (!realm) return null;
  if (state.standing && !otherRealm(realm, state.standing.realm))
    return normId(state.standing.karta);
  const ex = extraIn(realm);
  return ex?.standing ? normId(ex.standing.karta) : null;
}

async function stewardedHolons(realm: string, karta: string): Promise<Set<string>> {
  const key = nodeKey(realm, karta);
  const cached = S.stewardsOfRole.get(key);
  if (cached) return cached;
  const set = new Set<string>();
  const cwd = sessionCwd();
  const bound = cwd ? findBindingUpward(cwd, { ...COVER, noMigrate: true }, CFG.authDir) : null;
  if (
    bound?.data.holon &&
    bound.data.graph &&
    !otherRealm(realm, bound.data.graph) &&
    normId(bound.data.agent_role) === karta
  ) {
    set.add(normId(bound.data.holon));
  }
  const looked = await callTool(tool("look"), { realm, node_id: `#${karta}` });
  if (!looked.isError) for (const h of parseLookCard(looked.text).stewards) set.add(h);
  S.stewardsOfRole.set(key, set);
  return set;
}

async function ownsRealityNode(
  realm: string,
  heldKarta: string,
  info: ParsedLook,
  holons: Set<string>,
): Promise<boolean> {
  if (info.actors.length > 0 && !info.actors.every((a) => a === heldKarta)) return false;
  if (info.holons.some((h) => holons.has(h))) return true;
  for (const ph of info.phenomena) {
    const { info: pInfo } = await inspectNode(realm, ph);
    if (pInfo?.holons.some((h) => holons.has(h))) return true;
  }
  return info.actors.length > 0 && holons.size > 0 && info.phenomena.length === 0;
}

async function checkTargetHolon(
  realm: string,
  heldKarta: string,
  arrowType: string,
  targetId: string,
  holons: Set<string>,
): Promise<string | null> {
  const W = words(REALITY_GUARD);
  if (!targetId) return null;
  if (arrowType === "actor") {
    return targetId !== heldKarta ? W.notSteward(heldKarta, WAY, targetId) : null;
  }
  if (arrowType === "context" || arrowType === "contains") {
    return !holons.has(targetId) ? W.notSteward(heldKarta, `#${targetId}`) : null;
  }
  if (arrowType === "ahara" || arrowType === "utpatti" || arrowType === "upadhi") {
    if (!isNodeId(targetId)) return null;
    const { info: ph, failed } = await inspectNode(realm, targetId);
    if (failed) return W.notSteward(heldKarta, `#${targetId}`);
    if (ph?.holons.length && !ph.holons.some((h) => holons.has(h))) {
      return W.notSteward(heldKarta, `#${ph.holons[0]}`);
    }
  }
  return null;
}

async function checkCreateOp(
  realm: string,
  heldKarta: string,
  p: Record<string, unknown>,
  extraArrows: Record<string, unknown>[],
  holons: Set<string>,
): Promise<string | null> {
  if (!isRealityAttrs(p.attrs)) return null;
  const W = words(REALITY_GUARD);
  if (!holons.size) return W.notSteward(heldKarta, WAY);
  const inline = Array.isArray(p.arrows) ? (p.arrows as Record<string, unknown>[]) : [];
  const arrows = [...inline, ...extraArrows];
  if (p.actor && normId(p.actor) !== heldKarta) {
    return W.notSteward(heldKarta, WAY, normId(p.actor));
  }
  for (const a of arrows) {
    const t = normId(a?.target);
    const kind = String(a?.arrow_type ?? "");
    if (!t || !kind) continue;
    if (a?.direction === "from" && kind !== "contains") continue;
    const err = await checkTargetHolon(realm, heldKarta, kind, t, holons);
    if (err) return err;
  }
  return null;
}

/** The attrs of an update or a batch operation, when it carries any. */
const attrsPatch = (attrs: unknown): Record<string, unknown> | null =>
  !!attrs && typeof attrs === "object" && !Array.isArray(attrs)
    ? (attrs as Record<string, unknown>)
    : null;
/** A patch that can make or unmake a way of verification touches one of its two keys. */
const touchesWay = (patch: Record<string, unknown> | null): boolean =>
  !!patch && ["slice", "stage"].some((k) => Object.hasOwn(patch, k));
/** The attrs a patch leaves on the node: its own, a null taking its key away. */
const mergedAttrs = (
  have: { slice?: string; stage?: string },
  patch: Record<string, unknown>,
): Record<string, unknown> => {
  const out: Record<string, unknown> = { ...have };
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = v;
  }
  return out;
};

/**
 * A change of a node that stands: refused unless the seat's role owns it, when the node is a way
 * of verification — or the patch makes it one, key by key: the node's `slice: agents` under a patch's
 * `stage: verify` is a way after the update as surely as a whole attrs would be.
 */
async function checkExistingOp(
  realm: string,
  heldKarta: string | null,
  id: string,
  patch: Record<string, unknown> | null,
): Promise<string | null> {
  const W = words(REALITY_GUARD);
  const refuse = (): string =>
    heldKarta ? W.notSteward(heldKarta, `#${id}`) : W.noSeat(realm || "?");
  const { info, failed } = await inspectNode(realm, id, true);
  if (failed) return refuse();
  // Not read: a patch touching the keys of a way fails closed; the rest is not the gate's.
  if (!info) return touchesWay(patch) ? refuse() : null;
  const way = patch ? isRealityAttrs(mergedAttrs(info.attrs, patch)) : false;
  if (!info.isReality && !way) return null;
  if (!heldKarta) return W.noSeat(realm || "?");
  const holons = await stewardedHolons(realm, heldKarta);
  if (await ownsRealityNode(realm, heldKarta, info, holons)) return null;
  return W.notSteward(heldKarta, `#${id}`, info.actors[0]);
}

async function checkArrowOp(
  realm: string,
  heldKarta: string | null,
  act: string,
  p: Record<string, unknown>,
  tempReality: Set<string>,
): Promise<string | null> {
  const W = words(REALITY_GUARD);
  const kind = String(p.arrow_type ?? "");
  const sources = [p.source, p.source_id, p.from]
    .map((v) => String(v ?? "").trim())
    .filter(Boolean);
  const targets = [p.target, p.target_id, p.to].map((v) => String(v ?? "").trim()).filter(Boolean);

  for (const [isSource, list] of [
    [true, sources],
    [false, targets],
  ] as const) {
    for (const raw of list) {
      const isTemp = tempReality.has(raw);
      const id = normId(raw);
      const looked = !isTemp && isNodeId(id) ? await inspectNode(realm, id, true) : null;
      if (looked?.failed) {
        return heldKarta ? W.notSteward(heldKarta, `#${id}`) : W.noSeat(realm || "?");
      }
      const isRel = isTemp || !!looked?.info?.isReality;
      if (!isRel) continue;
      if (!isSource && act === "arrow_link" && (kind === "vimarsha_of" || kind === "anga")) {
        continue;
      }
      if (!heldKarta) return W.noSeat(realm || "?");
      const holons = await stewardedHolons(realm, heldKarta);
      if (looked?.info && !(await ownsRealityNode(realm, heldKarta, looked.info, holons))) {
        return W.notSteward(heldKarta, `#${id}`, looked.info.actors[0]);
      }
      if (isSource) {
        for (const tRaw of targets) {
          const err = await checkTargetHolon(realm, heldKarta, kind, normId(tRaw), holons);
          if (err) return err;
        }
      } else if (kind === "contains") {
        for (const sRaw of sources) {
          const err = await checkTargetHolon(realm, heldKarta, "contains", normId(sRaw), holons);
          if (err) return err;
        }
      }
    }
  }
  return null;
}

async function checkRevertEvent(
  realm: string,
  heldKarta: string | null,
  eventId: unknown,
): Promise<string | null> {
  const W = words(REALITY_GUARD);
  const ev = String(eventId ?? "").trim();
  if (!ev) return heldKarta ? W.notSteward(heldKarta, "event=?") : W.noSeat(realm || "?");
  const delta = await callTool(tool("history"), { realm, action: "delta", event_id: eventId });
  if (delta.isError) {
    return heldKarta ? W.notSteward(heldKarta, `event=${ev}`) : W.noSeat(realm || "?");
  }
  const cleanLines = delta.text
    .split(/\r?\n/)
    .filter((l) => !REALITY_DELTA_HEADER_RE.test(l))
    .join("\n");
  const mentionsReality = namesRealityMark(cleanLines);
  const ids = new Set<string>();
  for (const m of cleanLines.matchAll(/#(\d+)\b/g)) {
    if (m[1] && m[1] !== ev) ids.add(m[1]);
  }
  for (const m of cleanLines.matchAll(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
  )) {
    if (m[0]) ids.add(m[0]);
  }
  let verifiedOwned = false;
  for (const id of ids) {
    const { info, failed } = await inspectNode(realm, id, true);
    if (failed) return heldKarta ? W.notSteward(heldKarta, `event=${ev}`) : W.noSeat(realm || "?");
    if (!info?.isReality) continue;
    if (!heldKarta) return W.noSeat(realm || "?");
    const holons = await stewardedHolons(realm, heldKarta);
    if (!(await ownsRealityNode(realm, heldKarta, info, holons))) {
      return W.notSteward(heldKarta, `#${info.seq ?? id}`, info.actors[0]);
    }
    verifiedOwned = true;
  }
  if (mentionsReality && !verifiedOwned) {
    return heldKarta ? W.notSteward(heldKarta, `event=${ev}`) : W.noSeat(realm || "?");
  }
  return null;
}

export async function refuseRealityWrite(msg: JsonRpcMessage): Promise<boolean> {
  if (msg.method !== "tools/call" || msg.id === undefined || msg.id === null) return false;
  const name = String(msg.params?.name ?? "");
  const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
  const realm = String(args.realm ?? "").trim();
  const isAdd = [
    "add_kriya",
    "add_phenomenon",
    "add_vimarsha",
    "add_holon",
    "add_karta",
    "add_bianhua",
  ].some((k) => name === tool(k as "add_kriya"));
  const histAction = name === tool("history") ? String(args.action ?? "") : "";
  const isHistMut =
    histAction === "revert" || histAction === "restore_node" || histAction === "restore_edge";
  const isMut =
    name === tool("update") ||
    name === tool("delete_node") ||
    name === tool("arrow") ||
    isHistMut ||
    name === tool("batch");
  if (!isAdd && !isMut) return false;
  if (isAdd && !isRealityAttrs(args.attrs)) return false;

  const deny = (text: string): true => {
    emit({
      jsonrpc: "2.0",
      id: msg.id,
      result: { isError: true, content: [{ type: "text", text }] },
    });
    return true;
  };
  const W = words(REALITY_GUARD);
  const heldKarta = heldKartaIn(realm);

  if (isAdd) {
    if (!heldKarta) return deny(W.noSeat(realm || "?"));
    const err = await checkCreateOp(
      realm,
      heldKarta,
      args,
      [],
      await stewardedHolons(realm, heldKarta),
    );
    return err ? deny(err) : false;
  }
  if (name === tool("update") || name === tool("delete_node")) {
    const id = normId(args.node_id);
    const patch = name === tool("update") ? attrsPatch(args.attrs) : null;
    if (!id) return touchesWay(patch) ? deny(W.noSeat(realm || "?")) : false;
    const err = await checkExistingOp(realm, heldKarta, id, patch);
    if (!err) S.nodes.delete(nodeKey(realm, id));
    return err ? deny(err) : false;
  }
  if (name === tool("arrow")) {
    const err = await checkArrowOp(
      realm,
      heldKarta,
      `arrow_${String(args.action ?? "link")}`,
      args,
      new Set(),
    );
    if (!err) S.nodes.clear();
    return err ? deny(err) : false;
  }
  if (isHistMut) {
    const err =
      histAction === "revert"
        ? await checkRevertEvent(realm, heldKarta, args.event_id)
        : histAction === "restore_node"
          ? await checkExistingOp(realm, heldKarta, normId(args.node_id), null)
          : await checkArrowOp(realm, heldKarta, "arrow_restore", args, new Set());
    if (!err) S.nodes.clear();
    return err ? deny(err) : false;
  }
  if (name === tool("batch") && Array.isArray(args.operations)) {
    if (args.compensates !== undefined && args.compensates !== null) {
      const compErr = await checkRevertEvent(realm, heldKarta, args.compensates);
      if (compErr) return deny(compErr);
    }
    const ops = args.operations as { action?: unknown; params?: Record<string, unknown> }[];
    const tempReality = new Set<string>();
    const tempExtra = new Map<string, Record<string, unknown>[]>();
    ops.forEach((op, idx) => {
      const act = String(op?.action ?? "");
      const p = op?.params ?? {};
      if (act.startsWith("add_") && isRealityAttrs(p.attrs)) {
        const ref = `temp:${idx}`;
        tempReality.add(ref);
        tempExtra.set(ref, []);
        if (typeof p.temp_id === "string" && p.temp_id) {
          tempReality.add(p.temp_id);
          tempExtra.set(p.temp_id, tempExtra.get(ref) as Record<string, unknown>[]);
        }
      }
    });
    for (const op of ops) {
      const act = String(op?.action ?? "");
      const p = op?.params ?? {};
      if (!act.startsWith("arrow_")) continue;
      const src = String(p.from ?? p.source ?? p.source_id ?? "").trim();
      const tgt = String(p.to ?? p.target ?? p.target_id ?? "").trim();
      if (tempExtra.has(src)) {
        tempExtra.get(src)?.push({ arrow_type: p.arrow_type, target: tgt, direction: "to" });
      }
      if (tempExtra.has(tgt) && (p.arrow_type === "contains" || p.arrow_type === "actor")) {
        tempExtra.get(tgt)?.push({
          arrow_type: p.arrow_type === "contains" ? "context" : "actor",
          target: src,
          direction: "to",
        });
      }
    }
    for (let idx = 0; idx < ops.length; idx++) {
      const act = String(ops[idx]?.action ?? "");
      const p = ops[idx]?.params ?? {};
      if (act.startsWith("add_")) {
        if (!isRealityAttrs(p.attrs)) continue;
        if (!heldKarta) return deny(W.noSeat(realm || "?"));
        const err = await checkCreateOp(
          realm,
          heldKarta,
          p,
          tempExtra.get(`temp:${idx}`) ?? [],
          await stewardedHolons(realm, heldKarta),
        );
        if (err) return deny(err);
      } else if (act === "update_node" || act === "delete_node") {
        const id = normId(p.node_id);
        const patch = attrsPatch(p.attrs);
        const err = id
          ? await checkExistingOp(realm, heldKarta, id, patch)
          : touchesWay(patch)
            ? W.noSeat(realm || "?")
            : null;
        if (err) return deny(err);
      } else if (act.startsWith("arrow_")) {
        const err = await checkArrowOp(realm, heldKarta, act, p, tempReality);
        if (err) return deny(err);
      }
    }
    S.nodes.clear();
  }
  return false;
}
