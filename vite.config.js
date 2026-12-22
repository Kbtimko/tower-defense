import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';
import thirdPartyNotices, { stripGplPolyfill } from './scripts/vitePluginNotices.mjs';

export default defineConfig({
  plugins: [stripGplPolyfill(), thirdPartyNotices()],
  test: {
    environment: 'jsdom',
    globals: true,
    // Worktrees live under .claude/: without this the primary checkout runs every one's suite.
    exclude: [...configDefaults.exclude, '.claude/**'],
  },
});
