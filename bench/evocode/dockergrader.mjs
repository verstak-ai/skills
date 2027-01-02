// Real grader: a step's hidden tests run inside the task's persistent container.
// Hidden files are copied in only for the grading call and removed right after (the v1 leak was a
// verifier left readable to the next agent phase). No host mounts; arguments never go through a shell.
import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const docker = (args, opts = {}) => run('docker', args, { maxBuffer: 64 * 1024 * 1024, ...opts });
const HIDDEN = ['/tests', '/solution', '/logs/verifier'];

export function parseCaseSummary(out) {
  const m = /^CASE_SUMMARY total_cases=(\d+) success_count=(\d+) fail_count=(\d+)$/m.exec(String(out ?? ''));
  return m ? { total: Number(m[1]), passed: Number(m[2]), failed: Number(m[3]) } : null;
}

export async function buildImage(taskDir, tag, { timeoutMs = 1_800_000 } = {}) {
  await docker(['build', '-q', '-t', tag, path.join(taskDir, 'environment')], { timeout: timeoutMs });
  return tag;
}

export async function startContainer(image, name, { memoryMb = 4096, cpus = 1 } = {}) {
  await docker(['run', '-d', '--name', name, `--memory=${memoryMb}m`, `--cpus=${cpus}`, image, 'sleep', 'infinity']);
  return name;
}

export const removeContainer = (name) => docker(['rm', '-f', name]).then(
  () => {},
  () => {},
);

const wipe = (container) => docker(['exec', container, 'rm', '-rf', ...HIDDEN]);

export async function grade(container, stepDir, { timeoutMs = 1_800_000 } = {}) {
  await wipe(container);
  await docker(['cp', path.join(stepDir, 'tests'), `${container}:/tests`]);
  let stdout = '';
  let timedOut = false;
  try {
    ({ stdout } = await docker(['exec', container, 'bash', '/tests/test.sh'], { timeout: timeoutMs }));
  } catch (e) {
    stdout = e.stdout ?? '';
    timedOut = e.killed === true;
  }
  const raw = await docker(['exec', container, 'cat', '/logs/verifier/reward.txt']).then(
    (r) => r.stdout.trim(),
    () => null,
  );
  await wipe(container);
  return { reward: raw === '1' ? 1 : 0, rewardFile: raw, timedOut, cases: parseCaseSummary(stdout) };
}

export async function applySolution(container, stepDir, { timeoutMs = 1_800_000 } = {}) {
  await wipe(container);
  await docker(['cp', path.join(stepDir, 'solution'), `${container}:/solution`]);
  try {
    await docker(['exec', container, 'bash', '/solution/solve.sh'], { timeout: timeoutMs });
    return { ok: true };
  } catch (e) {
    return { ok: false, code: e.code ?? null, stderr: String(e.stderr ?? '').slice(-2000) };
  } finally {
    await wipe(container);
  }
}
