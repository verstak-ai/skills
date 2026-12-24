import { existsSync } from "node:fs";
import {
  PluginCliError,
  cliCommand,
  defineCli,
  experimental_BbHttpError,
  type BbPluginApi,
} from "@get-bb/plugin-sdk";
import { z } from "zod";
import {
  attachPlaces,
  autoAttachable,
  pickSeat,
  refuseAttach,
  selfHeard,
  threadOf,
  type Refusal,
} from "./attach.ts";
import { homeCore } from "./door/index.ts";
import { bridgeJoin } from "./parts.ts";
import { DeliveryPump, MAX_WAKE_CHARS, threadFree } from "./pump.ts";
import { STORE_MIGRATIONS, wakeStore } from "./store.ts";
import {
  buildStandingKey,
  isValidStandingKey,
  listBridgePlaces,
  normalizeKarta,
  parseStandingKey,
  type BridgePlace,
} from "./bridge.ts";
import { registerSetup } from "./setup.ts";
import { childEnv, WatcherManager, type WatchBinding } from "./watcher.ts";

interface BindingRow {
  standing_key: string;
  thread_id: string;
  realm: string;
  karta: string;
  name: string;
  created_at_ms: number;
  updated_at_ms: number;
  last_wake_at_ms: number | null;
  wake_count: number;
  last_error: string | null;
}

const RECONCILE_INTERVAL_MS = 15_000;
/** This plugin's id, as BB stamps it on the queue rows it sent. */
const PLUGIN_ID = "verstak";

/** One line whatever the bridge says: a line break would open the frame up in the timeline. */
const captionLine = (caption: string | null): string => (caption ?? "").replace(/\s+/gu, " ").trim();

/** The hint rides in the message too: an agent tool's failure shows only the message. */
const refused = (r: Refusal): PluginCliError =>
  new PluginCliError(`${r.message}. ${r.hint}`, { code: r.code });

