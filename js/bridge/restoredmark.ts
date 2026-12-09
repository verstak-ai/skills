// One restoration mark belongs to at most one in-flight POST per bridge session.
import { scoped } from "../shared/scope.ts";
import { CFG } from "./config.ts";
import { DownError, UpstreamError } from "./errors.ts";
import type { JsonRpcMessage } from "./types.ts";

const state = scoped(() => ({ pending: 0, serial: 0, active: null as Promise<void> | null }));

export function armRestored(): void {
  state.pending = ++state.serial;
}

export async function withRestoredCarrier(
  run: (carrier: {
    carry: () => boolean;
    answer: (message: JsonRpcMessage) => void;
  }) => Promise<void>,
  request: JsonRpcMessage,
): Promise<void> {
  let serial = 0;
  let sent = false;
  let release: (() => void) | undefined;
  const deadline = Date.now() + CFG.timeoutMs;
  while (state.active) {
    const remaining = deadline - Date.now();
    if (remaining <= 0)
      throw new UpstreamError(
        "restored context carrier timed out",
        "network",
        null,
        UpstreamError.NOT_SENT,
      );
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        state.active,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () =>
              reject(
                new UpstreamError(
                  "restored context carrier timed out",
                  "network",
                  null,
                  UpstreamError.NOT_SENT,
                ),
              ),
            remaining,
          );
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  if (state.pending) {
    serial = state.pending;
    state.active = new Promise<void>((resolve) => {
      release = resolve;
    });
  }
  try {
    const carrier = {
      carry() {
        sent = !!serial;
        return !!serial;
      },
      answer(message: JsonRpcMessage) {
        if (
          sent &&
          request.id !== undefined &&
          message.id === request.id &&
          (message.result !== undefined || message.error !== undefined) &&
          state.pending === serial
        )
          state.pending = 0;
      },
    };
    for (;;) {
      try {
        await run(carrier);
        break;
      } catch (e) {
        if (!(serial && !sent && e instanceof DownError && e.outcome === UpstreamError.NOT_SENT))
          throw e;
        const remaining = deadline - Date.now();
        if (remaining <= e.waitMs) throw e;
        await new Promise((resolve) => setTimeout(resolve, Math.max(1, e.waitMs)));
      }
    }
  } finally {
    if (serial) {
      state.active = null;
      release?.();
    }
  }
}
