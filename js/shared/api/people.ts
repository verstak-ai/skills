// The authenticated account (graph @nks/nks-dev, node #13086).
import { type Answer, areaRoot, type Init, read, rowOf } from "./door.ts";

/** The id is the account UUID, not a standing or a handle. */
export function whoami(base: string, init: Init): Promise<Answer<string | null>> {
  return read(`${areaRoot(base, "people")}/whoami`, "GET", init, (value) => {
    const id = rowOf(value)?.id;
    return typeof id === "string" ? id : null;
  });
}
