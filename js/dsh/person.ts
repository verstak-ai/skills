// A human input belongs to the root session, never to a seat selected by directory.
import { seamSocketPath } from "../shared/seam-entrance.ts";
import { sendHook } from "../shared/seam-hook-client.ts";
import { VERSION } from "../shared/version.ts";

export async function personSaid(
  authDir: string,
  session: string,
  observedAt: string,
): Promise<"taken" | "retry" | "refused"> {
  const reply = await sendHook(
    seamSocketPath(authDir),
    process.cwd(),
    `v${VERSION}+dsh-person`,
    { harness: "dsh", event: "PersonSaid", session_id: session, observed_at: observedAt },
    500,
  ).catch(() => null);
  return reply?.bound === true ? "taken" : reply?.person_refused ? "refused" : "retry";
}
