// Mechanical anti-mistake and channel-send fences for local secretary execution
// (graph @nks/nks-dev: #12981, #12987, #13142, #13260).
import {
  isOwnHumanOrCompanionStanding,
  MIND_FENCE,
  SECRETARY_WORDS,
  tool,
} from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { mindHandle } from "../shared/mindslice.ts";
import { type ActorTier, isMindRealmSync } from "./mind-realm.ts";
import { withFullCapMindCall } from "./ownmind.ts";
import { state } from "./transport.ts";

const READ_CASE_ACTIONS = new Set(["read", "history", "mine", "at", "?"]);
const ALLOWED_UPDATE_KEYS = new Set([
  "realm",
  "node_id",
  "basis_version",
  "open_room",
  "parent_room",
  "continues_room",
  "reasoning",
]);
const HANDLE_RE = /^[a-z0-9][a-z0-9._-]*$/;
const NUMERIC_ENTRY_KEY_RE = /^\[?\d+\]?$/;

function hasPositiveSinceCursor(raw: unknown): boolean {
  const s = String(raw ?? "")
    .trim()
    .replace(/^\[|\]$/g, "");
  return /^\d+$/.test(s) && Number(s) > 0;
}

/** Per-invocation lazy resolver for the confirmed account handle of this bridge session. */
export function createSecretaryOwnHandleResolver(): () => Promise<string | null> {
  let cached: Promise<string | null> | null = null;
  return () => {
    cached ??= resolveSecretaryOwnHandle();
    return cached;
  };
}

async function resolveSecretaryOwnHandle(): Promise<string | null> {
  const seatName = (state.standing?.name ?? "").trim();
  const seatPrefix = /^@([a-z0-9][a-z0-9._-]*):/i.exec(seatName)?.[1]?.toLowerCase() ?? null;
  if (seatPrefix && HANDLE_RE.test(seatPrefix)) return seatPrefix;
  try {
    const who = await withFullCapMindCall(
      (call) => call(tool("me"), { action: "whoami" }),
      "secretary-send",
    );
    if (who.isError) return null;
    const parsed = mindHandle(who.text)?.trim().toLowerCase() ?? null;
    return parsed && HANDLE_RE.test(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function guardSecretaryInnerCall(
  name: string,
  args: Record<string, unknown>,
  hasSeat: boolean,
  resolveOwnHandle: () => Promise<string | null>,
  opts?: { actorTier?: ActorTier; mindTarget?: boolean },
): Promise<string | null> {
  const tier = opts?.actorTier;
  if (tier && tier !== "root" && (opts?.mindTarget || isMindRealmSync(args.realm))) {
    if (name === tool("update")) return words(MIND_FENCE).refuseWrite(name, tier);
    if (name === tool("channel") && String(args.action ?? "").trim() !== "list") {
      return words(MIND_FENCE).refuseWrite(name, tier);
    }
    if (name === tool("case") && !READ_CASE_ACTIONS.has(String(args.action ?? "").trim())) {
      return words(MIND_FENCE).refuseWrite(name, tier);
    }
  }
  const W = words(SECRETARY_WORDS);
  if (name === tool("update")) {
    if (!hasSeat) return W.needSeat();
    const keys = Object.keys(args);
    if (!args.open_room || keys.some((k) => !ALLOWED_UPDATE_KEYS.has(k))) {
      return W.guardUpdateOnlyRoom();
    }
    return null;
  }
  if (name === tool("channel")) {
    const act = typeof args.action === "string" ? args.action.trim() : "";
    if (act === "list") return null;
    if (act !== "send") return W.guardChannelAction(act);
    if (!hasSeat) return W.needSeat();
    const ownHandle = await resolveOwnHandle();
    const target = String(args.standing ?? "").trim();
    if (!ownHandle || !isOwnHumanOrCompanionStanding(target, ownHandle)) {
      return W.guardChannelSendTarget();
    }
    return null;
  }
  if (name === tool("case")) {
    const act = String(args.action ?? "").trim();
    if (!READ_CASE_ACTIONS.has(act) && !hasSeat) return W.needSeat();
    if (act === "history") {
      const key = String(args.key ?? "").trim();
      if (NUMERIC_ENTRY_KEY_RE.test(key)) return W.guardNumericKey(key);
      const fromStart =
        args.from_start === true ||
        String(args.from_start ?? "")
          .trim()
          .toLowerCase() === "true";
      const hasSince = hasPositiveSinceCursor(args.since);
      if (fromStart || (!key && !hasSince)) return W.guardHistoryUnbounded();
    }
    if (act === "invite") {
      const karta = String(args.karta ?? "")
        .trim()
        .toLowerCase();
      if (karta === "me" || karta === "realm-owner") return W.guardInviteHuman();
    }
    if (act === "line" || act === "ask") {
      const key = String(args.key ?? "").trim();
      if (NUMERIC_ENTRY_KEY_RE.test(key)) return W.guardNumericKey(key);
    }
    if (act === "line") {
      const done = String(args.done ?? "");
      if (done.length > 200 || /[;\r\n]/.test(done)) return W.guardLineBadFormat();
    }
    if (act === "ask") {
      const karta = String(args.karta ?? "")
        .trim()
        .toLowerCase();
      if (karta === "me") return W.guardInviteHuman();
      const text = String(args.text ?? "");
      if (text.length > 580) return W.guardAskTooLong(text.length);
      const payload =
        args.payload && typeof args.payload === "object"
          ? (args.payload as Record<string, unknown>)
          : {};
      const form = String(payload.form ?? "");
      if ((form === "yes_no" || form === "choice") && !payload.recommendation) {
        return W.guardAskNeedRec();
      }
    }
  }
  return null;
}
