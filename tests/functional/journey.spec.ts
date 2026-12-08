import { test, expect, makeApplicant } from '../fixtures/test'

test.describe('Apply for a library card', () => {
  test('applicant can complete the journey and get a reference number', async ({
    page,
    startPage,
    checkAnswersPage,
    confirmationPage,
    completeQuestions,
    applicant
  }) => {
    await startPage.goto()
    await expect(startPage.heading).toHaveText('Apply for a library card')
    await startPage.startButton.click()
    await expect(page).toHaveURL(/\/full-name$/)

    await completeQuestions(applicant)

    await expect(checkAnswersPage.answerFor('Full name')).toHaveText(applicant.fullName)
    await expect(checkAnswersPage.answerFor('Contact by')).toHaveText(`Email: ${applicant.email}`)

    await checkAnswersPage.sendButton.click()
    await expect(page).toHaveURL(/\/confirmation$/)
    await expect(confirmationPage.heading).toHaveText('Application complete')
    await expect(confirmationPage.reference).toHaveText(/^LC-[0-9A-F]{8}$/)
  })

  test('applicant can choose to be contacted by phone', async ({ checkAnswersPage, completeQuestions }) => {
    const applicant = makeApplicant({ contactMethod: 'phone', phone: '07700 900 982', email: undefined })
    await completeQuestions(applicant)
    await expect(checkAnswersPage.answerFor('Contact by')).toHaveText('Phone: 07700 900 982')
  })

  test('change link returns to check answers with the updated value', async ({
    page,
    checkAnswersPage,
    fullNamePage,
    completeQuestions
  }) => {
    await completeQuestions()
    await checkAnswersPage.changeLink('full name').click()
    await expect(fullNamePage.fullName).not.toBeEmpty()

    await fullNamePage.submit('Ada Lovelace')
    await expect(page).toHaveURL(/\/check-answers$/)
    await expect(checkAnswersPage.answerFor('Full name')).toHaveText('Ada Lovelace')
  })

  test('check answers sends you to the start if the session has no answers', async ({ page, checkAnswersPage }) => {
    await checkAnswersPage.goto()
    await expect(page).toHaveURL(/\/$/)
  })
})

test.describe('Validation', () => {
  test('full name is required', async ({ fullNamePage }) => {
    await fullNamePage.goto()
    await fullNamePage.submit('')
    await fullNamePage.expectErrors('Enter your full name')
  })

  test('full name over 100 characters is rejected', async ({ fullNamePage }) => {
    await fullNamePage.goto()
    await fullNamePage.submit('A'.repeat(101))
    await fullNamePage.expectErrors('Full name must be 100 characters or less')
  })

  const dateCases = [
    { name: 'empty date', dob: { day: '', month: '', year: '' }, error: 'Enter your date of birth' },
    { name: 'missing month', dob: { day: '12', month: '', year: '1990' }, error: 'Date of birth must include a month' },
    { name: 'impossible date', dob: { day: '31', month: '2', year: '1990' }, error: 'Date of birth must be a real date' },
    { name: 'future date', dob: { day: '1', month: '1', year: '2999' }, error: 'Date of birth must be in the past' }
  ]
  for (const { name, dob, error } of dateCases) {
    test(`date of birth: ${name}`, async ({ dateOfBirthPage }) => {
      await dateOfBirthPage.goto()
      await dateOfBirthPage.submit(dob)
      await dateOfBirthPage.expectErrors(error)
    })
  }

  test('contact method is required', async ({ contactPage }) => {
    await contactPage.goto()
    await contactPage.continueButton.click()
    await contactPage.expectErrors('Select how you would like to be contacted')
  })

  test('email must be in the correct format', async ({ contactPage }) => {
    await contactPage.goto()
    await contactPage.submit('email', 'not-an-email')
    await contactPage.expectErrors('Enter an email address in the correct format, like name@example.com')
  })

  test('error summary link moves focus to the field with the error', async ({ fullNamePage }) => {
    await fullNamePage.goto()
    await fullNamePage.submit('')
    await fullNamePage.errorSummary.getByRole('link', { name: 'Enter your full name' }).click()
    await expect(fullNamePage.fullName).toBeFocused()
  })
})
