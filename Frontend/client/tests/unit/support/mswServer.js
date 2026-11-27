import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

export const server = setupServer(
  http.get('*/api/test/health', () => HttpResponse.json({ status: 'ok' })),
)
