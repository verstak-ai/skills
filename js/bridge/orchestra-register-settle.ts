// A run's registration is settled before any exit of it is judged (graph @nks/nks-dev, nodes
// #12904, #12941; LAB 10.12 on 32ad69f5 — Claude U10 and run 124828Z: a turn of a few seconds
// registered its seat while a long tact ran; the observer's pass, queued before the proof, saw the
// exit first and ended the row unseated, then `late registration … not bound`: no seat, no own
// revoke, the share judged without a seat). The proof is still read at the registration, while
// the process lives (orchestra-register-bind.ts); its writing waits for the tact's order, but
// every pass that judges exits and every tact first waits for the proofs in flight and lays them.
import { applyRegistered, proveRegistered, type RegisterProof } from "./orchestra-register-bind.ts";
import type { Registered } from "./register-hook.ts";

const inflight = new Set<Promise<void>>();
const proven: RegisterProof[] = [];

/** A daemon session registered a seat with its launch pair: its proof is read now. */
export function noteRegistered(
  authDir: string,
  reg: Registered,
  prove: typeof proveRegistered = proveRegistered,
): void {
  const p = prove(authDir, reg).then(
    (proof) => {
      if (proof) proven.push(proof);
    },
    () => {},
  );
  inflight.add(p);
  void p.finally(() => inflight.delete(p));
}

/** Wait for the proofs in flight and lay every proven one onto its row, in order. */
export async function settleRegistrations(authDir: string): Promise<void> {
  while (inflight.size) await Promise.all([...inflight]);
  for (const proof of proven.splice(0)) applyRegistered(authDir, proof);
}
