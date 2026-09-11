import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { environment: 'jsdom', include: ['test/**/*.test.tsx'], globals: true },
  resolve: { alias: { '@': new URL('.', import.meta.url).pathname } },
});
