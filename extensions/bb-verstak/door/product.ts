// The names of this delivery the door needs. A copy of js/delivery/product.ts: BB builds this
// directory alone; js/tests/bb-door-names.test.mjs holds the two together.
import { homedir } from "node:os";
import { join } from "node:path";

export const PRODUCT = "verstak";
export const TITLE = { en: "Verstak" } as const;
export type Lang = keyof typeof TITLE;

/** The core's file in a release and where the core lies once installed. */
export const CORE_IN_RELEASE = `skills/verstak/scripts/${PRODUCT}-bridge.mjs`;
export const homeCore = (): string =>
  join(homedir(), `.${PRODUCT}-bridge`, `${PRODUCT}-bridge.mjs`);

/** What the core needs to run; the host's own runtime does not do. */
export const NODE_MIN = 22;

const SET = "verstak-ai/skills";
export const envName = (suffix: string): string => `${PRODUCT.toUpperCase()}_${suffix}`;
const fromEnv = (suffix: string, dflt: string): string =>
  process.env[envName(suffix)]?.trim() || dflt;
/** The same variables point the bridge itself elsewhere (js/bridge/releases.ts, update.ts). */
export const releasesPage = (): string =>
  fromEnv("BRIDGE_RELEASES_PAGE_URL", `https://github.com/${SET}/releases/latest`);
export const rawBase = (): string =>
  fromEnv("BRIDGE_RAW_URL", `https://raw.githubusercontent.com/${SET}`);
