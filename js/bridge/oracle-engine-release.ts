// Release build stub: local oracle-engine dev delegation never ships in release bundles
// (graph @nks/nks-dev: #14980). Replaced for ./oracle-engine.ts by js/build.mjs on release builds.
export const oracleEnginePath = (): string | undefined => undefined;
export const recordDevPersonMark = (
  _authDir: string,
  _sid: string | null | undefined,
  _iso: string,
): void => {};
export const recordDevTurnEnd = (
  _authDir: string,
  _sid: string | null | undefined,
  _iso: string,
): void => {};
export const latestDevPersonMark = (
  _authDir: string,
  _sid: string | null | undefined,
  _openedAfter: number | undefined,
  _now?: number,
): number | undefined => undefined;
export async function localOracleReply(): Promise<never> {
  throw new Error("local oracle-engine dev delegation is not included in release builds");
}
