import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { AuthLayout } from '@components/layout/Layouts'
import { Button, ErrorState, FormField, Input, Select } from '@components/common'
import { OnlineOnlyNotice } from '@components/common/OfflineUI'
import { getPostLoginPath, useAuth } from '@/context/AuthContext'
import DashboardRoutePage from '@pages/dashboard/DashboardRoutePage'
import { getRoleConfig } from '@routes/roleConfig'
import { EMPLOYER_JOB_DRAFT_KEY } from '@/utils/employerJobDraft'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'

function useAuthSeo(title) {
  useEffect(() => {
    document.title = `${title} | Employment Platform`
  }, [title])
}

function AuthPage({ title, children, footer }) {
  useAuthSeo(title)
  return (
    <AuthLayout>
      <header className="mb-6">
        <h1 className="text-2xl font-bold">{title}</h1>
      </header>
      {children}
      {footer && <footer className="mt-6 border-t border-neutral-200 pt-4 text-sm dark:border-neutral-700">{footer}</footer>}
    </AuthLayout>
  )
}

function AuthIntegrationNotice({ message }) {
  const { t } = useTranslation()
  return (
    <div className="mt-4" role="alert">
      <ErrorState title={t('auth.integrationTitle')} description={message || t('auth.integrationUnavailable')} />
    </div>
  )
}

function PasswordInput({ id, label, register, error, strength }) {
  const { t } = useTranslation()
  const [visible, setVisible] = useState(false)
  const descriptionId = `${id}-strength`
  return (
    <FormField label={label} htmlFor={id} required error={error}>
      <div className="relative">
        <Input
          id={id}
          type={visible ? 'text' : 'password'}
          className="pr-12"
          autoComplete={id === 'login-password' ? 'current-password' : 'new-password'}
          error={Boolean(error)}
          aria-describedby={strength === undefined ? undefined : descriptionId}
          {...register}
        />
        <button
          type="button"
          className="absolute right-1 top-1 grid h-10 w-10 place-items-center rounded text-neutral-700 hover:bg-neutral-100 dark:text-neutral-100 dark:hover:bg-neutral-700"
          aria-label={visible ? t('auth.hidePassword') : t('auth.showPassword')}
          onClick={() => setVisible((shown) => !shown)}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {strength !== undefined && (
        <div id={descriptionId} className="mt-2" aria-live="polite">
          <div className="flex gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((step) => (
              <span key={step} className={`h-1.5 flex-1 rounded ${strength >= step ? 'bg-accent-700' : 'bg-neutral-200 dark:bg-neutral-600'}`} />
            ))}
          </div>
          <p className="mt-1 text-xs text-neutral-700 dark:text-neutral-200">{t(`auth.passwordStrength.${strength}`)}</p>
        </div>
      )}
    </FormField>
  )
}

function getPasswordStrength(password = '') {
  if (!password) return 0
  let score = 0
  if (password.length >= 8) score += 1
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1
  return score
}

