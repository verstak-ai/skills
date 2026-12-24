// Role-based model slot resolution and error extraction for local mediators
// (graph @nks/nks-dev, nodes #13161, #13164, #13254, #13449).
import { type CompanionModelSlot, type CompanionProfile } from "../shared/api/models.ts";
import type { ModelSlotRole } from "./oracle-engine-api.d.mts";
import { isPersonalByokModel, type ModelTier, type UsageSource } from "./oracle-router.ts";

/** The slot's personal model another role may borrow: its main one first, then its backup (#14604). */
function personalByokOf(slot?: CompanionModelSlot): string | null {
  if (slot?.model && isPersonalByokModel(slot.model)) return slot.model;
  if (slot?.backup_model && isPersonalByokModel(slot.backup_model)) return slot.backup_model;
  return null;
}

const appendUnique = (out: string[], id?: string | null): void => {
  const trimmed = id?.trim();
  if (trimmed && !out.includes(trimmed)) out.push(trimmed);
};

/**
 * Resolve ordered candidate models for an oracle-engine tact role from `/models/v1/me/companion`
 * (`slots` + admin `defaults`), with zero hardcoded model identifiers (#13164, #13449).
 */
export function roleQueueFor(profile: CompanionProfile | null, role: ModelSlotRole): string[] {
  const slots = profile?.slots;
  const defaults = profile?.defaults;
  const userSlot = slots?.[role];
  const defaultSlot = defaults?.[role];
  const fallbackUser =
    role === "oracle_read" && !userSlot?.model && !userSlot?.backup_model
      ? slots?.oracle
      : role === "oracle" && !userSlot?.model && !userSlot?.backup_model && slots === undefined
        ? profile?.model
          ? { model: profile.model, backup_model: null }
          : undefined
        : undefined;
  const effectiveUser = userSlot?.model || userSlot?.backup_model ? userSlot : fallbackUser;
  const fallbackDefault =
    role === "oracle_read" && !defaultSlot?.model && !defaultSlot?.backup_model
      ? defaults?.oracle
      : undefined;
  const effectiveDefault =
    defaultSlot?.model || defaultSlot?.backup_model ? defaultSlot : fallbackDefault;
  const inheritedByok =
    role === "oracle_read" && effectiveUser === userSlot && !userSlot?.backup_model
      ? personalByokOf(slots?.oracle)
      : null;
  const out: string[] = [];
  if (effectiveUser?.model) {
    appendUnique(out, effectiveUser.model);
    appendUnique(out, effectiveUser.backup_model ?? inheritedByok);
    appendUnique(out, effectiveDefault?.model);
    appendUnique(out, effectiveDefault?.backup_model);
  } else if (effectiveUser?.backup_model) {
    appendUnique(out, effectiveDefault?.model);
    appendUnique(out, effectiveUser.backup_model);
    appendUnique(out, effectiveDefault?.backup_model);
  } else {
    appendUnique(out, effectiveDefault?.model);
    appendUnique(out, effectiveDefault?.backup_model);
  }
  return out;
}

/** Resolve primary + backup models from /models/v1/me/companion by semantic tact role (#13161, #13164). */
export function slotPairFor(
  profile: CompanionProfile | null,
  tier: ModelTier,
  usageSource?: UsageSource,
): { primary: string | null; backup: string | null } {
  const slots = profile?.slots;
  const isClassify =
    usageSource === "oracle.classify" || usageSource === "secretary.triage" || tier === "decision";
  if (isClassify) {
    const cls = slots?.classifier;
    const parentByok = usageSource?.startsWith("secretary.")
      ? personalByokOf(slots?.secretary)
      : (personalByokOf(slots?.oracle_read) ?? personalByokOf(slots?.oracle));
    return {
      primary: cls?.model || null,
      backup: cls?.backup_model || parentByok || null,
    };
  }
  if (usageSource?.startsWith("secretary.")) {
    const sec = slots?.secretary;
    return { primary: sec?.model || null, backup: sec?.backup_model || null };
  }
  if (usageSource === "oracle.read") {
    const rd = slots?.oracle_read;
    const wr = slots?.oracle;
    if (rd?.model || rd?.backup_model) {
      return {
        primary: rd.model || null,
        backup: rd.backup_model || personalByokOf(wr) || null,
      };
    }
  }
  const ora = slots?.oracle;
  const legacyRoot = slots === undefined ? (profile?.model ?? null) : null;
  return { primary: ora?.model || legacyRoot || null, backup: ora?.backup_model || null };
}

export function extractErrorDetail(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return "empty response";
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    const err = parsed?.error;
    if (typeof err === "string" && err.trim()) return err.trim().slice(0, 220);
    if (err && typeof err === "object") {
      const obj = err as Record<string, unknown>;
      const msg = typeof obj.message === "string" ? obj.message.trim() : "";
      const code =
        typeof obj.code === "string"
          ? obj.code.trim()
          : typeof obj.type === "string"
            ? obj.type.trim()
            : "";
      if (msg && code && !msg.toLowerCase().includes(code.toLowerCase()))
        return `${code}: ${msg}`.slice(0, 220);
      if (msg || code) return (msg || code).slice(0, 220);
    }
    if (Array.isArray(parsed?.errors) && parsed.errors[0] && typeof parsed.errors[0] === "object") {
      const first = parsed.errors[0] as Record<string, unknown>;
      const msg = typeof first.message === "string" ? first.message.trim() : "";
      const rule = typeof first.rule === "string" ? first.rule.trim() : "";
      if (msg && rule && !msg.toLowerCase().includes(rule.toLowerCase()))
        return `${rule}: ${msg}`.slice(0, 220);
      if (msg || rule) return (msg || rule).slice(0, 220);
    }
    if (typeof parsed?.message === "string" && parsed.message.trim()) {
      return parsed.message.trim().slice(0, 220);
    }
  } catch {
    /* plain text body */
  }
  return trimmed.replace(/\s+/g, " ").slice(0, 220);
}
