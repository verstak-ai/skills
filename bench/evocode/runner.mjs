// Cold-session runner: each round is a fresh session over a workspace that persists.
import fs from 'node:fs';
import path from 'node:path';

import { BudgetStop } from './budget.mjs';
import { verify } from './generation.mjs';
import { buildLeakIndex, scanWorkspace } from './leakscan.mjs';

class PaidRefused extends Error {}

const real = (p) => {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
};
const inside = (parent, child) => {
  const rel = path.relative(real(parent), real(child));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
};

export async function runTask({ task, arm, newAgent, model, budget, ledger, root, generation, dose, hint = 'server' }) {
  verify(generation);
  if (typeof newAgent !== 'function') throw new Error('newAgent factory required: a cold session gets a fresh agent each round');
  const hidden = task.hiddenDirs ?? [task.hiddenDir];
  if (hidden.some((d) => inside(root, d))) throw new Error('hidden tests must live outside the runs root');
  const runId = `${task.id}.${arm.id}.d${dose}`;
  const runDir = path.join(root, runId);
  fs.mkdirSync(root, { recursive: true });
  try {
    fs.mkdirSync(runDir);
  } catch (e) {
    if (e.code === 'EEXIST') throw new Error(`reuse of run root refused: ${runId}`);
    throw e;
  }
  const workspace = path.join(runDir, 'ws');
  fs.mkdirSync(workspace);
  const { store, memory } = arm.prepare({ runDir });
  const out = { runId, store, status: 'ok', rounds: [] };
  if (model.paid) return { ...out, status: 'refused_paid', reason: 'model is paid' };

  const index = buildLeakIndex(hidden, task.canaries);
  const hinted = hint === 'local';
  const passed = new Set();

  let paidSeen = false;
  const meter = {
    async call(req, { path: p = 'server' } = {}) {
      if (paidSeen || model.paid) {
        paidSeen = true;
        throw new PaidRefused('paid model refused');
      }
      budget.charge(req?.estTokens ?? 0);
      const t0 = Date.now();
      const res = await model.complete(req, { path: p });
      const paid = res.paid === true || res.paid === 'true' || res.paid === 1 || (res.usd ?? 0) > 0;
      if (paid) paidSeen = true;
      ledger.record({
        runId,
        arm: arm.id,
        path: p,
        hinted: hinted || p === 'local_hint',
        paid,
        usage: res.usage ?? null,
        usd: res.usd ?? null,
        wallMs: Date.now() - t0,
      });
      if (paid) {
        paidSeen = true;
        throw new PaidRefused('paid call observed');
      }
      return res;
    },
  };

  const rounds = task.rounds.slice(0, dose);
  for (let i = 0; i < rounds.length; i++) {
    const round = i + 1;
    const sessionId = `${runId}.s${round}`;
    const scratch = {};
    const rec = {
      round,
      sessionId,
      scratchWasEmpty: Object.keys(scratch).length === 0,
      seenFiles: fs.readdirSync(workspace).length,
    };
    try {
      await newAgent()({ sessionId, round, requirement: rounds[i].requirement, workspace, scratch, memory, model: meter });
    } catch (e) {
      if (e instanceof BudgetStop) return { ...out, status: 'budget_stop', reason: e.message };
      if (e instanceof PaidRefused) return { ...out, status: 'refused_paid', reason: e.message };
      throw e;
    }
    if (paidSeen) return { ...out, status: 'refused_paid', reason: 'paid call observed' };
    const findings = scanWorkspace(workspace, index);
    if (findings.length) return { ...out, status: 'invalid', reason: 'leak', findings };

    const now = new Set();
    for (let j = 0; j < round; j++) if (await rounds[j].check(workspace)) now.add(j + 1);
    rec.regressions = [...passed].filter((n) => !now.has(n));
    rec.newFailures = now.has(round) ? [] : [round];
    rec.carriedFailures = rounds
      .slice(0, round - 1)
      .map((_, j) => j + 1)
      .filter((n) => !now.has(n) && !passed.has(n));
    for (const n of now) passed.add(n);
    for (const n of rec.regressions) passed.delete(n);
    out.rounds.push(rec);
  }
  return out;
}
