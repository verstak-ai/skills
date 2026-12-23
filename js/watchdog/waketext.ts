// The `wake-text` subcommand: a JSON array of kept watchdog-exit payloads on stdin, one text on
// stdout (graph @nks/nks-dev, #14555). The BB plugin calls it when a thread becomes free, so the
// layout has one home here and the plugin carries no copy of it. Local: no server, no seat.
import { readFileSync } from "node:fs";

import { setLang } from "../shared/lang.ts";
import { joinPayloads } from "../shared/wakeparts.ts";

export function runWakeText(argv: string[]): void {
  const at = argv.indexOf("--lang");
  if (at !== -1) setLang(argv[at + 1]);
  try {
    const got: unknown = JSON.parse(readFileSync(0, "utf8"));
    if (!Array.isArray(got) || !got.every((x) => typeof x === "string"))
      throw new Error("wake-text: a JSON array of strings is expected on stdin");
    process.stdout.write(joinPayloads(got) + "\n");
  } catch (e) {
    process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
    process.exitCode = 2;
  }
}
