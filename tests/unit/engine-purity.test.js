import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const files = fs.readdirSync('src/engine').filter(f => f.endsWith('.js')).map(f => path.join('src/engine', f));

describe('src/engine stays pure', () => {
  it('has modules to check', () => { expect(files.length).toBeGreaterThan(5); });
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    it(file + ' imports only from engine and data', () => {
      const sources = Array.from(text.matchAll(/^import .* from '([^']+)';/gm)).map(m => m[1]);
      for (const s of sources) expect(/^\.\/|^\.\.\/data\/|^\.\.\/\.\.\/data\//.test(s), file + ' imports ' + s).toBe(true);
    });
    it(file + ' touches no DOM and no storage', () => {
      expect(/\bdocument\.|\bwindow\.|\blocalStorage\b|\bindexedDB\b/.test(text)).toBe(false);
    });
  }
});
