// The agreement on public addresses before a session opens (graph @nks/nks-dev, node #15413).
// The version is asked under the knock of the initialize it goes before, so its failure is that
// knock's failure: a server that is down is named by its cause, opens the machine's down window
// and lets the handshake stand on the last server answer, exactly as the initialize itself would.
import { requirePublicVersion, VERSION_MS, WrongVersion } from "../shared/api/service.ts";
import {
  answered as windowAnswered,
  DOWN_HTTP,
  downHttp,
  type Knock,
  retryAfterMs,
} from "./downwindow.ts";
import { closedUnder, UpstreamError } from "./errors.ts";
import { networkFailure } from "./netfailure.ts";

/** Resolves when the server speaks the bridge's format; the knock then goes on to the initialize. */
export async function agreeVersion(serverUrl: string, knock: Knock): Promise<void> {
  const ask = (): Promise<void> => requirePublicVersion(serverUrl);
  try {
    // A pooled connection the server had closed (#6630): the question applies nothing — once more.
    await ask().catch((e: unknown) => {
      if (!closedUnder(e)) throw e;
      return ask();
    });
  } catch (e) {
    if (!(e instanceof WrongVersion)) throw networkFailure(e, knock, VERSION_MS, true);
    if (DOWN_HTTP.has(e.status)) {
      const down = downHttp(
        knock,
        e.status,
        "service_unavailable",
        retryAfterMs(e.retryAfter, e.body),
      );
      down.outcome = UpstreamError.NOT_SENT; // the version was refused, the initialize never left
      throw down;
    }
    windowAnswered(knock);
    throw new UpstreamError(e.message, "version", null, UpstreamError.NOT_SENT);
  }
}
