import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { reviewCompute, buildSuggestions, reviewOutcomes, reviewConfidence } from '../../src/engine/review.js';
import { parseFreeText } from '../../src/engine/intake.js';
import { starterPreview } from '../../src/engine/plan-builder.js';
import { exerciseHistory, exDelta, testDelta } from '../../src/engine/progress.js';
import { byNo } from '../../src/data/atlas.js';

const golden = JSON.parse(fs.readFileSync('tests/fixtures/golden.json', 'utf8'));
const plain = v => JSON.parse(JSON.stringify(v));          // the capture went through JSON, so compare the same way
const rcOf = input => ({ goalNames: input.goalNames, plates: input.planNos.map(no => byNo[no]).filter(Boolean), prefs: input.prefs,
  dismissed: input.dismissed, equipment: input.equipment, profile: {} });

describe('review: same answers as the original app', () => {
  for (const c of golden.reviews) {
    const rc = rcOf(c.input), want = c.output;
    it(c.name + ': score ' + want.review.score, () => {
      const r = reviewCompute(c.input.pp, rc);
      expect(r.score).toBe(want.review.score);
      expect(plain(r.parts.map(p => ({ k: p.k, weight: p.weight, value: p.value, lines: p.lines })))).toEqual(want.review.parts);
      expect(plain(r.gauges.map(g => ({ k: g.k, v: g.v, s: g.s, status: g.status, applies: g.applies })))).toEqual(want.review.gauges);
      expect(plain(r.goals)).toEqual(want.review.goals);
      expect(plain(r.goalInfo)).toEqual(want.review.goalInfo);
      expect(plain(r.m)).toEqual(want.review.m);
    });
    it(c.name + ': suggestions', () => {
      const s = buildSuggestions(c.input.pp, rc).map(x => ({ key: x.key, title: x.title, why: x.why, delta: x.delta, canApply: !!x.apply }));
      expect(plain(s)).toEqual(want.suggestions);
    });
    it(c.name + ': suggestions from a review already worked out are the same', () => {
      const rv = reviewCompute(c.input.pp, rc), before = JSON.stringify(rv);
      const s = buildSuggestions(c.input.pp, rc, rv).map(x => ({ key: x.key, title: x.title, why: x.why, delta: x.delta, canApply: !!x.apply }));
      expect(plain(s)).toEqual(want.suggestions);
      expect(JSON.stringify(rv)).toBe(before);
      // it uses the review it is given rather than working it out again: a lower base score shows in every delta
      const byKey = list => { const o = {}; list.forEach(x => { o[x.key] = x.delta; }); return o; };
      const lower = byKey(buildSuggestions(c.input.pp, rc, Object.assign({}, rv, { score: rv.score - 5 }))), usual = {};
      want.suggestions.forEach(x => { usual[x.key] = x.canApply ? x.delta + 5 : 0; });
      expect(lower).toEqual(usual);
    });
    it(c.name + ': expected results and confidence', () => {
      expect(reviewOutcomes(reviewCompute(c.input.pp, rc)).map(o => o.t + '|' + o.c)).toEqual(want.outcomes);
      expect(plain(reviewConfidence(rc))).toEqual(want.confidence);
    });
  }
});

describe('intake parser: same answers as the original app', () => {
  for (const c of golden.intake) it(JSON.stringify(c.text.slice(0, 50)), () => { expect(plain(parseFreeText(c.text))).toEqual(c.output); });
});

describe('starter week: same answers as the original app', () => {
  for (const c of golden.starter) it((c.goals.join(' + ') || 'no goals') + ', ' + c.days + ' days', () => {
    const p = starterPreview(c.goals, c.days);
    expect(plain({ names: p.names, mix: p.mix })).toEqual(c.output);
  });
});

describe('progress maths: same answers as the original app', () => {
  const pp = { log: golden.progress.log };
  const shape = list => plain(list.map(h => ({ key: h.key, name: h.name, points: h.points, delta: exDelta(h.points) })));
  it('all blocks', () => { expect(shape(exerciseHistory(pp, 0))).toEqual(golden.progress.all); });
  it('block 2 only', () => { expect(shape(exerciseHistory(pp, 2))).toEqual(golden.progress.block2); });
  it('block 1 only, where a log with no block number counts', () => { expect(shape(exerciseHistory(pp, 1))).toEqual(golden.progress.block1); });
  for (const c of golden.testDeltas) it('test history of ' + c.entries.length, () => { expect(plain(testDelta(c.entries))).toEqual(c.output); });
});
