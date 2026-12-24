// The sign-in, handed over from the core's `login --json`: the core waits for the person as long as
// they need, a host's command cannot — so the link and the code are given at once, the end is told.
import { run, type Ran } from "./child.ts";
import { lineOf } from "./events.ts";
import type { Lang } from "./product.ts";

export type LoginState =
  /** `url` works on the core's own machine; `code` at `deviceUrl` — on any other device. */
  | { kind: "pending"; url: string; code?: string; deviceUrl?: string }
  | { kind: "done"; account: string; already: boolean }
  /** `newer` — the core answered with lines the door does not know. */
  | { kind: "failed"; why: string; newer?: true };

const WAIT_MS = 30 * 60_000;

export class Login {
  /** The last sign-in asked through the door. */
  state: LoginState | null = null;
  private readonly onEnd: (s: LoginState) => void;
  private readonly stopped = new AbortController();
  private first: Promise<LoginState> | null = null;

  constructor(o: { onEnd: (s: LoginState) => void }) {
    this.onEnd = o.onEnd;
  }

  stop(): void {
    this.stopped.abort();
  }

  /** The link, or the end if it comes first; a sign-in already waiting is joined. */
  async start(node: string, core: string, lang: Lang): Promise<LoginState> {
    if (this.first) {
      await this.first;
      if (this.state) return this.state;
    }
    this.state = null;
    this.first = new Promise((resolve) => void this.wait(node, core, lang, resolve));
    return this.first;
  }

  private async wait(
    node: string,
    core: string,
    lang: Lang,
    answer: (s: LoginState) => void,
  ): Promise<void> {
    const foreign: string[] = [];
    let end: LoginState | null = null;
    let linked = false;
    const onLine = (line: string): void => {
      if (!line.trim()) return;
      const o = lineOf(line);
      const text = (k: string): string | undefined =>
        typeof o?.[k] === "string" && o[k] ? o[k] : undefined;
      const url = text("url");
      if (o?.event === "login" && url) {
        const [code, deviceUrl] = [text("code"), text("device_url")];
        linked = true;
        // Said again with a new code when the old one has expired.
        this.state = { kind: "pending", url, ...(code ? { code } : {}), ...(deviceUrl ? { deviceUrl } : {}) };
        answer(this.state);
      } else if (o?.event === "done")
        end = { kind: "done", account: text("account") ?? "", already: o.already === true };
      else if (o?.event === "failed") end = { kind: "failed", why: text("error") ?? text("code") ?? line };
      else foreign.push(line);
    };
    const args = [core, "login", "--json", "--lang", lang];
    const r = await run(node, args, { timeoutMs: WAIT_MS, signal: this.stopped.signal, onLine });
    const s: LoginState = end ?? {
      kind: "failed",
      why: whyOf(r, foreign),
      ...(foreign.length ? { newer: true } : {}),
    };
    this.state = s;
    this.first = null;
    answer(s);
    if (linked && !this.stopped.signal.aborted) this.onEnd(s);
  }
}

const whyOf = (r: Ran, foreign: string[]): string =>
  (foreign.join("\n") || r.error || r.stderr.trim() || `exit code ${r.code}`).slice(0, 2_000);
