// The short refusal word for blocking question tools, kept apart for the light hook bundles
// (graph @nks/nks-dev, node #10397).
import type { Lang } from "../lang.ts";

export interface QuestionGuardWords {
  guard: () => string;
}

export const QUESTION_GUARD: Readonly<Record<Lang, QuestionGuardWords>> = {
  en: {
    guard: () => "Use a case ask card, not the blocking question tool.",
  },
};
