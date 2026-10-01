import { defineConfig } from 'vite';

export default defineConfig({
  define: { __TA_TEST__: 'false' },
  build: { outDir: 'dist', target: 'es2019', sourcemap: true },
  test: {
    include: ['tests/unit/**/*.test.js'],
    environment: 'node'
  }
});
