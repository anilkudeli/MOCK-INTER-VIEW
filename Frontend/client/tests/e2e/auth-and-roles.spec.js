import { test, expect, hasTestBackend, backendSkipReason, credentialsFor } from './fixtures'

test.describe('authenticated journeys', () => {
  test.skip(!hasTestBackend, backendSkipReason)

  test('protected route redirect and auth form validation', async ({ page }) => {
    await page.goto('/candidate/dashboard')
    await expect(page).toHaveURL(/login/)
    await page.getByLabel('Email address').fill('not-an-email')
    await page.getByLabel('Password', { exact: true }).fill('x')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByText('Enter a valid email address.')).toBeVisible()

    await page.goto('/register')
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByText('Enter your name.')).toBeVisible()

    await page.goto('/forgot-password')
    await page.getByLabel('Email address').fill('not-an-email')
    await page.getByRole('button', { name: 'Send password reset link' }).click()
    await expect(page.getByText('Enter a valid email address.')).toBeVisible()

    await page.goto('/reset-password')
    await page.getByRole('button', { name: 'Reset password' }).click()
    await expect(page.getByText('Use at least 8 characters.')).toBeVisible()
  })

  test('login and role navigation work for seeded accounts in all six roles', async ({ page }) => {
    const routeByRole = {
      job_seeker: '/candidate/dashboard',
      employer: '/employer/dashboard',
      admin: '/admin',
      super_admin: '/admin/super',
      training_institute: '/training/dashboard',
      skill_development_coordinator: '/skills/dashboard',
    }

    for (const [role, path] of Object.entries(routeByRole)) {
      const { email, password } = credentialsFor(role)
      test.skip(!email || !password, `Set E2E_${role.toUpperCase()}_EMAIL and PASSWORD for the six-role login check.`)
      await page.goto(path)
      await expect(page).toHaveURL(/login/)
      await page.getByLabel('Email address').fill(email)
      await page.getByLabel('Password', { exact: true }).fill(password)
      await page.getByRole('button', { name: 'Sign in' }).click()
      await expect(page).toHaveURL(new RegExp(`${path.replaceAll('/', '\\/')}($|\\?)`))
      await expect(page.getByRole('navigation').first()).toBeVisible()
      await page.goto('/logout')
    }
  })

  test('application flow prompts visitors to sign in', async ({ page }) => {
    await page.goto('/jobs/test-job')
    await page.getByRole('button', { name: 'Apply for this job' }).click()
    await expect(page.getByRole('alert')).toContainText('Sign in is required to apply.')
  })
})
