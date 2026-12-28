// One attempt per harness session, including daemon-hosted sessions (#15299).
import { journeyPing } from "../shared/journey.ts";
import { scoped } from "../shared/scope.ts";
import { CFG } from "./config.ts";
import { S } from "./stagecount.ts";
import { inBoundFolder } from "./stageword.ts";
import { bearer, state } from "./transport.ts";
import { throughWindow } from "./windowfetch.ts";

const sent = scoped(() => ({ agent_stood: false, no_realm: false }));

export function reportEntry(event: "agent_stood" | "no_realm"): void {
  if (sent[event]) return;
  if (event === "no_realm" && (state.standing || CFG.satellite || inBoundFolder(S.folder))) return;
  const { sessionId, protocolVersion } = state;
  const token = bearer();
  if (!sessionId || !protocolVersion || !token) return;
  sent[event] = true;
  void journeyPing(CFG.serverUrl, token, sessionId, protocolVersion, event, throughWindow);
}
