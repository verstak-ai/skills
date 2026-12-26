import { method, ORACLE_WORDS, tool as toolName } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { parseCapSet, resolveEffectiveCaps } from "../shared/mediator-lifecycle.ts";
import { resolveSessionCapabilities } from "../shared/session-caps.ts";
import type { createChildren } from "./children.ts";
import { STAND_TOOL } from "./satellite.ts";
import type { Slot } from "./slot.ts";

export const listedCollabOnly = (listed: readonly { name?: unknown }[]): boolean =>
  listed.some((t) => t.name === toolName("collab")) &&
  !listed.some((t) => t.name === toolName("case"));

export function rootAllowsOracle(
  root: string,
  dir: string | null,
  auth: string,
  listed: boolean,
  rootSlotProfile?: string,
): boolean {
  if (rootSlotProfile !== undefined) {
    return rootSlotProfile === "raw" ? listed : parseCapSet(rootSlotProfile).has("oracle");
  }
  const effective = resolveSessionCapabilities(
    root,
    () => (dir ? resolveEffectiveCaps(undefined, dir, auth) : undefined),
    auth,
  );
  if (effective === "raw") return listed;
  return effective ? parseCapSet(effective).has("oracle") : listed;
}

export async function resolveOracleExecution(o: {
  root: string;
  caller: string;
  agent: string;
  name: string;
  slot: Slot;
  rootSlot?: Slot;
  rootDir: () => Promise<string | null>;
  auth: string;
  hasOracleListed: boolean;
  children: ReturnType<typeof createChildren>;
}): Promise<{ slot: Slot; refusal?: string }> {
  let { slot } = o;
  if (
    o.root !== o.caller &&
    o.agent === "oracle-architect" &&
    slot.session !== o.caller &&
    slot.place
  )
    slot = o.children.childSlot(o.caller, slot, undefined, ["--capabilities", "oracle"]);
  if (o.name !== toolName("oracle")) return { slot };
  const rootAllows = rootAllowsOracle(
    o.root,
    await o.rootDir(),
    o.auth,
    o.hasOracleListed,
    o.rootSlot?.listedProfile,
  );
  if (o.root === o.caller)
    return rootAllows ? { slot } : { slot, refusal: words(ORACLE_WORDS).commandRootOracle() };
  if (o.agent === "oracle-architect") {
    if (slot.capabilities !== "oracle") slot = await o.children.narrowOracle(o.caller, o.rootSlot);
  } else if (!rootAllows) return { slot, refusal: words(ORACLE_WORDS).subagentOracleOnly() };
  return { slot };
}

export async function applySessionDirToCall(
  name: string,
  args: Record<string, unknown>,
  sessionID: string,
  slot: Slot,
  directoryOf: (session: string) => Promise<string | null>,
): Promise<void> {
  if (name === STAND_TOOL && args.context_restored !== true && !args.cwd) {
    const dir = (slot.dir ??= await directoryOf(slot.session ?? sessionID));
    if (dir) args.cwd = dir;
    return;
  }
  if (name === toolName("oracle")) {
    const dir = (slot.dir ??= await directoryOf(slot.session ?? sessionID));
    const prev =
      args.client_context &&
      typeof args.client_context === "object" &&
      !Array.isArray(args.client_context)
        ? (args.client_context as Record<string, unknown>)
        : {};
    args.client_context = {
      ...prev,
      session_id: String(sessionID),
      ...(dir ? { cwd: dir } : {}),
    };
  }
}

export async function sessionCall(
  name: string,
  args: Record<string, unknown>,
  session: string,
  slot: Slot,
  directoryOf: (session: string) => Promise<string | null>,
  evidenceFor: (session: string) => unknown,
) {
  await applySessionDirToCall(name, args, session, slot, directoryOf);
  const events = name === toolName("oracle") ? evidenceFor(session) : undefined;
  const staged =
    events && slot.session === session
      ? await slot.bridge
          .request(method("pulse"), { oracle_events: events }, { service: true, timeoutMs: 1500 })
          .catch(() => undefined)
      : undefined;
  const ref = (staged as { ref?: unknown } | undefined)?.ref;
  return {
    name,
    arguments: args,
    ...(typeof ref === "string" ? { _meta: { evidence_ref: ref } } : {}),
  };
}
