// Words of the login subcommand (graph @nks/nks-dev, node #14646): a person's explicit sign-in.
import type { Lang } from "../lang.ts";

export interface LoginWords {
  usage: () => string;
  /** The sign-in is open in this machine's browser; the address — in case the tab did not open. */
  open: (url: string) => string;
  /** The same sign-in from another device; until — the hour the code lives to. */
  device: (link: string, code: string, until: string) => string;
  done: (account: string) => string;
  already: (account: string) => string;
  /** The call does not come from a terminal: there is nobody to ask. */
  noTerminal: (command: string) => string;
  /** source — where the personal token the bridge goes by lies. */
  tokenRefused: (source: string) => string;
  declined: () => string;
  failed: (error: string) => string;
}

export const LOGIN: Readonly<Record<Lang, LoginWords>> = {
  en: {
    usage: () => "login [--json] [--no-browser] [--auth-dir <dir>]",
    open: (url) => `The sign-in is open in the browser. If it is not, follow the link:\n  ${url}`,
    device: (link, code, until) =>
      `From another device: ${link}\n  code ${code}, valid until ${until}`,
    done: (account) => `Signed in: ${account}`,
    already: (account) => `Already signed in: ${account}`,
    noTerminal: (command) =>
      `Nobody is signed in, and this command runs outside a terminal. Run it in a terminal yourself: ${command}`,
    tokenRefused: (source) =>
      `The server refused the personal token from ${source}. Replace it, or remove it to sign in through the browser.`,
    declined: () => "The sign-in did not finish: it was declined or its page closed. Run it again.",
    failed: (error) => `The sign-in failed: ${error}`,
  },
};
