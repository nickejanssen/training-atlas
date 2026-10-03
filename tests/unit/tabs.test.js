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

describe('when another tab saves', () => {
  it('this tab reads the store again and forgets its undo steps, which describe data that is no longer saved', async () => {
    const { onOtherTabSaved } = await import('../../src/app/other-tabs.js');
    const { S } = await import('../../src/app/context.js');
    S.undoStack = ['old snapshot'];
    const order = [];
    await onOtherTabSaved(() => { order.push('reload:' + S.undoStack.length); return Promise.resolve(); }, () => { order.push('redraw:' + S.undoStack.length); });
    expect(S.undoStack).toEqual([]);
    expect(order).toEqual(['reload:0', 'redraw:0']);
  });
  it('a step taken while the store is being read again is dropped too', async () => {
    const { onOtherTabSaved } = await import('../../src/app/other-tabs.js');
    const { S } = await import('../../src/app/context.js');
    S.undoStack = [];
    await onOtherTabSaved(() => { S.undoStack.push('taken during the read'); return Promise.resolve(); }, () => {});
    expect(S.undoStack).toEqual([]);
  });
});
