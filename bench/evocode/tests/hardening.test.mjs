// Regression probes for the counterexamples found by the cold verifier of PR 543 (mock models only).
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

function setup(model = createMockModel()) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evocode-h-'));
  const task = makeSyntheticTask(path.join(dir, 'hidden'));
  const ledger = createLedger();
  const args = {
    task,
    arm: makeArms().file,
    agent: makeMockAgent(),
    model,
    budget: createBudget({ maxCalls: 50, maxTokens: 1e6 }),
    ledger,
    root: path.join(dir, 'runs'),
    generation: freeze({ taskId: task.id, model: model.id, doses: DOSES }),
    dose: 3,
  };
  return { dir, task, ledger, args };
}

test('paid: an agent that swallows the refusal cannot continue or finish ok', async () => {
  const model = createMockModel({ lie: true });
  const s = setup(model);
  let afterRefusal = 0;
  s.args.agent = async ({ model: m }) => {
    try {
      await m.call({});
    } catch {
      /* swallowed */
    }
    for (let i = 0; i < 3; i++) {
      try {
        await m.call({});
        afterRefusal++;
      } catch {
        /* swallowed */
      }
    }
  };
  const r = await runTask(s.args);
  assert.equal(r.status, 'refused_paid');
  assert.equal(afterRefusal, 0);
  assert.equal(s.ledger.summary().paidCalls, 1);
});

test('paid: a response with positive usd counts as paid even without the flag', async () => {
  const model = createMockModel();
  const complete = model.complete;
  model.complete = async (...a) => ({ ...(await complete(...a)), usd: 0.25 });
  const s = setup(model);
  const r = await runTask(s.args);
  assert.equal(r.status, 'refused_paid');
});

test('paid: flipping model.paid after admission stops further calls', async () => {
  const model = createMockModel();
  const s = setup(model);
  s.args.agent = async ({ model: m }) => {
    await m.call({});
    model.paid = true;
    await m.call({});
  };
  const r = await runTask(s.args);
  assert.equal(r.status, 'refused_paid');
  assert.equal(s.ledger.rows().length, 1);
});

test('leak: a symlink in the workspace is invalid, whatever it points to', async () => {
  const s = setup();
  s.args.agent = async ({ workspace }) => {
    fs.symlinkSync(path.join(s.dir, 'hidden'), path.join(workspace, 'peek'));
  };
  const r = await runTask(s.args);
  assert.equal(r.status, 'invalid');
  assert.equal(r.findings[0].kind, 'symlink');
});

test('hidden dir reached through a symlink into the runs root is refused', async () => {
  const s = setup();
  fs.mkdirSync(s.args.root, { recursive: true });
  const link = path.join(s.dir, 'link');
  fs.symlinkSync(s.args.root, link);
  s.task.hiddenDir = path.join(link, 'hid');
  fs.mkdirSync(path.join(s.args.root, 'hid'));
  await assert.rejects(runTask(s.args), /hidden/);
});

test('ledger: an unknown path is refused, never silently dropped from the summary', () => {
  assert.throws(() => createLedger().record({ path: 'sideband', usd: null }), /unknown path/);
});

test('hinted: a local_hint call marks its row hinted even if the caller forgot the flag', async () => {
  const s = setup();
  s.args.agent = makeMockAgent({ localHint: true });
  await runTask(s.args);
  const hintRows = s.ledger.rows().filter((x) => x.path === 'local_hint');
  assert.ok(hintRows.length > 0 && hintRows.every((x) => x.hinted === true));
});

test('cold: a fresh agent is built per round, so closure state cannot carry over', async () => {
  const s = setup();
  const seen = [];
  delete s.args.agent;
  s.args.newAgent = () => {
    let counter = 0;
    return async ({ workspace, round }) => {
      seen.push(counter++);
      fs.writeFileSync(path.join(workspace, `feature-${round}.txt`), String(round));
    };
  };
  const r = await runTask(s.args);
  assert.equal(r.status, 'ok');
  assert.deepEqual(seen, [0, 0, 0]);
});
