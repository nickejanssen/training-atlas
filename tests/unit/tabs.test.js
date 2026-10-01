import { describe, it, expect } from 'vitest';
import { watchOtherTabs } from '../../src/storage/boot.js';

/* two fake BroadcastChannel ends that deliver to each other */
function channelPair() {
  const ends = [];
  class Chan { constructor() { this.onmessage = null; ends.push(this); } postMessage(data) { ends.filter(e => e !== this).forEach(e => e.onmessage && e.onmessage({ data })); } close() {} }
  return Chan;
}
const fakeStore = () => { const ls = []; return { listeners: ls, onChange(fn) { ls.push(fn); }, emit(st) { ls.forEach(fn => fn(st)); } }; };

describe('other tabs', () => {
  it('tells other tabs after a write has landed, and only then', () => {
    const Chan = channelPair(), a = fakeStore(), b = fakeStore();
    let reloads = 0;
    watchOtherTabs({ BroadcastChannel: Chan }, a, () => {});
    watchOtherTabs({ BroadcastChannel: Chan }, b, () => { reloads++; });
    a.emit({ saved: false, lastSavedAt: null });
    expect(reloads).toBe(0);
    a.emit({ saved: true, lastSavedAt: 1000 });
    expect(reloads).toBe(1);
    a.emit({ saved: true, lastSavedAt: 1000 });       // same write: no second signal
    expect(reloads).toBe(1);
    a.emit({ saved: true, lastSavedAt: 2000 });
    expect(reloads).toBe(2);
  });
  it('does nothing where BroadcastChannel does not exist', () => {
    expect(() => watchOtherTabs({}, fakeStore(), () => {})).not.toThrow();
  });
});
