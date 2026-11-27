import { test as base } from '@playwright/test'

export const hasTestBackend = process.env.E2E_BACKEND_ENV === 'test' && Boolean(process.env.E2E_BACKEND_URL)
export const backendSkipReason = 'Set E2E_BACKEND_ENV=test and E2E_BACKEND_URL to run against the real test backend.'
export const hasAppWorkflows = hasTestBackend && process.env.E2E_APP_WORKFLOWS === 'true'
export const appWorkflowSkipReason = 'Set E2E_APP_WORKFLOWS=true after provisioning backend workflow fixtures in the isolated test environment.'
export const test = base
export const expect = base.expect

export function credentialsFor(role) {
  const prefix = `E2E_${role.toUpperCase()}_`
  return {
    email: process.env[`${prefix}EMAIL`],
    password: process.env[`${prefix}PASSWORD`],
  }
}
