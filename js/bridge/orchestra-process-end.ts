// Classify an observed process end (graph @nks/nks-dev, node #12822).
import type { Run } from "./orchestra-run-types.ts";

/** `by` — the daemon closed the client itself (a confirmed close by a stop order, its own
 * reap): the end is a quench of ours, not the client's own exit. */
export function processEnd(r: Run, at: string, by?: string): NonNullable<Run["process_end"]> {
  const d = r.dsh;
  const session = d ? d.session : r.exec?.session;
  const exit = d?.exit;
  const code = exit && /^\d+$/.test(exit) ? Number(exit) : undefined;
  const signal = exit && /^SIG[A-Z0-9]+$/.test(exit) ? exit : undefined;
  const quencher = d?.terminated ?? by;
  const kind = quencher
    ? "quenched"
    : code !== undefined
      ? code === 0
        ? "exited"
        : "crashed"
      : signal
        ? "crashed"
        : "unknown";
  return {
    kind,
    at,
    ...(code !== undefined ? { code } : {}),
    ...(signal ? { signal } : {}),
    ...(quencher ? { by: quencher } : {}),
    ...(session ? { session } : {}),
  };
}
