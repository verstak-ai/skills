import { ORACLE_WORDS, tool as toolName } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { parseCapSet, resolveEffectiveCaps } from "../shared/mediator-lifecycle.ts";
import { resolveSessionCapabilities } from "../shared/session-caps.ts";
import type { createChildren } from "./children.ts";
import type { Slot } from "./slot.ts";

export function rootAllowsOracle(
  root: string,
  dir: string | null,
  auth: string,
  listed: boolean,
): boolean {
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
  const rootAllows = rootAllowsOracle(o.root, await o.rootDir(), o.auth, o.hasOracleListed);
  if (o.root === o.caller)
    return rootAllows ? { slot } : { slot, refusal: words(ORACLE_WORDS).commandRootOracle() };
  if (o.agent === "oracle-architect") {
    if (slot.capabilities !== "oracle") slot = await o.children.narrowOracle(o.caller, o.rootSlot);
  } else if (!rootAllows) return { slot, refusal: words(ORACLE_WORDS).subagentOracleOnly() };
  return { slot };
}
