import { test, expect } from '../fixtures/test'


test.describe('Security headers', () => {
  for (const path of ['/', '/full-name', '/does-not-exist']) {
    test(`${path} sends protective headers`, async ({ request }) => {
      const response = await request.get(path)
      const headers = response.headers()

      const csp = headers['content-security-policy']
      expect(csp, 'Content-Security-Policy').toBeTruthy()
      expect(csp).toContain("default-src 'self'")
      expect(csp).toContain("frame-ancestors 'none'")
      expect(csp).toContain("object-src 'none'")
      expect(csp, 'scripts must not allow unsafe-inline').not.toMatch(/script-src[^;]*'unsafe-inline'/)

      expect(headers['x-frame-options']).toBe('DENY')
      expect(headers['x-content-type-options']).toBe('nosniff')
      expect(headers['referrer-policy']).toBe('no-referrer')
      expect(headers['strict-transport-security']).toMatch(/max-age=\d+/)
      expect(headers['x-powered-by'], 'server technology should not be advertised').toBeUndefined()
    })
  }

  test('each response gets a fresh CSP nonce', async ({ request }) => {
    const nonce = async () =>
      (await request.get('/')).headers()['content-security-policy'].match(/'nonce-([^']+)'/)?.[1]
    const [first, second] = [await nonce(), await nonce()]
    expect(first).toBeTruthy()
    expect(first).not.toEqual(second)
  })
})

test.describe('Session cookie', () => {
  test('is HttpOnly and SameSite', async ({ page, context }) => {
    await page.goto('/full-name')
    await page.getByLabel('What is your full name?').fill('Test User')
    await page.getByRole('button', { name: 'Continue' }).click()

    const cookie = (await context.cookies()).find((c) => c.name === 'library-card.sid')
    expect(cookie, 'session cookie should be set').toBeDefined()
    expect(cookie!.httpOnly).toBe(true)
    expect(cookie!.sameSite).toBe('Lax')
  })
})

test.describe('Input handling', () => {
  test('script entered as a name is shown as text, not run (stored XSS)', async ({ page, completeQuestions, applicant }) => {
    const payload = '<img src=x onerror="window.__xss=true">'
    let dialogOpened = false
    page.on('dialog', async (dialog) => {
      dialogOpened = true
      await dialog.dismiss()
    })

    await completeQuestions({ ...applicant, fullName: payload })

    const value = page.locator('.govuk-summary-list__row', { hasText: 'Full name' }).locator('dd').first()
    await expect(value).toHaveText(payload)
    expect(await page.evaluate(() => (window as unknown as { __xss?: boolean }).__xss)).toBeUndefined()
    expect(dialogOpened).toBe(false)
  })

  test('oversized form bodies are rejected', async ({ request }) => {
    const response = await request.post('/full-name', {
      form: { fullName: 'A'.repeat(20_000) }
    })
    expect(response.status()).toBe(413)
  })

  test('server errors do not leak stack traces', async ({ request }) => {
    const response = await request.post('/full-name', {
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      data: '%E0%A4%A' // malformed URL encoding
    })
    expect(response.status()).toBeGreaterThanOrEqual(400)
    const body = await response.text()
    expect(body).not.toMatch(/at .+\.js:\d+/)
    expect(body).not.toContain('node_modules')
  })
})
