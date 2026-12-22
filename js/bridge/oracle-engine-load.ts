// Bundle v1 loader and authenticated callerStanding builder (#13312, #13345, #13357, #13469, #13470, #13537).
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { envName } from "../delivery/index.ts";
import { lang } from "../shared/lang.ts";
import { envOf } from "../shared/scope.ts";
import { type OracleClientContext, type OracleSessionContext } from "./oracle-context.ts";
import type * as OracleBundle from "./oracle-engine-api.d.mts";

/** The dev flag of the local engine; marks and turn ends are kept only where it is set (turn-person.ts). */
export const oracleEnginePath = (): string | undefined =>
  envOf(envName("ORACLE_ENGINE_PATH")) || undefined;

const MICRO_SKILL_STAGES = ["situation", "L0", "L2", "L3", "L4"] as const;

function parseNodeRef(
  realm: string,
  raw: string | null | undefined,
): OracleBundle.NodeRef | undefined {
  const digits = String(raw ?? "")
    .trim()
    .replace(/^#/, "");
  if (!/^\d+$/.test(digits)) return undefined;
  const seq = Number(digits);
  return Number.isSafeInteger(seq) && seq > 0 ? { realm, seq } : undefined;
}

export function buildCallerStanding(
  input: {
    realm: string;
    client_context: OracleClientContext;
    context: OracleSessionContext;
  },
  opts: { allowWrite?: boolean; isMind?: boolean; personAttested?: boolean } = {},
): OracleBundle.CallerStanding {
  const allowWrite = opts.allowWrite ?? true;
  const role = parseNodeRef(input.realm, input.context.role);
  const holon = parseNodeRef(input.realm, input.context.holon);
  const standing = (input.context.seat || "").trim() || "unseated";
  const delegated =
    input.client_context.actor_tier === "subagent" ||
    input.client_context.actor_tier === "spawned_worker";
  const tier: NonNullable<OracleBundle.CallerStanding["tier"]> = delegated
    ? "worker"
    : opts.isMind && opts.personAttested
      ? "person"
      : role || holon
        ? "steward"
        : "unknown";
  const instruments: OracleBundle.StandingInstrument[] = allowWrite ? ["read", "write"] : ["read"];
  return {
    standing,
    ...(role ? { role } : {}),
    ...(holon ? { holon } : {}),
    tier,
    instruments,
  };
}

export async function loadOracleBundle(path: string, dir: string): Promise<typeof OracleBundle> {
  const bundle = (await import(pathToFileURL(resolve(dir, path)).href)) as Partial<
    typeof OracleBundle
  >;
  if (bundle.ORACLE_ENGINE_API_VERSION !== 1)
    throw new Error("unsupported ORACLE_ENGINE_API_VERSION");
  for (const key of ["createGraphPort", "createOverlayGraphPort", "createOracleEngine"] as const)
    if (typeof bundle[key] !== "function") throw new Error(`missing export ${key}`);
  for (const key of ["ORACLE_ENGINE_MICRO_SKILLS", "TACT_PROMPT_CATALOG"] as const)
    if (!bundle[key] || typeof bundle[key] !== "object") throw new Error(`missing export ${key}`);
  const skills = bundle.ORACLE_ENGINE_MICRO_SKILLS as Record<string, unknown>;
  if ("L1" in skills) throw new Error("unexpected legacy L1 in ORACLE_ENGINE_MICRO_SKILLS");
  for (const stage of MICRO_SKILL_STAGES)
    if (!(stage in skills)) throw new Error(`missing micro-skill ${stage}`);
  const prompts = bundle.TACT_PROMPT_CATALOG as Record<string, unknown>;
  if (!prompts[lang()]) throw new Error("incomplete TACT_PROMPT_CATALOG");
  return bundle as typeof OracleBundle;
}
