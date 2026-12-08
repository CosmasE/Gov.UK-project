import { test, expect } from '../fixtures/test'

// Automated scanners catch only part of WCAG. These tests cover criteria axe cannot check on its own.

test.describe('Keyboard access (WCAG 2.1.1, 2.4.3, 2.4.7)', () => {
  test('skip link is the first focusable element and moves focus to main content', async ({ page }) => {
    await page.goto('/full-name')
    await page.keyboard.press('Tab')
    const skipLink = page.getByRole('link', { name: 'Skip to main content' })
    await expect(skipLink).toBeFocused()
    await expect(skipLink).toBeVisible()

    await page.keyboard.press('Enter')
    await expect(page.locator('#main-content')).toBeFocused()
  })

  test('the whole journey can be completed with the keyboard only', async ({ page, applicant }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Start now' }).focus()
    await page.keyboard.press('Enter')

    await expect(page).toHaveURL(/\/full-name$/)
    await page.getByLabel('What is your full name?').focus()
    await page.keyboard.type(applicant.fullName)
    await page.keyboard.press('Enter')

    await expect(page).toHaveURL(/\/date-of-birth$/)
    await page.getByLabel('Day').focus()
    await page.keyboard.type(applicant.dob.day)
    await page.keyboard.press('Tab')
    await page.keyboard.type(applicant.dob.month)
    await page.keyboard.press('Tab')
    await page.keyboard.type(applicant.dob.year)
    await page.keyboard.press('Enter')

    await expect(page).toHaveURL(/\/contact$/)
    await page.getByRole('radio', { name: 'Email' }).focus()
    await page.keyboard.press('Space')
    await expect(page.getByLabel('Email address')).toBeVisible()
    await page.keyboard.press('Tab')
    await page.keyboard.type(applicant.email!)
    await page.keyboard.press('Enter')

    await expect(page).toHaveURL(/\/check-answers$/)
    await page.getByRole('button', { name: 'Accept and send' }).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/confirmation$/)
  })

  test('focused elements show a visible focus indicator', async ({ page }) => {
    await page.goto('/full-name')
    const input = page.getByLabel('What is your full name?')
    const unfocused = await input.evaluate((el) => getComputedStyle(el).boxShadow + getComputedStyle(el).outline)
    await input.focus()
    const focused = await input.evaluate((el) => getComputedStyle(el).boxShadow + getComputedStyle(el).outline)
    expect(focused).not.toEqual(unfocused)
  })
})

test.describe('Reflow and zoom (WCAG 1.4.10, 1.4.4)', () => {
  test.use({ viewport: { width: 320, height: 640 } })

  for (const path of ['/', '/full-name', '/date-of-birth', '/contact']) {
    test(`${path} has no horizontal scrolling at 320px wide`, async ({ page }) => {
      await page.goto(path)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      )
      expect(overflow).toBeLessThanOrEqual(0)
    })
  }
})

test.describe('Page structure (WCAG 2.4.2, 1.3.1)', () => {
  for (const path of ['/', '/full-name', '/date-of-birth', '/contact', '/accessibility-statement']) {
    test(`${path} has one h1, a unique title and an html lang`, async ({ page }) => {
      await page.goto(path)
      await expect(page.locator('h1')).toHaveCount(1)
      const h1 = (await page.locator('h1').innerText()).trim()
      await expect(page).toHaveTitle(new RegExp(`^${h1.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} - `))
      await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    })
  }
})
