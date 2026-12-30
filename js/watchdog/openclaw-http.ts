// Serialized HTTP POST /hooks/agent delivery queue with durable outbox and retry
// on network errors and 503/502/504/429/408; .seen runs strictly after 2xx
// (graph @nks/nks-dev, nodes #13507, #13508, #13509).
import { clientKey } from "../shared/client-key.ts";
import { namedFetch } from "../shared/http.ts";
import { buildOpenClawEnvelope } from "./openclaw-format.ts";
import { clearOutbox, loadOutbox, type OutboxRecord, saveOutbox } from "./openclaw-outbox.ts";
import { wd } from "./words.ts";

export interface DelivererOptions {
  hookUrl: string;
  token: string;
  agentId: string;
  sessionKey: string;
  retryMs: number;
  maxRetryMs: number;
  timeoutMs: number;
  outboxPath?: string;
  note: (line: string) => void;
}

interface QueueItem extends OutboxRecord {
  persist: boolean;
  onDelivered: () => void;
}

function retryAfterMs(res: Response, minMs: number, maxMs: number): number | null {
  const raw = res.headers.get("retry-after")?.trim();
  if (!raw) return null;
  const secs = Number(raw);
  if (Number.isFinite(secs) && secs >= 0) return Math.min(maxMs, Math.max(minMs, secs * 1000));
  const at = Date.parse(raw);
  return Number.isFinite(at) ? Math.min(maxMs, Math.max(minMs, at - Date.now())) : null;
}

function redactSnippet(raw: string, token: string): string {
  const cleaned = token ? raw.replaceAll(token, "[redacted]") : raw;
  const collapsed = cleaned.replace(/\s+/g, " ").trim();
  const safe = token ? collapsed.replaceAll(token, "[redacted]") : collapsed;
  return safe.slice(0, 160);
}

const isRetryableStatus = (s: number): boolean => s === 408 || s === 429 || s >= 500;

/**
 * A 409 that says the same item is still being taken (#15410): its rule, or a Retry-After — wait and
 * repeat under the same key. A bare 409 is the hook's refusal of the item, like any other 4xx: the
 * repeat would carry the same key and body and meet the same answer.
 */
const inFlight = (res: Response, body: string): boolean =>
  res.status === 409 && (res.headers.has("retry-after") || /\brequest_in_flight\b/.test(body));

export class OpenClawDeliverer {
  private readonly opts: DelivererOptions;
  private readonly queue: QueueItem[] = [];
  private outboxPath: string | null;
  private running = false;
  private stopped = false;
  private discarded = false;
  private sleepTimer: ReturnType<typeof setTimeout> | null = null;
  private sleepWake: (() => void) | null = null;
  private idleWaiters: (() => void)[] = [];

  constructor(opts: DelivererOptions) {
    this.opts = opts;
    this.outboxPath = opts.outboxPath ?? null;
  }

  /** Adopt a new outbox path (after `attached` names seenPath) and restore pending items. */
  adoptOutbox(
    path: string,
    isSeen: (k: string) => boolean,
    onDelivered: (keys: string[]) => void,
  ): void {
    const prev = this.outboxPath;
    const restored = [
      ...(prev && prev !== path ? loadOutbox(prev) : []),
      ...loadOutbox(path),
    ].filter((r) => !r.keys.length || !r.keys.every(isSeen));
    this.outboxPath = path;
    const queued = new Set(this.queue.map((item) => item.idempotencyKey));
    const fresh = restored.filter((r) => {
      if (queued.has(r.idempotencyKey) || this.hasQueued(r.keys)) return false;
      queued.add(r.idempotencyKey);
      return true;
    });
    if (fresh.length) {
      this.queue.unshift(
        ...fresh.map((r) => ({ ...r, persist: true, onDelivered: () => onDelivered(r.keys) })),
      );
    }
    this.syncOutbox();
    if (prev && prev !== path) clearOutbox(prev);
    if (this.queue.length && !this.running && !this.stopped) void this.pump();
  }

  hasKey(key: string): boolean {
    return this.queue.some((item) => item.keys.includes(key));
  }

  hasQueued(keys: readonly string[]): boolean {
    return keys.some((k) => this.hasKey(k));
  }

