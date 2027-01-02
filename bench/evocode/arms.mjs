// Arm adapters: one store per run and arm (nothing passes between arms), two dose points.
// Seven arms: bare, notes (flat file), rg (raw logs), sqlite_fts5, mem0_oss_v3, graph_direct,
// graph_oracle_collab. Only the last pays a local planning step, priced apart from the server path.
import fs from 'node:fs';
import path from 'node:path';

export const DOSES = [3, 8];
export const HINTED_ARMS = Object.freeze(['graph_oracle_collab']);

function arm(id, setup) {
  return {
    id,
    prepare({ runDir }) {
      const store = path.join(runDir, 'store');
      fs.mkdirSync(store);
      return { store, memory: setup(store) };
    },
  };
}

const dir = (store, name) => {
  const d = path.join(store, name);
  fs.mkdirSync(d);
  return d;
};

export function makeArms() {
  return {
    bare: arm('bare', () => null),
    notes: arm('notes', (store) => ({ kind: 'notes', file: path.join(store, 'notes.md') })),
    rg: arm('rg', (store) => ({ kind: 'rg', dir: dir(store, 'logs') })),
    sqlite_fts5: arm('sqlite_fts5', (store) => ({ kind: 'sqlite_fts5', db: path.join(store, 'memory.db') })),
    mem0_oss_v3: arm('mem0_oss_v3', (store) => ({ kind: 'mem0_oss_v3', dir: dir(store, 'mem0') })),
    graph_direct: arm('graph_direct', (store) => ({ kind: 'graph_direct', realm: path.join(store, 'realm') })),
    graph_oracle_collab: arm('graph_oracle_collab', (store) => ({
      kind: 'graph_oracle_collab',
      realm: path.join(store, 'realm'),
    })),
  };
}
