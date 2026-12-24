// A door on the machine of door-kit.ts, with what it told and kept.
import { Door, type DoorMemory, type NodeLook, type Outcome } from "./door/index.ts";
import type { Machine } from "./door-kit.ts";

/** A line of the contract. */
export const event = (name: string, code: string, more: object = {}): object => ({
  protocol: 1,
  event: name,
  code,
  ...more,
});

/** The door's memory in place of BB's key-value rows. */
export function paperMemory(start: DoorMemory = {}): { now: DoorMemory; get(): Promise<DoorMemory>; set(m: DoorMemory): Promise<void> } {
  const box = {
    now: start,
    get: async () => box.now,
    set: async (next: DoorMemory) => void (box.now = JSON.parse(JSON.stringify(next)) as DoorMemory),
  };
  return box;
}

export const NODE: NodeLook = { state: "ready", bin: process.execPath, version: process.versions.node };
export const PLAN = [event("plan", "bridge", { path: "/h/bridge" }), event("plan", "skills", { path: "/h/skills" })];
export const WHOLE = [...PLAN, event("step", "bridge.laid", { path: "/h/bridge" }), event("done", "installed")];

export interface DoorSet {
  node?: () => NodeLook;
  orchestra?: boolean;
  own?: boolean;
  auto?: boolean;
}

export function doorOn(m: Machine, o: DoorSet = {}, memory = paperMemory()) {
  const told: Outcome[] = [];
  let ready = 0;
  const door = new Door({
    door: "bb@0.0.1",
    dir: () => m.files,
    bridge: async () => ({ path: m.core, own: o.own ?? false }),
    choices: async () => ({ auto: o.auto ?? true, lang: "en", orchestra: o.orchestra ?? true }),
    memory,
    findNode: async () => o.node?.() ?? NODE,
    onReady: async () => void ready++,
    tell: (outcome) => void told.push(outcome),
    log: () => undefined,
    retryMs: [30],
    lookMs: 30,
  });
  const abort = new AbortController();
  let kept: Promise<void> | undefined;
  const stop = async (): Promise<void> => {
    abort.abort();
    door.stop();
    await kept;
  };
  m.after.push(stop);
  return {
    door,
    memory,
    told,
    ready: () => ready,
    keep: () => void (kept = door.keep(abort.signal)),
    stop,
  };
}

export const settle = () => new Promise<void>((r) => setTimeout(r, 250));