  enqueue(message: string, keys: string[], onDelivered: () => void, persist = true): void {
    if (this.stopped || !message) return;
    this.queue.push({ message, keys, persist, onDelivered, idempotencyKey: clientKey() });
    if (persist) this.syncOutbox();
    if (!this.running) void this.pump();
  }

  flush(timeoutMs: number): Promise<boolean> {
    if (!this.running && this.queue.length === 0) return Promise.resolve(true);
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok: boolean): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(ok);
      };
      const timer = setTimeout(() => done(false), timeoutMs);
      this.idleWaiters.push(() => done(true));
    });
  }

  /** Stop the pump; keep queued items and outbox on disk unless `discardOutbox` (seat stopped). */
  stop(discardOutbox = false): void {
    this.stopped = true;
    if (discardOutbox) {
      this.discarded = true;
      this.queue.length = 0;
      if (this.outboxPath) clearOutbox(this.outboxPath);
    }
    if (this.sleepTimer) clearTimeout(this.sleepTimer);
    this.sleepTimer = null;
    const wake = this.sleepWake;
    this.sleepWake = null;
    wake?.();
    for (const fn of this.idleWaiters.splice(0)) fn();
  }

  private syncOutbox(): void {
    if (!this.outboxPath || this.discarded) return;
    const records = this.queue
      .filter((i) => i.persist)
      .map(({ message, keys, idempotencyKey }) => ({ message, keys, idempotencyKey }));
    saveOutbox(this.outboxPath, records);
  }

  private sleep(ms: number): Promise<void> {
    if (this.stopped) return Promise.resolve();
    return new Promise((resolve) => {
      this.sleepWake = resolve;
      this.sleepTimer = setTimeout(() => {
        this.sleepTimer = null;
        this.sleepWake = null;
        resolve();
      }, ms);
    });
  }

  private removeItem(item: QueueItem): void {
    const idx = this.queue.indexOf(item);
    if (idx >= 0) this.queue.splice(idx, 1);
    if (item.persist) this.syncOutbox();
  }

  private async pump(): Promise<void> {
    this.running = true;
    try {
      while (!this.stopped && this.queue.length > 0) await this.deliverOne(this.queue[0]);
    } finally {
      this.running = false;
      if (this.queue.length === 0) for (const fn of this.idleWaiters.splice(0)) fn();
    }
  }

  private async deliverOne(item: QueueItem): Promise<void> {
    const body = JSON.stringify(
      buildOpenClawEnvelope(item.message, this.opts.agentId, this.opts.sessionKey),
    );
    let delay = this.opts.retryMs;
    while (!this.stopped) {
      try {
        const res = await namedFetch(this.opts.hookUrl, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${this.opts.token}`,
            "Idempotency-Key": item.idempotencyKey,
          },
          body,
          signal: AbortSignal.timeout(this.opts.timeoutMs),
        });
        if (res.status >= 200 && res.status < 300) {
          // Mark .seen first; a crash before this point can still repeat the POST.
          item.onDelivered();
          this.removeItem(item);
          this.opts.note(wd().openClawDelivered(this.opts.hookUrl, res.status));
          return;
        }
        if (this.stopped) return;
        const said = await res.text().catch(() => "");
        const snippet = redactSnippet(said, this.opts.token);
        if (isRetryableStatus(res.status) || inFlight(res, said)) {
          const wait = retryAfterMs(res, this.opts.retryMs, this.opts.maxRetryMs) ?? delay;
          this.opts.note(wd().openClawRetry(`HTTP ${res.status}`, wait));
          await this.sleep(wait);
          delay = Math.min(this.opts.maxRetryMs, delay * 2);
          continue;
        }
        this.opts.note(wd().openClawRefused(res.status, snippet));
        if (res.status === 401 || res.status === 403) {
          await this.sleep(this.opts.maxRetryMs);
          continue;
        }
        this.removeItem(item);
        return;
      } catch (e) {
        if (this.stopped) return;
        this.opts.note(wd().openClawRetry(e instanceof Error ? e.message : String(e), delay));
        await this.sleep(delay);
        delay = Math.min(this.opts.maxRetryMs, delay * 2);
      }
    }
  }
}
