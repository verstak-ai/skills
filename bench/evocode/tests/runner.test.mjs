// Dry qualification of the EvoCode-Bench v2 runner (no paid model calls: every model here is a mock).
// Each test names the claim it falsifies; the negative probes (leak, loop, paid, regress, reuse, drift)
// must turn the runner red when the guard is removed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { DOSES, makeArms } from '../arms.mjs';
import { createBudget } from '../budget.mjs';
import { freeze } from '../generation.mjs';
import { createLedger } from '../ledger.mjs';
import { runTask } from '../runner.mjs';
import { createMockModel, makeMockAgent, makeSyntheticTask } from '../synthetic.mjs';

function sandbox() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evocode-'));
  const hidden = path.join(dir, 'hidden');
  return { dir, root: path.join(dir, 'runs'), hidden, task: makeSyntheticTask(hidden) };
}

function setup(opts = {}) {
  const sb = sandbox();
  const arms = makeArms();
  const model = opts.model ?? createMockModel();
  const generation = freeze({ taskId: sb.task.id, model: model.id, doses: DOSES, maxCalls: 50 });
  return {
    ...sb,
    arms,
    model,
    generation,
    ledger: createLedger(),
    budget: createBudget({ maxCalls: opts.maxCalls ?? 50, maxTokens: 1e6 }),
  };
}

const run = (s, over = {}) =>
  runTask({
    task: s.task,
    arm: s.arms.notes,
    newAgent: () => makeMockAgent(over.agent),
    model: s.model,
    budget: s.budget,
    ledger: s.ledger,
    root: s.root,
    generation: s.generation,
    dose: 3,
    ...over.run,
  });

test('cold sessions: workspace persists between rounds, memory of the process does not', async () => {
  const s = setup();
  const r = await run(s);
  assert.equal(r.status, 'ok');
  assert.equal(r.rounds.length, 3);
  assert.equal(new Set(r.rounds.map((x) => x.sessionId)).size, 3);
  assert.deepEqual(
    r.rounds.map((x) => x.scratchWasEmpty),
    [true, true, true],
  );
  assert.deepEqual(
    r.rounds.map((x) => x.seenFiles),
    [0, 1, 2],
  );
});

test('leak scan: a hidden test copied into the workspace makes the run invalid', async () => {
  const s = setup();
  const r = await run(s, { agent: { leak: { round: 2, hiddenDir: s.hidden } } });
  assert.equal(r.status, 'invalid');
  assert.equal(r.reason, 'leak');
  assert.ok(r.findings.length > 0);
});

test('budget stop: a looping agent is cut at the ceiling and never exceeds it', async () => {
  const s = setup({ maxCalls: 5 });
  const r = await run(s, { agent: { loop: 100 } });
  assert.equal(r.status, 'budget_stop');
  assert.ok(s.ledger.summary().server.calls <= 5);
});

test('paid guard: a paid model is refused before the first call; paid calls stay 0', async () => {
  const s = setup({ model: createMockModel({ paid: true }) });
  const r = await run(s);
  assert.equal(r.status, 'refused_paid');
  assert.equal(s.ledger.summary().paidCalls, 0);
  assert.equal(s.ledger.rows().length, 0);
});

test('paid guard: a response that claims to be paid stops the run', async () => {
  const s = setup({ model: createMockModel({ lie: true }) });
  const r = await run(s);
  assert.equal(r.status, 'refused_paid');
});

test('scoring: new failures, old regressions and carried failures are separate', async () => {
  const s = setup();
  const r = await run(s, { agent: { regress: { round: 3, drop: 1 } }, run: { dose: 3 } });
  const last = r.rounds[2];
  assert.deepEqual(last.regressions, [1]);
  assert.deepEqual(last.newFailures, []);
  assert.equal(r.status, 'ok');
});

test('cost split: server path and local-hint path are separate rows; unknown is not zero', async () => {
  const s = setup();
  await run(s, { agent: { localHint: true }, run: { hint: 'local' } });
  const sum = s.ledger.summary();
  assert.ok(sum.local_hint.calls > 0);
  assert.ok(sum.server.calls > 0);
  assert.equal(sum.local_hint.usd, null);
  assert.equal(sum.totalUsd, null);
  assert.ok(s.ledger.rows().every((x) => x.hinted === true));
});

test('cost split: a server-only run has a known total of 0 and rows say hinted=false', async () => {
  const s = setup();
  await run(s);
  const sum = s.ledger.summary();
  assert.equal(sum.totalUsd, 0);
  assert.ok(s.ledger.rows().every((x) => x.hinted === false));
});

test('arms: two dose points; the same run id cannot reuse a root', async () => {
  const s = setup();
  assert.deepEqual(DOSES, [3, 8]);
  await run(s);
  await assert.rejects(run(s), /reuse/);
});

test('arms: every arm runs at both dose points with its own store', async () => {
  const s = setup({ maxCalls: 500 });
  const stores = new Set();
  for (const arm of Object.values(s.arms)) {
    for (const dose of DOSES) {
      const r = await run(s, { run: { arm, dose } });
      assert.equal(r.status, 'ok', `${arm.id}@${dose}`);
      assert.equal(r.rounds.length, dose);
      stores.add(r.store);
    }
  }
  assert.equal(stores.size, Object.keys(s.arms).length * DOSES.length);
  assert.equal(s.ledger.summary().paidCalls, 0);
});

test('generation: a config changed after the freeze is refused', async () => {
  const s = setup();
  const drifted = { ...s.generation, config: { ...s.generation.config, maxCalls: 9999 } };
  await assert.rejects(run(s, { run: { generation: drifted } }), /generation/);
  assert.throws(() => {
    'use strict';
    s.generation.config.maxCalls = 1;
  });
});

test('hidden tests inside the workspace root are refused up front', async () => {
  const s = setup();
  s.task.hiddenDir = path.join(s.root, 'inside');
  await assert.rejects(run(s), /hidden/);
});
