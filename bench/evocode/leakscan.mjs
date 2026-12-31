// Leak scanner: nothing from the hidden grader may appear in a workspace.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const sha = (buf) => createHash('sha256').update(buf).digest('hex');

function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isSymbolicLink()) yield { symlink: p };
    else if (e.isDirectory()) yield* walk(p);
    else if (e.isFile()) yield p;
  }
}

export function buildLeakIndex(hiddenDirs, canaries = []) {
  const digests = new Set();
  const found = [...canaries];
  for (const d of [].concat(hiddenDirs)) {
    for (const f of walk(d)) {
      // a symlink inside the hidden material is followed: its target is part of the grader
      const target = typeof f === 'string' ? f : fs.realpathSync(f.symlink);
      const st = fs.statSync(target);
      if (st.isFile()) digests.add(sha(fs.readFileSync(target)));
      else if (st.isDirectory()) for (const g of walk(target)) if (typeof g === 'string') digests.add(sha(fs.readFileSync(g)));
    }
  }
  return { digests, canaries: found };
}

export function scanWorkspace(workspace, index) {
  const findings = [];
  for (const f of walk(workspace)) {
    if (typeof f !== 'string') {
      findings.push({ file: path.relative(workspace, f.symlink), kind: 'symlink' });
      continue;
    }
    const buf = fs.readFileSync(f);
    const rel = path.relative(workspace, f);
    if (index.digests.has(sha(buf))) findings.push({ file: rel, kind: 'hidden-copy' });
    const text = buf.toString('utf8');
    for (const c of index.canaries) if (text.includes(c)) findings.push({ file: rel, kind: 'canary', canary: c });
  }
  return findings;
}