export function LoginPage() {
  const { t } = useTranslation()
  const { login, user } = useAuth()
  const online = useOnlineStatus()
  const navigate = useNavigate()
  const location = useLocation()
  const [notice, setNotice] = useState('')
  const schema = useMemo(() => z.object({
    email: z.string().trim().email(t('auth.invalidEmail')),
    password: z.string().min(1, t('auth.passwordRequired')),
  }), [t])
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    mode: 'onSubmit',
  })

  if (user) return <Navigate to={getPostLoginPath(user.role, location.state?.from?.pathname)} replace />

  const onSubmit = async (values) => {
    setNotice('')
    if (!online) {
      setNotice(t('offline.operationRequiresInternet'))
      return
    }
    try {
      const result = await login(values)
      const role = result?.user?.role || user?.role
      if (role) navigate(getPostLoginPath(role, location.state?.from?.pathname), { replace: true })
    } catch (error) {
      setNotice(error.message)
    }
  }

  return (
    <AuthPage
      title={t('auth.loginTitle')}
      footer={<p>{t('auth.noAccount')} <Link to="/register" className="font-semibold text-primary-700 underline dark:text-primary-300">{t('auth.registerLink')}</Link></p>}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormField label={t('auth.email')} htmlFor="login-email" required error={errors.email?.message}>
          <Input id="login-email" type="email" autoComplete="email" error={Boolean(errors.email)} {...register('email')} />
        </FormField>
        <PasswordInput id="login-password" label={t('auth.password')} register={register('password')} error={errors.password?.message} />
        <div className="flex justify-end"><Link to="/forgot-password" className="min-h-11 inline-flex items-center font-medium text-primary-700 underline dark:text-primary-300">{t('auth.forgotPassword')}</Link></div>
        <OnlineOnlyNotice online={online} className="mb-3" />
        <Button type="submit" className="w-full" disabled={!online} loading={isSubmitting}>{t('auth.login')}</Button>
      </form>
      {notice && <AuthIntegrationNotice message={notice} />}
    </AuthPage>
  )
}

export function RegistrationPage() {
  const { t } = useTranslation()
  const { register: registerAccount } = useAuth()
  const online = useOnlineStatus()
  const [notice, setNotice] = useState('')
  const [password, setPassword] = useState('')
  const schema = useMemo(() => z.object({
    name: z.string().trim().min(1, t('auth.nameRequired')),
    email: z.string().trim().email(t('auth.invalidEmail')),
    role: z.enum(['job_seeker', 'employer', 'training_institute', 'skill_development_coordinator'], {
      error: t('auth.roleRequired'),
    }),
    password: z.string().min(8, t('auth.passwordMin')),
    confirmPassword: z.string().min(1, t('auth.confirmPasswordRequired')),
  }).refine((value) => value.password === value.confirmPassword, {
    path: ['confirmPassword'],
    message: t('auth.passwordMismatch'),
  }), [t])
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    mode: 'onSubmit',
  })

  const onSubmit = async (values) => {
    setNotice('')
    if (!online) {
      setNotice(t('offline.operationRequiresInternet'))
      return
    }
    try {
      await registerAccount(values)
    } catch (error) {
      setNotice(error.message)
    }
  }

  return (
    <AuthPage
      title={t('auth.registerTitle')}
      footer={<p>{t('auth.haveAccount')} <Link to="/login" className="font-semibold text-primary-700 underline dark:text-primary-300">{t('auth.login')}</Link></p>}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormField label={t('auth.name')} htmlFor="register-name" required error={errors.name?.message}>
          <Input id="register-name" autoComplete="name" error={Boolean(errors.name)} {...register('name')} />
        </FormField>
        <FormField label={t('auth.email')} htmlFor="register-email" required error={errors.email?.message}>
          <Input id="register-email" type="email" autoComplete="email" error={Boolean(errors.email)} {...register('email')} />
        </FormField>
        <FormField label={t('auth.role')} htmlFor="register-role" required error={errors.role?.message}>
          <Select
            id="register-role"
            error={Boolean(errors.role)}
            placeholder={t('auth.chooseRole')}
            options={[
              { value: 'job_seeker', label: t('auth.roles.job_seeker') },
              { value: 'employer', label: t('auth.roles.employer') },
              { value: 'training_institute', label: t('auth.roles.training_institute') },
              { value: 'skill_development_coordinator', label: t('auth.roles.skill_development_coordinator') },
            ]}
            {...register('role')}
          />
        </FormField>
        <PasswordInput
          id="register-password"
          label={t('auth.password')}
          register={{
            ...register('password', {
              onChange: (event) => setPassword(event.target.value),
            }),
          }}
          error={errors.password?.message}
          strength={getPasswordStrength(password)}
        />
        <PasswordInput id="register-confirm-password" label={t('auth.confirmPassword')} register={register('confirmPassword')} error={errors.confirmPassword?.message} />
        <OnlineOnlyNotice online={online} className="mb-3" />
        <Button type="submit" className="w-full" disabled={!online} loading={isSubmitting}>{t('auth.createAccount')}</Button>
      </form>
      {notice && <AuthIntegrationNotice message={notice} />}
    </AuthPage>
  )
}

