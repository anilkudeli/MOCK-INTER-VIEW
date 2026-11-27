import { defineConfig } from '@playwright/test'

const backendUrl = process.env.E2E_BACKEND_URL
const backendEnv = process.env.E2E_BACKEND_ENV
const hasTestBackend = backendEnv === 'test' && Boolean(backendUrl)
const baseURL = process.env.E2E_BASE_URL || 'http://127.0.0.1:5173'

if (backendUrl && backendEnv !== 'test') {
  throw new Error('E2E_BACKEND_URL may only be set with E2E_BACKEND_ENV=test. E2E must never target production.')
}

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,
  expect: { timeout: 7000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }], ['json', { outputFile: 'test-results/e2e-report.json' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  webServer: !hasTestBackend || process.env.E2E_BASE_URL ? undefined : {
    command: 'npm run dev -- --host 127.0.0.1',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
    env: { ...process.env, ...(backendUrl ? { VITE_API_URL: backendUrl } : {}) },
  },
})
