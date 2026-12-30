// What a request that brought no answer means for the caller: its cause in words, whether it
// could have applied, whether another knock is worth it, and the machine's down window
// (downwindow.ts). One judge for the call itself (transport.ts) and for the version asked
// before a session opens (versiongate.ts).
import { failed, type Knock, NEVER_LEFT } from "./downwindow.ts";
import { DownError, errorCode, errorMessage, UpstreamError } from "./errors.ts";
import { TLS_REFUSALS } from "./tls-refusals.ts";

/** `unsent` — the request that failed was not the call: whatever became of it, the call never left. */
export function networkFailure(
  e: unknown,
  knock: Knock,
  timeoutMs: number,
  unsent = false,
): UpstreamError {
  const timedOut = (e as { name?: string } | null)?.name === "TimeoutError";
  // Node says only «fetch failed» and keeps the cause in cause.code; the code
  // is what tells a dead DNS from a refused port from a reset, so it rides the text.
  const code = errorCode(e);
  const message = errorMessage(e);
  const tls = TLS_REFUSALS.has(code ?? "");
  const reason = timedOut
    ? `no answer within ${timeoutMs}ms`
    : (code && !message.includes(code) ? `${message} (${code})` : message) +
      (tls
        ? " — the server's certificate is not trusted on this machine (a corporate TLS " +
          "inspection?); give the bridge the organisation's CA in NODE_EXTRA_CA_CERTS"
        : "");
  // A connection that was never established carries nothing: the server never
  // saw the call. A timeout is the opposite — the request was on the wire and
  // only the answer is missing, so the write may well have landed (NEVER_LEFT, downwindow.ts).
  const neverLeft = !timedOut && (tls || NEVER_LEFT.has(code ?? ""));
  const outcome = neverLeft || unsent ? UpstreamError.NOT_SENT : UpstreamError.UNKNOWN;
  // A timeout already spent the whole deadline: repeating it multiplies the
  // wait, so only a connection that failed outright is worth another knock —
  // and not a certificate refusal, which fails the same way every time.
  const again = !timedOut && !tls;
  // A connection shut under the request, or a timeout, does not say the server is down:
  // an idle keep-alive the server closed fails the same way (#6630), and the call's own
  // repeat serves it (#4664) — no window opens for it. The window opens when nothing
  // answered at all: a connection that was never established (below), the front line's
  // 502/503/504 (downwindow.ts).
  const down = neverLeft && !tls;
  if (!down) {
    knock.release();
    return new UpstreamError(`upstream unreachable: ${reason}`, "network", null, outcome, again);
  }
  return new DownError(`upstream unreachable: ${reason}`, outcome, again, failed(knock, 0));
}
