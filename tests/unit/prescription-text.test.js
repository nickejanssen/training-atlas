import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { parseTarget, formatTarget, parseSets, parseEffort, formatEffort, effortLevel, parseRest, formatRest } from '../../src/engine/prescription-text.js';

const LIB = JSON.parse(fs.readFileSync('data/exercises/core.json', 'utf8'));

describe('parseTarget', () => {
  it('reads a single number of reps', () => {
    expect(parseTarget('10')).toEqual({ measure: 'reps', lo: 10, hi: 10, unit: null, side: null });
  });
  it('reads a rep range', () => {
    expect(parseTarget('8-12')).toEqual({ measure: 'reps', lo: 8, hi: 12, unit: null, side: null });
  });
  it('reads a per-side marker and keeps its wording', () => {
    expect(parseTarget('8-10 each').side).toBe('each');
    expect(parseTarget('5 each side').side).toBe('each side');
    expect(parseTarget('10 each way').side).toBe('each way');
  });
  it('holds time in seconds and remembers the unit it was written in', () => {
    expect(parseTarget('45 s')).toEqual({ measure: 'time', lo: 45, hi: 45, unit: 's', side: null });
    expect(parseTarget('5 min')).toEqual({ measure: 'time', lo: 300, hi: 300, unit: 'min', side: null });
    expect(parseTarget('30-45 min')).toEqual({ measure: 'time', lo: 1800, hi: 2700, unit: 'min', side: null });
    expect(parseTarget('20-30 s each')).toEqual({ measure: 'time', lo: 20, hi: 30, unit: 's', side: 'each' });
  });
  it('reads distance', () => {
    expect(parseTarget('20 m')).toEqual({ measure: 'distance', lo: 20, hi: 20, unit: 'm', side: null });
    expect(parseTarget('30 m each side')).toEqual({ measure: 'distance', lo: 30, hi: 30, unit: 'm', side: 'each side' });
  });
  it('tolerates the spacing and the word "reps" that people really typed', () => {
    expect(parseTarget('15 - 25')).toEqual(parseTarget('15-25'));
    expect(parseTarget('15 -25 reps')).toEqual(parseTarget('15-25'));
    expect(parseTarget('5 reps')).toEqual(parseTarget('5'));
    expect(parseTarget('  8-12   each ')).toEqual(parseTarget('8-12 each'));
    expect(parseTarget('30s')).toEqual(parseTarget('30 s'));
  });
  it('returns null instead of guessing', () => {
    expect(parseTarget('1O')).toBeNull();          // a letter O, from a real backup
    expect(parseTarget('')).toBeNull();
    expect(parseTarget(null)).toBeNull();
    expect(parseTarget('as many as possible')).toBeNull();
    expect(parseTarget('12-8')).toBeNull();         // a range that runs backwards
    expect(parseTarget('8-12 slowly')).toBeNull();
  });
});

describe('formatTarget', () => {
  it('writes every library prescription back exactly as it was', () => {
    for (const ex of LIB) expect(formatTarget(parseTarget(ex.defaults.reps)), ex.id).toBe(ex.defaults.reps);
  });
  it('normalises loose typing', () => {
    expect(formatTarget(parseTarget('15 - 25'))).toBe('15-25');
    expect(formatTarget(parseTarget('15-30 reps'))).toBe('15-30');
    expect(formatTarget(parseTarget('30s'))).toBe('30 s');
  });
  it('writes nothing for no target', () => {
    expect(formatTarget(null)).toBe('');
  });
});

describe('parseSets', () => {
  it('reads whole numbers from 1 to 20', () => {
    expect(parseSets('3')).toBe(3);
    expect(parseSets(5)).toBe(5);
    expect(parseSets('4.7')).toBe(4);
  });
  it('treats anything unreadable as 1, as the app always has', () => {
    expect(parseSets('')).toBe(1);
    expect(parseSets('lots')).toBe(1);
    expect(parseSets('0')).toBe(1);
  });
  it('caps at 20', () => {
    expect(parseSets('99')).toBe(20);
  });
});

