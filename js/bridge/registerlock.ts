// One register of a seat in flight at a time: the api refuses a second register of the same seat
// while the first is open with 409 «raised concurrently» — and a launch's claim takes that refusal
// as terminal (claimdelivery.ts), every later call answering it. Seen on LAB (v8.25.0): pi's turn
// word, sent the moment the bridge said the seat was held, re-registered the standing beside the
// stand's own register. Every register the bridge sends — its own
// (registergate.ts) and a harness's raw one (deliver.ts) — waits here for the one before it of the
// same seat. Machine-wide in a daemon: the api's race is the seat's, whichever session sends.
import { normKarta, normName } from "./names.ts";

const tails = new Map<string, Promise<void>>();

/** The seat a register names, in one form whatever the caller's spelling. */
export const registerKey = (realm: unknown, karta: unknown, name: unknown): string =>
  `${String(realm ?? "")
    .trim()
    .toLowerCase()}|${normKarta(karta)}|${normName(name)}`;

/**
 * The register of this seat in flight or queued, settled; null — none. A re-registration in its
 * turn at the machine's gate never queues here: it leaves the gate and waits outside (giveway.ts).
 */
export const registerInFlight = (key: string): Promise<void> | null => tails.get(key) ?? null;

/** `send` once the register of the same seat before it has its answer (or failed). */
export function oneRegisterAtATime<T>(key: string, send: () => Promise<T>): Promise<T> {
  const before = tails.get(key) ?? Promise.resolve();
  const run = before.then(send);
  const tail = run.then(
    () => undefined,
    () => undefined,
  );
  tails.set(key, tail);
  void tail.then(() => {
    if (tails.get(key) === tail) tails.delete(key);
  });
  return run;
}

/** A harness's raw channel call: a register waits for its seat's in flight; any other goes now. */
export const rawRegister = <T>(a: Record<string, unknown>, send: () => Promise<T>): Promise<T> =>
  a.action === "register"
    ? oneRegisterAtATime(registerKey(a.realm, a.karta, a.name), send)
    : send();
