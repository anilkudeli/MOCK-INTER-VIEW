import { lazy, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { DashboardLayout } from '@components/layout/Layouts'
import { ErrorState } from '@components/common'
import { getRoleConfig } from '@routes/roleConfig'

const JobSeekerModules = lazy(() => import('@pages/dashboard/JobSeekerModules'))
const EmployerModules = lazy(() => import('@pages/dashboard/EmployerModules'))
const AdminModules = lazy(() => import('@pages/dashboard/AdminModules'))
const TrainingModules = lazy(() => import('@pages/dashboard/TrainingModules'))

export default function DashboardRoutePage({ role, item }) {
  const { t } = useTranslation()
  const config = getRoleConfig(role)
  const title = t(item.labelKey)

  useEffect(() => {
    document.title = `${title} | ${t(config.labelKey)} | Employment Platform`
  }, [config.labelKey, t, title])

  return (
    <DashboardLayout role={role} currentItem={item}>
      <div className="px-4 pb-8 pt-5">
        <header className="mb-6">
          <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
          {item.kind === 'overview' && <p className="mt-2 text-neutral-700 dark:text-neutral-200">{t('dashboard.overviewIntro')}</p>}
        </header>
        {role === 'admin' || role === 'super_admin' ? (
          <AdminModules role={role} moduleId={item.kind === 'overview' ? 'overview' : item.id} />
        ) : role === 'training_institute' || role === 'skill_development_coordinator' ? (
          <TrainingModules viewerRole={role} moduleId={item.kind === 'overview' ? 'overview' : item.id} />
        ) : item.kind === 'overview' ? (
          <ErrorState
            title={t('dashboard.metricsUnavailableTitle')}
            description={t(config.overviewDependencyKey)}
          />
        ) : role === 'job_seeker' ? (
          <JobSeekerModules moduleId={item.id} />
        ) : role === 'employer' ? (
          <EmployerModules moduleId={item.id} />
        ) : (
          <section aria-label={title} className="rounded-lg border border-dashed border-neutral-300 p-5 dark:border-neutral-600">
            <p className="text-neutral-700 dark:text-neutral-200">{t('dashboard.modulePlaceholder')}</p>
          </section>
        )}
      </div>
    </DashboardLayout>
  )
}
