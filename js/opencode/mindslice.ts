// The human's rules (shared/mindslice.ts, graph @nks/nks-dev, #9817) read by the session's own
// bridge as a service move — not the agent's work: after a compaction and at a root's start.
import { COVER, COVER_MIGRATE, method } from "../delivery/index.ts";
import { findBindingUpward } from "../shared/binding.ts";
import type { Bridge } from "../shared/bridge-client.ts";
import { consumeCoverMigrationNotice } from "../shared/folderreg.ts";
import { forgetHolonSliceCache, holonSlice } from "../shared/holonslice.ts";
import { words } from "../shared/lang.ts";
import { isNarrowMediatorCaps, resolveEffectiveCaps } from "../shared/mediator-lifecycle.ts";
import { mindSlice, type MindSliceOptions, resolveMindListedRealm } from "../shared/mindslice.ts";
import { resolveSessionCapabilities } from "../shared/session-caps.ts";
import { forgetStandardsCache, standardsSlice } from "../shared/standardslice.ts";
import { textOf } from "./bridge-io.ts";

/** The platform's answer — no longer than this. */
const SLICE_MS = 10_000;

export async function armCompaction(bridge: Bridge | null): Promise<void> {
  if (bridge) forgetStandardsCache(bridge);
  forgetHolonSliceCache();
  await bridge
    ?.request(method("context-restored"), {}, { timeoutMs: 10_000, service: true })
    .catch(() => {});
}

/** Compaction opts into strict failures; root starts keep the default soft diagnostic (#9817). */
export async function sliceBy(
  bridge: Pick<Bridge, "request">,
  options: MindSliceOptions & {
    dir?: string | null | Promise<string | null>;
    authDir?: string;
    seatedRole?: string | null;
  } = {},
): Promise<string> {
  const call = async (name: string, args: Record<string, unknown>) => {
    const got = (await bridge.request(
      "tools/call",
      { name, arguments: args },
      { timeoutMs: SLICE_MS, service: true },
    )) as { isError?: boolean; structuredContent?: unknown } | null;
    return { isError: !!got?.isError, text: textOf(got), structured: got?.structuredContent };
  };
  const personal = await mindSlice(call, { ...options, cacheKey: bridge });
  const dir = await options.dir;
  const bound = dir ? findBindingUpward(dir, COVER, options.authDir) : null;
  const standards = bound?.data.graph
    ? await standardsSlice(call, resolveMindListedRealm(bound.data.graph), {
        narrow: options.narrow,
        cacheKey: bridge,
      })
    : null;
  const holon = bound?.data.holon
    ? await holonSlice(call, {
        realm: resolveMindListedRealm(bound.data.graph ?? ""),
        holon: String(bound.data.holon),
        narrow: options.narrow,
      })
    : null;
  const role = options.seatedRole?.replace(/^#/, "");
  const steward = bound?.data.agent_role ? String(bound.data.agent_role).replace(/^#/, "") : "";
  const mig =
    !options.strict && bound && COVER.bindingFile && role && role === steward
      ? consumeCoverMigrationNotice(bound.dir, options.authDir)
      : null;
  const migWord =
    mig && COVER.bindingFile
      ? words(COVER_MIGRATE).notice(COVER.bindingFile, COVER.file, mig.dropped.join(", "))
      : null;
  return [migWord, holon, standards, personal].filter(Boolean).join("\n\n");
}

export interface RulesDoors {
  satellite: (s: string) => boolean;
  bridgeOf: (s: string) => Bridge | null;
  heldRole: (s: string) => string | null;
  rootOf: (s: string) => Promise<string>;
  directoryOf: (s: string) => string | null | Promise<string | null>;
  authDir: () => string;
  noSatelliteSlice: (s: string) => void;
}

/** A narrow oracle session without raw graph tools (#13150): the foot points at the oracle. */
const narrowOf = (s: string, dir: string | null, authDir: string): boolean =>
  !!dir &&
  isNarrowMediatorCaps(
    resolveSessionCapabilities(s, () => resolveEffectiveCaps(undefined, dir, authDir), authDir),
  );

export function createRulesReader(
  d: RulesDoors,
): (s: string, strict?: boolean) => Promise<string> | null {
  const dirOf = async (s: string): Promise<{ dir: string | null; narrow: boolean }> => {
    const dir = await d.directoryOf(s);
    return { dir, narrow: narrowOf(s, dir, d.authDir()) };
  };
  return (s, strict = false) => {
    if (!d.satellite(s)) {
      const bridge = d.bridgeOf(s);
      return bridge
        ? dirOf(s).then(({ dir, narrow }) =>
            sliceBy(bridge, {
              strict,
              narrow,
              dir,
              authDir: d.authDir(),
              seatedRole: strict ? null : d.heldRole(s),
            }),
          )
        : null;
    }
    return d.rootOf(s).then(async (root) => {
      const bridge = root !== s ? d.bridgeOf(root) : null;
      if (bridge) return sliceBy(bridge, { strict, ...(await dirOf(s)) });
      d.noSatelliteSlice(s);
      return "";
    });
  };
}
