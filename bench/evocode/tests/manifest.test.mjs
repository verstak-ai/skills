// The freeze manifest and the spend ceiling: one model, a ceiling per arm, a grader digest. Nothing is priced by guess.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { DOSES, makeArms } from '../arms.mjs';
import { verify } from '../generation.mjs';
import { buildManifest, graderDigest } from '../manifest.mjs';

function taskDir() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'evocode-mf-'));
  for (const s of ['round-1', 'round-2']) {
    fs.mkdirSync(path.join(d, 'steps', s, 'tests'), { recursive: true });
    fs.mkdirSync(path.join(d, 'steps', s, 'solution'), { recursive: true });
    fs.writeFileSync(path.join(d, 'steps', s, 'tests', 'test.sh'), `echo ${s}\n`);
    fs.writeFileSync(path.join(d, 'steps', s, 'solution', 'solve.sh'), 'true\n');
  }
  return d;
}

const input = (d, over = {}) => ({
  taskDir: d,
  taskId: 't',
  revision: 'abc',
  model: 'm1',
  rounds: 9,
  limits: { callsPerRound: 10, tokensPerRound: 1000, localCallsPerRound: 2 },
  ...over,
});

test('grader digest changes when a hidden test changes, and not when a solution does', () => {
  const d = taskDir();
  const a = graderDigest(d);
  fs.appendFileSync(path.join(d, 'steps', 'round-1', 'solution', 'solve.sh'), '# x\n');
  assert.equal(graderDigest(d), a);
  fs.appendFileSync(path.join(d, 'steps', 'round-2', 'tests', 'test.sh'), '# x\n');
  assert.notEqual(graderDigest(d), a);
});

test('manifest: seven arms, both doses, one model, a ceiling per arm, frozen and verifiable', () => {
  const m = buildManifest(input(taskDir()));
  assert.equal(Object.keys(m.ceilings.perArm).length, Object.keys(makeArms()).length);
  assert.deepEqual(m.generation.config.doses, DOSES);
  assert.equal(m.generation.config.model, 'm1');
  verify(m.generation);
  const o = m.ceilings.perArm.graph_oracle_collab;
  const b = m.ceilings.perArm.bare;
  assert.ok(o.localCalls > 0 && b.localCalls === 0);
  assert.equal(b.serverCalls, (3 + 8) * 10);
  assert.equal(m.ceilings.total.serverCalls, 7 * (3 + 8) * 10);
});

test('manifest: dollars stay null until a price is given, never guessed', () => {
  const m = buildManifest(input(taskDir()));
  assert.equal(m.ceilings.total.usd, null);
  const p = buildManifest(input(taskDir(), { price: { inputPerMTok: 1, outputPerMTok: 2, outputShare: 0.2 } }));
  assert.ok(p.ceilings.total.usd > 0);
});

test('manifest: a dose deeper than the task is refused, a model list is refused', () => {
  assert.throws(() => buildManifest(input(taskDir(), { rounds: 5 })), /rounds/);
  assert.throws(() => buildManifest(input(taskDir(), { model: ['a', 'b'] })), /one model/);
});

test('manifest: a drifted ceiling breaks verification', () => {
  const m = buildManifest(input(taskDir()));
  const drifted = { ...m.generation, config: { ...m.generation.config, maxCalls: m.generation.config.maxCalls + 1 } };
  assert.throws(() => verify(drifted), /generation/);
});
