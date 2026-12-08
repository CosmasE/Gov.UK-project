import { test as base, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import type { Result } from 'axe-core'
import { faker } from '@faker-js/faker/locale/en_GB'
import {
  type Applicant,
  CheckAnswersPage,
  ConfirmationPage,
  ContactPage,
  DateOfBirthPage,
  FullNamePage,
  StartPage
} from '../pages/pages'

export const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

export const KNOWN_ISSUES = [
  {
    ruleId: 'aria-allowed-attr',
    matches: (html: string) => html.includes('govuk-radios__input') && html.includes('aria-expanded'),
    reason: 'GOV.UK Frontend conditional reveal sets aria-expanded on radios',
    link: 'https://github.com/alphagov/govuk-frontend/issues/979'
  }
]

export function withoutKnownIssues(violations: Result[]): Result[] {
  return violations
    .map((violation) => ({
      ...violation,
      nodes: violation.nodes.filter(
        (node) => !KNOWN_ISSUES.some((known) => known.ruleId === violation.id && known.matches(node.html))
      )
    }))
    .filter((violation) => violation.nodes.length > 0)
}

export function makeApplicant(overrides: Partial<Applicant> = {}): Applicant {
  const birth = faker.date.birthdate({ mode: 'age', min: 18, max: 90 })
  return {
    fullName: faker.person.fullName(),
    dob: {
      day: String(birth.getDate()),
      month: String(birth.getMonth() + 1),
      year: String(birth.getFullYear())
    },
    contactMethod: 'email',
    email: faker.internet.email({ provider: 'example.com' }).toLowerCase(),
    ...overrides
  }
}

type Fixtures = {
  startPage: StartPage
  fullNamePage: FullNamePage
  dateOfBirthPage: DateOfBirthPage
  contactPage: ContactPage
  checkAnswersPage: CheckAnswersPage
  confirmationPage: ConfirmationPage
  applicant: Applicant
  completeQuestions: (applicant?: Applicant) => Promise<void>
  makeAxeBuilder: () => AxeBuilder
}

export const test = base.extend<Fixtures>({
  startPage: async ({ page }, use) => use(new StartPage(page)),
  fullNamePage: async ({ page }, use) => use(new FullNamePage(page)),
  dateOfBirthPage: async ({ page }, use) => use(new DateOfBirthPage(page)),
  contactPage: async ({ page }, use) => use(new ContactPage(page)),
  checkAnswersPage: async ({ page }, use) => use(new CheckAnswersPage(page)),
  confirmationPage: async ({ page }, use) => use(new ConfirmationPage(page)),
  applicant: async ({}, use) => use(makeApplicant()),

  completeQuestions: async ({ page, fullNamePage, dateOfBirthPage, contactPage, applicant }, use) => {
    await use(async (who = applicant) => {
      await fullNamePage.goto()
      await fullNamePage.submit(who.fullName)
      await dateOfBirthPage.submit(who.dob)
      await contactPage.submit(who.contactMethod, (who.contactMethod === 'email' ? who.email : who.phone) ?? '')
      await expect(page).toHaveURL(/\/check-answers$/)
    })
  },

  makeAxeBuilder: async ({ page }, use) => {
    await use(() => new AxeBuilder({ page }).withTags(WCAG_22_AA))
  }
})

export { expect }
