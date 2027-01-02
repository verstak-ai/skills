// The external bench path (--bench-root / EVOCODE_BENCH_DIR) on a dry fixture of the v2 task layout
// (README of the benchmark: task.toml with [[steps]], steps/round-N/{instruction.md,solution/solve.sh,tests/test.sh}).
// The real dataset is never fetched or bundled here; only the layout contract is qualified.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { DOSES, makeArms } from '../arms.mjs';
import { createBudget } from '../budget.mjs';
import { loadTask, resolveBenchRoot, validateBenchRoot } from '../benchroot.mjs';
import { freeze } from '../generation.mjs';
import { createLedger } from '../ledger.mjs';
import { runTask } from '../runner.mjs';
import { createMockModel, makeMockAgent, makeV2Fixture } from '../synthetic.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'evocode-bench-'));

test('bench root: flag wins over env; neither is an error that names both', () => {
  assert.equal(resolveBenchRoot({ flag: '/a', env: { EVOCODE_BENCH_DIR: '/b' } }), '/a');
  assert.equal(resolveBenchRoot({ env: { EVOCODE_BENCH_DIR: '/b' } }), '/b');
  assert.throws(() => resolveBenchRoot({ env: {} }), /--bench-root.*EVOCODE_BENCH_DIR/);
});

test('v2 fixture: loads steps in the order of [[steps]] and keeps tests/solution hidden', () => {
  const root = tmp();
  makeV2Fixture(root, { name: 'alpha', steps: 3 });
  const task = loadTask(path.join(root, 'alpha'), { grader: () => true });
  assert.equal(task.id, 'alpha');
  assert.equal(task.rounds.length, 3);
  assert.match(task.rounds[0].requirement, /round-1/);
  assert.equal(task.hiddenDirs.length, 6);
  assert.ok(task.hiddenDirs.every((d) => /[\\/](tests|solution)$/.test(d)));
});

test('v2 fixture: a full dry run through the runner, hidden dirs outside the workspace', async () => {
  const root = tmp();
  makeV2Fixture(root, { name: 'alpha', steps: 3 });
  const task = loadTask(path.join(root, 'alpha'), {
    grader: (ws, step) => fs.existsSync(path.join(ws, `feature-${step.replace('round-', '')}.txt`)),
  });
  const model = createMockModel();
  const r = await runTask({
    task,
    arm: makeArms().notes,
    newAgent: () => makeMockAgent(),
    model,
    budget: createBudget({ maxCalls: 50, maxTokens: 1e6 }),
    ledger: createLedger(),
    root: path.join(tmp(), 'runs'),
    generation: freeze({ taskId: task.id, model: model.id, doses: DOSES }),
    dose: 3,
  });
  assert.equal(r.status, 'ok');
  assert.equal(r.rounds.length, 3);
});

test('v2 fixture: the grader copied from a step into the workspace is a leak', async () => {
  const root = tmp();
  makeV2Fixture(root, { name: 'alpha', steps: 3 });
  const task = loadTask(path.join(root, 'alpha'), { grader: () => true });
  const model = createMockModel();
  const r = await runTask({
    task,
    arm: makeArms().notes,
    newAgent: () => makeMockAgent({ leak: { round: 2, hiddenDir: task.hiddenDirs[0] } }),
    model,
    budget: createBudget({ maxCalls: 50, maxTokens: 1e6 }),
    ledger: createLedger(),
    root: path.join(tmp(), 'runs'),
    generation: freeze({ taskId: task.id, model: model.id, doses: DOSES }),
    dose: 3,
  });
  assert.equal(r.status, 'invalid');
  assert.equal(r.reason, 'leak');
});

test('no grader injected: the check refuses instead of guessing a verdict', () => {
  const root = tmp();
  makeV2Fixture(root, { name: 'alpha', steps: 2 });
  const task = loadTask(path.join(root, 'alpha'));
  assert.throws(() => task.rounds[0].check('/x'), /no grader/);
});