describe('effort', () => {
  it('reads reps left, singular or plural, however it was typed', () => {
    expect(parseEffort('2 reps left')).toEqual({ kind: 'rir', rir: 2 });
    expect(parseEffort('1 rep left')).toEqual({ kind: 'rir', rir: 1 });
    expect(parseEffort('1 reps left')).toEqual({ kind: 'rir', rir: 1 });
    expect(parseEffort('3 rep left')).toEqual({ kind: 'rir', rir: 3 });
    expect(parseEffort('10 reps left')).toEqual({ kind: 'rir', rir: 10 });
  });
  it('keeps any other words as a cue, unchanged', () => {
    expect(parseEffort('Talk pace')).toEqual({ kind: 'cue', text: 'Talk pace' });
    expect(parseEffort('Medium')).toEqual({ kind: 'cue', text: 'Medium' });
    expect(parseEffort('')).toBeNull();
  });
  it('writes every library effort back exactly as it was', () => {
    for (const ex of LIB) expect(formatEffort(parseEffort(ex.defaults.effort)), ex.id).toBe(ex.defaults.effort);
  });
  it('corrects the grammar of what people typed', () => {
    expect(formatEffort(parseEffort('1 reps left'))).toBe('1 rep left');
    expect(formatEffort(parseEffort('3 rep left'))).toBe('3 reps left');
  });
  it('maps to the three chips: several left is easy, one or two is hard, none is max', () => {
    expect(effortLevel(parseEffort('4 reps left'))).toBe('easy');
    expect(effortLevel(parseEffort('3 reps left'))).toBe('easy');
    expect(effortLevel(parseEffort('2 reps left'))).toBe('hard');
    expect(effortLevel(parseEffort('1 rep left'))).toBe('hard');
    expect(effortLevel(parseEffort('0 reps left'))).toBe('max');
  });
  it('maps only the cues that plainly say a level, and leaves the rest unset', () => {
    expect(effortLevel(parseEffort('Easy'))).toBe('easy');
    expect(effortLevel(parseEffort('Talk pace'))).toBe('easy');
    expect(effortLevel(parseEffort('Hard'))).toBe('hard');
    expect(effortLevel(parseEffort('Very hard'))).toBe('hard');
    expect(effortLevel(parseEffort('All-out'))).toBe('max');
    expect(effortLevel(parseEffort('Solid position'))).toBeNull();
    expect(effortLevel(parseEffort('Medium'))).toBeNull();
    expect(effortLevel(null)).toBeNull();
  });
});

describe('rest', () => {
  it('reads seconds and minutes into seconds', () => {
    expect(parseRest('90 s')).toEqual({ sec: 90, unit: 's', note: '' });
    expect(parseRest('2 min')).toEqual({ sec: 120, unit: 'min', note: '' });
    expect(parseRest('30s')).toEqual({ sec: 30, unit: 's', note: '' });
  });
  it('keeps a trailing note', () => {
    expect(parseRest('3 min easy')).toEqual({ sec: 180, unit: 'min', note: 'easy' });
  });
  it('returns null for no rest and for a number with no unit', () => {
    expect(parseRest('')).toBeNull();
    expect(parseRest('5')).toBeNull();              // from a real backup: no unit, so not guessed
  });
  it('writes every library rest back exactly as it was', () => {
    for (const ex of LIB) expect(formatRest(parseRest(ex.defaults.rest)), ex.id).toBe(ex.defaults.rest);
  });
});

import { rpeLabel } from '../../src/engine/prescription-text.js';

describe('effort levels', () => {
  it('reads the three chip words as levels', () => {
    expect(parseEffort('Easy')).toEqual({ kind: 'level', level: 'easy' });
    expect(parseEffort('hard')).toEqual({ kind: 'level', level: 'hard' });
    expect(parseEffort('Max')).toEqual({ kind: 'level', level: 'max' });
  });
  it('writes a level as its word', () => {
    expect(formatEffort({ kind: 'level', level: 'easy' })).toBe('Easy');
    expect(formatEffort({ kind: 'level', level: 'hard' })).toBe('Hard');
    expect(formatEffort({ kind: 'level', level: 'max' })).toBe('Max');
  });
  it('gives the level back', () => {
    expect(effortLevel({ kind: 'level', level: 'max' })).toBe('max');
  });
  it('offers an RPE wording for people who prefer it, from 10 minus reps left', () => {
    expect(rpeLabel('easy')).toBe('RPE 7 or lower');
    expect(rpeLabel('hard')).toBe('RPE 8 to 9');
    expect(rpeLabel('max')).toBe('RPE 10');
    expect(rpeLabel(null)).toBe('');
  });
});
