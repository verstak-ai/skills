// The prompt of the memory safety hook filter (#12994) — the bridge's only model prompt: the
// Oracle's and the Secretary's prompts live on the server (graph @nks/nks-dev, nodes #14805, #14859).
import type { Lang } from "./lang.ts";

export interface OraclePromptWords {
  memoryHookFilter: (trigger: "user_word" | "session_end") => string;
}

export const ORACLE_PROMPTS: Readonly<Record<Lang, OraclePromptWords>> = {
  en: {
    memoryHookFilter: (trigger) =>
      // The fast background safety memory filter: graph @nks/nks-dev, node #12994. Whose it is:
      // node #13150.
      `You are the fast background safety memory filter (trigger="${trigger}"). Inspect the clean visible dialogue exchange (without internal thinking or tool logs) and decide if the human stated, confirmed, or changed a durable decision, rule, constraint, or direction that must be persisted in graph memory.\n` +
      `Ignore routine tactical replies ("ok go ahead", "run tests", "show diff", greetings, pure questions).\n` +
      `Tell whose it is: target_realm="project" — this project's decision, rule, fact or change of course; target_realm="mind" — the human's own: their step-by-step way of solving tasks (a blueprint), a durable preference for how agents work with them (report form, planning, style), a cross-project working rule. The personal never goes to the project, the project's never to mind.\n` +
      `Return STRICTLY JSON: {"should_record":false} OR {"should_record":true,"target_realm":"project"|"mind","what":"... (for a way — every step in order)","why":"safety persistence of confirmed human decision","provenance":"human word in session: <short quote>"}`,
  },
};
