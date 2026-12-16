// The unsupported-cover warning and the AGENTS.md byte warning (CONTRACT_WORDS; graph
// @nks/nks-dev, nodes #9786, #13258): the warning is said once at an explicit entry over a cover
// below CONTRACT_SUPPORT.minimum, and the byte warning over AGENTS_BUDGET.warnBytes (the file is
// never auto-modified); the old hooks stay, the stamp is not
// bumped; the binding is .verstak.yaml, and prepare carries the old block over and takes the old
// local hooks off (graph @nks/nks-dev, nodes #12885, #12949).
import { AGENTS_BUDGET } from "../contract.ts";
import type { Lang } from "../lang.ts";
import { COVER } from "../patterns/cover.ts";

export interface ContractWords {
  unsupported: (n: number) => string;
  /** The AGENTS.md byte warning (graph @nks/nks-dev, node #13258): the file is over the warn
   * ceiling; never auto-modified — the owner trims the duplicated methodology prose on request. */
  agentsOversize: (bytes: number, maxBytes?: number, warnBytes?: number) => string;
}

export const CONTRACT_WORDS: Readonly<Record<Lang, ContractWords>> = {
  en: {
    unsupported: (n: number): string =>
      `The folder carries an old cover (contract ${n}); old hooks have not been removed. The folder's binding is ${COVER.bindingFile}: \`prepare --ensure\` carries the old block over and takes the old local hooks off`,
    agentsOversize: (
      bytes: number,
      maxBytes: number = AGENTS_BUDGET.maxBytes,
      warnBytes: number = AGENTS_BUDGET.warnBytes,
    ): string =>
      `Warning: ${COVER.file} is ${bytes} bytes (${
        bytes > maxBytes
          ? `above the ${warnBytes}-byte / 24 KB Antigravity agy rule ceiling and the ${maxBytes}-byte / 32 KiB Codex project_doc_max_bytes budget — harnesses silently truncate larger files`
          : `above the ${warnBytes}-byte / 24 KB Antigravity agy rule ceiling — Antigravity silently truncates larger files; Codex's project_doc_max_bytes ceiling is ${maxBytes} bytes, not exceeded`
      }); on the owner's request, trim duplicated methodology prose out of ${COVER.file} (never auto-modified).`,
  },
};
