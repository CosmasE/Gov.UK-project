import { expect, type Locator, type Page } from '@playwright/test'

export type ContactMethod = 'email' | 'phone'

export interface Applicant {
  fullName: string
  dob: { day: string; month: string; year: string }
  contactMethod: ContactMethod
  email?: string
  phone?: string
}

abstract class BasePage {
  readonly heading: Locator
  readonly continueButton: Locator
  readonly errorSummary: Locator

  constructor(readonly page: Page, readonly path: string) {
    this.heading = page.locator('h1')
    this.continueButton = page.getByRole('button', { name: 'Continue' })
    this.errorSummary = page.locator('.govuk-error-summary')
  }

  async goto() {
    await this.page.goto(this.path)
  }

  async expectErrors(...messages: string[]) {
    await expect(this.errorSummary).toBeVisible()
    await expect(this.errorSummary).toBeFocused()
    await expect(this.page).toHaveTitle(/^Error: /)
    for (const message of messages) {
      await expect(this.errorSummary.getByRole('link', { name: message })).toBeVisible()
    }
  }
}

export class StartPage extends BasePage {
  readonly startButton: Locator
  constructor(page: Page) {
    super(page, '/')
    this.startButton = page.getByRole('button', { name: 'Start now' })
  }
}

export class FullNamePage extends BasePage {
  readonly fullName: Locator
  constructor(page: Page) {
    super(page, '/full-name')
    this.fullName = page.getByLabel('What is your full name?')
  }
  async submit(name: string) {
    await this.fullName.fill(name)
    await this.continueButton.click()
  }
}

export class DateOfBirthPage extends BasePage {
  readonly day: Locator
  readonly month: Locator
  readonly year: Locator
  constructor(page: Page) {
    super(page, '/date-of-birth')
    this.day = page.getByLabel('Day')
    this.month = page.getByLabel('Month')
    this.year = page.getByLabel('Year')
  }
  async submit(dob: { day: string; month: string; year: string }) {
    await this.day.fill(dob.day)
    await this.month.fill(dob.month)
    await this.year.fill(dob.year)
    await this.continueButton.click()
  }
}

export class ContactPage extends BasePage {
  readonly email: Locator
  readonly phone: Locator
  constructor(page: Page) {
    super(page, '/contact')
    this.email = page.getByLabel('Email address')
    this.phone = page.getByLabel('Phone number')
  }
  option(method: ContactMethod) {
    return this.page.getByRole('radio', { name: method === 'email' ? 'Email' : 'Phone' })
  }
  async submit(method: ContactMethod, value: string) {
    await this.option(method).check()
    await (method === 'email' ? this.email : this.phone).fill(value)
    await this.continueButton.click()
  }
}

export class CheckAnswersPage extends BasePage {
  readonly sendButton: Locator
  constructor(page: Page) {
    super(page, '/check-answers')
    this.sendButton = page.getByRole('button', { name: 'Accept and send' })
  }
  answerFor(key: string) {
    return this.page.locator('.govuk-summary-list__row', { hasText: key }).locator('.govuk-summary-list__value')
  }
  changeLink(visuallyHiddenText: string) {
    return this.page.getByRole('link', { name: `Change ${visuallyHiddenText}` })
  }
}

export class ConfirmationPage extends BasePage {
  readonly reference: Locator
  constructor(page: Page) {
    super(page, '/confirmation')
    this.reference = page.locator('.govuk-panel__body strong')
  }
}
