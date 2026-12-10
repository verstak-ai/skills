// The one-time word to the repository's holder after the old YAML cover of AGENTS.md was moved into
// the binding file .verstak.yaml (graph @nks/nks-dev, nodes #12940, #12949).
import type { Lang } from "../lang.ts";

export interface CoverMigrateWords {
  notice: (bindingFile: string, coverFile: string, dropped: string) => string;
}

export const COVER_MIGRATE: Readonly<Record<Lang, CoverMigrateWords>> = {
  en: {
    notice: (bindingFile, coverFile, dropped) =>
      `[${bindingFile} migration] The bridge moved the old cover from ${coverFile} to ${bindingFile}${
        dropped ? ` (dropped obsolete fields: ${dropped})` : ""
      } — check git status, run prepare if old local hooks remain, and commit the move.`,
  },
};
