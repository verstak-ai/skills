// Frame types a door passes on (graph @nks/nks-dev, #14554). A type the bridge does not know is
// the server's service word, not mail: passed on, the OpenCode plugin and Monitor would open a
// turn on it, so it goes to the log alone.
import { type Frame } from "../shared/channel.ts";
import { log } from "./streams.ts";

const PASSED_ON = new Set(["message", "hello", "status", "life_check"]);

export function unknownType(frame: Frame | null): boolean {
  if (typeof frame?.type !== "string" || PASSED_ON.has(frame.type)) return false;
  log(`frame of an unknown type ${frame.type} — passed to no one`);
  return true;
}
