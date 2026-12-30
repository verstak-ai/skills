// `login [--json]`: the person signs in on purpose (graph @nks/nks-dev, node #14680) — the
// bridge's own machine-wide login (bridge/oauth/flow.ts): its link in the browser, its code for
// another device, one login for every bridge of the machine. The command waits for its end and says
// who came in; who is in already is told so. `--json` prints one event a line for a host that shows
// the sign-in itself: login (again when the code was renewed), then done or failed. Outside a
// terminal and without --json there is nobody to ask: exit 3.
import { type AuthOptions, ensureAuth } from "../bridge/auth.ts";
import { BB_THREAD_ENV, SESSION_ENV } from "../bridge/bbrun.ts";
import { CFG, parseArgs, setConfig } from "../bridge/config.ts";
import { AuthPending, errorMessage } from "../bridge/errors.ts";
import { loginLive, loginPublished, pendingFlow } from "../bridge/oauth/flow.ts";
import { accountOfWhoami } from "../bridge/orchestra-account.ts";
import { sleep } from "../bridge/store.ts";
import { setProcessLog } from "../bridge/streams.ts";
import { usableTokens } from "../bridge/tokens.ts";
import { COMMAND, LOGIN, type LoginWords, tool } from "../delivery/index.ts";
import { called } from "../shared/caller.ts";
import { setLang, words } from "../shared/lang.ts";
import { mcpSession } from "../shared/mcpsession.ts";

const PROTOCOL = 1;
const NO_TERMINAL = 3;
const POLL_MS = 500;
const w = (): LoginWords => words(LOGIN);

/** The account a key opens, as a person reads it. */
async function accountOf(token: string): Promise<string> {
  const s = mcpSession(CFG.serverUrl, token, "login");
  try {
    await s.open();
    const { handle, id } = accountOfWhoami(await s.call(tool("me"), { action: "whoami" }));
    return handle ? `@${handle}` : id;
  } finally {
    await s.close();
  }
}

/** Who is in without a person's help: the grant as it lies or silently refreshed. None — the token
 * the server refused, if one lay: the sign-in must not take it for a grant that landed. */
async function signedIn(): Promise<{ account: string } | { rejected: string | null }> {
  const lying = usableTokens()?.access_token ?? null;
  try {
    if (lying) return { account: await accountOf(lying) };
  } catch (e) {
    if (errorMessage(e) !== "401") throw e;
  }
  const fresh = await ensureAuth(null, { interactive: false, ...past(lying) }).catch(() => null);
  return fresh ? { account: await accountOf(fresh.access_token) } : { rejected: lying };
}

const past = (rejected: string | null): AuthOptions => (rejected ? { force: true, rejected } : {});

/** The machine's one login, published or joined; null — the grant came back meanwhile. */
async function askLogin(rejected: string | null): Promise<AuthPending | null> {
  try {
    await ensureAuth(null, past(rejected));
    return null;
  } catch (e) {
    if (e instanceof AuthPending) return e;
    throw e;
  }
}

/** Waits for the person; the landed key, null — the login closed without one. */
async function waitLogin(
  rejected: string | null,
  tell: (p: AuthPending) => void,
): Promise<string | null> {
  const landed = (): string | null => usableTokens({ rejected })?.access_token ?? null;
  let pending = await askLogin(rejected);
  if (pending) tell(pending);
  while (pending && !landed()) {
    await sleep(POLL_MS);
    if (landed()) break;
    if (!loginPublished()) return landed(); // closed — or landed between the two looks
    // Asked again only for a dead code or a bridge that is gone: a login closed meanwhile would
    // otherwise be published anew under a person who has just declined it.
    if (loginLive() && !(pending.device && pending.device.expires_at <= Date.now())) continue;
    const next: AuthPending | null = await askLogin(rejected);
    if (next && (next.authorizeUrl !== pending.authorizeUrl || codeOf(next) !== codeOf(pending)))
      tell(next);
    pending = next;
  }
  await pendingFlow(); // the browser's page gets its answer before the process leaves
  return landed();
}

const codeOf = (p: AuthPending): string | undefined => p.device?.user_code;

export async function runLogin(argv: string[]): Promise<void> {
  const at = argv.indexOf("--lang");
  const json = argv.includes("--json");
  const rest = argv.filter((a, i) => a !== "--json" && (at < 0 || (i !== at && i !== at + 1)));
  setConfig(parseArgs(rest));
  if (at >= 0) setLang(argv[at + 1]);
  if (!CFG.debug) setProcessLog(() => {}); // the grant's own journal keeps what happened
  const event = (name: string, more: object): void =>
    void process.stdout.write(`${JSON.stringify({ protocol: PROTOCOL, event: name, ...more })}\n`);
  const say = (text: string): void => void process.stdout.write(`${text}\n`);
  const fail = (error: string, text = w().failed(error), code = 1): void => {
    process.exitCode = code;
    if (json) event("failed", { error });
    else process.stderr.write(`${text}\n`);
  };
  const done = (account: string, already: boolean): void => {
    if (json) event("done", { account, already });
    else say(already ? w().already(account) : w().done(account));
  };
  const tell = ({ authorizeUrl: url, device }: AuthPending): void => {
    const until = device ? new Date(device.expires_at) : null;
    if (json)
      event("login", {
        url,
        ...(device && until
          ? { code: device.user_code, device_url: device.link, expires_at: until.toISOString() }
          : {}),
      });
    else {
      say(w().open(url));
      if (device && until)
        say(w().device(device.link, device.user_code, until.toLocaleTimeString()));
    }
  };
  try {
    if (CFG.pat) {
      try {
        return done(await accountOf(CFG.pat), true);
      } catch (e) {
        if (errorMessage(e) !== "401") throw e;
        return fail("token_refused", w().tokenRefused(CFG.patSource ?? ""));
      }
    }
    const got = await signedIn();
    if ("account" in got) return done(got.account, true);
    // A tool shell can allocate a PTY even though nobody can answer there.
    const agent = [SESSION_ENV, BB_THREAD_ENV, "CODEX_THREAD_ID", "CLAUDECODE"].some((key) =>
      process.env[key]?.trim(),
    );
    if (!json && (agent || !process.stdin.isTTY || !process.stdout.isTTY)) {
      const command = called.byPerson
        ? `${COMMAND} login`
        : `node ${JSON.stringify(process.argv[1])} login`;
      return fail("no_terminal", w().noTerminal(command), NO_TERMINAL);
    }
    const landed = await waitLogin(got.rejected, tell);
    if (!landed) return fail("declined", w().declined());
    done(await accountOf(landed), false);
  } catch (e) {
    fail(errorMessage(e));
  }
}
