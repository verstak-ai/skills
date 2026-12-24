// Whether a name written by the human is this machine's (graph @nks/nks-dev, nodes #10096, #14836):
// what `hostname` prints, in any case. The bridge has this one comparison.
import { hostname } from "node:os";

export function isThisHost(name: string | null | undefined): boolean {
  const here = hostname().trim().toLowerCase();
  return here !== "" && (name ?? "").trim().toLowerCase() === here;
}
