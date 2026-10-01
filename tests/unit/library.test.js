import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { LIB, LIBMAP, CORE_IDS } from '../../src/data/library.js';

const core = JSON.parse(fs.readFileSync('data/exercises/core.json', 'utf8'));

describe('the library the app uses', () => {
  it('has the 70 core exercises first, then the imported ones', () => {
    expect(LIB.slice(0, 70).map(x => x.id)).toEqual(core.map(x => x.id));
    expect(LIB.length).toBeGreaterThan(370);
  });
  it('keeps every core default exactly', () => {
    for (const c of core) {
      const x = LIBMAP[c.id];
      expect({ n: x.n, p: x.p, eq: x.eq, q: x.q, sec: x.sec, sets: x.sets, reps: x.reps, eff: x.eff, rest: x.rest }, c.id)
        .toEqual({ n: c.name, p: c.pattern, eq: c.equipment, q: c.qualities, sec: c.section, sets: c.defaults.sets, reps: c.defaults.reps, eff: c.defaults.effort, rest: c.defaults.rest });
    }
  });
  it('knows which ids are core', () => {
    expect(CORE_IDS.size).toBe(70);
    expect(CORE_IDS.has('backsquat')).toBe(true);
  });
  it('carries muscles where the data has them, and null where it does not', () => {
    expect(LIB.filter(x => Array.isArray(x.pm)).length).toBeGreaterThan(300);
    expect(LIB.every(x => x.pm === null || x.pm.length > 0)).toBe(true);
  });
  it('gives every exercise an equipment list, with Bodyweight when the dataset named none', () => {
    expect(LIB.every(x => Array.isArray(x.eq) && x.eq.length > 0)).toBe(true);
  });
});