export default async function plugin(bb: BbPluginApi): Promise<void> {
  // The core's home copy: where the door (setup.ts) installs it, looked up when BB loads the plugin.
  const DEFAULT_BRIDGE_PATH = homeCore();
  const settings = bb.settings.define({
    enabled: {
      type: "boolean",
      label: "Enable Verstak wakeups",
      default: true,
    },
    bridgePath: {
      type: "string",
      label: "Path to verstak-bridge.mjs",
      default: DEFAULT_BRIDGE_PATH,
    },
    autoAttachWorkspaceThreads: {
      type: "boolean",
      label: "Auto-attach seats of known BB threads nobody listens to",
      default: true,
    },
    orchestra: {
      type: "boolean",
      label: "Leave the orchestrator on when the plugin installs Verstak (later: verstak orchestra on|off)",
      default: true,
    },
  });

  const db = bb.storage.database();
  bb.storage.migrate(db, [
    `CREATE TABLE IF NOT EXISTS bindings (
      standing_key TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      realm TEXT NOT NULL DEFAULT '',
      karta TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL DEFAULT '',
      created_at_ms INTEGER NOT NULL,
      updated_at_ms INTEGER NOT NULL,
      last_wake_at_ms INTEGER,
      wake_count INTEGER NOT NULL DEFAULT 0,
      last_error TEXT
    )`,
    `CREATE INDEX IF NOT EXISTS idx_bindings_thread_id ON bindings(thread_id)`,
    ...STORE_MIGRATIONS,
  ]);

  const stmtAll = db.prepare<[], BindingRow>(
    `SELECT * FROM bindings ORDER BY updated_at_ms DESC`,
  );
  const stmtByThread = db.prepare<[string], BindingRow>(
    `SELECT * FROM bindings WHERE thread_id = ? ORDER BY updated_at_ms DESC`,
  );
  const stmtGet = db.prepare<[string], BindingRow>(
    `SELECT * FROM bindings WHERE standing_key = ?`,
  );
  const stmtUpsert = db.prepare(
    `INSERT INTO bindings (standing_key, thread_id, realm, karta, name, created_at_ms, updated_at_ms)
     VALUES (@standing_key, @thread_id, @realm, @karta, @name, @now, @now)
     ON CONFLICT(standing_key) DO UPDATE SET
       thread_id = excluded.thread_id,
       realm = CASE WHEN excluded.realm <> '' THEN excluded.realm ELSE bindings.realm END,
       karta = CASE WHEN excluded.karta <> '' THEN excluded.karta ELSE bindings.karta END,
       name = CASE WHEN excluded.name <> '' THEN excluded.name ELSE bindings.name END,
       updated_at_ms = excluded.updated_at_ms,
       last_error = NULL`,
  );
  const stmtDeleteKey = db.prepare<[string]>(`DELETE FROM bindings WHERE standing_key = ?`);
  const stmtDeleteBinding = db.prepare<[string, string]>(
    `DELETE FROM bindings WHERE standing_key = ? AND thread_id = ?`,
  );
  const stmtDeleteThread = db.prepare<[string]>(`DELETE FROM bindings WHERE thread_id = ?`);
  const stmtRecordWake = db.prepare(
    `UPDATE bindings
     SET last_wake_at_ms = @now, wake_count = wake_count + 1, last_error = NULL, updated_at_ms = @now
     WHERE standing_key = @standing_key AND thread_id = @thread_id`,
  );
  const stmtRecordError = db.prepare(
    `UPDATE bindings
     SET last_error = @error, updated_at_ms = @now
     WHERE standing_key = @standing_key AND thread_id = @thread_id`,
  );

  // Kept frames and hand detaches live in the plugin's database (store.ts): across BB restarts.
  const store = wakeStore(db);

  /** The thread is gone: its binding and the frames kept for it go; a seat rebound since stays. */
  const forgetGone = (standingKey: string, threadId: string): void => {
    store.dropThread(threadId);
    if (stmtDeleteBinding.run(standingKey, threadId).changes) manager.stopKey(standingKey);
  };

  const listBindings = (): BindingRow[] => stmtAll.all();

  const toWatchBindings = (rows: BindingRow[]): WatchBinding[] =>
    rows.map((r) => ({
      standingKey: r.standing_key,
      threadId: r.thread_id,
      realm: r.realm,
      karta: r.karta,
      name: r.name,
    }));

  const currentSettings = await settings.get();
  const resolveNodeBin = (): string => process.execPath;

  const updatePluginStatus = () => {
    // Status is exposed cleanly via `bb verstak list` and plugin logs;
    // bb.status only signals `needsConfiguration` for a bridgePath of the person's own.
  };

  const takesWake = async ({ threadId }: WatchBinding): Promise<boolean> => {
    try {
      const thread = await bb.sdk.threads.get({ threadId });
      if (thread.archivedAt !== null) return true; // deliverWakeup detaches it
      const queue = await bb.sdk.threads.queuedMessages.list({ threadId });
      return threadFree(thread.status, queue, PLUGIN_ID);
    } catch (err) {
      if (err instanceof experimental_BbHttpError && err.status === 404) return true;
      throw err;
    }
  };

  /** `owedBy` — the seat is let go already, its owed frames go to their thread until this aborts. */
  const deliverWakeup = async (
    binding: WatchBinding,
    rawPayload: string,
    caption: string | null,
    owedBy?: AbortSignal,
  ): Promise<void> => {
    try {
      const thread = await bb.sdk.threads.get({ threadId: binding.threadId });
      if (thread.archivedAt !== null) {
        bb.log.info(`thread ${binding.threadId} is archived; detaching ${binding.standingKey}`);
        forgetGone(binding.standingKey, binding.threadId);
        updatePluginStatus();
        return;
      }
    } catch (err) {
      if (err instanceof experimental_BbHttpError && err.status === 404) {
        bb.log.info(`thread ${binding.threadId} no longer exists; detaching ${binding.standingKey}`);
        forgetGone(binding.standingKey, binding.threadId);
        updatePluginStatus();
        return;
      }
      throw err; // transient: the watcher keeps the frame and retries (watcher.ts drain)
    }

    if (owedBy) {
      // Thrown, not returned: a stopped plugin keeps the frames; a hand detach has dropped them.
      if (owedBy.aborted) throw new Error("stopped before the send");
    } else if (stmtGet.get(binding.standingKey)?.thread_id !== binding.threadId) return;
    const clipped =
      rawPayload.length > MAX_WAKE_CHARS
        ? `${rawPayload.slice(0, MAX_WAKE_CHARS)}\n\n[truncated ${rawPayload.length - MAX_WAKE_CHARS} chars]`
        : rawPayload;

    // The bridge's layout opens with this head itself; a text of an older one gets it here.
    const header =
      binding.realm && binding.karta
        ? `[verstak · ${binding.realm} · ${binding.name || binding.standingKey} (#${binding.karta})]`
        : `[verstak · ${binding.standingKey}]`;
    const text = clipped.startsWith("[verstak · ") ? clipped : `${header}\n\n${clipped}`;

    // The timeline shows the caption alone; the frame is for the agent (graph @nks/nks-dev, #14772).
    // BB hands the agent the parts with nothing between them, so the gap is ours.
    await bb.sdk.threads.send({
      threadId: binding.threadId,
      mode: "queue-if-active",
      input: [
        { type: "text", text: captionLine(caption) || header, mentions: [] },
        { type: "text", text: `\n\n${text}`, mentions: [], visibility: "agent-only" },
      ],
    });

    stmtRecordWake.run({ thread_id: binding.threadId, standing_key: binding.standingKey, now: Date.now() });
    bb.log.info(`delivered Verstak frame (${clipped.length} chars) for ${binding.standingKey} -> ${binding.threadId}`);
  };

  const manager = new WatcherManager(
    {
      nodeBin: resolveNodeBin(),
      bridgePath: currentSettings.bridgePath || DEFAULT_BRIDGE_PATH,
    },
    {
      onWake: deliverWakeup,
      ready: takesWake,
      onStateChange: (state) => {
        if (state.status === "reconnecting" && state.lastError) {
          try {
            stmtRecordError.run({
              standing_key: state.standingKey,
              thread_id: state.threadId,
              error: state.lastError.slice(0, 500),
              now: Date.now(),
            });
          } catch {
            // db may be closing on reload
          }
        }
        updatePluginStatus();
      },
      outbox: {
        ...store.outbox,
        // A stopped child may flush stdout after a detach or rebind.
        hold: (binding, payload) =>
          stmtGet.get(binding.standingKey)?.thread_id === binding.threadId
            ? store.outbox.hold(binding, payload)
            : 0,
      },
      log: {
        info: (m) => bb.log.info(m),
        warn: (m) => bb.log.warn(m),
        error: (m) => bb.log.error(m),
      },
    },
  );

  /** Whether the bridge stood at the last sync: when that changes the watchers are synced again. */
  let stood = false;
  const syncWatchers = async (): Promise<void> => {
    const cfg = await settings.get();
    const bridgePath = cfg.bridgePath.trim() || DEFAULT_BRIDGE_PATH;
    stood = existsSync(bridgePath);
    if (!cfg.enabled) {
      manager.sync([]);
      stopAllOwed();
      return;
    }
    if (!stood) {
      manager.sync([]);
      stopAllOwed();
      // BB takes this mark off only by a reload, so it is not for a core the door installs itself.
      if (bridgePath !== DEFAULT_BRIDGE_PATH)
        bb.status.needsConfiguration(`verstak-bridge.mjs not found at ${bridgePath}`);
      return;
    }
    // Bound again, a seat's kept frames are its own watcher's to send.
    for (const { standing_key } of listBindings()) stopOwed(standing_key);
    manager.updateConfig(
      {
        nodeBin: resolveNodeBin(),
        bridgePath,
      },
      toWatchBindings(listBindings()),
    );
    updatePluginStatus();
  };

  /** The folder of the thread's environment; null — none, or BB does not answer. */
  const threadPath = async (threadId: string): Promise<string | null> => {
    try {
      const { environmentId } = await bb.sdk.threads.get({ threadId });
      if (!environmentId) return null;
      return (await bb.sdk.environments.get({ environmentId })).path ?? null;
    } catch {
      return null;
    }
  };

  const attachBinding = async (opts: {
    threadId: string;
    key?: string;
    realm?: string;
    karta?: string;
    name?: string;
    auto?: boolean;
    signal?: AbortSignal;
  }): Promise<{ binding: BindingRow; status: string }> => {
    const cfg = await settings.get();
    const bridgePath = cfg.bridgePath.trim() || DEFAULT_BRIDGE_PATH;
    if (!existsSync(bridgePath)) {
      throw new PluginCliError(`verstak-bridge.mjs not found at ${bridgePath}`, {
        code: "bridge_not_found",
        hint: "Run `bb verstak status` to see why, `bb verstak setup` to install it.",
      });
    }

    let standingKey = opts.key?.trim() ?? "";
    let realm = opts.realm?.trim() ?? "";
    let karta = opts.karta ? normalizeKarta(opts.karta) : "";
    let name = opts.name?.trim() ?? "";

    if (!standingKey && name && karta && realm) {
      standingKey = buildStandingKey(name, karta, realm);
    }

    // The bridge's places pick the seat and tell one that is not ours to wake; unreadable — no attach.
    const read = await attachPlaces(() => listBridgePlaces(resolveNodeBin(), bridgePath, opts.signal));
    if (!Array.isArray(read)) throw refused(read);
    const places: BridgePlace[] = read;

    if (!standingKey) {
      const picked = pickSeat(
        places,
        { threadId: opts.threadId, threadPath: await threadPath(opts.threadId), realm, karta, name },
        (key) => stmtGet.get(key)?.thread_id,
      );
      if ("code" in picked) throw refused(picked);
      standingKey = picked.standingKey;
      realm = picked.realm;
      karta = normalizeKarta(picked.karta);
      name = picked.name;
    }

    if (!isValidStandingKey(standingKey)) {
      throw new PluginCliError(`invalid standing key: ${standingKey}`, {
        code: "invalid_standing_key",
        hint: "Expected format: <name>--<karta>--<realm_slug> (from verstak_stand or `bb verstak places`).",
      });
    }

    const refusal = refuseAttach(standingKey, places.find((p) => p.standingKey === standingKey), opts.threadId);
    if (refusal) throw refused(refusal);

    const parsed = parseStandingKey(standingKey);
    if (!name && parsed) name = parsed.name;
    if (!karta && parsed) karta = parsed.karta;

    // Validate thread exists before persisting.
    const thread = await bb.sdk.threads.get({ threadId: opts.threadId });
    if (thread.archivedAt !== null) {
      throw new PluginCliError(`thread ${opts.threadId} is archived`, {
        code: "thread_archived",
        hint: "Unarchive the thread or pass an active --thread id.",
      });
    }

    store.undetach(standingKey);
    stmtUpsert.run({
      standing_key: standingKey,
      thread_id: opts.threadId,
      realm,
      karta,
      name,
      now: Date.now(),
    });

    await syncWatchers();
    const row = stmtGet.get(standingKey)!;
    const state = manager.getState(standingKey);
    return { binding: row, status: state?.status ?? "stopped" };
  };

  const detachBindings = async (opts: {
    key?: string;
    threadId?: string;
    all?: boolean;
  }): Promise<number> => {
    if (opts.key?.trim()) {
      const key = opts.key.trim();
      const res = stmtDeleteKey.run(key);
      manager.stopKey(key);
      stopOwed(key);
      store.detach(key);
      updatePluginStatus();
      return res.changes;
    }
    if (opts.threadId && opts.all) {
      const existing = stmtByThread.all(opts.threadId);
      const res = stmtDeleteThread.run(opts.threadId);
      for (const row of existing) {
        manager.stopKey(row.standing_key);
        store.detach(row.standing_key);
      }
      for (const [key, { threadId }] of [...owed])
        if (threadId === opts.threadId) {
          stopOwed(key);
          store.detach(key);
        }
      updatePluginStatus();
      return res.changes;
    }
    throw new PluginCliError("specify a standing key or pass --all with a thread", {
      code: "missing_target",
      hint: "Run `bb verstak detach <standingKey>` or `bb verstak detach --all`.",
    });
  };

  /** Pumps of seats let go, sending what their watchers had printed; no watcher runs beside them. */
  const owed = new Map<string, { threadId: string; abort: AbortController }>();
  const stopOwed = (key: string): void => {
    owed.get(key)?.abort.abort();
    owed.delete(key);
  };
  const stopAllOwed = (): void => [...owed.keys()].forEach(stopOwed);

  /**
   * Let go of a bound seat whose harness hears itself: the harness took it after the attach. What
   * its watcher had printed for this thread is still owed: the door counts it delivered and will
   * not give it to the harness again, so it goes to the thread from here, once it is free. The
   * harness may have had the last of it: a frame may come twice, never not at all.
   */
  const releaseSelfHeard = (places: readonly BridgePlace[], bridgePath: string): void => {
    for (const place of selfHeard(places)) {
      const key = place.standingKey;
      const row = stmtGet.get(key);
      if (row) {
        stmtDeleteKey.run(key);
        manager.stopKey(key);
        bb.log.info(`let go of ${key}: its harness (${place.harness}) takes the frames itself`);
      }
      const threadId = threadOf(place);
      if (row && row.thread_id !== threadId) {
        const left = store.outbox.pending(toWatchBindings([row])[0]!).length;
        if (left) bb.log.warn(`${left} frame(s) kept for ${row.thread_id} by ${key}: not sent, still in pending_wakes`);
      }
      const { name, realm, karta } = place;
      const seat = { standingKey: key, threadId: threadId ?? "", realm, karta: normalizeKarta(karta), name };
      if (!threadId || !store.outbox.pending(seat).length) {
        stopOwed(key);
        continue;
      }
      if (owed.has(key)) continue;
      const abort = new AbortController();
      owed.set(key, { threadId, abort });
      new DeliveryPump({
        outbox: store.outbox,
        binding: seat,
        onWake: (binding, text, caption) => deliverWakeup(binding, text, caption, abort.signal),
        ready: takesWake,
        join: bridgeJoin(
          () => ({ nodeBin: resolveNodeBin(), bridgePath, lang: "en", env: childEnv() }),
          (m) => bb.log.warn(`${key}: ${m}`),
        ),
        signal: abort.signal,
        onFailure: (m) => bb.log.warn(`frames owed to ${threadId} by ${key} not sent, kept: ${m}`),
      });
    }
  };

  const reconcileOnce = async (signal: AbortSignal): Promise<void> => {
    const cfg = await settings.get();
    if (!cfg.enabled) return;
    if (!cfg.autoAttachWorkspaceThreads && listBindings().length === 0 && !store.anyPending()) return;
    const bridgePath = cfg.bridgePath.trim() || DEFAULT_BRIDGE_PATH;
    if (!existsSync(bridgePath)) return;

    let places: BridgePlace[];
    try {
      places = await listBridgePlaces(resolveNodeBin(), bridgePath, signal);
    } catch {
      return;
    }

    releaseSelfHeard(places, bridgePath);
    if (!cfg.autoAttachWorkspaceThreads) return;

    let changed = false;
    const isBound = (key: string): boolean => stmtGet.get(key) !== undefined;
    for (const { place, threadId } of autoAttachable(places, isBound, store.detachedKeys())) {
      try {
        const thread = await bb.sdk.threads.get({ threadId });
        if (thread.archivedAt !== null) continue;
      } catch {
        continue;
      }

      if (isBound(place.standingKey) || store.detachedKeys().has(place.standingKey)) continue;
      stmtUpsert.run({
        standing_key: place.standingKey,
        thread_id: threadId,
        realm: place.realm,
        karta: normalizeKarta(place.karta),
        name: place.name,
        now: Date.now(),
      });
      bb.log.info(`auto-attached Verstak standing ${place.standingKey} -> ${threadId}`);
      changed = true;
    }

    if (changed) {
      await syncWatchers();
    }
  };

  settings.onChange(() => {
    void syncWatchers();
  });

  bb.events.on("thread.idle", ({ thread }) => manager.kickThread(thread.id));
  bb.events.on("thread.failed", ({ thread }) => manager.kickThread(thread.id));

  bb.events.on("thread.archived", ({ thread }) => {
    store.dropThread(thread.id);
    const existing = stmtByThread.all(thread.id);
    if (existing.length === 0) return;
    for (const row of existing) forgetGone(row.standing_key, row.thread_id);
    updatePluginStatus();
    bb.log.info(`auto-detached ${existing.length} Verstak standing(s) for archived thread ${thread.id}`);
  });

  bb.events.on("thread.deleted", ({ thread }) => {
    store.dropThread(thread.id);
    const existing = stmtByThread.all(thread.id);
    if (existing.length === 0) return;
    for (const row of existing) forgetGone(row.standing_key, row.thread_id);
    updatePluginStatus();
    bb.log.info(`auto-detached ${existing.length} Verstak standing(s) for deleted thread ${thread.id}`);
  });

  bb.background.service("verstak-watchers", {
    async start(signal) {
      // First let go of what is not ours: a started watcher would send its kept repeats.
      await reconcileOnce(signal);
      await syncWatchers();
      while (!signal.aborted) {
        await sleep(RECONCILE_INTERVAL_MS, signal);
        if (signal.aborted) break;
        await reconcileOnce(signal);
        // The door may have laid the core meanwhile: the watchers follow its standing or its going.
        const { bridgePath } = await settings.get();
        if (existsSync(bridgePath.trim() || DEFAULT_BRIDGE_PATH) !== stood) await syncWatchers();
      }
      stopAllOwed();
      await manager.stopAll();
    },
  });

  bb.onDispose(async () => {
    stopAllOwed();
    await manager.stopAll();
  });

  // The door on BB (graph @nks/nks-dev, node #14570): the core installed when there is none, the
  // sign-in handed over, the plan and the outcome said in words — `bb verstak setup|status|login`.
  const unloaded = new AbortController();
  bb.onDispose(() => unloaded.abort());
  const setup = registerSetup(bb, {
    choices: async () => {
      const { enabled, bridgePath, orchestra } = await settings.get();
      // Verstak speaks English only; the core's --lang takes the one language of the delivery.
      return { enabled, bridgePath: bridgePath.trim() || DEFAULT_BRIDGE_PATH, lang: "en", orchestra };
    },
    onReady: async () => {
      await reconcileOnce(unloaded.signal);
      await syncWatchers();
    },
    seats: () => ({
      bound: listBindings().length,
      listening: manager.getStates().filter((s) => s.status === "listening").length,
    }),
  });

  bb.cli.register(
    defineCli({
      name: "verstak",
      summary: "Wake BB threads on Verstak bridge frames without locking turns",
      commands: {
        ...setup,
        attach: cliCommand({
          summary: "Attach a Verstak standing to a BB thread",
          positionals: [
            {
              name: "key",
              description: "Standing key (<name>--<karta>--<realm_slug>); omit to auto-detect",
              required: false,
            },
          ],
          options: {
            thread: {
              type: "string",
              description: "Target BB thread id (defaults to current thread)",
            },
            realm: {
              type: "string",
              description: "Realm filter or builder (e.g. @owner/project)",
            },
            karta: {
              type: "string",
              description: "Karta role filter or builder (e.g. #4632 or 4632)",
            },
            name: {
              type: "string",
              description: "Standing name filter or builder",
            },
            json: {
              type: "boolean",
              description: "Emit machine-readable JSON",
            },
          },
          async run(input, ctx) {
            const threadId = input.options.thread?.trim() || ctx.threadId;
            if (!threadId) {
              throw new PluginCliError("thread id is required outside a BB thread", {
                code: "missing_thread",
                hint: "Pass `--thread thr_...`.",
              });
            }
            const res = await attachBinding({
              threadId,
              key: input.positionals.key,
              realm: input.options.realm,
              karta: input.options.karta,
              name: input.options.name,
              signal: ctx.signal,
            });
            if (input.options.json) {
              return { exitCode: 0, stdout: JSON.stringify({ ok: true, ...res }, null, 2) };
            }
            return {
              exitCode: 0,
              stdout: `Attached ${res.binding.standing_key} -> ${res.binding.thread_id} (${res.status})`,
            };
          },
        }),
        detach: cliCommand({
          summary: "Detach a Verstak standing from BB wakeup watching",
          positionals: [
            {
              name: "key",
              description: "Standing key to detach",
              required: false,
            },
          ],
          options: {
            thread: {
              type: "string",
              description: "Target BB thread id when using --all (defaults to current thread)",
            },
            all: {
              type: "boolean",
              description: "Detach all standings bound to the thread",
            },
            json: {
              type: "boolean",
              description: "Emit machine-readable JSON",
            },
          },
          async run(input, ctx) {
            const threadId = input.options.thread?.trim() || ctx.threadId;
            const removed = await detachBindings({
              key: input.positionals.key,
              threadId,
              all: Boolean(input.options.all),
            });
            if (input.options.json) {
              return { exitCode: 0, stdout: JSON.stringify({ ok: true, removed }, null, 2) };
            }
            return { exitCode: 0, stdout: `Detached ${removed} Verstak standing(s).` };
          },
        }),
        list: cliCommand({
          summary: "List BB threads attached to Verstak standings",
          options: {
            thread: {
              type: "string",
              description: "Filter by BB thread id",
            },
            json: {
              type: "boolean",
              description: "Emit machine-readable JSON",
            },
          },
          async run(input) {
            const rows = input.options.thread
              ? stmtByThread.all(input.options.thread.trim())
              : listBindings();
            const items = rows.map((row) => {
              const rt = manager.getState(row.standing_key);
              return {
                standingKey: row.standing_key,
                threadId: row.thread_id,
                realm: row.realm,
                karta: row.karta,
                status: rt?.status ?? "stopped",
                pid: rt?.pid ?? null,
                wakeCount: row.wake_count,
                lastWakeAt: row.last_wake_at_ms ? new Date(row.last_wake_at_ms).toISOString() : null,
                lastError: rt?.lastError ?? row.last_error,
              };
            });
            if (input.options.json) {
              return { exitCode: 0, stdout: JSON.stringify({ bindings: items }, null, 2) };
            }
            if (items.length === 0) {
              return { exitCode: 0, stdout: "No Verstak standings attached." };
            }
            const lines = items.map(
              (i) =>
                `${i.standingKey} -> ${i.threadId} [${i.status}, wakes=${i.wakeCount}${i.lastError ? `, err=${i.lastError}` : ""}]`,
            );
            return { exitCode: 0, stdout: lines.join("\n") };
          },
        }),
        places: cliCommand({
          summary: "List live Verstak standings reported by verstak-bridge status",
          options: {
            json: {
              type: "boolean",
              description: "Emit machine-readable JSON",
            },
          },
          async run(input, ctx) {
            const cfg = await settings.get();
            const bridgePath = cfg.bridgePath.trim() || DEFAULT_BRIDGE_PATH;
            const places = await listBridgePlaces(resolveNodeBin(), bridgePath, ctx.signal);
            if (input.options.json) {
              return { exitCode: 0, stdout: JSON.stringify({ places }, null, 2) };
            }
            if (places.length === 0) {
              return { exitCode: 0, stdout: "No active Verstak standings found." };
            }
            const lines = places.map(
              (p) =>
                `${p.standingKey} | ${p.realm} #${p.karta} | listening=${p.listening} | pending=${p.pending} | harness=${p.harness} | cwd=${p.cwd}`,
            );
            return { exitCode: 0, stdout: lines.join("\n") };
          },
        }),
      },
    }),
  );

  bb.agents.registerTool({
    name: "verstak_bb_watch",
    description:
      "Attach or detach a Verstak bridge standing to a BB thread so incoming Verstak frames wake the thread without running blocking watchdog-exit commands.",
    instructions:
      "In BB, NEVER run `verstak-bridge.mjs watchdog-exit` inside a tool command (it locks the BB thread). Use `verstak_bb_watch` (or `bb verstak attach`) after `verstak_stand` so BB wakes this thread automatically. In OpenCode with the Verstak plugin and in pi do not attach: the harness takes the frames itself — just end your turn.",
    presentation: {
      label: {
        pending: "Updating Verstak BB watcher",
        completed: "Updated Verstak BB watcher",
      },
    },
    parameters: z.object({
      action: z.enum(["attach", "detach", "list", "places"]),
      standing_key: z.string().optional().describe("Standing key from verstak_stand or `places`"),
      thread_id: z.string().optional().describe("Target BB thread id (defaults to current thread)"),
      realm: z.string().optional().describe("Optional realm filter e.g. @owner/project"),
      karta: z.string().optional().describe("Optional karta role filter e.g. #4632"),
      all: z.boolean().optional().describe("When action=detach, detach all standings for thread_id"),
    }),
    async execute(args, ctx) {
      const targetThreadId = args.thread_id?.trim() || ctx.threadId;
      if (args.action === "places") {
        const cfg = await settings.get();
        const bridgePath = cfg.bridgePath.trim() || DEFAULT_BRIDGE_PATH;
        const places = await listBridgePlaces(resolveNodeBin(), bridgePath, ctx.signal);
        return JSON.stringify({ places }, null, 2);
      }
      if (args.action === "list") {
        const rows = args.thread_id ? stmtByThread.all(args.thread_id.trim()) : listBindings();
        return JSON.stringify(
          {
            bindings: rows.map((r) => ({
              standingKey: r.standing_key,
              threadId: r.thread_id,
              realm: r.realm,
              karta: r.karta,
              status: manager.getState(r.standing_key)?.status ?? "stopped",
              wakeCount: r.wake_count,
              lastError: manager.getState(r.standing_key)?.lastError ?? r.last_error,
            })),
          },
          null,
          2,
        );
      }
      if (args.action === "attach") {
        if (!targetThreadId) {
          return {
            isError: true,
            content: [{ type: "text", text: "thread_id is required when no active thread context exists." }],
          };
        }
        const res = await attachBinding({
          threadId: targetThreadId,
          key: args.standing_key,
          realm: args.realm,
          karta: args.karta,
          signal: ctx.signal,
        });
        return JSON.stringify({ ok: true, standingKey: res.binding.standing_key, threadId: res.binding.thread_id, status: res.status });
      }
      const removed = await detachBindings({
        key: args.standing_key,
        threadId: targetThreadId,
        all: Boolean(args.all),
      });
      return JSON.stringify({ ok: true, removed });
    },
  });
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}
