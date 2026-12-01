// Absorbed channel answers (ABSORB): socket and status addresses cut out.
import type { Lang } from "../lang.ts";

export interface AbsorbWords {
  socketHidden: () => string;
  statusHidden: () => string;
}

export const ABSORB: Readonly<Record<Lang, AbsorbWords>> = {
  en: {
    socketHidden: () => "(the bridge holds the socket address — it is not shown to the agent)",
    statusHidden: () => "(the bridge holds the status address)",
  },
};