export function ForgotPasswordPage() {
  const { t } = useTranslation()
  const { requestPasswordReset } = useAuth()
  const online = useOnlineStatus()
  const [notice, setNotice] = useState('')
  const schema = useMemo(() => z.object({
    email: z.string().trim().email(t('auth.invalidEmail')),
  }), [t])
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    mode: 'onSubmit',
  })
  const onSubmit = async ({ email }) => {
    setNotice('')
    if (!online) {
      setNotice(t('offline.operationRequiresInternet'))
      return
    }
    try {
      await requestPasswordReset(email)
    } catch (error) {
      setNotice(error.message)
    }
  }

  return (
    <AuthPage title={t('auth.forgotTitle')} footer={<Link to="/login" className="font-semibold text-primary-700 underline dark:text-primary-300">{t('auth.backToLogin')}</Link>}>
      <p className="mb-5 text-sm text-neutral-700 dark:text-neutral-200">{t('auth.forgotDescription')}</p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormField label={t('auth.email')} htmlFor="forgot-email" required error={errors.email?.message}>
          <Input id="forgot-email" type="email" autoComplete="email" error={Boolean(errors.email)} {...register('email')} />
        </FormField>
        <OnlineOnlyNotice online={online} className="mb-3" />
        <Button type="submit" className="w-full" disabled={!online} loading={isSubmitting}>{t('auth.sendResetLink')}</Button>
      </form>
      {notice && <AuthIntegrationNotice message={notice} />}
    </AuthPage>
  )
}

export function ResetPasswordPage() {
  const { t } = useTranslation()
  const { token: routeToken } = useParams()
  const [token] = useState(routeToken)
  const { resetPassword } = useAuth()
  const online = useOnlineStatus()
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (routeToken) window.history.replaceState(window.history.state, '', '/reset-password')
  }, [routeToken])
  const [password, setPassword] = useState('')
  const schema = useMemo(() => z.object({
    password: z.string().min(8, t('auth.passwordMin')),
    confirmPassword: z.string().min(1, t('auth.confirmPasswordRequired')),
  }).refine((value) => value.password === value.confirmPassword, {
    path: ['confirmPassword'],
    message: t('auth.passwordMismatch'),
  }), [t])
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    mode: 'onSubmit',
  })
  const onSubmit = async (values) => {
    setNotice('')
    if (!online) {
      setNotice(t('offline.operationRequiresInternet'))
      return
    }
    if (!token) {
      setNotice(t('auth.resetTokenMissing'))
      return
    }
    try {
      await resetPassword({ ...values, token })
    } catch (error) {
      setNotice(error.message)
    }
  }

  return (
    <AuthPage title={t('auth.resetTitle')} footer={<Link to="/login" className="font-semibold text-primary-700 underline dark:text-primary-300">{t('auth.backToLogin')}</Link>}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <PasswordInput
          id="reset-password"
          label={t('auth.password')}
          register={{ ...register('password', { onChange: (event) => setPassword(event.target.value) }) }}
          error={errors.password?.message}
          strength={getPasswordStrength(password)}
        />
        <PasswordInput id="reset-confirm-password" label={t('auth.confirmPassword')} register={register('confirmPassword')} error={errors.confirmPassword?.message} />
        <OnlineOnlyNotice online={online} className="mb-3" />
        <Button type="submit" className="w-full" disabled={!online} loading={isSubmitting}>{t('auth.resetPassword')}</Button>
      </form>
      {notice && <AuthIntegrationNotice message={notice} />}
    </AuthPage>
  )
}

