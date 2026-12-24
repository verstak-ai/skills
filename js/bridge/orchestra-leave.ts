// The daemon leaving for its successor (graph @nks/nks-dev, node #14533): no tact and no exit pass
// starts any more, a running one stops as for a caller that left, and the successor rises once it
// is over — it reads a registry that already names our own stop orders. One daemon, one process.

/** How long a successor waits for a tact in flight; past it the registry's lock alone holds. */
const LEAVE_MS = 15_000;

const leaving = { gone: false, settled: (): Promise<unknown> => Promise.resolve() };

/** The daemon's serve names what must be over before the successor rises. */
export const settledBy = (tact: () => Promise<unknown>): void => {
  leaving.settled = tact;
};
export const isLeaving = (): boolean => leaving.gone;

/** Gone when the caller left or the daemon leaves. */
export const goneOrLeaving = (gone?: { gone: boolean }): { gone: boolean } => ({
  get gone() {
    return leaving.gone || gone?.gone === true;
  },
});

export function leaveOrchestra(): Promise<unknown> {
  leaving.gone = true;
  return Promise.race([leaving.settled(), new Promise((resolve) => setTimeout(resolve, LEAVE_MS))]);
}
