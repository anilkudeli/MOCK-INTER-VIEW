import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { roleDashboardPaths } from '@/routes/roleConfig'
import { activateOfflineUser, clearOfflineData } from '@/offline/database'

const AuthContext = createContext(null)

export { roleDashboardPaths }

export function getPostLoginPath(role, returnTo) {
  if (typeof returnTo === 'string' && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
    return returnTo
  }
  return roleDashboardPaths[role] || '/403'
}

export function AuthProvider({ children }) {
  const { t } = useTranslation()
  const [user, setUser] = useState(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!user?.id) return
    activateOfflineUser(user.id).catch(() => {
      setNotice(t('offline.storageUnavailable'))
    })
  }, [t, user?.id])

  const requireBackend = useCallback(async () => {
    setNotice(t('auth.integrationUnavailable'))
    throw new Error(t('auth.integrationUnavailable'))
  }, [t])

  const login = useCallback((credentials) => requireBackend(credentials), [requireBackend])
  const register = useCallback((details) => requireBackend(details), [requireBackend])
  const requestPasswordReset = useCallback((email) => requireBackend(email), [requireBackend])
  const resetPassword = useCallback((details) => requireBackend(details), [requireBackend])
  const verifyEmail = useCallback((token) => requireBackend(token), [requireBackend])
  const logout = useCallback(async () => {
    setUser(null)
    try {
      await clearOfflineData()
    } catch (error) {
      setNotice(t('offline.clearDataFailed'))
      throw error
    }
    setNotice(t('auth.logoutUnavailable'))
  }, [t])

  const value = useMemo(() => ({
    user,
    isAuthenticated: Boolean(user),
    notice,
    clearNotice: () => setNotice(''),
    login,
    register,
    requestPasswordReset,
    resetPassword,
    verifyEmail,
    logout,
  }), [user, notice, login, register, requestPasswordReset, resetPassword, verifyEmail, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
