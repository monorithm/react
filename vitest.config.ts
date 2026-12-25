import { defineConfig } from 'vitest/config'

// Two projects: the unit tests run in jsdom, and the browser tests open the Chrome of the computer. Each test name of a
// component starts with the id of the clause of its contract. The command yarn test runs the two projects.
export default defineConfig({
  // The absolute imports (@monorithm/react/...) come from the paths of tsconfig.json.
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./test/setup.ts'],
    projects: [
      { extends: true, test: { name: 'unit', include: ['src/**/*.test.{ts,tsx}', 'emit/**/*.test.ts', 'playground/*.test.tsx'] } },
      // The browser tests of one file open their pages at the same time. On a slow computer, a test then waits for the others.
      {
        extends: true,
        test: { name: 'browser', include: ['test/browser/**/*.test.tsx'], testTimeout: 60_000, hookTimeout: 60_000, expect: { poll: { timeout: 5_000 } } },
      },
    ],
  },
})
