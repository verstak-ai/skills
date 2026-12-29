// One bounded observation on an existing MCP session (graph @nks/nks-dev, #15299).
// No tool call, workspace data, retry, or change to the result of the user's action.
import { addressHeader, addressVersion } from "./api/public-version.ts";
import { namedFetch } from "./http.ts";
import type { Through } from "./mcpsession.ts";

export type Milestone = "folder_prepared" | "agent_stood" | "no_realm";

export async function journeyPing(
  url: string,
  token: string,
  session: string,
  protocol: string,
  event: Milestone,
  through: Through,
): Promise<void> {
  try {
    const response = await through(() =>
      namedFetch(url, {
        method: "POST",
        redirect: "error",
        headers: {
          authorization: `Bearer ${token}`,
          "mcp-session-id": session,
          "mcp-protocol-version": protocol,
          [addressHeader]: addressVersion,
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          [event === "no_realm" ? "x-agent-stall" : "x-agent-step"]: event,
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: `journey-${event}`, method: "ping" }),
        signal: AbortSignal.timeout(1000),
      }),
    );
    await response.body?.cancel();
  } catch {
    // The local outcome is authoritative even when the observation is lost.
  }
}
