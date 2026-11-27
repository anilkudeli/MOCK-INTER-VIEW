import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { canAccessRoleRoute } from '@routes/roleConfig'

export function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth()
  const location = useLocation()
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  return children
}

export function RoleRoute({ allowedRoles, children }) {
  const { user, isAuthenticated } = useAuth()
  const location = useLocation()
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  if (!user || !allowedRoles.includes(user.role) || !canAccessRoleRoute(user.role, location.pathname)) {
    return <Navigate to="/403" replace />
  }
  return children
}
