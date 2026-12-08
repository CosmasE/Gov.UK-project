const crypto = require('node:crypto')
const path = require('node:path')
const express = require('express')
const session = require('express-session')
const helmet = require('helmet')
const nunjucks = require('nunjucks')
const { validateName, validateDateOfBirth, validateContact } = require('./validation')

const app = express()
const govukRoot = path.dirname(require.resolve('govuk-frontend/package.json'))
const govukDist = path.join(govukRoot, 'dist')

app.disable('x-powered-by')

app.use((req, res, next) => {
  res.locals.cspNonce = crypto.randomBytes(16).toString('base64')
  next()
})

app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'script-src': ["'self'", (req, res) => `'nonce-${res.locals.cspNonce}'`],
        'img-src': ["'self'", 'data:'],
        'form-action': ["'self'"],
        'frame-ancestors': ["'none'"],
  
        'upgrade-insecure-requests': process.env.NODE_ENV === 'production' ? [] : null
      }
    },
    frameguard: { action: 'deny' },
    crossOriginEmbedderPolicy: false
  })
)

app.use(express.urlencoded({ extended: false, limit: '10kb' }))
app.use(
  session({
    name: 'library-card.sid',
    secret: process.env.SESSION_SECRET || 'local-development-only-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 30 * 60 * 1000
    }
  })
)

app.use('/assets', express.static(path.join(govukDist, 'govuk', 'assets')))
app.use('/assets', express.static(path.join(govukDist, 'govuk'), { index: false, extensions: ['css', 'js'] }))
app.use('/public', express.static(path.join(__dirname, 'public')))

nunjucks
  .configure([path.join(__dirname, 'views'), govukDist], { autoescape: true, express: app })
  .addFilter('formatDate', (iso) =>
    new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  )
app.set('view engine', 'njk')

const answers = (req) => {
  req.session.answers = req.session.answers || {}
  return req.session.answers
}

const nextPage = (req, defaultNext) => (req.query.change === 'true' ? '/check-answers' : defaultNext)
const changeQuery = (req) => (req.query.change === 'true' ? '?change=true' : '')

app.get('/', (req, res) => res.render('start'))

app.get('/full-name', (req, res) => res.render('full-name', { values: answers(req), action: changeQuery(req) }))
app.post('/full-name', (req, res) => {
  const errors = validateName(req.body.fullName)
  if (errors.length) {
    return res.status(400).render('full-name', { errors, values: req.body, action: changeQuery(req) })
  }
  answers(req).fullName = req.body.fullName.trim()
  res.redirect(nextPage(req, '/date-of-birth'))
})

app.get('/date-of-birth', (req, res) => {
  const { dobDay, dobMonth, dobYear } = answers(req)
  res.render('date-of-birth', { values: { dobDay, dobMonth, dobYear }, action: changeQuery(req) })
})
app.post('/date-of-birth', (req, res) => {
  const { errors, invalidParts, isoDate } = validateDateOfBirth(req.body)
  if (errors.length) {
    return res
      .status(400)
      .render('date-of-birth', { errors, invalidParts, values: req.body, action: changeQuery(req) })
  }
  Object.assign(answers(req), {
    dobDay: req.body.dobDay.trim(),
    dobMonth: req.body.dobMonth.trim(),
    dobYear: req.body.dobYear.trim(),
    dateOfBirth: isoDate
  })
  res.redirect(nextPage(req, '/contact'))
})

app.get('/contact', (req, res) => res.render('contact', { values: answers(req), action: changeQuery(req) }))
app.post('/contact', (req, res) => {
  const errors = validateContact(req.body)
  if (errors.length) {
    return res.status(400).render('contact', { errors, values: req.body, action: changeQuery(req) })
  }
  const a = answers(req)
  a.contactMethod = req.body.contactMethod
  a.email = req.body.contactMethod === 'email' ? req.body.email.trim() : undefined
  a.phone = req.body.contactMethod === 'phone' ? req.body.phone.trim() : undefined
  res.redirect('/check-answers')
})

app.get('/check-answers', (req, res) => {
  const a = answers(req)
  if (!a.fullName || !a.dateOfBirth || !a.contactMethod) return res.redirect('/')
  res.render('check-answers', { answers: a })
})
app.post('/check-answers', (req, res) => {
  const a = answers(req)
  if (!a.fullName || !a.dateOfBirth || !a.contactMethod) return res.redirect('/')
  req.session.reference = 'LC-' + crypto.randomBytes(4).toString('hex').toUpperCase()
  req.session.answers = {}
  res.redirect('/confirmation')
})

app.get('/confirmation', (req, res) => {
  if (!req.session.reference) return res.redirect('/')
  res.render('confirmation', { reference: req.session.reference })
})

app.get('/accessibility-statement', (req, res) => res.render('accessibility-statement'))

app.get('/health', (req, res) => res.json({ status: 'ok' }))

app.use((req, res) => res.status(404).render('not-found'))

app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500
  if (status >= 500) console.error(err)
  res.status(status).render('error')
})

if (require.main === module) {
  const port = process.env.PORT || 3000
  app.listen(port, () => console.log(`Library card demo running on http://localhost:${port}`))
}

module.exports = app   