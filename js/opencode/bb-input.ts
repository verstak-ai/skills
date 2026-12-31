// BB delivers its notices and the parked seat's wake as user prompts without channel
// metadata (graph @nks/nks-dev, #15776). This only classifies activity, never authority.
import { LISTEN } from "../delivery/index.ts";

export function bbNotice(text: string): boolean {
  const body = text.replace(/^<system_instructions>[\s\S]*?<\/system_instructions>\s*/, "").trim();
  if (/^\[bb system\](?:\r?\n|$)/.test(body)) return true;
  const seat = /^\[[^\s]+ · ([^\]\r\n]+)\]/.exec(body)?.[1];
  return !!seat && Object.values(LISTEN).some((words) => words.bbAsleep(seat) === body);
}
