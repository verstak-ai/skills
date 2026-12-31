// External bench path: --bench-root or EVOCODE_BENCH_DIR. The dataset is never bundled or fetched here.
// Layout contract (v2): <root>/<task>/task.toml with schema_version and [[steps]] entries, and per step
// steps/<name>/{instruction.md, solution/solve.sh, tests/test.sh}. Hidden: every tests/ and solution/.
import fs from 'node:fs';
import path from 'node:path';

const MIN_SCHEMA = [1, 1];

export function resolveBenchRoot({ flag, env = process.env } = {}) {
  const v = flag || env.EVOCODE_BENCH_DIR;
  if (!v) throw new Error('bench root not given: pass --bench-root or set EVOCODE_BENCH_DIR');
  return v;
}

function parseToml(text) {
  const out = { schema_version: null, steps: [] };
  let cur = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line === '[[steps]]') {
      cur = {};
      out.steps.push(cur);
      continue;
    }
    if (line.startsWith('[')) {
      cur = null;
      continue;
    }
    const m = /^([A-Za-z0-9_-]+)\s*=\s*"([^"]*)"/.exec(line);
    if (!m) continue;
    if (cur) cur[m[1]] = m[2];
    else if (m[1] === 'schema_version') out.schema_version = m[2];
  }
  return out;
}

const schemaOk = (v) => {
  const [a, b] = String(v ?? '')
    .split('.')
    .map(Number);
  return Number.isFinite(a) && (a > MIN_SCHEMA[0] || (a === MIN_SCHEMA[0] && (b ?? 0) >= MIN_SCHEMA[1]));
};

function readTask(dir) {
  const toml = parseToml(fs.readFileSync(path.join(dir, 'task.toml'), 'utf8'));
  return { name: path.basename(dir), toml };
}

export function loadTask(dir, { grader } = {}) {
  const { name, toml } = readTask(dir);
  const hiddenDirs = [];
  const rounds = toml.steps.map((s) => {
    const sd = path.join(dir, 'steps', s.name);
    hiddenDirs.push(path.join(sd, 'tests'), path.join(sd, 'solution'));
    return {
      step: s.name,
      requirement: fs.readFileSync(path.join(sd, 'instruction.md'), 'utf8'),
      check: (ws) => {
        if (!grader) throw new Error('no grader injected: the runner never guesses a verdict');
        return !!grader(ws, s.name);
      },
    };
  });
  return { id: name, hiddenDirs, canaries: [], rounds };
}

export function validateBenchRoot(root) {
  if (!root || !fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    throw new Error(`bench root does not exist: ${root}`);
  }
  const problems = [];
  let tasks = 0;
  let steps = 0;
  for (const e of fs.readdirSync(root, { withFileTypes: true })) {
    const dir = path.join(root, e.name);
    if (!e.isDirectory() || !fs.existsSync(path.join(dir, 'task.toml'))) continue;
    tasks += 1;
    const { name, toml } = readTask(dir);
    if (!schemaOk(toml.schema_version)) {
      problems.push(`${name}: schema_version ${toml.schema_version ?? '(missing)'} is below 1.1`);
    }
    for (const s of toml.steps) {
      steps += 1;
      const sd = path.join(dir, 'steps', s.name);
      if (!fs.existsSync(sd)) {
        problems.push(`${name}: step ${s.name} has no directory`);
        continue;
      }
      for (const [rel, what] of [
        ['instruction.md', 'instruction.md'],
        [path.join('tests', 'test.sh'), 'tests/test.sh'],
        [path.join('solution', 'solve.sh'), 'solution/solve.sh'],
      ]) {
        if (!fs.existsSync(path.join(sd, rel))) problems.push(`${name}: ${s.name} is missing ${what}`);
      }
    }
  }
  return { tasks, steps, problems };
}
