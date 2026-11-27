import AxeBuilder from '@axe-core/playwright'
import { test, expect } from './fixtures'

test.describe('public journeys', () => {
  test('job search filters and pagination retain their query state', async ({ page }) => {
  await page.goto('/jobs')
  await page.getByLabel('Keyword or job title').fill('engineer')
  await page.getByLabel('Location').fill('Hyderabad')
  await page.getByLabel('Employment type').selectOption('full-time')
  await expect(page).toHaveURL(/keyword=engineer/)
  await expect(page).toHaveURL(/location=Hyderabad/)
  await expect(page).toHaveURL(/type=full-time/)
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(page).not.toHaveURL(/keyword|location|type/)
  })

  test('public home and login pages have no serious axe violations', async ({ page }) => {
  for (const path of ['/', '/login']) {
    await page.goto(path)
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(results.violations, `${path} accessibility violations`).toEqual([])
  }
  })

  test('public layouts fit at 360, 768, 1280 and 1920 pixels', async ({ page }) => {
  for (const width of [360, 768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    const sizes = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }))
    expect(sizes.content, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(sizes.viewport)
  }
  })
})
