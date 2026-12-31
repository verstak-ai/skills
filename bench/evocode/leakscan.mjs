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

// Index every file under a hidden path, following symlinks at any depth (each real path once).
function indexInto(digests, p, seen) {
  const real = fs.realpathSync(p);
  if (seen.has(real)) return;
  seen.add(real);
  const st = fs.statSync(real);
  if (st.isFile()) digests.add(sha(fs.readFileSync(real)));
  else if (st.isDirectory()) {
    for (const name of fs.readdirSync(real)) indexInto(digests, path.join(real, name), seen);
  }
}

export function buildLeakIndex(hiddenDirs, canaries = []) {
  const digests = new Set();
  const found = [...canaries];
  const seen = new Set();
  for (const d of [].concat(hiddenDirs)) indexInto(digests, d, seen);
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
