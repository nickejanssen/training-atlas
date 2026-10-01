import { describe, it, expect } from 'vitest';
import { reviewMetrics } from '../../src/engine/review.js';

const item = (extra) => Object.assign({ id: 'i', ex: null, name: 'Hammer Curl', sets: '3', reps: '8-12', eff: '2 reps left', rest: '60 s', act: '' }, extra);
const plan = (main) => ({ days: { 0: ['s'], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }, tray: [], log: [],
  sessions: { s: { id: 's', name: 'A', type: 'strength', int: 'moderate', min: 40, items: { warmup: [], skill: [], main, acc: [], cond: [], cool: [] } } } });

describe('custom exercises in the review', () => {
  it('are not counted until they have a pattern', () => {
    const m = reviewMetrics(plan([item({ cx: 'cx-1' })]), { custom: { 'cx-1': { pattern: null } } });
    expect(m.sets).toEqual({ Legs: 0, Push: 0, Pull: 0 });
  });
  it('count as their pattern once they have one', () => {
    const m = reviewMetrics(plan([item({ cx: 'cx-1' })]), { custom: { 'cx-1': { pattern: 'pull' } } });
    expect(m.sets.Pull).toBe(3);
    expect(m.pats.pull).toBe(true);
  });
  it('work with no context at all, as before', () => {
    expect(reviewMetrics(plan([item({})])).sets).toEqual({ Legs: 0, Push: 0, Pull: 0 });
  });
});
