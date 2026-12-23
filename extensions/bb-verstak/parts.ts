import { spawn } from "node:child_process";

/**
 * Asks watchdog-exit for the wake as parts — one JSON line with the frames and their own text. A
 * bridge older than the variable ignores it and prints text: both are read here.
 */
export const PARTS_ENV = { VERSTAK_WATCHDOG_PARTS: "1" } as const;

const PARTS_START = '{"wake_parts":1,';
const JOIN_TIMEOUT_MS = 20_000;
const MAX_JOINED_BYTES = 4 * 1024 * 1024;

const isParts = (payload: string): boolean => payload.startsWith(PARTS_START);

/** The text a kept payload reads as by itself. */
export function textOf(payload: string): string {
  if (!isParts(payload)) return payload;
  try {
    const { text } = JSON.parse(payload) as { text?: unknown };
    return typeof text === "string" && text ? text : payload;
  } catch {
    return payload;
  }
}

export type JoinWakes = (payloads: readonly string[]) => Promise<string>;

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
    if (payloads.filter(isParts).length < 2) return joinTexts(payloads);
    try {
      const text = (await run(o(), JSON.stringify(payloads))).trim();
      if (text) return text;
      warn("wake-text answered nothing: the gathered wakes go as printed");
    } catch (err) {
      warn(`wake-text failed, the gathered wakes go as printed: ${err instanceof Error ? err.message : String(err)}`);
    }
    return joinTexts(payloads);
  };
}

function run(
  o: { nodeBin: string; bridgePath: string; lang: string; env: NodeJS.ProcessEnv },
  input: string,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(o.nodeBin, [o.bridgePath, "wake-text", "--lang", o.lang], {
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
