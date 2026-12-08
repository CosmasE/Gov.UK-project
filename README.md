# GOV.UK Frontend demo: functional and non-functional test automation

A small "Apply for a library card" service built with the open-source [GOV.UK Frontend](https://frontend.design-system.service.gov.uk/), with test automation for:

- functional behaviour, cross-browser (Chromium, Firefox, WebKit)
- **accessibility** against WCAG 2.2 AA
- **performance** under load, with pass/fail thresholds
- **security** headers, cookies and input handling, plus an OWASP ZAP baseline scan

Everything runs in GitHub Actions on every push and pull request, and overnight.

> This is a demo for testing practice. It is not a real government service. It uses a generic header and system fonts, because the GOV.UK crown and GDS Transport font are only for services on GOV.UK.

## Why these tests

UK government services must meet the [GOV.UK Service Standard](https://www.gov.uk/service-manual/service-standard). Three of its points map directly to non-functional testing:

| Service Standard point | What it means for testing | Covered by |
| --- | --- | --- |
| 5. Make sure everyone can use the service | Meet WCAG 2.2 AA, a legal requirement for public sector websites | axe-core scans, keyboard, reflow and page structure tests |
| 9. Create a secure service which protects users' privacy | Defend against common web attacks, protect session data | Security header, cookie and XSS tests, OWASP ZAP baseline |
| 14. Operate a reliable service | Stay fast and available under expected and peak load | k6 smoke, load and stress profiles with thresholds |

## Test approach

| Type | Tool | What it checks | When it runs | Pass criteria |
| --- | --- | --- | --- | --- |
| Functional | Playwright + TypeScript | Full journey, change links, validation messages, error summary focus | Every push, 3 browsers | All tests pass |
| Accessibility (automated) | axe-core via `@axe-core/playwright` | WCAG 2.0, 2.1 and 2.2 A/AA rules on every page **and every error state** | Every push | No violations, except reviewed known issues |
| Accessibility (behaviour) | Playwright | Keyboard-only journey, skip link, visible focus, reflow at 320px (400% zoom), one `h1`, page titles, `lang` | Every push | All tests pass |
| Security | Playwright `request` | CSP with nonces, `X-Frame-Options`, `nosniff`, HSTS, no `X-Powered-By`, `HttpOnly` and `SameSite` cookies, stored XSS, oversized bodies, no stack traces | Every push | All tests pass |
| Security | OWASP ZAP baseline | Passive scan for common vulnerabilities | Every push | No alerts on rules marked `FAIL` in `.zap/rules.tsv` |
| Performance | k6 | Full journey under load: response times, error rate, journey completion | Smoke on every push, load overnight, stress on demand | Thresholds below |

### Performance thresholds (the non-functional requirements)

| Metric | Threshold |
| --- | --- |
| Failed requests | under 1% |
| Response time, 95th percentile | under 500 ms |
| Response time, 99th percentile | under 1 s |
| Full journey time, 95th percentile (excluding think time) | under 3 s |
| Journeys completed with a reference number | over 99% |

k6 exits with an error if any threshold is missed, which fails the pipeline.

## Run it locally

Needs Node.js 20 or later. k6 is optional ([install guide](https://grafana.com/docs/k6/latest/set-up/install-k6/)).

```bash
npm install
npx playwright install --with-deps

npm start                 # http://localhost:3000

npm test                  # everything
npm run test:functional   # cross-browser journeys
npm run test:a11y         # accessibility
npm run test:security     # security checks
npm run test:perf         # k6 smoke test (start the app first)
k6 run -e PROFILE=load perf/load-test.js

npm run report            # open the Playwright HTML report
```

## Project structure

```
app/                       Express + Nunjucks service using GOV.UK Frontend
tests/
  pages/pages.ts           Page Object Model
  fixtures/test.ts         Custom fixtures: page objects, Faker test data, axe builder, known issues
  functional/              Journey and validation tests (cross-browser)
  accessibility/           axe scans, keyboard, reflow and structure tests
  security/                Headers, cookies and input handling
perf/load-test.js          k6 scenarios and thresholds
.zap/rules.tsv             ZAP rules: which alerts fail the build
.github/workflows/ci.yml   Pipeline: functional, accessibility, security, performance
```

## Known issues and limits

**GOV.UK Frontend conditional reveal.** axe reports `aria-allowed-attr` on the contact page because GOV.UK Frontend adds `aria-expanded` to radios that reveal extra questions. This comes from the component, not this service, and is tracked in [alphagov/govuk-frontend#979](https://github.com/alphagov/govuk-frontend/issues/979). Following the [DWP Accessibility Manual](https://accessibility-manual.dwp.gov.uk/tools-and-resources/known-accessibility-issues), it is recorded in `KNOWN_ISSUES` with a reason and link rather than hacked locally. A separate test checks the issue still exists, so the exception gets removed once it is fixed upstream.

**Automated accessibility testing is not enough on its own.** Automated tools find only some WCAG failures. A real service would also need manual testing (for example with Accessibility Insights) and testing with assistive technologies such as JAWS, NVDA, VoiceOver and Dragon.

**CSRF.** Session cookies are `SameSite=Lax`, which stops cross-site form posts in modern browsers. A production service would add anti-CSRF tokens as well. ZAP reports this as a warning.

**ZAP baseline is passive.** It spiders the site and inspects responses without attacking it. A full active scan should only run against an environment you own, with permission.

**Only run load and stress tests against environments you own.**
