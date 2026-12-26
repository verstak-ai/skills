// Machine-local, opt-in observation (#15112, graph @nks/nks-dev).
import { randomUUID } from "node:crypto";
import {
  appendFileSync,
  closeSync,
  constants,
  existsSync,
  lstatSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import { privateDirProblem } from "../shared/standings.ts";

export type Observation = { observer: string; server: string; role: string | null; epoch: string };
export const directory = (root: string) => join(root, "place-journal");
const control = (root: string) => join(directory(root), "scope.json");
export const addressPattern = /^@[\w.-]+:[\w.-]+$/;
const hour = 3600000;
const bucket = (now: number) => Math.floor(now / hour);

export function observation(root: string): Observation | null {
  if (!existsSync(control(root)) || privateDirProblem(directory(root), false)) return null;
  try {
    const o = JSON.parse(readFileSync(control(root), "utf8"));
    return typeof o?.observer === "string" &&
      addressPattern.test(o.observer) &&
      typeof o.server === "string" &&
      o.server &&
      typeof o.epoch === "string" &&
      o.epoch &&
      (o.role === null || (typeof o.role === "string" && /^[1-9]\d*$/.test(o.role)))
      ? o
      : null;
  } catch {
    return null;
  }
}

export function configure(root: string, scope: Omit<Observation, "epoch"> | null) {
  const dir = directory(root);
  if (privateDirProblem(dir)) throw new Error("journal directory");
  if (!scope) {
    if (existsSync(control(root))) unlinkSync(control(root));
    return;
  }
  const epoch = randomUUID();
  const tmp = join(dir, epoch);
  writeFileSync(tmp, JSON.stringify({ ...scope, epoch }), { flag: "wx", mode: 0o600 });
  renameSync(tmp, control(root));
}

// Drop the whole oldest hour, never expose a row older than three days.
export function buckets(root: string, now = Date.now()) {
  const dir = directory(root);
  if (privateDirProblem(dir, false)) return [];
  const keep: string[] = [];
  for (const name of readdirSync(dir)) {
    if (!/^\d+\.jsonl$/.test(name)) continue;
    const path = join(dir, name);
    const n = Number.parseInt(name, 10);
    if (n <= bucket(now) - 72) unlinkSync(path);
    else if (n <= bucket(now) && lstatSync(path).isFile()) keep.push(path);
  }
  return keep.sort();
}

export function appendRow(root: string, epoch: string, row: object) {
  if (observation(root)?.epoch !== epoch) return;
  const now = Date.now();
  buckets(root, now);
  const path = join(directory(root), String(bucket(now)) + ".jsonl");
  const fd = openSync(
    path,
    constants.O_CREAT | constants.O_APPEND | constants.O_WRONLY | constants.O_NOFOLLOW,
    0o600,
  );
  try {
    appendFileSync(fd, JSON.stringify(row) + "\n");
  } finally {
    closeSync(fd);
  }
}

// Retention continues after observation stops. Catch up after machine sleep or daemon downtime.
export function sweepJournal(root: string) {
  try {
    buckets(root);
  } catch {
    /* Retry at the next sweep. */
  }
}
export function expireJournal(root: string) {
  sweepJournal(root);
  return setInterval(() => sweepJournal(root), 60_000).unref();
}
