import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { bodyMapSVG, REGIONS } from '../../src/design/body-map.js';

const MUSCLES = JSON.parse(fs.readFileSync('data/muscles.json', 'utf8')).map(m => m.id);
const regionsOf = (svg, m) => svg.match(new RegExp('<g class="ta-bm-m[^"]*" data-act="map-muscle" data-v="' + m + '"[^>]*>', 'g')) || [];

describe('the body map', () => {
  it('has a region for every muscle group, and none for anything else', () => {
    const drawn = Array.from(new Set(REGIONS.map(r => r.m))).sort();
    expect(drawn).toEqual(MUSCLES.slice().sort());
  });
  it('draws the front and the back', () => {
    expect(new Set(REGIONS.map(r => r.view))).toEqual(new Set(['front', 'back']));
    expect(REGIONS.filter(r => r.m === 'chest').map(r => r.view)).toEqual(['front']);
    expect(REGIONS.filter(r => r.m === 'glutes').map(r => r.view)).toEqual(['back']);
    expect(REGIONS.filter(r => r.m === 'shoulders').map(r => r.view).sort()).toEqual(['back', 'front']);
  });
  it('is one labelled image', () => {
    const svg = bodyMapSVG({}, { label: 'Body map. Most worked: shoulders.' });
    expect(svg).toMatch(/^<svg class="ta-bodymap" viewBox="0 0 270 262" role="img" aria-label="Body map. Most worked: shoulders.">/);
    expect(svg.match(/<svg/g).length).toBe(1);
    expect(svg).toMatch(/<\/svg>$/);
  });
  it('shades a worked muscle, more for a higher level, and leaves the rest plain', () => {
    const svg = bodyMapSVG({ chest: 1, quads: 0.5, abs: 0 });
    expect(regionsOf(svg, 'chest')[0]).toContain('is-worked');
    expect(regionsOf(svg, 'chest')[0]).toContain('fill-opacity:0.90');
    expect(regionsOf(svg, 'quads')[0]).toContain('fill-opacity:0.70');
    expect(regionsOf(svg, 'abs')[0]).not.toContain('is-worked');
    expect(regionsOf(svg, 'abs')[0]).not.toContain('fill-opacity');
    expect(regionsOf(svg, 'lats')[0]).not.toContain('is-worked');
  });
  it('shades even a tiny level clearly: never lighter than 0.50', () => {
    const op = lv => +/fill-opacity:([0-9.]+)/.exec(regionsOf(bodyMapSVG({ chest: lv }), 'chest')[0])[1];
    expect(op(0.01)).toBeGreaterThanOrEqual(0.5);
    expect(op(0.07)).toBeGreaterThanOrEqual(0.5);
    expect(op(0.07)).toBeLessThan(op(0.5));
  });
  it('keeps a level inside 0 to 1', () => {
    expect(regionsOf(bodyMapSVG({ chest: 7 }), 'chest')[0]).toContain('fill-opacity:0.90');
    expect(regionsOf(bodyMapSVG({ chest: -1 }), 'chest')[0]).not.toContain('is-worked');
  });
  it('marks the selected muscle on both figures', () => {
    const svg = bodyMapSVG({ shoulders: 1 }, { selected: 'shoulders' });
    expect(regionsOf(svg, 'shoulders').length).toBe(2);
    expect(regionsOf(svg, 'shoulders').every(g => g.includes('is-selected'))).toBe(true);
    expect(regionsOf(svg, 'chest')[0]).not.toContain('is-selected');
  });
  it('draws paired muscles on both sides and middle ones once', () => {
    const svg = bodyMapSVG({});
    const chest = svg.slice(svg.indexOf('data-v="chest"'));
    expect(chest.slice(0, chest.indexOf('</g></g>')).match(/<rect/g).length).toBe(2);
    const abs = svg.slice(svg.indexOf('data-v="abs"'));
    expect(abs.slice(0, abs.indexOf('</g>')).match(/<rect/g).length).toBe(1);
  });
});
