// The MCP session changed under a call (SESSION_CHANGE): the write guard's reads start over.
import type { Lang } from "../lang.ts";

export const SESSION_CHANGE: Readonly<
  Record<Lang, { changed: (oldId: string, newId: string) => string }>
> = {
  en: {
    changed: (oldId, newId) =>
      `MCP session changed (${oldId} → ${newId}). Reads in the old session do not count for the write guard; reread the node before changing it.`,
  },
};
