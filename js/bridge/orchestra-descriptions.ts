// The launcher descriptions within one tact (graph @nks/nks-dev, nodes #14681, #11351): the bridge
// reads the person's mind when the tact has a use for them, never by the clock. Read fresh, at most
// once per tact, whoever needs them first — a call, a launch to go again, a refusal to name, a
// slept run a word has woken; the registration rides on every such reading (orchestra-autoreg.ts).
import { ORCHESTRA } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { inheritAuto } from "./orchestra-auto-inherit.ts";
import { noteCards } from "./orchestra-auto-words.ts";
import { registerDefaults } from "./orchestra-autoreg.ts";
import { unjudged } from "./orchestra-judged.ts";
import { type Launchers, readLaunchers } from "./orchestra-launchers.ts";
import { publicHomes, type ShortName } from "./orchestra-names.ts";
import type { DefaultScope } from "./orchestra-pass.ts";
import { callTurn } from "./orchestra-raise.ts";
import { untold } from "./orchestra-refuse.ts";
import { waiting } from "./orchestra-relaunch-admit.ts";
import type { Run } from "./orchestra-runs.ts";
import type { Reading } from "./orchestra-tact.ts";

/** `said` — the tact's lines: what was registered and which descriptions are refused; the latter
 * go to `seen` too, for status keeps them until the next reading. */
export function descriptions(
  authDir: string,
  mcpUrl: string,
  token: string,
  said: string[],
  seen: Reading,
  short: ShortName,
): () => Promise<Launchers> {
  let reading: Promise<Launchers> | undefined;
  const read = async (): Promise<Launchers> => {
    const ls = await publicHomes(await readLaunchers(mcpUrl, token), short);
    await inheritAuto(authDir, mcpUrl, token, ls);
    noteCards(authDir, ls);
    said.push(...(await registerDefaults(authDir, mcpUrl, token, ls)));
    seen.read = new Date().toISOString();
    seen.cards = ls.refused.map((r) =>
      words(ORCHESTRA).leadDescription(r.what, r.code, r.nodes?.join(", ")),
    );
    said.push(...seen.cards);
    return ls;
  };
  return () => (reading ??= read());
}

/** Whether the queue or the rows ask for the descriptions before any slept run is looked at. */
export const wanted = (
  authDir: string,
  start: Record<string, unknown>[],
  runs: Record<string, Run>,
  scope: DefaultScope,
  led: readonly string[],
): boolean =>
  unjudged(
    authDir,
    start.filter((row) => callTurn(row, runs, scope) === "raise"),
    runs,
  ) || Object.values(runs).some((r) => waiting(r) || untold(r, led) !== null);
