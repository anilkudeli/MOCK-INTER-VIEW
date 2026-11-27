import { lazy, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { AlertCircle, MapPin, Search, Share2 } from 'lucide-react'
import { PublicLayout } from '@components/layout/Layouts'
import {
  Button, ErrorState, FormField, Input, Pagination, Select, Textarea,
} from '@components/common'
import { OnlineOnlyNotice } from '@components/common/OfflineUI'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { OfflineLastUpdated } from '@components/common/OfflineUI'
import { useAuth } from '@/context/AuthContext'
import { getSavedOfflineJobRecord } from '@/offline/repositories'
import { GUEST_USER_ID } from '@/offline/database'

const TrainingCatalog = lazy(() => import('@pages/dashboard/TrainingModules').then((module) => ({ default: module.TrainingCatalog })))

function usePageSeo(title, description) {
  useEffect(() => {
    document.title = `${title} | Employment Platform`
    let meta = document.querySelector('meta[name="description"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'description'
      document.head.append(meta)
    }
    meta.content = description
  }, [title, description])
}

function Page({ title, description, children }) {
  usePageSeo(title, description)
  return (
    <PublicLayout>
      <header className="mb-8 max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        {description && <p className="mt-3 text-base text-neutral-700 dark:text-neutral-200">{description}</p>}
      </header>
      {children}
    </PublicLayout>
  )
}

function BackendUnavailable({ title, detail }) {
  return (
    <ErrorState
      title={title}
      description={detail}
    />
  )
}

function SeoPage({ titleKey, bodyKey, descriptionKey, children }) {
  const { t } = useTranslation()
  const title = t(`public.${titleKey}`)
  const description = t(`public.${descriptionKey || bodyKey}`)
  return (
    <Page title={title} description={description}>
      {children || <p className="max-w-3xl leading-7 text-neutral-800 dark:text-neutral-100">{t(`public.${bodyKey}`)}</p>}
    </Page>
  )
}

export function HomePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [keyword, setKeyword] = useState('')
  const [location, setLocation] = useState('')
  const title = t('public.homeTitle')
  usePageSeo(title, t('public.homeIntro'))

  const submitSearch = (event) => {
    event.preventDefault()
    const next = new URLSearchParams()
    if (keyword.trim()) next.set('keyword', keyword.trim())
    if (location.trim()) next.set('location', location.trim())
    navigate({ pathname: '/jobs', search: next.toString() })
  }

  return (
    <PublicLayout>
      <section className="mb-12 rounded-xl bg-primary-900 px-5 py-10 text-white sm:px-8 sm:py-14">
        <div className="mx-auto max-w-4xl">
          <h1 className="text-3xl font-bold leading-tight sm:text-5xl">{title}</h1>
          <p className="mt-4 max-w-2xl text-lg text-blue-50">{t('public.homeIntro')}</p>
          <form onSubmit={submitSearch} role="search" className="mt-8 grid gap-3 rounded-lg bg-white p-3 text-neutral-900 md:grid-cols-[1fr_1fr_auto]">
            <label className="flex min-h-12 items-center gap-2 rounded-md border border-neutral-300 px-3">
              <Search size={18} aria-hidden="true" className="shrink-0 text-neutral-600" />
              <span className="sr-only">{t('public.keyword')}</span>
              <input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder={t('public.keyword')} className="min-w-0 flex-1 outline-none" />
            </label>
            <label className="flex min-h-12 items-center gap-2 rounded-md border border-neutral-300 px-3">
              <MapPin size={18} aria-hidden="true" className="shrink-0 text-neutral-600" />
              <span className="sr-only">{t('public.location')}</span>
              <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder={t('public.location')} className="min-w-0 flex-1 outline-none" />
            </label>
            <Button type="submit" className="min-h-12">{t('public.search')}</Button>
          </form>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link to="/jobs" className="inline-flex min-h-11 items-center rounded-md bg-white px-4 font-semibold text-primary-900 hover:bg-blue-50">{t('public.jobSeeker')}</Link>
            <Link to="/contact" className="inline-flex min-h-11 items-center rounded-md border border-white px-4 font-semibold text-white hover:bg-white/10">{t('public.employer')}</Link>
          </div>
        </div>
      </section>

      <div className="space-y-12">
        <section aria-labelledby="home-statistics">
          <h2 id="home-statistics" className="mb-4 text-xl font-semibold">{t('public.stats')}</h2>
          <BackendUnavailable title={t('public.apiUnavailableTitle')} detail={t('public.apiUnavailableText')} />
        </section>
        <section aria-labelledby="home-jobs">
          <h2 id="home-jobs" className="mb-4 text-xl font-semibold">{t('public.featuredJobs')}</h2>
          <BackendUnavailable title={t('public.apiUnavailableTitle')} detail={t('public.apiUnavailableText')} />
          <Link to="/jobs" className="mt-3 inline-flex min-h-11 items-center font-semibold text-primary-700 underline dark:text-primary-300">{t('public.browseCta')}</Link>
        </section>
        <section aria-labelledby="home-companies">
          <h2 id="home-companies" className="mb-4 text-xl font-semibold">{t('public.topCompanies')}</h2>
          <BackendUnavailable title={t('public.apiUnavailableTitle')} detail={t('public.apiUnavailableText')} />
        </section>
        <section aria-labelledby="home-training">
          <h2 id="home-training" className="mb-4 text-xl font-semibold">{t('public.trainingHighlights')}</h2>
          <BackendUnavailable title={t('public.apiUnavailableTitle')} detail={t('public.apiUnavailableText')} />
        </section>
        <section aria-labelledby="how-it-works">
          <h2 id="how-it-works" className="mb-4 text-xl font-semibold">{t('public.howItWorks')}</h2>
          <ol className="grid gap-4 sm:grid-cols-3">
            {[t('public.stepOne'), t('public.stepTwo'), t('public.stepThree')].map((step, index) => (
              <li key={step} className="flex items-start gap-3 border-l-4 border-accent-600 pl-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-100 font-bold text-accent-800">{index + 1}</span>
                <span className="pt-1 font-medium">{step}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </PublicLayout>
  )
}

export function AboutPage() {
  const { t } = useTranslation()
  return (
    <SeoPage titleKey="aboutTitle" bodyKey="aboutText" descriptionKey="aboutText">
      <section className="max-w-3xl border-l-4 border-accent-600 pl-5">
        <h2 className="text-xl font-semibold">{t('public.aboutMission')}</h2>
        <p className="mt-2 leading-7 text-neutral-800 dark:text-neutral-100">{t('public.aboutMissionText')}</p>
      </section>
    </SeoPage>
  )
}

export function ContactPage() {
  const { t } = useTranslation()
  const [submissionAttempted, setSubmissionAttempted] = useState(false)
  const schema = useMemo(() => z.object({
    name: z.string().trim().min(1, t('public.required')),
    email: z.string().trim().email(t('public.invalidEmail')),
    subject: z.string().trim().min(1, t('public.required')),
    message: z.string().trim().min(10, t('public.messageMin')),
  }), [t])
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    mode: 'onSubmit',
  })

  const onSubmit = () => setSubmissionAttempted(true)
  const fields = [
    { name: 'name', label: t('public.name'), type: 'text', autoComplete: 'name' },
    { name: 'email', label: t('public.email'), type: 'email', autoComplete: 'email' },
    { name: 'subject', label: t('public.subject'), type: 'text' },
  ]

  return (
    <Page title={t('public.contactTitle')} description={t('public.contactIntro')}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="max-w-2xl space-y-5">
        {fields.map((field) => (
          <FormField key={field.name} label={field.label} htmlFor={`contact-${field.name}`} required error={errors[field.name]?.message}>
            <Input
              id={`contact-${field.name}`}
              type={field.type}
              autoComplete={field.autoComplete}
              error={Boolean(errors[field.name])}
              aria-describedby={errors[field.name] ? `contact-${field.name}-error` : undefined}
              {...register(field.name)}
            />
          </FormField>
        ))}
        <FormField label={t('public.message')} htmlFor="contact-message" required error={errors.message?.message}>
          <Textarea
            id="contact-message"
            rows={6}
            error={Boolean(errors.message)}
            aria-describedby={errors.message ? 'contact-message-error' : undefined}
            {...register('message')}
          />
        </FormField>
        <Button type="submit" loading={isSubmitting}>{t('public.send')}</Button>
        {submissionAttempted && (
          <div role="alert" className="flex gap-2 rounded-md border border-amber-700 bg-amber-50 p-4 text-amber-950">
            <AlertCircle size={20} className="mt-0.5 shrink-0" />
            <p>{t('public.contactUnavailable')}</p>
          </div>
        )}
      </form>
    </Page>
  )
}

function setQueryValue(params, key, value) {
  const next = new URLSearchParams(params)
  if (value) next.set(key, value)
  else next.delete(key)
  next.delete('page')
  return next
}

export function BrowseJobsPage() {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const currentPage = Math.max(1, Number(searchParams.get('page')) || 1)
  const title = t('public.browseTitle')
  usePageSeo(title, t('public.apiUnavailableText'))

  const update = (key, value) => setSearchParams(setQueryValue(searchParams, key, value))
  const clearFilters = () => setSearchParams(new URLSearchParams())
  const keyword = searchParams.get('keyword') || ''

  return (
    <PublicLayout>
      <header className="mb-8">
        <h1 className="text-3xl font-bold">{title}</h1>
      </header>
      <form role="search" onSubmit={(event) => { event.preventDefault(); setSearchParams(new URLSearchParams(searchParams)) }} className="mb-6 grid gap-3 rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-700 dark:bg-neutral-800 md:grid-cols-[1fr_1fr_auto]">
        <FormField label={t('public.keyword')} htmlFor="job-keyword">
          <Input id="job-keyword" value={keyword} onChange={(event) => update('keyword', event.target.value)} />
        </FormField>
        <FormField label={t('public.location')} htmlFor="job-location">
          <Input id="job-location" value={searchParams.get('location') || ''} onChange={(event) => update('location', event.target.value)} />
        </FormField>
        <div className="flex items-end"><Button type="submit"><Search size={18} />{t('public.search')}</Button></div>
      </form>
      <div className="grid items-start gap-6 lg:grid-cols-[280px_1fr]">
        <aside aria-label={t('public.filters')} className="rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-700 dark:bg-neutral-800">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="font-semibold">{t('public.filters')}</h2>
            <button type="button" onClick={clearFilters} className="min-h-11 text-sm font-semibold text-primary-700 underline dark:text-primary-300">{t('public.clearFilters')}</button>
          </div>
          <div className="space-y-4">
            <FormField label={t('public.category')} htmlFor="job-category">
              <Input id="job-category" value={searchParams.get('category') || ''} onChange={(event) => update('category', event.target.value)} />
            </FormField>
            <FormField label={t('public.type')} htmlFor="job-type">
              <Select id="job-type" value={searchParams.get('type') || ''} onChange={(event) => update('type', event.target.value)} placeholder={t('public.type')} options={[
                { value: 'full-time', label: t('public.fullTime') },
                { value: 'part-time', label: t('public.partTime') },
                { value: 'contract', label: t('public.contract') },
                { value: 'internship', label: t('public.internship') },
              ]} />
            </FormField>
            <FormField label={t('public.salary')} htmlFor="job-salary">
              <Input id="job-salary" type="number" min="0" value={searchParams.get('salaryMin') || ''} onChange={(event) => update('salaryMin', event.target.value)} placeholder={t('public.minimum')} />
              <Input aria-label={t('public.maximum')} type="number" min="0" value={searchParams.get('salaryMax') || ''} onChange={(event) => update('salaryMax', event.target.value)} placeholder={t('public.maximum')} />
            </FormField>
            <FormField label={t('public.experience')} htmlFor="job-experience">
              <Input id="job-experience" value={searchParams.get('experience') || ''} onChange={(event) => update('experience', event.target.value)} />
            </FormField>
            <FormField label={t('public.sort')} htmlFor="job-sort">
              <Select id="job-sort" value={searchParams.get('sort') || 'relevance'} onChange={(event) => update('sort', event.target.value)} options={[
                { value: 'relevance', label: t('public.relevance') },
                { value: 'newest', label: t('public.newest') },
              ]} />
            </FormField>
          </div>
        </aside>
        <section aria-live="polite">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{t('public.browseTitle')}</h2>
            <Button variant="secondary" disabled aria-describedby="save-job-dependency">{t('public.saveJob')}</Button>
            <span id="save-job-dependency" className="sr-only">{t('public.backendRequired')}</span>
          </div>
          <BackendUnavailable title={t('public.backendRequired')} detail={t('public.apiUnavailableText')} />
          <div className="mt-6">
            <Pagination page={currentPage} hasNext onChange={(page) => {
              const next = new URLSearchParams(searchParams)
              next.set('page', String(page))
              setSearchParams(next)
            }} />
          </div>
        </section>
      </div>
    </PublicLayout>
  )
}

export function JobDetailsPage() {
  const { t } = useTranslation()
  const { jobId } = useParams()
  const { user } = useAuth()
  const location = useLocation()
  const online = useOnlineStatus()
  const routeJob = location.state?.job
  const validRouteJob = routeJob
    && String(routeJob.id ?? routeJob.jobId) === jobId
    && typeof routeJob.title === 'string'
    ? routeJob
    : null
  const [cachedJob, setCachedJob] = useState(null)
  const [applyMessage, setApplyMessage] = useState(false)
  const [shareMessage, setShareMessage] = useState('')
  const title = t('public.jobDetailsTitle')
  const seoTitle = validRouteJob?.title || cachedJob?.data?.title || title
  usePageSeo(seoTitle, t('public.apiUnavailableText'))

  useEffect(() => {
    let active = true
    getSavedOfflineJobRecord(jobId, user?.id || GUEST_USER_ID)
      .then((record) => {
        if (active) setCachedJob(record || null)
      })
      .catch(() => {
        if (active) setCachedJob(null)
      })
    return () => { active = false }
  }, [jobId, user?.id])

  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title, url })
        return
      }
      if (!navigator.clipboard) {
        setShareMessage(t('public.shareUnavailable'))
        return
      }
      await navigator.clipboard.writeText(url)
      setShareMessage(t('public.linkCopied'))
    } catch (error) {
      if (error.name !== 'AbortError') {
        setShareMessage(t('public.shareUnavailable'))
      }
    }
  }

  return (
    <PublicLayout>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">{seoTitle}</h1>
        <Button variant="secondary" onClick={share}><Share2 size={18} />{t('public.shareJob')}</Button>
      </div>
      {shareMessage && <p role="status" className="mb-4 text-sm text-neutral-700 dark:text-neutral-200">{shareMessage}</p>}
      {cachedJob?.data || validRouteJob ? (
        <OfflineCachedJob job={validRouteJob || cachedJob.data} savedAt={cachedJob?.savedAt} />
      ) : <BackendUnavailable title={t('public.backendRequired')} detail={t('public.apiUnavailableText')} />}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_280px]">
        <section className="space-y-6">
          {!cachedJob?.data && !validRouteJob && (
            <>
              <div><h2 className="mb-2 text-xl font-semibold">{t('public.jobDetailsTitle')}</h2><BackendUnavailable title={t('public.backendRequired')} detail={t('public.jobDetailsDependency')} /></div>
              <div><h2 className="mb-2 text-xl font-semibold">{t('public.requirements')}</h2><BackendUnavailable title={t('public.backendRequired')} detail={t('public.jobDetailsDependency')} /></div>
              <div><h2 className="mb-2 text-xl font-semibold">{t('public.companySummary')}</h2><BackendUnavailable title={t('public.backendRequired')} detail={t('public.jobDetailsDependency')} /></div>
            </>
          )}
          <div><h2 className="mb-2 text-xl font-semibold">{t('public.similarJobs')}</h2><BackendUnavailable title={t('public.backendRequired')} detail={t('public.similarJobsDependency')} /></div>
        </section>
        <aside className="space-y-3">
          <Button className="w-full" disabled={!online} onClick={() => setApplyMessage(true)}>{t('public.apply')}</Button>
          <Button variant="secondary" className="w-full" disabled>{t('public.saveJob')}</Button>
          <OnlineOnlyNotice online={online} />
          {applyMessage && <p role="alert" className="rounded-md border border-amber-700 bg-amber-50 p-3 text-sm text-amber-950">{t('public.signInRequired')}</p>}
          <p className="text-xs text-neutral-600 dark:text-neutral-300">#{jobId}</p>
        </aside>
      </div>
    </PublicLayout>
  )
}

