import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { beforeEach, expect, it } from 'vitest'
import { AppProviders } from './support/renderApp'
import { BrowseJobsPage, JobDetailsPage } from '@/pages/public/PublicPages'
import i18n from '@/translations/i18n'
import commonEn from '@/translations/locales/en/common.json'

const labels = commonEn.public

beforeEach(async () => i18n.changeLanguage('en'))

it('updates job search and filter query parameters and clears them', async () => {
  const user = userEvent.setup()
  render(<AppProviders initialEntries={['/jobs']}><BrowseJobsPage /></AppProviders>)
  const keyword = screen.getByLabelText(labels.keyword)
  const location = screen.getByLabelText(labels.location)
  await user.type(keyword, 'engineer')
  await user.type(location, 'Hyderabad')
  await user.selectOptions(screen.getByLabelText(labels.type), 'full-time')
  expect(keyword).toHaveValue('engineer')
  expect(location).toHaveValue('Hyderabad')
  expect(screen.getByLabelText(labels.type)).toHaveValue('full-time')

  const filterPanel = screen.getByRole('complementary', { name: labels.filters })
  await user.click(within(filterPanel).getByRole('button', { name: labels.clearFilters }))
  expect(keyword).toHaveValue('')
  expect(location).toHaveValue('')
  expect(screen.getByLabelText(labels.type)).toHaveValue('')
})

it('shows the sign-in prompt when a visitor chooses apply on a job detail page', async () => {
  const user = userEvent.setup()
  render(<AppProviders initialEntries={['/jobs/job-123']}><Routes><Route path="/jobs/:jobId" element={<JobDetailsPage />} /></Routes></AppProviders>)
  await user.click(screen.getByRole('button', { name: labels.apply }))
  expect(screen.getByText(labels.signInRequired)).toBeVisible()
})
