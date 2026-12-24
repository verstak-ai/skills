// The one place an agent is born (graph @nks/nks-dev, nodes #14646, #14655): the look at the
// consent and the start of the process are one tick, and nobody else asks a pass whether it is
// withheld at a birth. Whatever a maker tries — its first executable, a spare one, a second try
// without the parent — is another call here and looks again. What bears an agent: the bridge's own
// harness process, `orca agent launch`, `orca terminal create`, `bb thread spawn`; the return to a
// slept session (`bb thread tell` of the orchestrator, a terminal on the same session) comes here
// too, by its own pass. The clients that only ask or tidy (orchestra-orca.ts `run`,
// orchestra-bb.ts `bbRun`) refuse the words of a birth; the sources are held to it by
// ../tests/orchestra-birth.test.mjs.
import { type ChildProcess, spawn, type SpawnOptions } from "node:child_process";

import type { LaunchPass } from "./orchestra-pass.ts";
import { type Told, told } from "./orchestra-told.ts";

export interface Withheld {
  withheld: string;
}

/** The process, or why it may not be born now. Awaits nothing. */
export function bear(
  pass: LaunchPass,
  bin: string,
  argv: string[],
  options: SpawnOptions,
): ChildProcess | Withheld {
  const withheld = pass.withheld();
  return withheld ? { withheld } : spawn(bin, argv, { windowsHide: true, ...options });
}

/** A client that bears the agent and answers: the first of `bins` this machine has. */
export async function bearBy(
  pass: LaunchPass,
  bins: readonly string[],
  argv: string[],
  timeoutMs: number,
  { env = process.env, input }: { env?: NodeJS.ProcessEnv; input?: string } = {},
): Promise<Told & Partial<Withheld>> {
  let answer: Told = { code: "ENOENT", out: "", err: "" };
  for (const bin of bins) {
    const child = bear(pass, bin, argv, {
      env,
      stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
    });
    if ("withheld" in child) return { code: "withheld", out: "", err: "", ...child };
    answer = await told(child, timeoutMs, { input });
    if (answer.code !== "ENOENT") break;
  }
  return answer;
}

const BIRTHS = [
  ["agent", "launch"],
  ["terminal", "create"],
  ["thread", "spawn"],
  ["thread", "create"],
];

/** A client's words that bear an agent. */
export const bears = (argv: readonly string[]): boolean =>
  BIRTHS.some(([what, does]) => argv[0] === what && argv[1] === does);

/** What an asking client answers to them: nothing was started. */
export const NOT_HERE: Told = { code: "birth_without_pass", out: "", err: "" };