export function EmailVerificationPage() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const { verifyEmail } = useAuth()
  const online = useOnlineStatus()
  const [notice, setNotice] = useState('')
  const [token] = useState(() => searchParams.get('token'))
  useEffect(() => {
    if (!token) return
    const url = new URL(window.location.href)
    url.searchParams.delete('token')
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
  }, [token])

  const onVerify = async () => {
    setNotice('')
    if (!online) {
      setNotice(t('offline.operationRequiresInternet'))
      return
    }
    if (!token) {
      setNotice(t('auth.verificationTokenMissing'))
      return
    }
    try {
      await verifyEmail(token)
    } catch (error) {
      setNotice(error.message)
    }
  }

  return (
    <AuthPage title={t('auth.verifyTitle')} footer={<Link to="/login" className="font-semibold text-primary-700 underline dark:text-primary-300">{t('auth.backToLogin')}</Link>}>
      <p className="mb-5 text-sm text-neutral-700 dark:text-neutral-200">{t('auth.verifyDescription')}</p>
      <OnlineOnlyNotice online={online} className="mb-3" />
      <Button className="w-full" disabled={!online} onClick={onVerify}>{t('auth.verifyEmail')}</Button>
      {notice && <AuthIntegrationNotice message={notice} />}
    </AuthPage>
  )
}

export function LogoutPage() {
  const { t } = useTranslation()
  const { logout, notice } = useAuth()
  const [complete, setComplete] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [offlineCleanupError, setOfflineCleanupError] = useState('')
  const [draftCleanupError, setDraftCleanupError] = useState('')
  const handleLogout = async () => {
    setIsLoggingOut(true)
    setOfflineCleanupError('')
    try {
      window.sessionStorage.removeItem(EMPLOYER_JOB_DRAFT_KEY)
      setDraftCleanupError('')
    } catch {
      setDraftCleanupError(t('employer.draftCleanupError'))
    }
    try {
      await logout()
    } catch {
      setOfflineCleanupError(t('offline.clearDataFailed'))
    } finally {
      setComplete(true)
      setIsLoggingOut(false)
    }
  }

  return (
    <AuthPage title={t('auth.logoutTitle')}>
      <p className="mb-5 text-sm text-neutral-700 dark:text-neutral-200">{t('auth.logoutDescription')}</p>
      <Button className="w-full" loading={isLoggingOut} onClick={handleLogout}>{t('auth.logout')}</Button>
      {complete && <AuthIntegrationNotice message={notice} />}
      {offlineCleanupError && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{offlineCleanupError}</p>}
      {draftCleanupError && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{draftCleanupError}</p>}
      <Link to="/login" className="mt-4 inline-flex min-h-11 items-center font-semibold text-primary-700 underline dark:text-primary-300">{t('auth.backToLogin')}</Link>
    </AuthPage>
  )
}

export function UnauthorizedPage() {
  const { t } = useTranslation()
  return (
    <AuthPage title={t('auth.unauthorizedTitle')}>
      <p className="mb-5 text-sm text-neutral-700 dark:text-neutral-200">{t('auth.unauthorizedDescription')}</p>
      <Link to="/login" className="inline-flex min-h-11 items-center font-semibold text-primary-700 underline dark:text-primary-300">{t('auth.login')}</Link>
    </AuthPage>
  )
}

export function ForbiddenPage() {
  const { t } = useTranslation()
  return (
    <AuthPage title={t('auth.forbiddenTitle')}>
      <p className="mb-5 text-sm text-neutral-700 dark:text-neutral-200">{t('auth.forbiddenDescription')}</p>
      <Link to="/" className="inline-flex min-h-11 items-center font-semibold text-primary-700 underline dark:text-primary-300">{t('auth.returnHome')}</Link>
    </AuthPage>
  )
}

export function RoleDashboardPlaceholder({ role, item }) {
  const config = getRoleConfig(role)
  const dashboardItem = item || config?.navigation.find((entry) => entry.kind === 'overview')
  if (!dashboardItem) return null
  return <DashboardRoutePage role={role} item={dashboardItem} />
}
