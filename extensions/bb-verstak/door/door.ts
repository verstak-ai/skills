// The door's keeper (graph @nks/nks-dev, #14570): installing the host's plugin is the person's
// consent to the core, so a missing core is installed without a question — once. It never updates
// the core, never compares versions, and what a person took away or has to decide waits for them.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { download, dropDownload, failed, install, type Ask, type Outcome } from "./install.ts";
import { findNode, look, type CoreLook, type NodeLook } from "./look.ts";
import { LOOK_MS, PASSING, rest, RETRY_MS, sign, type Answer, type DoorOptions } from "./memory.ts";

export class Door {
  private readonly o: DoorOptions;
  private readonly stopped = new AbortController();
  private current: Promise<Outcome> | null = null;

  constructor(o: DoorOptions) {
    this.o = o;
  }

  stop(): void {
    this.stopped.abort();
  }

  async look(): Promise<{ node: NodeLook; core: CoreLook; path: string; own: boolean }> {
    const { path, own } = await this.o.bridge();
    return { ...(await look(path, await this.node())), path, own };
  }

  /** The person's word: install, or finish what was left. */
  async setup(): Promise<Answer> {
    if (this.current) return this.current;
    const { core, own } = await this.look();
    if (own) return { kind: "own_path" };
    if (core.state === "ready" && !(await this.o.memory.get()).begun)
      return { kind: "stands", version: core.version };
    return this.attempt(core.state === "ready");
  }

  /** What an installation would put where, by the core's own word. */
  async plan(): Promise<Outcome> {
    const node = await this.node();
    if (node.state !== "ready") return failed("node", { node });
    const dir = join(this.o.dir(), "plan");
    try {
      const { tag, file } = await download(dir, this.stopped.signal);
      return { ...(await install(node.bin, file, await this.ask(true), this.stopped.signal)), tag };
    } catch (e) {
      return failed("network", { why: (e as Error).message });
    } finally {
      dropDownload(dir);
    }
  }

  /** The background life: until `signal`, installs what is missing and may be installed. */
  async keep(signal: AbortSignal): Promise<void> {
    const onAbort = (): void => this.stop();
    signal.addEventListener("abort", onAbort, { once: true });
    if (signal.aborted) this.stop();
    const { retryMs: retry = RETRY_MS, lookMs = LOOK_MS } = this.o;
    let failures = 0;
    while (!this.stopped.signal.aborted) {
      let pause = lookMs;
      try {
        const go = await this.may();
        if (go && !this.current) {
          const before = (await this.o.memory.get()).outcome;
          const o = await this.attempt(go === "finish");
          if (this.stopped.signal.aborted) break;
          if (o.kind === "network") pause = retry[Math.min(failures++, retry.length - 1)] ?? pause;
          else failures = 0;
          if (sign(o) !== sign(before)) this.o.tell(o);
        }
      } catch (e) {
        this.o.log(`the door's round failed: ${(e as Error).message}`);
      }
      await rest(pause, this.stopped.signal);
    }
    signal.removeEventListener("abort", onAbort);
  }

  private async may(): Promise<"install" | "finish" | false> {
    const [{ path, own }, { auto }, m] = await Promise.all([this.o.bridge(), this.o.choices(), this.o.memory.get()]);
    if (own || !auto) return false;
    const passing = !m.outcome || PASSING.has(m.outcome.kind);
    if (existsSync(path)) {
      if (!m.seen) await this.o.memory.set({ ...m, seen: true });
      return m.begun && passing ? "finish" : false;
    }
    return !m.seen && passing ? "install" : false;
  }

  /** One installation at a time; `atHome` — by the core that lies home, without a download. */
  private attempt(atHome: boolean): Promise<Outcome> {
    this.current ??= this.installOnce(atHome).finally(() => (this.current = null));
    return this.current;
  }

  private async installOnce(atHome: boolean): Promise<Outcome> {
    const node = await this.node();
    if (node.state !== "ready") return this.end(failed("node", { node }));
    const { path } = await this.o.bridge();
    const dir = join(this.o.dir(), "core");
    dropDownload(dir); // left by a stop of the host
    let got: { tag?: string; file: string };
    try {
      got = atHome ? { file: path } : await download(dir, this.stopped.signal);
    } catch (e) {
      return this.end(failed("network", { why: (e as Error).message }));
    }
    await this.o.memory.set({ begun: true, ...(existsSync(path) ? { seen: true } : {}) });
    let o: Outcome;
    try {
      o = await install(node.bin, got.file, await this.ask(false), this.stopped.signal);
    } finally {
      dropDownload(dir);
    }
    if (got.tag) o.tag = got.tag;
    if (this.stopped.signal.aborted) return o; // `begun` stays: the next start finishes it
    if (o.kind === "done" && !existsSync(path))
      o = { ...o, kind: "refused", why: `the core said done, but it is not at ${path}` };
    return this.end(o, true);
  }

  /** `ran` — the core's own `install` was run, and `begun` is its to settle. */
  private async end(outcome: Outcome, ran = false): Promise<Outcome> {
    if (this.stopped.signal.aborted) return outcome;
    const { path } = await this.o.bridge();
    const { seen, begun: had, outcome: last } = await this.o.memory.get();
    const stands = existsSync(path);
    const begun = ran ? stands && outcome.kind !== "done" : had;
    await this.o.memory.set({
      ...(seen || stands ? { seen: true } : {}),
      ...(begun ? { begun } : {}),
      outcome,
      at: Date.now(),
    });
    const why = outcome.why ? ` — ${outcome.why}` : "";
    if (sign(outcome) !== sign(last)) this.o.log(`installation of the core: ${outcome.kind}${why}`);
    if (stands) await this.o.onReady();
    return outcome;
  }

  private node(): Promise<NodeLook> {
    return (this.o.findNode ?? findNode)();
  }

  private async ask(plan: boolean): Promise<Ask> {
    const { lang, orchestra } = await this.o.choices();
    return { door: this.o.door, lang, orchestra, ...(plan ? { plan } : {}) };
  }
}
