// The human's rules (shared/mindslice.ts, graph @nks/nks-dev, #9817) read by the session's own
// bridge as a service move — not the agent's work: after a compaction and at a root's start.
import { COVER, method } from "../delivery/index.ts";
import { findBindingUpward } from "../shared/binding.ts";
import type { Bridge } from "../shared/bridge-client.ts";
import { mindSlice, type MindSliceOptions } from "../shared/mindslice.ts";
import { standardsSlice } from "../shared/standardslice.ts";
import { textOf } from "./bridge-io.ts";

/** The platform's answer — no longer than this. */
const SLICE_MS = 10_000;

export async function armCompaction(bridge: Bridge | null): Promise<void> {
  await bridge
    ?.request(method("context-restored"), {}, { timeoutMs: 10_000, service: true })
    .catch(() => {});
}

/** Compaction opts into strict failures; root starts keep the default soft diagnostic (#9817). */
export async function sliceBy(
  bridge: Pick<Bridge, "request">,
  options: MindSliceOptions & { dir?: string | null | Promise<string | null> } = {},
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
  const bound = dir ? findBindingUpward(dir, { ...COVER, noMigrate: true }) : null;
  const standards = bound?.data.graph ? await standardsSlice(call, bound.data.graph) : null;
  return standards ? `${standards}\n\n${personal}` : personal;
}
