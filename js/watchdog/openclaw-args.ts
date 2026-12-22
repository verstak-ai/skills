// Argument grammar and defaults for the `watchdog-openclaw` subcommand
// (graph @nks/nks-dev, nodes #13507, #13508, #13509).
import { envName, LANGS, OPENCLAW_SESSION_KEY } from "../delivery/index.ts";
import { setCompactCounts } from "../shared/frame-format.ts";
import { setLang } from "../shared/lang.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { wd } from "./words.ts";

export interface OpenClawArgs {
  key?: string;
  authDir: string;
  hookUrl: string;
  token: string;
  sessionKey: string;
  agentId: string;
  realm?: string;
  karta?: string;
  name?: string;
  model?: string;
  status?: string;
  server?: string;
  take: boolean;
  retryMs: number;
  maxRetryMs: number;
  timeoutMs: number;
}

const VALUE_FLAGS = new Set([
  "--url",
  "--token",
  "--session-key",
  "--agent-id",
  "--realm",
  "--karta",
  "--name",
  "--model",
  "--status",
  "--server",
  "--auth-dir",
  "--lang",
]);

function envPositiveMs(suffix: string, fallback: number): number {
  const raw = process.env[envName(suffix)]?.trim();
  const n = Number(raw);
  return raw && Number.isFinite(n) && n > 0 ? n : fallback;
}

/** Normalize the OpenClaw base URL to its POST /hooks/agent endpoint. */
export function normalizeHookUrl(raw: string): string {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(wd().openClawBadUrl(raw));
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
    throw new Error(wd().openClawBadUrl(raw));
  const clean = parsed.href.replace(/\/+$/, "");
  return clean.endsWith("/hooks/agent") ? clean : `${clean}/hooks/agent`;
}

/** Strict CLI admission shared with js/cli/main.ts before home alignment. */
export function parseOpenClawArgs(argv: string[]): OpenClawArgs {
  setCompactCounts(argv.includes("--compact-counts"));
  let rawUrl = process.env[envName("OPENCLAW_URL")]?.trim() ?? "";
  let token = process.env[envName("OPENCLAW_TOKEN")]?.trim() ?? "";
  let sessionKey = OPENCLAW_SESSION_KEY;
  let agentId = "main";
  let authDir = authDirFromEnv();
  let key: string | undefined;
  let realm: string | undefined;
  let karta: string | undefined;
  let name: string | undefined;
  let model: string | undefined;
  let status: string | undefined;
  let server: string | undefined;
  let take = false;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (VALUE_FLAGS.has(a)) {
      const v = argv[++i];
      if (!v || (a !== "--status" && v.startsWith("-"))) throw new Error(`${a} needs a value`);
      if (a === "--url") rawUrl = v.trim();
      else if (a === "--token") token = v;
      else if (a === "--session-key") sessionKey = v.trim();
      else if (a === "--agent-id") agentId = v.trim();
      else if (a === "--realm") realm = v.trim();
      else if (a === "--karta") karta = v.trim();
      else if (a === "--name") name = v.trim();
      else if (a === "--model") model = v.trim();
      else if (a === "--status") status = v;
      else if (a === "--server") server = v.trim();
      else if (a === "--auth-dir") authDir = v;
      else if (a === "--lang") {
        if (!LANGS.some((lang) => lang === v)) throw new Error("--lang needs a supported language");
        setLang(v);
      }
    } else if (a === "--take") take = true;
    else if (a === "--compact-counts") continue;
    else if (!a.startsWith("-") && !key) key = a;
    else throw new Error(`unknown argument: ${a}`);
  }

  if (!rawUrl) throw new Error(wd().openClawNoUrl());
  if (!token) throw new Error(wd().openClawNoToken());
  if (Boolean(realm) !== Boolean(karta)) throw new Error(wd().openClawNeedPair());
  const hookUrl = normalizeHookUrl(rawUrl);
  const retryMs = envPositiveMs("OPENCLAW_RETRY_MS", 1000);
  const maxRetryMs = Math.max(retryMs, envPositiveMs("OPENCLAW_MAX_RETRY_MS", 30_000));
  const timeoutMs = envPositiveMs("OPENCLAW_TIMEOUT_MS", 30_000);

  return {
    key,
    authDir,
    hookUrl,
    token,
    sessionKey: sessionKey || OPENCLAW_SESSION_KEY,
    agentId: agentId || "main",
    realm,
    karta,
    name,
    model,
    status,
    server,
    take,
    retryMs,
    maxRetryMs,
    timeoutMs,
  };
}
