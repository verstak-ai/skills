// While the provider refuses turns, invitations get an explicit refusal in the
// bridge. Other words wait for recovery, leaving stop and teardown live (#15091).

export function createDelayedWakes(until: (id: string) => number) {
  const pending = new Map<
    string,
    { timer: ReturnType<typeof setTimeout>; words: Array<() => void> }
  >();
  let stopped = false;
  function forget(id: string): void {
    clearTimeout(pending.get(id)?.timer);
    pending.delete(id);
  }
  function resume(id: string): void {
    const batch = pending.get(id);
    forget(id);
    for (const word of batch?.words ?? []) word();
  }
  return {
    forget,
    resume,
    delay(id: string, word: () => void): boolean {
      const wait = until(id) - Date.now();
      if (wait <= 0) return false;
      if (stopped) return true;
      let batch = pending.get(id);
      if (!batch) {
        const timer = setTimeout(() => resume(id), wait);
        timer.unref?.();
        pending.set(id, (batch = { timer, words: [] }));
      }
      batch.words.push(word);
      return true;
    },
    stop() {
      stopped = true;
      for (const id of pending.keys()) forget(id);
    },
  };
}
