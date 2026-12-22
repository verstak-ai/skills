// A continuation that cannot return to its session ends the run (graph @nks/nks-dev, nodes
// #12748 → #12741, #12946; LAB 10.12 on 8.26.0: a continuation the harness refused rolled back to
// dormant and was retried every tact until the 3 h window). The harness's refusal of the return
// itself — a non-zero exit before the session event — ends the row at once; any other attempt in
// which the harness started and did not return (an unknown or signalled exit before the session,
// no session within the window) ends it at the third for the same waking word. A failure before
// the harness starts (its binary, its description, the tree, the spawn) is no attempt: the sleep
// stands and the word is tried again. The row ends `wake_failed_<code>`, not stopped by a hand:
// the role's next ownerless call inherits its admission, and the tree goes by the usual cleanup.
import { OWN_TAGS } from "./orchestra-headless.ts";
import type { Run } from "./orchestra-runs.ts";

/** Failed attempts of one word that end the run. */
export const WAKE_TRIES = 3;

const codeOf = (why: string): { tag: string; rest: string } | null => {
  if (why.startsWith("bb_")) return { tag: "bb", rest: why.slice(3) };
  const tag = OWN_TAGS.find((t) => why.startsWith(`${t}_`));
  return tag ? { tag, rest: why.slice(tag.length + 1) } : null;
};

/** The harness exited non-zero before naming the session: it refused the return itself. */
export const refusedResume = (why: string): boolean => {
  const c = codeOf(why);
  if (!c) return false;
  if (c.tag === "bb") return c.rest === "thread_missing" || /^tell_[1-9]\d*$/.test(c.rest);
  return /^exit_[1-9]\d*$/.test(c.rest);
};

/** The harness started and did not return to the session. */
const attempted = (why: string): boolean => {
  const c = codeOf(why);
  if (!c) return false;
  if (c.tag === "bb") return c.rest === "thread_missing" || c.rest.startsWith("tell_");
  return c.rest.startsWith("exit_") || c.rest === "no_session";
};

/** A continuation of `word` came back with `why` and the row slept again: true — the run ends. */
export function wakeFailed(r: Run, word: number, why: string): boolean {
  if (r.state !== "dormant" || !r.dormant || !attempted(why)) return false;
  const prev = r.dormant.wake_fails;
  const count = prev?.word === word ? prev.count + 1 : 1;
  if (refusedResume(why) || count >= WAKE_TRIES) {
    r.state = "ended";
    r.why = `wake_failed_${why}`;
    return true;
  }
  r.dormant = { ...r.dormant, wake_fails: { word, count } };
  return false;
}
