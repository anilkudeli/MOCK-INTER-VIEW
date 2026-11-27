import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AuthProvider } from '@/context/AuthContext'
import { ProtectedRoute, RoleRoute } from '@routes/ProtectedRoute'
import roleConfig from '@routes/roleConfig'
import { GlobalOfflineBanner } from '@components/common/OfflineUI'
import { OfflineQueueSyncProvider } from '@/offline/QueueSync'

const DesignSystem = lazy(() => import('@pages/design-system/DesignSystem'))
const HomePage = lazy(() => import('@pages/public/PublicPages').then((module) => ({ default: module.HomePage })))
const AboutPage = lazy(() => import('@pages/public/PublicPages').then((module) => ({ default: module.AboutPage })))
const ContactPage = lazy(() => import('@pages/public/PublicPages').then((module) => ({ default: module.ContactPage })))
const BrowseJobsPage = lazy(() => import('@pages/public/PublicPages').then((module) => ({ default: module.BrowseJobsPage })))
const JobDetailsPage = lazy(() => import('@pages/public/PublicPages').then((module) => ({ default: module.JobDetailsPage })))
const CompaniesPage = lazy(() => import('@pages/public/PublicPages').then((module) => ({ default: module.CompaniesPage })))
const TrainingProgramsPage = lazy(() => import('@pages/public/PublicPages').then((module) => ({ default: module.TrainingProgramsPage })))
const TrainingCourseDetailsPage = lazy(() => import('@pages/dashboard/TrainingModules').then((module) => ({ default: module.TrainingCourseDetailsPage })))
const TrainingAssessmentRoute = lazy(() => import('@pages/dashboard/TrainingModules').then((module) => ({ default: module.TrainingAssessmentRoute })))
const SkillsDevelopmentPage = lazy(() => import('@pages/public/PublicPages').then((module) => ({ default: module.SkillsDevelopmentPage })))
const CareerGuidancePage = lazy(() => import('@pages/public/PublicPages').then((module) => ({ default: module.CareerGuidancePage })))
const PrivacyPolicyPage = lazy(() => import('@pages/public/PublicPages').then((module) => ({ default: module.PrivacyPolicyPage })))
const TermsPage = lazy(() => import('@pages/public/PublicPages').then((module) => ({ default: module.TermsPage })))
const NotFoundPage = lazy(() => import('@pages/public/PublicPages').then((module) => ({ default: module.NotFoundPage })))
const LoginPage = lazy(() => import('@pages/auth/AuthPages').then((module) => ({ default: module.LoginPage })))
const RegistrationPage = lazy(() => import('@pages/auth/AuthPages').then((module) => ({ default: module.RegistrationPage })))
const ForgotPasswordPage = lazy(() => import('@pages/auth/AuthPages').then((module) => ({ default: module.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('@pages/auth/AuthPages').then((module) => ({ default: module.ResetPasswordPage })))
const EmailVerificationPage = lazy(() => import('@pages/auth/AuthPages').then((module) => ({ default: module.EmailVerificationPage })))
const LogoutPage = lazy(() => import('@pages/auth/AuthPages').then((module) => ({ default: module.LogoutPage })))
const UnauthorizedPage = lazy(() => import('@pages/auth/AuthPages').then((module) => ({ default: module.UnauthorizedPage })))
const ForbiddenPage = lazy(() => import('@pages/auth/AuthPages').then((module) => ({ default: module.ForbiddenPage })))
const DashboardRoutePage = lazy(() => import('@pages/dashboard/DashboardRoutePage'))
const OfflineSyncPage = lazy(() => import('@pages/offline/OfflineSyncPage'))

function RouteLoading() {
  const { t } = useTranslation()
  return (
    <div className="mx-auto grid min-h-[50vh] max-w-3xl content-center gap-4 p-6" role="status" aria-label={t('public.loading')}>
      <div className="h-8 w-2/3 animate-pulse rounded bg-neutral-200 dark:bg-neutral-700" />
      <div className="h-4 w-full animate-pulse rounded bg-neutral-200 dark:bg-neutral-700" />
      <div className="h-4 w-5/6 animate-pulse rounded bg-neutral-200 dark:bg-neutral-700" />
      <span className="sr-only">{t('public.loading')}</span>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <OfflineQueueSyncProvider>
          <GlobalOfflineBanner />
          <Suspense fallback={<RouteLoading />}>
            <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/jobs" element={<BrowseJobsPage />} />
            <Route path="/jobs/:jobId" element={<JobDetailsPage />} />
            <Route path="/companies" element={<CompaniesPage />} />
            <Route path="/training/courses/:courseId" element={<TrainingCourseDetailsPage />} />
            <Route path="/training" element={<TrainingProgramsPage />} />
            <Route path="/skills-development" element={<SkillsDevelopmentPage />} />
            <Route path="/career-guidance" element={<CareerGuidancePage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegistrationPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
            <Route path="/verify-email" element={<EmailVerificationPage />} />
            <Route path="/logout" element={<LogoutPage />} />
            <Route path="/401" element={<UnauthorizedPage />} />
            <Route path="/403" element={<ForbiddenPage />} />
            <Route
              path="/offline/sync"
              element={(
                <ProtectedRoute>
                  <OfflineSyncPage />
                </ProtectedRoute>
              )}
            />
            <Route
              path="/candidate/assessments/:assessmentId"
              element={
                <ProtectedRoute>
                  <RoleRoute allowedRoles={['job_seeker']}>
                    <TrainingAssessmentRoute />
                  </RoleRoute>
                </ProtectedRoute>
              }
            />
            {Object.entries(roleConfig).flatMap(([role, config]) =>
              config.navigation.map((item) => (
                <Route
                  key={`${role}-${item.id}`}
                  path={item.path}
                  element={
                    <ProtectedRoute>
                      <RoleRoute allowedRoles={[role]}>
                        <DashboardRoutePage role={role} item={item} />
                      </RoleRoute>
                    </ProtectedRoute>
                  }
                />
              )),
            )}
            <Route path="/design-system" element={<DesignSystem />} />
            <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </OfflineQueueSyncProvider>
      </BrowserRouter>
    </AuthProvider>
  )
}
