import { describe, it, expect } from 'vitest';
import { serviceWorkerSource } from '../../scripts/write-sw.mjs';

describe('service worker source', () => {
  it('lists the files it was given and names the cache from their content', () => {
    const a = serviceWorkerSource([{ path: 'index.html', hash: 'aaa' }, { path: 'assets/app.js', hash: 'bbb' }]);
    expect(a).toContain('"./"');
    expect(a).toContain('"assets/app.js"');
    expect(/const CACHE = 'ta-[0-9a-f]{12}';/.test(a)).toBe(true);
  });
  it('changes the cache name when a file changes', () => {
    const name = s => /const CACHE = '(ta-[0-9a-f]{12})'/.exec(s)[1];
    const a = serviceWorkerSource([{ path: 'index.html', hash: 'aaa' }]), b = serviceWorkerSource([{ path: 'index.html', hash: 'aab' }]);
    expect(name(a)).not.toBe(name(b));
  });
  it('never lists itself or source maps', () => {
    const a = serviceWorkerSource([{ path: 'sw.js', hash: 'x' }, { path: 'assets/app.js.map', hash: 'y' }, { path: 'index.html', hash: 'z' }]);
    expect(a).not.toContain('"sw.js"');
    expect(a).not.toContain('.map"');
  });
});
