import { test, expect, withoutKnownIssues } from '../fixtures/test'
import type { Page } from '@playwright/test'
import type { Result } from 'axe-core'

function describe(violations: Result[]) {
  return violations
    .map((v) => `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes.map((n) => n.target.join(' ')).join('\n  ')}`)
    .join('\n')
}

const pages = [
  { name: 'start', path: '/' },
  { name: 'full name', path: '/full-name' },
  { name: 'date of birth', path: '/date-of-birth' },
  { name: 'contact', path: '/contact' },
  { name: 'accessibility statement', path: '/accessibility-statement' },
  { name: 'page not found', path: '/does-not-exist' }
]

test.describe('WCAG 2.2 AA scans with axe-core', () => {
  for (const { name, path } of pages) {
    test(`${name} page has no detectable violations`, async ({ page, makeAxeBuilder }) => {
      await page.goto(path)
      const violations = withoutKnownIssues((await makeAxeBuilder().analyze()).violations)
      expect(violations, describe(violations)).toEqual([])
    })
  }

  // Error states add new markup (error summary, error messages, aria-describedby), so scan them too
  const errorStates: { name: string; trigger: (page: Page) => Promise<void> }[] = [
    {
      name: 'full name error',
      trigger: async (page) => {
        await page.goto('/full-name')
        await page.getByRole('button', { name: 'Continue' }).click()
      }
    },
    {
      name: 'date of birth error',
      trigger: async (page) => {
        await page.goto('/date-of-birth')
        await page.getByLabel('Day').fill('31')
        await page.getByRole('button', { name: 'Continue' }).click()
      }
    },
    {
      name: 'contact error with conditional field revealed',
      trigger: async (page) => {
        await page.goto('/contact')
        await page.getByRole('radio', { name: 'Email' }).check()
        await page.getByRole('button', { name: 'Continue' }).click()
      }
    }
  ]

  for (const { name, trigger } of errorStates) {
    test(`${name} state has no detectable violations`, async ({ page, makeAxeBuilder }) => {
      await trigger(page)
      await expect(page.locator('.govuk-error-summary')).toBeVisible()
      const violations = withoutKnownIssues((await makeAxeBuilder().analyze()).violations)
      expect(violations, describe(violations)).toEqual([])
    })
  }

  test('check answers and confirmation pages have no detectable violations', async ({
    page,
    completeQuestions,
    checkAnswersPage,
    makeAxeBuilder
  }) => {
    await completeQuestions()
    let violations = withoutKnownIssues((await makeAxeBuilder().analyze()).violations)
    expect(violations, describe(violations)).toEqual([])

    await checkAnswersPage.sendButton.click()
    await expect(page).toHaveURL(/\/confirmation$/)
    violations = withoutKnownIssues((await makeAxeBuilder().analyze()).violations)
    expect(violations, describe(violations)).toEqual([])
  })
})

test('known GOV.UK Frontend issue is still present (remove the exception once it is fixed upstream)', async ({
  page,
  makeAxeBuilder
}) => {
  await page.goto('/contact')
  const { violations } = await makeAxeBuilder().analyze()
  const known = violations.find((v) => v.id === 'aria-allowed-attr')
  test.info().annotations.push({ type: 'known issue', description: 'https://github.com/alphagov/govuk-frontend/issues/979' })
  expect(known, 'If this fails, GOV.UK Frontend has fixed the issue: delete it from KNOWN_ISSUES').toBeDefined()
})