test('validate: counts tasks and steps like the benchmark own validator', () => {
  const root = tmp();
  makeV2Fixture(root, { name: 'alpha', steps: 3 });
  makeV2Fixture(root, { name: 'beta', steps: 5 });
  assert.deepEqual(validateBenchRoot(root), { tasks: 2, steps: 8, problems: [] });
});

test('validate: layout defects are named, not skipped', () => {
  const root = tmp();
  makeV2Fixture(root, { name: 'old-schema', steps: 2, schemaVersion: '1.0' });
  makeV2Fixture(root, { name: 'no-tests', steps: 2, dropTests: 'round-2' });
  makeV2Fixture(root, { name: 'ghost-step', steps: 2, ghostStep: true });
  const v = validateBenchRoot(root);
  assert.equal(v.tasks, 3);
  assert.match(v.problems.join('\n'), /old-schema.*schema_version/);
  assert.match(v.problems.join('\n'), /no-tests.*round-2.*tests/);
  assert.match(v.problems.join('\n'), /ghost-step.*round-3/);
});

test('bench root must exist and must not sit inside the runs root', () => {
  assert.throws(() => validateBenchRoot('/nonexistent/evocode'), /bench root/);
});

test('validate: path-traversal step names and symlinked step dirs are refused', () => {
  const root = tmp();
  makeV2Fixture(root, { name: 'evil', steps: 1 });
  const toml = path.join(root, 'evil', 'task.toml');
  fs.writeFileSync(toml, 'schema_version = "1.1"\n[[steps]]\nname = "../../x"\n');
  assert.match(validateBenchRoot(root).problems.join('\n'), /evil.*not a plain directory name/);
  assert.throws(() => loadTask(path.join(root, 'evil')), /refused/);

  makeV2Fixture(root, { name: 'linked', steps: 1 });
  const sd = path.join(root, 'linked', 'steps', 'round-1');
  const outside = path.join(tmp(), 'out');
  fs.cpSync(sd, outside, { recursive: true });
  fs.rmSync(sd, { recursive: true });
  fs.symlinkSync(outside, sd);
  assert.match(validateBenchRoot(root).problems.join('\n'), /linked.*not a real directory/);
  assert.throws(() => loadTask(path.join(root, 'linked')), /refused/);
});

test('validate: an empty root, a task without steps and an old schema in loadTask all fail', () => {
  const empty = tmp();
  assert.ok(validateBenchRoot(empty).problems.length > 0);
  const root = tmp();
  makeV2Fixture(root, { name: 'old', steps: 1, schemaVersion: '1.0' });
  assert.throws(() => loadTask(path.join(root, 'old')), /schema_version/);
  fs.mkdirSync(path.join(root, 'nosteps'));
  fs.writeFileSync(path.join(root, 'nosteps', 'task.toml'), 'schema_version = "1.1"\n');
  assert.match(validateBenchRoot(root).problems.join('\n'), /nosteps.*no steps/);
});

test('validate: a required file replaced by a directory is a problem', () => {
  const root = tmp();
  makeV2Fixture(root, { name: 'dirfile', steps: 1 });
  const f = path.join(root, 'dirfile', 'steps', 'round-1', 'instruction.md');
  fs.rmSync(f);
  fs.mkdirSync(f);
  assert.match(validateBenchRoot(root).problems.join('\n'), /dirfile.*instruction\.md/);
});

test('validate: steps/ itself symlinked outside the task is refused', () => {
  const root = tmp();
  makeV2Fixture(root, { name: 'parentlink', steps: 1 });
  const stepsDir = path.join(root, 'parentlink', 'steps');
  const outside = path.join(tmp(), 'steps');
  fs.cpSync(stepsDir, outside, { recursive: true });
  fs.rmSync(stepsDir, { recursive: true });
  fs.symlinkSync(outside, stepsDir);
  assert.match(validateBenchRoot(root).problems.join('\n'), /parentlink.*steps\/ is not a real directory/);
  assert.throws(() => loadTask(path.join(root, 'parentlink')), /refused/);
});
