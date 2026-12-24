import { spawn } from "node:child_process";

/**
 * Asks watchdog-exit for the wake as parts — one JSON line with the frames and their own text. A
 * bridge older than the variable ignores it and prints text: both are read here.
 */
export const PARTS_ENV = { VERSTAK_WATCHDOG_PARTS: "1" } as const;

const PARTS_START = '{"wake_parts":1,';
const LAID_START = '{"wake_text":1,';
const JOIN_TIMEOUT_MS = 20_000;
const MAX_JOINED_BYTES = 4 * 1024 * 1024;

const isParts = (payload: string): boolean => payload.startsWith(PARTS_START);

/** One message to a thread: the text for the agent and the line its timeline shows. */
export interface Wake {
  text: string;
  /** null — the bridge is older than the caption, or the payload is a plain text. */
  caption: string | null;
}

/** The wake a JSON line of the bridge says; null — it is not one. */
function readWake(line: string): Wake | null {
  try {
    const { text, caption } = JSON.parse(line) as { text?: unknown; caption?: unknown };
    if (typeof text !== "string" || !text) return null;
    return { text, caption: typeof caption === "string" && caption.trim() ? caption : null };
  } catch {
    return null;
  }
}

const wakeOf = (payload: string): Wake =>
  (isParts(payload) ? readWake(payload) : null) ?? { text: payload, caption: null };

/** The text a kept payload reads as by itself. */
export const textOf = (payload: string): string => wakeOf(payload).text;

export type JoinWakes = (payloads: readonly string[]) => Promise<Wake>;

/** Finished texts one after another: what is left when the bridge cannot lay the parts out. */
export const joinTexts = (payloads: readonly string[]): string => payloads.map(textOf).join("\n\n");

/**
 * One text of several kept wakes, laid out by the bridge from their frames (`wake-text`): a case
 * is named once, the open cards come from the freshest frame (graph @nks/nks-dev, #14555). The
 * layout stays the bridge's; no answer from it — the texts as they were printed, never a loss.
 */
export function bridgeJoin(
  o: () => { nodeBin: string; bridgePath: string; lang: string; env: NodeJS.ProcessEnv },
  warn: (message: string) => void,
): JoinWakes {
  return async (payloads) => {
    if (payloads.length === 1) return wakeOf(payloads[0]!);
    const printed: Wake = { text: joinTexts(payloads), caption: null };
    if (payloads.filter(isParts).length < 2) return printed;
    try {
      const said = (await run(o(), JSON.stringify(payloads))).trim();
      // A bridge older than `--caption` ignores it and prints the text alone.
      if (said) return (said.startsWith(LAID_START) ? readWake(said) : null) ?? { text: said, caption: null };
      warn("wake-text answered nothing: the gathered wakes go as printed");
    } catch (err) {
      warn(`wake-text failed, the gathered wakes go as printed: ${err instanceof Error ? err.message : String(err)}`);
    }
    return printed;
  };
}

function run(
  o: { nodeBin: string; bridgePath: string; lang: string; env: NodeJS.ProcessEnv },
  input: string,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(o.nodeBin, [o.bridgePath, "wake-text", "--lang", o.lang, "--caption"], {
      env: o.env,
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });
    const out: Buffer[] = [];
    let size = 0;
    let err = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`no answer in ${JOIN_TIMEOUT_MS} ms`));
    }, JOIN_TIMEOUT_MS);
    child.stdout.on("data", (c: Buffer) => {
      size += c.length;
      if (size <= MAX_JOINED_BYTES) out.push(c);
    });
    child.stderr.on("data", (c: Buffer) => {
      if (err.length < 2_000) err += c.toString("utf8");
    });
    child.stdin.on("error", () => undefined); // an older bridge may leave without reading
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0 && size <= MAX_JOINED_BYTES) resolve(Buffer.concat(out).toString("utf8"));
      else reject(new Error(`exited ${code ?? "by a signal"}: ${err.trim().slice(0, 300) || "no output"}`));
    });
    child.stdin.end(input);
  });
}
