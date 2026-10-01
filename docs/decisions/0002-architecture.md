# 0002: Architecture

Date: 2026-09-30

- Plain JavaScript modules built by Vite. No UI framework.
- `src/engine` is pure: it imports only from itself and `src/data`, and touches no DOM or storage. A test enforces this.
- `src/storage` is the only code that reads or writes saved data. Everything is held in memory and written behind.
- Screens build HTML strings and re-render. Clicks go through one listener to a per-screen action table.
- Variables that are reassigned live on `S` in `src/app/context.js`, because modules cannot assign to each other's variables.
- Page-level tests run against `dist-test/index.html`, a single inlined file built only for tests. It is never deployed.
- The original single file is kept at `legacy/training-atlas-redesign.html` as a reference.
