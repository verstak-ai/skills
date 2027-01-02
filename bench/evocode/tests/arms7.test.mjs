// Seven arms and an asynchronous container grader; each test names the claim it falsifies.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { DOSES, HINTED_ARMS, makeArms } from '../arms.mjs';
import { createBudget } from '../budget.mjs';
import { freeze } from '../generation.mjs';
import { createLedger } from '../ledger.mjs';
import { runTask } from '../runner.mjs';
import { createMockModel, makeMockAgent, makeSyntheticTask } from '../synthetic.mjs';

test('the seven arms are exactly the frozen set, one store each, no shared path', () => {
  const arms = makeArms();
  assert.deepEqual(Object.keys(arms).sort(), [
    'bare',
    'graph_direct',
    'graph_oracle_collab',
    'mem0_oss_v3',
    'notes',
    'rg',
    'sqlite_fts5',
  ]);
  for (const [k, a] of Object.entries(arms)) assert.equal(a.id, k);
  assert.deepEqual([...HINTED_ARMS], ['graph_oracle_collab']);
});

test('every arm prepares its own store and a memory descriptor of its own kind', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evocode-arms-'));
  const kinds = new Set();
  for (const a of Object.values(makeArms())) {
    const runDir = path.join(dir, a.id);
    fs.mkdirSync(runDir);
    const { store, memory } = a.prepare({ runDir });
    assert.ok(store.startsWith(runDir));
    if (a.id === 'bare') assert.equal(memory, null);
    else kinds.add(memory.kind);
  }
  assert.equal(kinds.size, 6);
});

test('an asynchronous grader is awaited: a promise that resolves false is a failed step', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evocode-async-'));
  const task = makeSyntheticTask(path.join(dir, 'hidden'));
  for (const r of task.rounds) r.check = async () => false;
  const model = createMockModel();
  const res = await runTask({
    task,
    arm: makeArms().bare,
    newAgent: () => makeMockAgent(),
    model,
    budget: createBudget({ maxCalls: 50, maxTokens: 1e6 }),
    ledger: createLedger(),
    root: path.join(dir, 'runs'),
    generation: freeze({ taskId: task.id, model: model.id, doses: DOSES, maxCalls: 50 }),
    dose: 3,
  });
  assert.deepEqual(
    res.rounds.map((x) => x.newFailures),
    [[1], [2], [3]],
  );
});