function OfflineCachedJob({ job, savedAt }) {
  const { t } = useTranslation()
  const companyName = typeof job.company === 'string' ? job.company : job.company?.name
  const requirements = Array.isArray(job.requirements) ? job.requirements : []
  return (
    <article className="grid gap-4 rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-700 dark:bg-neutral-800 sm:p-6">
      <p className="text-sm font-semibold text-primary-700 dark:text-primary-300">{t('offline.savedOffline')}</p>
      <OfflineLastUpdated date={savedAt} />
      {typeof companyName === 'string' && <p className="font-medium">{companyName}</p>}
      {typeof job.location === 'string' && <p>{job.location}</p>}
      {typeof job.description === 'string' && <p className="whitespace-pre-line">{job.description}</p>}
      {requirements.length > 0 && (
        <section>
          <h2 className="font-semibold">{t('public.requirements')}</h2>
          <ul className="mt-2 list-inside list-disc space-y-1">
            {requirements.map((requirement, index) => {
              const label = typeof requirement === 'string' ? requirement : requirement?.title
              return typeof label === 'string' ? <li key={`${job.id || job.jobId}-requirement-${index}`}>{label}</li> : null
            })}
          </ul>
        </section>
      )}
    </article>
  )
}

export function CompaniesPage() {
  const { t } = useTranslation()
  return <SeoPage titleKey="companiesTitle" bodyKey="apiUnavailableText" descriptionKey="apiUnavailableText">
    <BackendUnavailable title={t('public.backendRequired')} detail={t('public.companiesDependency')} />
  </SeoPage>
}

