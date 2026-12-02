import { defineConfig } from '@playwright/test'

// End-to-end tests open the built single file (dist/index.html) straight from disk — the same way the HMI will.
// Run with:  npm run test:e2e   (builds first)
export default defineConfig({
  testDir: 'tests/e2e',
  use: { viewport: { width: 1024, height: 600 }, browserName: 'chromium' },
  reporter: [['list']],
})
