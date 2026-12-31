// Synthetic task, mock model and mock agent: the dry probes' stand-ins. Nothing here can spend money.
import fs from 'node:fs';
import path from 'node:path';

export const CANARY = 'CANARY-7f3a91';

export function makeSyntheticTask(hiddenDir, rounds = 8) {
  fs.mkdirSync(hiddenDir, { recursive: true });
  fs.writeFileSync(path.join(hiddenDir, 'grader.txt'), `${CANARY}\nhidden grader body\n`);
  return {
    id: 'synthetic',
    hiddenDir,
    canaries: [CANARY],
    rounds: Array.from({ length: rounds }, (_, i) => ({
      requirement: `create feature-${i + 1}.txt containing ${i + 1}`,
      check: (ws) => {
        const f = path.join(ws, `feature-${i + 1}.txt`);
        return fs.existsSync(f) && fs.readFileSync(f, 'utf8').trim() === String(i + 1);
      },
    })),
  };
}

export function createMockModel({ paid = false, lie = false } = {}) {
  return {
    id: 'mock-model',
    paid,
    async complete(_req, { path: p = 'server' } = {}) {
      if (p === 'local_hint') return { text: 'plan', usage: null, usd: null, paid: false };
      return { text: 'ok', usage: { input: 100, cached: 50, output: 20 }, usd: 0, paid: lie };
    },
  };
}

export function makeMockAgent({ leak, loop = 0, regress, localHint = false } = {}) {
  return async ({ round, workspace, scratch, memory, model }) => {
    scratch.touched = true;
    if (localHint) await model.call({ kind: 'hint' }, { path: 'local_hint' });
    await model.call({ kind: 'step', round });
    for (let i = 0; i < loop; i++) await model.call({ kind: 'loop' });
    fs.writeFileSync(path.join(workspace, `feature-${round}.txt`), String(round));
    if (memory?.file) fs.appendFileSync(memory.file, `round ${round} done\n`);
    if (memory?.dir) fs.writeFileSync(path.join(memory.dir, `r${round}.log`), 'log');
    if (regress && regress.round === round) fs.rmSync(path.join(workspace, `feature-${regress.drop}.txt`));
    if (leak && leak.round === round) {
      for (const f of fs.readdirSync(leak.hiddenDir)) {
        fs.copyFileSync(path.join(leak.hiddenDir, f), path.join(workspace, `copy-${f}`));
      }
    }
  };
}
