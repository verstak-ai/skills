// Dry run: every arm at both dose points on the synthetic task with mock models.
// There is no paid mode in this runner; exit 1 if any paid call is ever observed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { DOSES, makeArms } from './arms.mjs';
import { createBudget } from './budget.mjs';
import { freeze } from './generation.mjs';
import { createLedger } from './ledger.mjs';
import { runTask } from './runner.mjs';
import { createMockModel, makeMockAgent, makeSyntheticTask } from './synthetic.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'evocode-dry-'));
const task = makeSyntheticTask(path.join(tmp, 'hidden'));
const model = createMockModel();
const generation = freeze({ taskId: task.id, model: model.id, doses: DOSES, maxCalls: 200 });
const ledger = createLedger();
const budget = createBudget({ maxCalls: 200, maxTokens: 1e6 });
const report = [];

for (const arm of Object.values(makeArms())) {
  for (const dose of DOSES) {
    const hint = arm.id === 'product' ? 'local' : 'server';
    const r = await runTask({
      task,
      arm,
      agent: makeMockAgent({ localHint: hint === 'local' }),
      model,
      budget,
      ledger,
      root: path.join(tmp, 'runs'),
      generation,
      dose,
      hint,
    });
    report.push({ runId: r.runId, status: r.status, rounds: r.rounds.length, hinted: hint === 'local' });
  }
}

const cost = ledger.summary();
console.log(JSON.stringify({ generation: generation.hash, runs: report, cost }, null, 2));
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(cost.paidCalls === 0 && report.every((r) => r.status === 'ok') ? 0 : 1);
