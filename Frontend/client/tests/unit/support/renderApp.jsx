import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '@/context/AuthContext'

export function AppProviders({ children, initialEntries = ['/'] }) {
  return (
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>{children}</AuthProvider>
    </MemoryRouter>
  )
}
