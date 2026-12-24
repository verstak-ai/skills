// Lines of the core's --json commands (graph @nks/nks-dev, #14651). A line the door does not know
// is not an error: the core may be newer than the door, and then its raw words are shown.
const PROTOCOL = 1;

export interface DoorEvent {
  event: "plan" | "step" | "done" | "failed";
  code: string;
  path?: string;
  needs?: string;
}

const text = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);

/** The object of a line of our protocol; null — not one. */
export function lineOf(line: string): Record<string, unknown> | null {
  try {
    const o = JSON.parse(line) as Record<string, unknown> | null;
    return o && typeof o === "object" && o.protocol === PROTOCOL ? o : null;
  } catch {
    return null;
  }
}

export function readEvents(stdout: string): { events: DoorEvent[]; foreign: string[] } {
  const events: DoorEvent[] = [];
  const foreign: string[] = [];
  for (const line of stdout.split(/\r?\n/u).filter((l) => l.trim())) {
    const o = lineOf(line);
    const [event, code] = [text(o?.event), text(o?.code)];
    if (!event || !code || !["plan", "step", "done", "failed"].includes(event)) {
      foreign.push(line);
      continue;
    }
    const [path, needs] = [text(o?.path), text(o?.needs)];
    events.push({
      event: event as DoorEvent["event"],
      code,
      ...(path ? { path } : {}),
      ...(needs ? { needs } : {}),
    });
  }
  return { events, foreign };
}
