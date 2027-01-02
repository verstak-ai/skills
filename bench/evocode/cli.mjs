// Dry run: every arm at both dose points on the synthetic task with mock models.
// There is no paid mode in this runner; exit 1 if any paid call is ever observed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { DOSES, HINTED_ARMS, makeArms } from './arms.mjs';
import { createBudget } from './budget.mjs';
import { freeze } from './generation.mjs';
import { createLedger } from './ledger.mjs';
import { runTask } from './runner.mjs';
import { createMockModel, makeMockAgent, makeSyntheticTask } from './synthetic.mjs';

import { loadTask, resolveBenchRoot, validateBenchRoot } from './benchroot.mjs';
import { buildManifest } from './manifest.mjs';

// `--manifest --bench-root DIR --task NAME --model ID --revision REV --calls-per-round N --tokens-per-round N
// --local-calls-per-round N [--price-in X --price-out Y --output-share Z]` prints the freeze manifest and ceilings.
if (process.argv.includes('--manifest')) {
  const a = (n) => {
    const i = process.argv.indexOf(n);
    return i > -1 ? process.argv[i + 1] : undefined;
  };
  const num = (n) => {
    if (a(n) === undefined) throw new Error(`${n} required`);
    return Number(a(n));
  };
  const dir = path.join(resolveBenchRoot({ flag: a('--bench-root') }), a('--task') ?? '');
  const t = loadTask(dir);
  const price = a('--price-in')
    ? { inputPerMTok: num('--price-in'), outputPerMTok: num('--price-out'), outputShare: num('--output-share') }
    : null;
  const m = buildManifest({
    taskDir: dir,
    taskId: t.id,
    revision: a('--revision') ?? 'unpinned',
    model: a('--model'),
    rounds: t.rounds.length,
    limits: {
      callsPerRound: num('--calls-per-round'),
      tokensPerRound: num('--tokens-per-round'),
      localCallsPerRound: num('--local-calls-per-round'),
    },
    price,
  });
  console.log(JSON.stringify({ hash: m.generation.hash, config: m.generation.config, ceilings: m.ceilings }, null, 2));
  process.exit(0);
}

// Optional: `--bench-root DIR` (or EVOCODE_BENCH_DIR) only validates the external v2 layout; nothing is run on it.
const flagAt = process.argv.indexOf('--bench-root');
if (flagAt > -1 || process.env.EVOCODE_BENCH_DIR) {
  const v = validateBenchRoot(resolveBenchRoot({ flag: flagAt > -1 ? process.argv[flagAt + 1] : undefined }));
  console.log(JSON.stringify({ benchRoot: v }, null, 2));
  process.exit(v.problems.length === 0 ? 0 : 1);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'evocode-dry-'));
const task = makeSyntheticTask(path.join(tmp, 'hidden'));
const model = createMockModel();
const generation = freeze({ taskId: task.id, model: model.id, doses: DOSES, maxCalls: 200 });
const ledger = createLedger();
const budget = createBudget({ maxCalls: 200, maxTokens: 1e6 });
const report = [];

for (const arm of Object.values(makeArms())) {
  for (const dose of DOSES) {
    const hint = HINTED_ARMS.includes(arm.id) ? 'local' : 'server';
    const r = await runTask({
      task,
      arm,
      newAgent: () => makeMockAgent({ localHint: hint === 'local' }),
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
