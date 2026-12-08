// Error messages follow the GOV.UK Design System guidance for each component

function validateName(value) {
  const name = (value || '').trim()
  if (!name) return [{ text: 'Enter your full name', href: '#fullName' }]
  if (name.length > 100) return [{ text: 'Full name must be 100 characters or less', href: '#fullName' }]
  return []
}

function validateDateOfBirth({ dobDay, dobMonth, dobYear }) {
  const parts = { day: (dobDay || '').trim(), month: (dobMonth || '').trim(), year: (dobYear || '').trim() }
  const missing = Object.keys(parts).filter((key) => !parts[key])

  if (missing.length === 3) {
    return fail('Enter your date of birth', ['day', 'month', 'year'])
  }
  if (missing.length) {
    return fail(`Date of birth must include a ${missing.join(' and ')}`, missing)
  }
  if (!/^\d{1,2}$/.test(parts.day) || !/^\d{1,2}$/.test(parts.month) || !/^\d{4}$/.test(parts.year)) {
    return fail('Date of birth must be a real date', ['day', 'month', 'year'])
  }

  const day = Number(parts.day)
  const month = Number(parts.month)
  const year = Number(parts.year)
  const date = new Date(Date.UTC(year, month - 1, day))
  const isReal = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  if (!isReal) return fail('Date of birth must be a real date', ['day', 'month', 'year'])
  if (date > new Date()) return fail('Date of birth must be in the past', ['day', 'month', 'year'])
  if (year < 1900) return fail('Date of birth must be after 1900', ['year'])

  return { errors: [], invalidParts: [], isoDate: date.toISOString().slice(0, 10) }

  function fail(text, invalidParts) {
    const firstPart = invalidParts[0]
    const href = '#dob-' + firstPart
    return { errors: [{ text, href }], invalidParts }
  }
}

function validateContact({ contactMethod, email, phone }) {
  if (!['email', 'phone'].includes(contactMethod)) {
    return [{ text: 'Select how you would like to be contacted', href: '#contactMethod' }]
  }
  if (contactMethod === 'email') {
    const value = (email || '').trim()
    if (!value) return [{ text: 'Enter your email address', href: '#email' }]
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return [{ text: 'Enter an email address in the correct format, like name@example.com', href: '#email' }]
    }
  }
  if (contactMethod === 'phone') {
    const value = (phone || '').replace(/[\s()-]/g, '')
    if (!value) return [{ text: 'Enter a phone number', href: '#phone' }]
    if (!/^(\+44|0)\d{9,10}$/.test(value)) {
      return [{ text: 'Enter a phone number, like 01632 960 001 or 07700 900 982', href: '#phone' }]
    }
  }
  return []
}

module.exports = { validateName, validateDateOfBirth, validateContact }
