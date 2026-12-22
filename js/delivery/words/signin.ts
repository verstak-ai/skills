// Words of the built-in tool (bridge/handshakeanswer.ts): Codex sees it in place of the server's
// list when that list could not be had — sign-in, network, a server refusal — and none is saved.
import type { Lang } from "../lang.ts";

export interface SignInToolWords {
  description: () => string;
}

export const SIGN_IN_TOOL: Readonly<Record<Lang, SignInToolWords>> = {
  en: {
    description: () =>
      "Verstak is not connected yet. Call this tool: the answer says what to do — usually it carries a sign-in " +
      "link, hand it to the user. If the other tools do not appear after that, open a new Codex session.",
  },
};
