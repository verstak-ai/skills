// One installation: the core's file of the fresh release and its own `install` (graph
// @nks/nks-dev, #14570). The door lays nothing into the person's home and judges no bytes: the
// command checks itself against the release and does every write.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { run } from "./child.ts";
import { readEvents, type DoorEvent } from "./events.ts";
import type { NodeLook } from "./look.ts";
import { CORE_IN_RELEASE, rawBase, releasesPage, type Lang } from "./product.ts";

export interface Outcome {
  /**
   * done — whole; partial — some steps are left; person — it waits for the person; network — asked
   * again by itself; refused — anything else that failed; node — no Node to run it on;
   * planned / no_plan — the answers to `plan`.
   */
  kind: "done" | "partial" | "person" | "network" | "refused" | "node" | "planned" | "no_plan";
  /** The core's exit code; absent — it was not run. */
  exit?: number;
  tag?: string;
  events: DoorEvent[];
  /** The core's words for the person. */
  words: string;
  /** Lines the door does not know: the core is newer. */
  foreign: string[];
  why?: string;
  node?: NodeLook;
}

const INSTALL_MS = 10 * 60_000;
/** What is kept of an outcome: BB holds a value of up to 256 KB. */
const MAX_WORDS = 16_000;
const MAX_LINES = 100;

export const failed = (kind: Outcome["kind"], more: Partial<Outcome>): Outcome => ({
  kind,
  events: [],
  words: "",
  foreign: [],
  ...more,
});

/** The fresh release's core, downloaded into `dir`. The page is asked, not the API: no hourly limit. */
export async function download(
  dir: string,
  stop: AbortSignal,
): Promise<{ tag: string; file: string }> {
  const ask = async (url: string, ms: number, init: RequestInit = {}): Promise<Response> => {
    try {
      return await fetch(url, { ...init, signal: AbortSignal.any([stop, AbortSignal.timeout(ms)]) });
    } catch (e) {
      const { message, cause } = e as Error;
      throw new Error(`${url} — ${cause instanceof Error ? cause.message : message}`);
    }
  };
  const page = releasesPage();
  const res = await ask(page, 30_000, { redirect: "manual" });
  const tag = /\/releases\/tag\/(v\d+\.\d+\.\d+[\w.-]*)$/u.exec(res.headers.get("location") ?? "")?.[1];
  if (!tag) throw new Error(`${page} — HTTP ${res.status}, no release named`);
  const url = `${rawBase()}/${tag}/${CORE_IN_RELEASE}`;
  const body = await ask(url, 180_000);
  if (!body.ok) throw new Error(`${url} — HTTP ${body.status}`);
  const bytes = Buffer.from(await body.arrayBuffer());
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, "core.mjs");
  writeFileSync(file, bytes, { mode: 0o600 });
  return { tag, file };
}
export const dropDownload = (dir: string): void => rmSync(dir, { recursive: true, force: true });

export interface Ask {
  door: string;
  lang: Lang;
  /** false — the person refused the orchestrator. */
  orchestra: boolean;
  plan?: boolean;
}

export async function install(
  node: string,
  file: string,
  ask: Ask,
  signal: AbortSignal,
): Promise<Outcome> {
  const args = ["install", "--json", "--door", ask.door, "--lang", ask.lang];
  if (!ask.orchestra) args.push("--no-orchestra");
  if (ask.plan) args.push("--plan");
  const r = await run(node, [file, ...args], { timeoutMs: INSTALL_MS, signal });
  const { events, foreign } = readEvents(r.stdout);
  return {
    kind: kindOf(r.code, events, ask.plan === true),
    ...(r.code === null ? {} : { exit: r.code }),
    events: events.slice(0, MAX_LINES),
    words: r.stderr.trim().slice(-MAX_WORDS),
    foreign: foreign.slice(0, MAX_LINES).map((l) => l.slice(0, 500)),
    ...(r.error ? { why: r.error } : {}),
  };
}

function kindOf(code: number | null, events: DoorEvent[], plan: boolean): Outcome["kind"] {
  const end = events.filter((e) => e.event === "failed" || e.event === "done").at(-1);
  if (code === 0) return plan ? "planned" : "done";
  if (plan && code === 2) return "no_plan";
  if (code === 4) return "partial";
  if (code === 3) return "person";
  // Only a failure on the way may be repeated without the person: a refused check may not.
  const passing = end?.event === "failed" && ["network", "retry"].includes(end.needs ?? "");
  return code === 1 && passing ? "network" : "refused";
}
