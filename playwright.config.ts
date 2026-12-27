import { defineConfig } from '@playwright/test';

/**
 * The browser smoke test (e2e/), run with `npm run test:e2e`. It plays the production build, as a player would, in the
 * Chrome installed on this computer (no browser download). Unit and DOM tests stay with Vitest (`npm test`).
 */
export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts', // not *.test.ts, so Vitest leaves these alone
  timeout: 180_000,
  expect: { timeout: 15_000 }, // the first load of the 3D code can take a while on a busy machine
  workers: 1, // two 3D games at once starve each other of frames, and the walks go wrong
  retries: 0,
  reporter: 'list',
  use: {
    channel: 'chrome',
    baseURL: 'http://localhost:4173',
    viewport: { width: 1280, height: 720 },
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] },
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