export function TrainingProgramsPage() {
  return <SeoPage titleKey="trainingTitle" bodyKey="apiUnavailableText" descriptionKey="apiUnavailableText">
    <TrainingCatalog />
  </SeoPage>
}

export function SkillsDevelopmentPage() {
  const { t } = useTranslation()
  return <SeoPage titleKey="skillsTitle" bodyKey="apiUnavailableText" descriptionKey="apiUnavailableText">
    <BackendUnavailable title={t('public.backendRequired')} detail={t('public.skillsDependency')} />
  </SeoPage>
}

export function CareerGuidancePage() {
  const { t } = useTranslation()
  return <SeoPage titleKey="guidanceTitle" bodyKey="apiUnavailableText" descriptionKey="apiUnavailableText">
    <BackendUnavailable title={t('public.backendRequired')} detail={t('public.guidanceDependency')} />
  </SeoPage>
}

export function PrivacyPolicyPage() {
  return <SeoPage titleKey="privacyTitle" bodyKey="privacyBody" descriptionKey="privacyBody" />
}

export function TermsPage() {
  return <SeoPage titleKey="termsTitle" bodyKey="termsBody" descriptionKey="termsBody" />
}

export function NotFoundPage() {
  const { t } = useTranslation()
  const title = t('public.notFoundTitle')
  usePageSeo(title, t('public.notFoundText'))
  return (
    <Page title={title} description={t('public.notFoundText')}>
      <Link to="/" className="inline-flex min-h-11 items-center font-semibold text-primary-700 underline dark:text-primary-300">{t('nav.home')}</Link>
    </Page>
  )
}
