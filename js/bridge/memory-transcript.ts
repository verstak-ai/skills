// Visible transcript window and failed-oracle tool_result filter for memory-sync (#12994, #13537).
import { extractVisibleSpokenEntry, readTranscriptTailBytes } from "./oracle-context.ts";

export type SpokenEntry = NonNullable<ReturnType<typeof extractVisibleSpokenEntry>>;

/** Extract tool_use / toolCall IDs whose tool_result ended with an error flag (#13537). */
export function extractFailedToolResultIds(line: string): string[] {
  try {
    const row = JSON.parse(line) as {
      role?: string;
      toolCallId?: string;
      isError?: boolean;
      content?: unknown;
      message?: { role?: string; toolCallId?: string; isError?: boolean; content?: unknown };
    };
    const msg = row.message ?? row;
    const ids: string[] = [];
    if (
      String(msg.role ?? "") === "toolResult" &&
      msg.isError === true &&
      typeof msg.toolCallId === "string" &&
      msg.toolCallId
    ) {
      ids.push(msg.toolCallId);
    }
    if (Array.isArray(msg.content)) {
      for (const item of msg.content) {
        const b = item as {
          type?: string;
          tool_use_id?: string;
          toolCallId?: string;
          is_error?: boolean;
          isError?: boolean;
        };
        if (b?.type === "tool_result" && (b.is_error === true || b.isError === true)) {
          const id = b.tool_use_id || b.toolCallId;
          if (typeof id === "string" && id) ids.push(id);
        }
      }
    }
    return ids;
  } catch {
    return [];
  }
}

export function readTranscriptWindow(transcriptPath?: string): {
  raw: string;
  lastUserId?: string;
  entries: SpokenEntry[];
  failedToolIds: Set<string>;
} {
  const raw = transcriptPath ? readTranscriptTailBytes(transcriptPath) : "";
  const lines = raw.split(/\r?\n/).filter(Boolean);
  const failedToolIds = new Set<string>();
  const entries: SpokenEntry[] = [];
  let lastUserId: string | undefined;
  for (const line of lines) {
    for (const id of extractFailedToolResultIds(line)) failedToolIds.add(id);
    const entry = extractVisibleSpokenEntry(line);
    if (entry?.role === "user") {
      const row = JSON.parse(line) as { uuid?: string; id?: string };
      lastUserId = row.uuid ?? row.id;
    }
    if (entry) entries.push(entry);
  }
  return { raw, lastUserId, entries, failedToolIds };
}

export function entriesCalledOracleSinceLastUser(
  entries: readonly SpokenEntry[],
  failedToolIds: ReadonlySet<string>,
): boolean {
  let lastUserIdx = -1;
  for (let i = entries.length - 1; i >= 0; i--) {
    if (entries[i]?.role === "user" && entries[i]?.text) {
      lastUserIdx = i;
      break;
    }
  }
  if (lastUserIdx < 0) return false;
  return entries.slice(lastUserIdx + 1).some((e) => {
    if (!e.calledOracle) return false;
    if (!e.oracleCallIds?.length) return true;
    return e.oracleCallIds.some((id) => !failedToolIds.has(id));
  });
}
