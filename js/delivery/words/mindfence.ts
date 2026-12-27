// The words of the mechanical fence on the personal mind memory and account settings in
// delegated subagent sessions (satellite_of) and background workers (spawned_for /
// .worktrees/orchestra-*) (graph @nks/nks-dev: #13171, #13173, #13174).
import type { Lang } from "../lang.ts";

export type DelegatedTier = "subagent" | "spawned_worker";

export interface MindFenceWords {
  unconfirmed: (address: string) => string;
  refuseWrite: (toolName: string, tier: DelegatedTier) => string;
  refuseOracleWrite: (tier: DelegatedTier) => string;
  guardOracle: (toolName: string, tier: DelegatedTier) => string;
  refuseCompanionPromptWrite: (toolName: string) => string;
  /** A mediator's call is free text: the bridge cannot tell a read from a write, so all is closed. */
  refuseMediator: (toolName: string, tier: DelegatedTier) => string;
}

const enTier = (tier: DelegatedTier): string =>
  tier === "subagent" ? "satellite_of subagent" : "spawned_for background worker";

export const MIND_FENCE: Readonly<Record<Lang, MindFenceWords>> = {
  en: {
    unconfirmed: (address) =>
      `The bridge could not confirm that ${address} is a project, so you could not take a seat. Check the graph address and try again.`,
    refuseWrite: (toolName, tier) =>
      `Refused (personal memory fence): delegated session (${enTier(tier)}) has strictly read-only access to the personal mind slice; mutating personal mind or account settings (${toolName}) requires a primary session or Companion acting on the human's direct word.`,
    refuseOracleWrite: (tier) =>
      `Refused (personal memory fence): delegated session (${enTier(tier)}) runs on a relayed brief and has strictly read-only access to the personal mind slice; writing to personal mind or account settings is forbidden. Return the question to your caller.`,
    guardOracle: (toolName, tier) =>
      `ORACLE GUARD (mind): delegated session (${enTier(tier)}) has read-only access to personal mind; write tool ${toolName} on mind is mechanically closed.`,
    refuseCompanionPromptWrite: (toolName) =>
      `Refused (Companion prompt protection): Companion instructions (attrs.slice="companion") in personal mind can only be set directly by the human (at /me/companion or via /prompt in Telegram); writing or editing via ${toolName} is mechanically closed for agents and mediators.`,
    refuseMediator: (toolName, tier) =>
      `Refused (personal memory fence): for a delegated session (${enTier(tier)}) ${toolName} on the personal mind graph is closed whole, reads included: the bridge cannot tell a request in words from a write. Nothing was sent or written. Ask your caller for what you need from there.`,
  },
};
