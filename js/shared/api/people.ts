// The authenticated account (graph @nks/nks-dev, node #13086).
import { positiveSeq } from "../public-address.ts";
import { type Answer, areaRoot, type Init, read, rowOf } from "./door.ts";
export function whoami(base: string, init: Init): Promise<Answer<string | null>> {
  return read(`${areaRoot(base, "people")}/whoami`, "GET", init, (value) => {
    const seq = rowOf(value)?.user_seq;
    return positiveSeq(seq) ? String(seq) : null;
  });
}
