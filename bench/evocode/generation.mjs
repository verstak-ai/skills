// A generation is frozen before any spend: its config is deep-frozen and hashed.
import { createHash } from 'node:crypto';

function canon(v) {
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canon(v[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v);
}

const hashOf = (config) => createHash('sha256').update(canon(config)).digest('hex');

function deepFreeze(o) {
  if (o && typeof o === 'object') {
    Object.freeze(o);
    for (const k of Object.keys(o)) deepFreeze(o[k]);
  }
  return o;
}

export function freeze(config) {
  const copy = deepFreeze(JSON.parse(JSON.stringify(config)));
  return Object.freeze({ config: copy, hash: hashOf(copy) });
}

export function verify(generation) {
  if (!generation || hashOf(generation.config) !== generation.hash) {
    throw new Error('generation: config differs from the frozen hash; a changed generation is a new generation');
  }
}
