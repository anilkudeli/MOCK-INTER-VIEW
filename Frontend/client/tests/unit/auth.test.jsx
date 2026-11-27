import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { AppProviders } from './support/renderApp'
import { LoginPage, RegistrationPage, ForgotPasswordPage, ResetPasswordPage } from '@/pages/auth/AuthPages'
import { ProtectedRoute } from '@/routes/ProtectedRoute'
import i18n from '@/translations/i18n'
import authEn from '@/translations/locales/en/auth.json'
import authTe from '@/translations/locales/te/auth.json'
import authHi from '@/translations/locales/hi/auth.json'

const authMessages = { en: authEn.auth, te: authTe.auth, hi: authHi.auth }

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

describe.each([
  ['English', 'en'],
  ['Telugu', 'te'],
  ['Hindi', 'hi'],
])('auth validation in %s', (_name, language) => {
  it('shows the translated invalid email message on login', async () => {
    await i18n.changeLanguage(language)
    const user = userEvent.setup()
    render(<AppProviders><LoginPage /></AppProviders>)

    await user.type(screen.getByLabelText(new RegExp(authMessages[language].email)), 'not-an-email')
    await user.click(screen.getByRole('button', { name: authMessages[language].login }))

    expect(await screen.findByText(authMessages[language].invalidEmail)).toBeVisible()
  })
})

it('shows required and password mismatch messages for registration', async () => {
  const user = userEvent.setup()
  render(<AppProviders><RegistrationPage /></AppProviders>)
  const messages = authMessages.en
  await user.click(screen.getByRole('button', { name: messages.createAccount }))
  expect(await screen.findByText(messages.nameRequired)).toBeVisible()

  await user.type(screen.getByLabelText(new RegExp(messages.name)), 'Test User')
  await user.type(screen.getByLabelText(new RegExp(messages.email)), 'test@example.test')
  await user.selectOptions(screen.getByLabelText(new RegExp(messages.role)), 'job_seeker')
  await user.type(screen.getByLabelText(new RegExp(messages.password)), 'Password123!')
  await user.type(screen.getByLabelText(new RegExp(messages.confirmPassword)), 'Password123?')
  await user.click(screen.getByRole('button', { name: messages.createAccount }))

  expect(await screen.findByText(messages.passwordMismatch)).toBeVisible()
})

it('validates forgot and reset password forms before calling auth actions', async () => {
  const user = userEvent.setup()
  const forgot = render(<AppProviders><ForgotPasswordPage /></AppProviders>)
  await user.click(screen.getByRole('button', { name: authMessages.en.sendResetLink }))
  expect(await screen.findByText(authMessages.en.invalidEmail)).toBeVisible()
  forgot.unmount()

  render(<AppProviders><ResetPasswordPage /></AppProviders>)
  await user.click(screen.getByRole('button', { name: authMessages.en.resetPassword }))
  expect(await screen.findByText(authMessages.en.passwordMin)).toBeVisible()
})

it('redirects an unauthenticated visitor from a protected route to login', async () => {
  render(
    <AppProviders initialEntries={['/candidate/dashboard']}>
      <Routes>
        <Route path="/candidate/dashboard" element={<ProtectedRoute><h1>Private dashboard</h1></ProtectedRoute>} />
        <Route path="/login" element={<LoginPage />} />
      </Routes>
    </AppProviders>,
  )

  await waitFor(() => expect(screen.getByRole('heading', { name: authMessages.en.loginTitle })).toBeVisible())
  expect(screen.queryByText('Private dashboard')).not.toBeInTheDocument()
})
