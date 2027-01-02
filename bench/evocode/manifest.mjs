// Freeze manifest and spend ceiling for one model. Ceilings are upper bounds (each dose is run apart,
// a shared prefix would only lower them); dollars are null unless a price is supplied.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { DOSES, HINTED_ARMS, makeArms } from './arms.mjs';
import { freeze } from './generation.mjs';

function* files(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* files(p);
    else if (e.isFile()) yield p;
  }
}

// Digest of every step's hidden tests/ only (paths and bytes), so a changed grader is a new generation.
export function graderDigest(taskDir) {
  const h = createHash('sha256');
  const steps = path.join(taskDir, 'steps');
  for (const s of fs.readdirSync(steps).sort()) {
    const t = path.join(steps, s, 'tests');
    if (!fs.existsSync(t)) continue;
    for (const f of files(t)) {
      h.update(`${s}/${path.relative(t, f)}\0`);
      h.update(fs.readFileSync(f));
      h.update('\0');
    }
  }
  return h.digest('hex');
}

export function buildManifest({ taskDir, taskId, revision, model, rounds, limits, price = null }) {
  if (typeof model !== 'string' || !model) throw new Error('one model only: pass a single model id');
  const deepest = Math.max(...DOSES);
  if (!Number.isInteger(rounds) || rounds < deepest) throw new Error(`task has ${rounds} rounds, dose needs ${deepest}`);
  const { callsPerRound, tokensPerRound, localCallsPerRound } = limits;
  for (const [k, v] of Object.entries({ callsPerRound, tokensPerRound, localCallsPerRound })) {
    if (!Number.isFinite(v) || v < 0) throw new Error(`limit ${k} must be a non-negative number`);
  }
  const roundsRun = DOSES.reduce((a, b) => a + b, 0);
  const perArm = {};
  for (const id of Object.keys(makeArms())) {
    perArm[id] = {
      serverCalls: roundsRun * callsPerRound,
      localCalls: HINTED_ARMS.includes(id) ? roundsRun * localCallsPerRound : 0,
      tokens: roundsRun * tokensPerRound,
    };
  }
  const sum = (k) => Object.values(perArm).reduce((a, x) => a + x[k], 0);
  const total = { serverCalls: sum('serverCalls'), localCalls: sum('localCalls'), tokens: sum('tokens'), usd: null };
  if (price) {
    const { inputPerMTok, outputPerMTok, outputShare } = price;
    total.usd = (total.tokens * ((1 - outputShare) * inputPerMTok + outputShare * outputPerMTok)) / 1e6;
  }
  const generation = freeze({
    taskId,
    revision,
    model,
    doses: DOSES,
    arms: Object.keys(perArm),
    graderDigest: graderDigest(taskDir),
    limits: { callsPerRound, tokensPerRound, localCallsPerRound },
    perArm,
    maxCalls: total.serverCalls,
  });
  return { generation, ceilings: { perArm, total } };
}
