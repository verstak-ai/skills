// Classify an observed process end (graph @nks/nks-dev, node #12822).
import type { Run } from "./orchestra-run-types.ts";

/** The run's process has ended — its end observed, or the client's exit closed the row: it
 * holds no launcher slot, whatever its state (#12863: rows hung in stopping ate the limit). */
export const processGone = (r: Run): boolean => !!r.process_end || r.closed === "client_exited";

/** `by` — the daemon closed the client itself (a confirmed close by a stop order, its own
 * reap): the end is a quench of ours, not the client's own exit. */
export function processEnd(r: Run, at: string, by?: string): NonNullable<Run["process_end"]> {
  const d = r.dsh;
  const session = d ? d.session : r.exec?.session;
  const exit = d?.exit;
  const code = exit && /^\d+$/.test(exit) ? Number(exit) : undefined;
  const signal = exit && /^SIG[A-Z0-9]+$/.test(exit) ? exit : undefined;
  // A headless stop sent ends the process by our hand even before its whole tree is seen gone.
  const quencher = d?.terminated ?? d?.signalled?.why ?? by;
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
