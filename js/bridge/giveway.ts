// A return gives way at the machine's gate (returngate.ts; graph @nks/nks-dev, node #11375):
// nothing that itself waits for an initialize is waited for in a slot or as the probe — every
// initialize passes that same gate, and the two would hold each other for good. A knock that
// finds such a wait in its turn leaves the gate unsent, waits outside and comes again.
import { awaitPreinitialize, preinitializeWaiting } from "./preinitialize.ts";
import { log } from "./streams.ts";

/**
 * A knock's turn that sent nothing: it says nothing of the server — a probe's duty passes on
 * (returngate.ts), the session earns no «come back» mark (transport.ts throughReturn). `answer` —
 * the knock is over all the same (its move stopped, its call answered); none — it comes again.
 */
export class Unsent extends Error {
  readonly answer: { value: unknown } | null;
  constructor(answer: { value: unknown } | null = null) {
    super("the knock left the return gate unsent");
    this.answer = answer;
  }
}

/**
 * `knock` through the gate (`enter`), behind this session's initialize and whatever `held` names
 * now (null — nothing). Both are asked again in the turn itself, and the send follows with no
 * wait between.
 */
export async function givingWay<T>(
  enter: (knock: () => Promise<T>) => Promise<T>,
  knock: () => Promise<T>,
  held: () => Promise<void> | null = () => null,
): Promise<T> {
  for (;;) {
    await awaitPreinitialize();
    const before = held();
    if (before) {
      await before;
      continue; // an initialize may have begun meanwhile
    }
    try {
      return await enter(async () => {
        if (preinitializeWaiting() || held()) throw new Unsent();
        return knock();
      });
    } catch (e) {
      if (!(e instanceof Unsent)) throw e;
      if (e.answer) return e.answer.value as T;
      log("return gate: gave way unsent — this return waits outside the gate and comes again");
    }
  }
}
