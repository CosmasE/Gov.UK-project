import { defineConfig, devices } from '@playwright/test'

const PORT = Number(process.env.PORT ?? 3000)
const baseURL = process.env.BASE_URL ?? `http://localhost:${PORT}`

// Lets you point Chromium at a browser that is already installed (optional, for local runs)
const chromiumLaunch = process.env.CHROMIUM_EXECUTABLE_PATH
  ? { launchOptions: { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH } }
  : {}

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never' }], ['junit', { outputFile: 'test-results/junit.xml' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  projects: [
    // Functional journeys run cross-browser
    {
      name: 'chromium',
      testDir: './tests/functional',
      use: { ...devices['Desktop Chrome'], ...chromiumLaunch }
    },
    { name: 'firefox', testDir: './tests/functional', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', testDir: './tests/functional', use: { ...devices['Desktop Safari'] } },
    // Non-functional suites run once, in Chromium
    {
      name: 'accessibility',
      testDir: './tests/accessibility',
      use: { ...devices['Desktop Chrome'], ...chromiumLaunch }
    },
    {
      name: 'security',
      testDir: './tests/security',
      use: { ...devices['Desktop Chrome'], ...chromiumLaunch }
    }
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: 'npm start',
        url: `${baseURL}/health`,
        reuseExistingServer: !process.env.CI,
        env: { PORT: String(PORT) }
      }
})
