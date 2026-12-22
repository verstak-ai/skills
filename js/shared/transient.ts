// A read lost to a network reset is retried (graph @nks/nks-dev, node #13631, #9817):
// a slice read on stand must not vanish for the session because one socket broke mid-answer.
// Only reads ride this wrapper — a write's lost answer is an unknown outcome, never repeated.
import type { MindCall } from "./mindslice.ts";

// Only a break mid-answer: an unreachable or hanging server (ECONNREFUSED, ETIMEDOUT) is not
// retried — the stand would wait out several timeouts per read for nothing.
const TRANSIENT = /ECONNRESET|EPIPE|socket hang up|stream broke/i;

/** Whether an error text names a transport fault rather than a refusal of the graph. */
export const isTransient = (text: string): boolean => TRANSIENT.test(text);

/** The same read call, retried up to `tries` times on a transport fault (thrown or returned). */
export function retryingReads(call: MindCall, tries = 3, pauseMs = 300): MindCall {
  return async (name, args) => {
    for (let i = 1; ; i++) {
      try {
        const got = await call(name, args);
        if (!got.isError || !isTransient(got.text) || i >= tries) return got;
      } catch (e) {
        if (!isTransient(String((e as Error)?.message ?? e)) || i >= tries) throw e;
      }
      await new Promise((r) => setTimeout(r, pauseMs * i));
    }
  };
}
