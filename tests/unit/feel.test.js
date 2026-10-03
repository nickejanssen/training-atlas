import { describe, it, expect } from 'vitest';
import { changedKeys } from '../../src/app/feel.js';

describe('which values changed between two renders', () => {
  it('is the keys present both times whose text differs', () => {
    expect(changedKeys({ 'r1|sets': '3', 'r1|rest': '90 s', 'r2|sets': '2' }, { 'r1|sets': '4', 'r1|rest': '90 s', 'r2|sets': '2' })).toEqual(['r1|sets']);
  });
  it('ignores values that are new or gone', () => {
    expect(changedKeys({ 'r1|sets': '3' }, { 'r9|sets': '5' })).toEqual([]);
    expect(changedKeys({}, { 'r1|sets': '3' })).toEqual([]);
  });
});
