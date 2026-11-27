import { expect, it } from 'vitest'

it('intercepts unit-test API traffic with MSW', async () => {
  const response = await fetch('https://unit.test/api/test/health')
  expect(response.ok).toBe(true)
  await expect(response.json()).resolves.toEqual({ status: 'ok' })
})
