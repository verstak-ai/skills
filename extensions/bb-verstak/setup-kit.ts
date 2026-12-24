// The plugin loaded into a stand-in BB on the machine of door-kit.ts.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Machine } from "./door-kit.ts";
import plugin from "./server.ts";

interface CliResult {
  exitCode: number;
  stdout?: string;
  stderr?: string;
}
export interface Bb {
  marks: string[];
  notes: Array<{ title: string; body?: string }>;
  db: DatabaseSync;
  cli: (...argv: string[]) => Promise<CliResult>;
}

/** The plugin loaded once, its services running, as BB does it. */
export async function onBb(m: Machine, set: Record<string, unknown>, fn: (bb: Bb) => Promise<void>, before?: (db: DatabaseSync) => void): Promise<void> {
  const base = join(m.root, "bb");
  mkdirSync(base);
  const db = new DatabaseSync(join(base, "data.db"));
  const kv = new Map<string, string>();
  const [marks, notes] = [[] as string[], [] as Bb["notes"]];
  const services: Array<(s: AbortSignal) => Promise<void>> = [];
  const disposers: Array<() => Promise<void> | void> = [];
  let run: ((argv: string[], ctx: object) => Promise<CliResult>) | undefined;
  const bb = {
    settings: {
      define: (d: Record<string, { default: unknown }>) => ({
        get: async () => ({ ...Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.default])), bridgePath: m.core, lang: "en", ...set }),
        onChange: () => undefined,
      }),
    },
    storage: {
      database: () => Object.assign(db, { name: join(base, "data.db") }),
      migrate: (_: unknown, sql: string[]) => {
        sql.forEach((s) => db.exec(s));
        before?.(db);
      },
      experimental_directory: () => m.files,
      kv: {
        get: async (k: string) => (kv.has(k) ? (JSON.parse(kv.get(k)!) as unknown) : undefined),
        set: async (k: string, v: unknown) => void kv.set(k, JSON.stringify(v)),
      },
    },
    log: { info: () => undefined, warn: () => undefined, error: () => undefined },
    status: { needsConfiguration: (s: string) => void marks.push(s) },
    events: { on: () => undefined },
    background: { service: (_: string, s: { start: (s: AbortSignal) => Promise<void> }) => void services.push(s.start) },
    onDispose: (f: () => Promise<void>) => void disposers.push(f),
    cli: { register: (r: { run: typeof run }) => void (run = r.run) },
    agents: { registerTool: () => undefined },
    sdk: {
      plugins: { callRpc: async (a: { input: Bb["notes"][0] }) => (notes.push(a.input), { ok: true, channels: ["desktop"] }) },
      threads: { get: async () => ({ archivedAt: null, status: "idle", environmentId: null }), queuedMessages: { list: async () => [] } },
    },
  };
  const abort = new AbortController();
  await plugin(bb as never);
  const running = services.map((s) => s(abort.signal));
  try {
    await fn({ marks, notes, db, cli: (...argv) => run!(argv, { signal: abort.signal }) });
  } finally {
    abort.abort();
    await Promise.all(running);
    for (const d of disposers.reverse()) await d();
    db.close();
  }
}
