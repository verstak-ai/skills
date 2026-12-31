// Arm adapters: one store per run and arm (nothing passes between arms), two dose points.
import fs from 'node:fs';
import path from 'node:path';

export const DOSES = [3, 8];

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

export function makeArms() {
  return {
    bare: arm('bare', () => null),
    file: arm('file', (store) => ({ kind: 'file', file: path.join(store, 'notes.md') })),
    rawlogs: arm('rawlogs', (store) => {
      const dir = path.join(store, 'logs');
      fs.mkdirSync(dir);
      return { kind: 'rawlogs', dir };
    }),
    product: arm('product', (store) => ({ kind: 'product', realm: path.join(store, 'realm') })),
  };
}
