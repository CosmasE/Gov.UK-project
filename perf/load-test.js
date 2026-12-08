// k6 performance test for the full "Apply for a library card" journey.
//
// Run locally:   k6 run perf/load-test.js
// Pick a profile: k6 run -e PROFILE=load perf/load-test.js   (smoke | load | stress)
// Other target:  k6 run -e BASE_URL=https://staging.example perf/load-test.js
//
// Only run load or stress profiles against environments you own and have permission to test.

import http from 'k6/http'
import { check, group, sleep } from 'k6'
import { Trend, Rate } from 'k6/metrics'
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.1.0/index.js'

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000'
const PROFILE = __ENV.PROFILE || 'smoke'

const profiles = {
  // Proves the script and service work under minimal load. Fast enough for every pull request.
  smoke: { executor: 'constant-vus', vus: 2, duration: '30s' },
  // Expected peak traffic: ramp up, hold, ramp down.
  load: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '30s', target: 20 },
      { duration: '2m', target: 20 },
      { duration: '30s', target: 0 }
    ]
  },
  // Beyond expected peak, to find where response times start to degrade.
  stress: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '1m', target: 50 },
      { duration: '2m', target: 100 },
      { duration: '1m', target: 0 }
    ]
  }
}

const journeyDuration = new Trend('journey_duration', true)
const journeyCompleted = new Rate('journey_completed')

export const options = {
  scenarios: { [PROFILE]: profiles[PROFILE] },
  // Non-functional requirements, written as pass/fail thresholds so CI fails if they are missed
  thresholds: {
    http_req_failed: ['rate<0.01'], // under 1% of requests fail
    http_req_duration: ['p(95)<500', 'p(99)<1000'], // 95% under 500 ms, 99% under 1 s
    'http_req_duration{page:check-answers}': ['p(95)<500'],
    checks: ['rate>0.99'],
    journey_completed: ['rate>0.99'],
    journey_duration: ['p(95)<3000'] // the full journey, excluding think time
  }
}

const form = { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }

function post(path, body, page) {
  return http.post(`${BASE_URL}${path}`, body, { ...form, tags: { page } })
}

export default function () {
  const vu = `${__VU}-${__ITER}`
  let elapsed = 0
  const time = (res) => {
    elapsed += res.timings.duration
    return res
  }

  group('start page', () => {
    const res = time(http.get(`${BASE_URL}/`, { tags: { page: 'start' } }))
    check(res, {
      'start: status 200': (r) => r.status === 200,
      'start: has heading': (r) => r.body.includes('Apply for a library card')
    })
  })
  sleep(1)

  group('questions', () => {
    let res = time(post('/full-name', { fullName: `Load Test ${vu}` }, 'full-name'))
    check(res, { 'full name: moves to date of birth': (r) => r.url.endsWith('/date-of-birth') })
    sleep(1)

    res = time(post('/date-of-birth', { dobDay: '15', dobMonth: '6', dobYear: '1990' }, 'date-of-birth'))
    check(res, { 'date of birth: moves to contact': (r) => r.url.endsWith('/contact') })
    sleep(1)

    res = time(post('/contact', { contactMethod: 'email', email: `user${vu}@example.com` }, 'contact'))
    check(res, {
      'contact: moves to check answers': (r) => r.url.endsWith('/check-answers'),
      'check answers: shows the name': (r) => r.body.includes(`Load Test ${vu}`)
    })
  })
  sleep(2)

  group('submit', () => {
    const res = time(post('/check-answers', {}, 'check-answers'))
    const ok = check(res, {
      'submit: confirmation shown': (r) => r.status === 200 && r.body.includes('Application complete'),
      'submit: reference number issued': (r) => /LC-[0-9A-F]{8}/.test(r.body)
    })
    journeyCompleted.add(ok)
  })

  journeyDuration.add(elapsed)
  sleep(1)
}

export function handleSummary(data) {
  return {
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
    'perf/results/summary.json': JSON.stringify(data, null, 2)
  }
}
