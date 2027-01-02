// Qualifies the real grader on one task without any model: `oracle` applies each reference
// solution in turn and every step must score 1; `nop` submits nothing and every step must score 0.
// Usage: node qualify.mjs --bench-root DIR --task NAME [--mode oracle|nop] [--steps N]
import path from 'node:path';

import { loadTask, resolveBenchRoot } from './benchroot.mjs';
import { applySolution, buildImage, grade, removeContainer, startContainer } from './dockergrader.mjs';

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : undefined;
};

const root = resolveBenchRoot({ flag: arg('--bench-root') });
const taskName = arg('--task');
const mode = arg('--mode') ?? 'oracle';
if (!taskName || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(taskName)) throw new Error('--task NAME required (a plain directory name)');
if (!['oracle', 'nop'].includes(mode)) throw new Error(`unknown mode ${mode}`);

const taskDir = path.join(root, taskName);
const task = loadTask(taskDir);
const limit = arg('--steps') ? Number(arg('--steps')) : task.rounds.length;
const rounds = task.rounds.slice(0, limit);
const tag = `evocode-qual-${taskName}`.toLowerCase().slice(0, 100);
const name = `${tag}-${mode}-${process.pid}`.slice(0, 120);

const out = { task: taskName, mode, steps: [] };
try {
  await buildImage(taskDir, tag);
  await startContainer(tag, name);
  for (const r of rounds) {
    const stepDir = path.join(taskDir, 'steps', r.step);
    const applied = mode === 'oracle' ? await applySolution(name, stepDir) : { ok: true };
    const g = applied.ok ? await grade(name, stepDir) : null;
    out.steps.push({ step: r.step, applied: applied.ok, reward: g?.reward ?? null, cases: g?.cases ?? null, timedOut: g?.timedOut ?? false, detail: applied.ok ? undefined : applied });
  }
} finally {
  await removeContainer(name);
}

const want = mode === 'oracle' ? 1 : 0;
out.pass = out.steps.every((s) => s.applied && s.reward === want);
console.log(JSON.stringify(out, null, 2));
process.exit(out.pass ? 0 : 1);
