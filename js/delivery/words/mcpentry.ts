// The OpenCode plugin switches off other MCP entries of this delivery in its session (MCP_ENTRY).
import type { Lang } from "../lang.ts";

export const MCP_ENTRY: Readonly<
  Record<Lang, { removed: (names: string) => string; kept: () => string }>
> = {
  en: {
    removed: (names) =>
      `Verstak MCP entries ${names} are switched off in this OpenCode session: the one path to the graph is the delivery plugin. The config file still holds them — remove them there (the bridge's doctor names the file).`,
    kept: () =>
      "Verstak: the plugin's bridge answered without graph tools — Verstak MCP entries of the config stay on as the path to the graph.",
  },
};
