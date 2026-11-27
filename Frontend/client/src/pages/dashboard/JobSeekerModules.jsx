import { lazy, useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useTranslation } from 'react-i18next'
import LanguageSelector from '@components/common/LanguageSelector'
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FilterPanel,
  FormField,
  Input,
  Pagination,
  Select,
  Skeleton,
  Textarea,
} from '@components/common'
import { OfflineLastUpdated, OnlineOnlyNotice } from '@components/common/OfflineUI'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { useAuth } from '@/context/AuthContext'
import { GUEST_USER_ID } from '@/offline/database'
import { getCachedProfile, getSavedOfflineJobRecords, saveProfileDraft, unsaveOfflineJob } from '@/offline/repositories'
import { processSyncQueue } from '@/offline/syncQueue.js'

const TrainingModules = lazy(() => import('@pages/dashboard/TrainingModules'))

const editorFields = {
  profile: [
    { name: 'fullName', labelKey: 'candidate.fullName', required: true, autoComplete: 'name' },
    { name: 'headline', labelKey: 'candidate.headline' },
    { name: 'location', labelKey: 'candidate.location', autoComplete: 'address-level2' },
    { name: 'summary', labelKey: 'candidate.summary', multiline: true },
  ],
  education: [
    { name: 'institution', labelKey: 'candidate.institution', required: true },
    { name: 'qualification', labelKey: 'candidate.qualification', required: true },
    { name: 'fieldOfStudy', labelKey: 'candidate.fieldOfStudy' },
    { name: 'startDate', labelKey: 'candidate.startDate', required: true, type: 'date' },
    { name: 'endDate', labelKey: 'candidate.endDate', type: 'date' },
  ],
  experience: [
    { name: 'jobTitle', labelKey: 'candidate.jobTitle', required: true },
    { name: 'company', labelKey: 'candidate.company', required: true },
    { name: 'jobLocation', labelKey: 'candidate.jobLocation' },
    { name: 'startDate', labelKey: 'candidate.startDate', required: true, type: 'date' },
    { name: 'endDate', labelKey: 'candidate.endDate', type: 'date' },
    { name: 'description', labelKey: 'candidate.description', multiline: true },
  ],
}

const resourceTitleKeys = {
  jobs: 'dashboard.nav.findJobs',
  recommendations: 'candidate.nav.recommendations',
  saved: 'dashboard.nav.savedJobs',
  applications: 'dashboard.nav.applications',
  applicationTracker: 'candidate.nav.applicationTracker',
  interviews: 'candidate.nav.interviews',
  resume: 'candidate.nav.resume',
  education: 'candidate.nav.education',
  skills: 'candidate.nav.skills',
  experience: 'candidate.nav.experience',
  training: 'candidate.nav.trainingRecommendations',
  assessments: 'candidate.nav.assessments',
  certificates: 'candidate.nav.certificates',
  notifications: 'dashboard.notifications',
  profile: 'dashboard.nav.profile',
}

function EditorForm({ type }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const online = useOnlineStatus()
  const userId = user?.id || GUEST_USER_ID
  const [notice, setNotice] = useState('')
  const [cachedAt, setCachedAt] = useState('')
  const [cacheError, setCacheError] = useState(false)
  const fields = editorFields[type]
  const schema = z.object(Object.fromEntries(
    fields.map((field) => [
      field.name,
      field.required
        ? z.string().trim().min(1, t('candidate.required'))
        : z.string().optional(),
    ]),
  )).refine(
    (values) => !values.startDate || !values.endDate || values.endDate >= values.startDate,
    { path: ['endDate'], message: t('candidate.dateOrder') },
  )
  const { register, handleSubmit, reset, formState: { errors, isDirty, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: Object.fromEntries(fields.map((field) => [field.name, ''])),
  })

  useEffect(() => {
    if (type !== 'profile') return undefined
    let active = true
    getCachedProfile(userId)
      .then((cachedProfile) => {
        if (!active || !cachedProfile) return
        reset(Object.fromEntries(fields.map((field) => [
          field.name,
          typeof cachedProfile.data?.[field.name] === 'string' ? cachedProfile.data[field.name] : '',
        ])))
        setCachedAt(cachedProfile.updatedAt || '')
      })
      .catch(() => {
        if (active) setCacheError(true)
      })
    return () => { active = false }
  }, [fields, reset, type, userId])

  useUnsavedChanges(isDirty)

  const onSubmit = async (values) => {
    if (type !== 'profile') {
      setNotice(online ? t('candidate.saveUnavailable') : t('offline.operationRequiresInternet'))
      return
    }
    try {
      await saveProfileDraft(values, userId)
      reset(values)
      setCachedAt(new Date().toISOString())
      setCacheError(false)
      setNotice(t('offline.profileDraftSaved'))
      if (online) {
        const syncResult = await processSyncQueue({ userId })
        if (syncResult.stopped) setNotice(t('offline.profileDraftQueued'))
      }
    } catch {
      setNotice(t('offline.profileDraftFailed'))
    }
  }
  const onInvalid = () => setNotice(t('candidate.formErrors'))

  return (
    <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="surface grid gap-4 rounded-lg p-4 sm:p-6">
      {type === 'profile' && <OfflineLastUpdated date={cachedAt} />}
      {cacheError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{t('offline.storageUnavailable')}</p>}
      {fields.map((field) => {
        const id = `${type}-${field.name}`
        const error = errors[field.name]?.message
        const Control = field.multiline ? Textarea : Input
        return (
          <FormField key={field.name} label={t(field.labelKey)} htmlFor={id} required={field.required} error={error}>
            {({ errorId }) => (
              <Control
                id={id}
                type={field.type || 'text'}
                autoComplete={field.autoComplete}
                error={Boolean(error)}
                aria-describedby={errorId}
                {...register(field.name)}
              />
            )}
          </FormField>
        )
      })}
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        {type !== 'profile' && <OnlineOnlyNotice online={online} />}
        <Button type="submit" disabled={type !== 'profile' && !online} loading={isSubmitting}>{t('candidate.saveChanges')}</Button>
        {notice && <p role="status" className="text-sm text-neutral-700 dark:text-neutral-200">{notice}</p>}
      </div>
    </form>
  )
}

function SavedJobsModule() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const online = useOnlineStatus()
  const userId = user?.id || GUEST_USER_ID
  const [searchParams, setSearchParams] = useSearchParams()
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadedUserId, setLoadedUserId] = useState(userId)
  const [loadError, setLoadError] = useState(false)
  const [pendingRemove, setPendingRemove] = useState(null)
  const [notice, setNotice] = useState('')
  const search = searchParams.get('offlineSavedJobSearch') || ''
  const requestedPage = Number.parseInt(searchParams.get('page') || '1', 10)
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const pageSize = 10

  const loadRecords = useCallback(async () => {
    setLoading(true)
    setLoadError(false)
    try {
      setRecords(await getSavedOfflineJobRecords(userId))
      setLoadedUserId(userId)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    let active = true
    getSavedOfflineJobRecords(userId)
      .then((nextRecords) => {
        if (!active) return
        setRecords(nextRecords)
        setLoadError(false)
        setLoadedUserId(userId)
      })
      .catch(() => {
        if (!active) return
        setLoadError(true)
        setLoadedUserId(userId)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [userId])

  const isLoading = loading || loadedUserId !== userId
  const filteredRecords = records.filter(({ data }) => (
    `${data.title || ''} ${data.company || ''} ${data.location || ''}`.toLocaleLowerCase().includes(search.toLocaleLowerCase())
  ))
  const visibleRecords = filteredRecords.slice((page - 1) * pageSize, page * pageSize)

  const updateSearch = (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const keyword = String(formData.get('keyword') || '').trim()
    const next = new URLSearchParams(searchParams)
    if (keyword) next.set('offlineSavedJobSearch', keyword)
    else next.delete('offlineSavedJobSearch')
    next.delete('page')
    setSearchParams(next)
  }

  const updatePage = (nextPage) => {
    const next = new URLSearchParams(searchParams)
    next.set('page', String(nextPage))
    setSearchParams(next)
  }

  const removeSavedJob = async () => {
    const record = pendingRemove
    setPendingRemove(null)
    if (!record) return
    setNotice('')
    try {
      await unsaveOfflineJob(record.jobId, userId)
      if (online) await processSyncQueue({ userId })
      setNotice(t('offline.savedJobRemoved'))
      await loadRecords()
    } catch {
      setNotice(t('offline.jobSaveFailed'))
    }
  }

  return (
    <section className="grid gap-4" aria-labelledby="saved-offline-jobs-title">
      <header className="grid gap-2">
        <h2 id="saved-offline-jobs-title" className="text-xl font-semibold">{t('offline.savedJobsTitle')}</h2>
        <p className="text-sm text-neutral-700 dark:text-neutral-200">{t('offline.savedJobsDescription')}</p>
        <OfflineLastUpdated date={records[0]?.savedAt} />
      </header>
      <form onSubmit={updateSearch} className="flex flex-col gap-3 sm:flex-row">
        <Input name="keyword" aria-label={t('offline.searchSavedJobs')} defaultValue={search} maxLength={120} />
        <Button type="submit">{t('offline.searchSavedJobs')}</Button>
      </form>
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {isLoading ? (
        <div className="grid gap-3" aria-label={t('candidate.loadingRecords')}>
          <Skeleton className="h-20" label={t('candidate.loadingRecords')} />
          <Skeleton className="h-20" label={t('candidate.loadingRecords')} />
        </div>
      ) : loadError ? (
        <ErrorState title={t('offline.storageUnavailableTitle')} description={t('offline.storageUnavailable')} action={<Button variant="secondary" onClick={loadRecords}>{t('offline.retry')}</Button>} />
      ) : records.length === 0 ? (
        <EmptyState title={t('offline.noSavedJobsTitle')} description={t('offline.noSavedJobsDescription')} />
      ) : filteredRecords.length === 0 ? (
        <EmptyState title={t('offline.noSavedJobsMatchTitle')} description={t('offline.noSavedJobsMatchDescription')} />
      ) : (
        <>
          <ul className="divide-y divide-neutral-200 dark:divide-neutral-700">
            {visibleRecords.map((record) => (
              <li key={record.jobId} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="grid gap-1">
                  <Link to={`/jobs/${encodeURIComponent(record.jobId)}`} state={{ job: record.data }} className="font-semibold text-primary-700 underline-offset-4 hover:underline dark:text-primary-300">
                    {record.data.title}
                  </Link>
                  {typeof record.data.company === 'string' && <p className="text-sm">{record.data.company}</p>}
                  <OfflineLastUpdated date={record.savedAt} />
                </div>
                <Button size="sm" variant="danger" onClick={() => setPendingRemove(record)}>{t('offline.removeSavedJob')}</Button>
              </li>
            ))}
          </ul>
          <Pagination page={page} hasNext={page * pageSize < filteredRecords.length} onChange={updatePage} />
        </>
      )}
      <ConfirmDialog
        open={Boolean(pendingRemove)}
        onClose={() => setPendingRemove(null)}
        onConfirm={removeSavedJob}
        title={t('offline.removeSavedJob')}
        description={t('offline.confirmRemoveSavedJob', { title: pendingRemove?.data?.title || '' })}
        confirmLabel={t('offline.removeSavedJob')}
        cancelLabel={t('offline.cancel')}
        closeLabel={t('offline.closeDialog')}
        destructive
      />
    </section>
  )
}

function ProfileModule() {
  const { t } = useTranslation()
  const factors = ['factorBasicInfo', 'factorResume', 'factorEducation', 'factorSkills', 'factorExperience']

  return (
    <div className="grid gap-6">
      <section className="surface grid gap-3 rounded-lg p-4 sm:p-6" aria-labelledby="profile-language-title">
        <h2 id="profile-language-title" className="text-lg font-semibold">{t('nav.language')}</h2>
        <LanguageSelector />
      </section>
      <section className="surface rounded-lg p-4 sm:p-6" aria-labelledby="profile-completion-title">
        <h2 id="profile-completion-title" className="text-lg font-semibold">{t('candidate.completionTitle')}</h2>
        <ErrorState title={t('candidate.apiUnavailableTitle')} description={t('candidate.completionUnavailable')} />
        <h3 className="mt-5 font-semibold">{t('candidate.completionFactors')}</h3>
        <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-neutral-700 dark:text-neutral-200">
          {factors.map((factor) => <li key={factor}>{t(`candidate.${factor}`)}</li>)}
        </ul>
      </section>
      <section aria-labelledby="profile-form-title" className="grid gap-3">
        <h2 id="profile-form-title" className="text-lg font-semibold">{t('candidate.profileForm')}</h2>
        <EditorForm type="profile" />
      </section>
      <ResourceList resourceId="profile" offlineMessage="offlineUnavailable" />
    </div>
  )
}

function ResumeModule() {
  const { t } = useTranslation()
  const online = useOnlineStatus()
  const [notice, setNotice] = useState('')
  const [selectedFile, setSelectedFile] = useState('')
  const resumeSchema = z.object({
    resume: z.custom(
      (files) => typeof FileList !== 'undefined' && files instanceof FileList && files.length > 0,
      { message: t('candidate.required') },
    ).refine(
      (files) => ['pdf', 'doc', 'docx'].includes(files[0]?.name.split('.').pop()?.toLowerCase()),
      { message: t('candidate.invalidResumeType') },
    ),
  })
  const { register, handleSubmit, formState: { errors, isDirty, isSubmitting } } = useForm({
    resolver: zodResolver(resumeSchema),
  })
  const resumeRegistration = register('resume')

  useUnsavedChanges(isDirty || Boolean(selectedFile))

  return (
    <div className="grid gap-6">
      <form onSubmit={handleSubmit(
        () => setNotice(online ? t('candidate.uploadUnavailable') : t('offline.operationRequiresInternet')),
        () => setNotice(t('candidate.formErrors')),
      )} className="surface grid gap-4 rounded-lg p-4 sm:p-6">
        <FormField label={t('candidate.resumeFile')} htmlFor="candidate-resume" required hint={t('candidate.allowedResumeTypes')} error={errors.resume?.message}>
          {({ errorId, hintId }) => (
            <Input
              id="candidate-resume"
              type="file"
              accept=".pdf,.doc,.docx"
              disabled={!online}
              error={Boolean(errors.resume)}
              aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
              {...resumeRegistration}
              onChange={(event) => {
                resumeRegistration.onChange(event)
                setSelectedFile(event.target.files?.[0]?.name || '')
              }}
            />
          )}
        </FormField>
        {selectedFile && <p role="status" className="text-sm">{t('candidate.selectedFile')}: {selectedFile}</p>}
        {online ? (
          <p className="text-sm text-neutral-700 dark:text-neutral-200">{t('candidate.internetRequired')}</p>
        ) : <OnlineOnlyNotice online={online} />}
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <Button type="submit" disabled={!online} loading={isSubmitting}>{t('candidate.chooseResume')}</Button>
          {notice && <p role="status" className="text-sm">{notice}</p>}
        </div>
      </form>
      <ResourceList resourceId="resume" offlineMessage="resumeOfflineUnavailable" />
    </div>
  )
}

function SkillsModule() {
  const { t } = useTranslation()
  const [skills, setSkills] = useState([])
  const [notice, setNotice] = useState('')
  const [nextSkillId, setNextSkillId] = useState(0)
  const skillSchema = z.object({
    name: z.string().trim().min(1, t('candidate.required')),
    level: z.string().refine(
      (level) => ['beginner', 'intermediate', 'advanced'].includes(level),
      t('candidate.required'),
    ),
  })
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(skillSchema),
    defaultValues: { name: '', level: '' },
  })

  useUnsavedChanges(skills.length > 0)

  const addSkill = ({ name, level }) => {
    setSkills((existing) => [...existing, { name, level, id: nextSkillId }])
    setNextSkillId((current) => current + 1)
    reset()
  }

  return (
    <div className="grid gap-6">
      <form onSubmit={handleSubmit(addSkill, () => setNotice(t('candidate.formErrors')))} className="surface grid gap-4 rounded-lg p-4 sm:p-6">
        <FormField label={t('candidate.skillName')} htmlFor="candidate-skill-name" required error={errors.name?.message}>
          {({ errorId }) => <Input id="candidate-skill-name" error={Boolean(errors.name)} aria-describedby={errorId} {...register('name')} />}
        </FormField>
        <FormField label={t('candidate.skillLevel')} htmlFor="candidate-skill-level" required error={errors.level?.message}>
          {({ errorId }) => (
            <Select
              id="candidate-skill-level"
              placeholder={t('candidate.skillLevel')}
              error={Boolean(errors.level)}
              aria-describedby={errorId}
              options={[
                { value: 'beginner', label: t('candidate.beginner') },
                { value: 'intermediate', label: t('candidate.intermediate') },
                { value: 'advanced', label: t('candidate.advanced') },
              ]}
              {...register('level')}
            />
          )}
        </FormField>
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <Button type="submit" loading={isSubmitting}>{t('candidate.addSkill')}</Button>
          {notice && <p role="status" className="text-sm">{notice}</p>}
        </div>
      </form>
      <section className="surface rounded-lg p-4 sm:p-6" aria-labelledby="added-skills-title">
        <h2 id="added-skills-title" className="font-semibold">{t('candidate.addedSkills')}</h2>
        {skills.length ? (
          <ul className="mt-3 divide-y divide-neutral-200 dark:divide-neutral-700">
            {skills.map((skill) => (
              <li key={skill.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="font-medium">{skill.name} <span className="text-sm text-neutral-600 dark:text-neutral-300">— {t(`candidate.${skill.level}`)}</span></span>
                <Button variant="secondary" size="sm" onClick={() => setSkills((existing) => existing.filter((item) => item.id !== skill.id))}>{t('candidate.removeSkill')}</Button>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-300">{t('candidate.noAddedSkills')}</p>}
        {skills.length > 0 && (
          <Button className="mt-4" onClick={() => setNotice(t('candidate.saveUnavailable'))}>{t('candidate.saveChanges')}</Button>
        )}
      </section>
      <ResourceList resourceId="skills" />
    </div>
  )
}

function ResourceList({ resourceId, offlineMessage = '' }) {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const searchSchema = z.object({
    keyword: z.string().max(120, t('candidate.searchTooLong')),
    filter: z.string().max(80, t('candidate.filterTooLong')),
  })
  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(searchSchema),
    defaultValues: {
      keyword: searchParams.get('candidate_search') || '',
      filter: searchParams.get('candidate_filter') || '',
    },
  })
  const requestedPage = Number.parseInt(searchParams.get('page') || '1', 10)
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const status = 'unavailable'
  const titleKey = resourceTitleKeys[resourceId]

  useUnsavedChanges(isDirty)

  useEffect(() => {
    reset({
      keyword: searchParams.get('candidate_search') || '',
      filter: searchParams.get('candidate_filter') || '',
    })
  }, [reset, searchParams])

  const updateQuery = ({ keyword, filter }) => {
    const next = new URLSearchParams(searchParams)
    if (keyword.trim()) next.set('candidate_search', keyword.trim())
    else next.delete('candidate_search')
    if (filter.trim()) next.set('candidate_filter', filter.trim())
    else next.delete('candidate_filter')
    next.delete('page')
    setSearchParams(next)
  }

  const clearQuery = () => {
    reset({ keyword: '', filter: '' })
    updateQuery({ keyword: '', filter: '' })
  }

  const updatePage = (nextPage) => {
    const next = new URLSearchParams(searchParams)
    next.set('page', String(nextPage))
    setSearchParams(next)
  }

  return (
    <section className="grid gap-4" aria-label={t(titleKey)}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="warning">{t('candidate.internetRequired')}</Badge>
        <p className="text-sm text-neutral-700 dark:text-neutral-200">
          {t(`candidate.${offlineMessage || 'offlineDataUnavailable'}`)}
        </p>
      </div>
      <FilterPanel title={t('candidate.filterRecords')} onClear={clearQuery}>
        <form onSubmit={handleSubmit(updateQuery)} className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('candidate.searchRecords')} htmlFor={`${resourceId}-search`} error={errors.keyword?.message}>
            {({ errorId }) => <Input id={`${resourceId}-search`} maxLength={120} error={Boolean(errors.keyword)} aria-describedby={errorId} placeholder={t('candidate.searchPlaceholder')} {...register('keyword')} />}
          </FormField>
          <FormField label={t('candidate.filterRecords')} htmlFor={`${resourceId}-filter`} error={errors.filter?.message}>
            {({ errorId }) => <Input id={`${resourceId}-filter`} maxLength={80} error={Boolean(errors.filter)} aria-describedby={errorId} placeholder={t('candidate.filterPlaceholder')} {...register('filter')} />}
          </FormField>
          <div className="sm:col-span-2"><Button type="submit">{t('candidate.searchRecords')}</Button></div>
        </form>
      </FilterPanel>
      {status === 'loading' ? (
        <div className="grid gap-3" aria-label={t('candidate.loadingRecords')}>
          <Skeleton className="h-20" label={t('candidate.loadingRecords')} />
          <Skeleton className="h-20" label={t('candidate.loadingRecords')} />
          <Skeleton className="h-20" label={t('candidate.loadingRecords')} />
        </div>
      ) : status === 'empty' ? (
        <EmptyState title={t('candidate.noRecordsTitle')} description={t('candidate.noRecords')} />
      ) : (
        <ErrorState title={t('candidate.recordsUnavailableTitle')} description={t('candidate.recordsUnavailable')} />
      )}
      <Pagination page={page} hasNext={false} onChange={updatePage} />
    </section>
  )
}

function ApplicationTracker() {
  const { t } = useTranslation()
  const statuses = ['applied', 'viewed', 'shortlisted', 'interview', 'offered', 'rejected']

  return (
    <div className="grid gap-6">
      <section className="surface rounded-lg p-4 sm:p-6" aria-labelledby="application-status-title">
        <h2 id="application-status-title" className="font-semibold">{t('candidate.applicationStatusFlow')}</h2>
        <p className="mt-2 text-sm text-neutral-700 dark:text-neutral-200">{t('candidate.applicationStatusUnavailable')}</p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {statuses.map((status) => (
            <li key={status}><Badge>{t(`candidate.${status}`)}</Badge></li>
          ))}
        </ul>
      </section>
      <ResourceList resourceId="applicationTracker" />
    </div>
  )
}

function CareerProgressChart({ data }) {
  const { t } = useTranslation()
  if (!Array.isArray(data) || data.length === 0) {
    return <ErrorState title={t('candidate.apiUnavailableTitle')} description={t('candidate.careerChartUnavailable')} />
  }

  return (
    <div role="img" aria-label={t('candidate.careerChart')} className="surface h-72 rounded-lg p-4">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="date" />
          <YAxis />
          <Tooltip />
          <Line type="monotone" dataKey="progress" stroke="var(--primary)" strokeWidth={2} dot />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export default function JobSeekerModules({ moduleId }) {
  const { t } = useTranslation()

  if (moduleId === 'profile') return <ProfileModule />
  if (moduleId === 'saved') return <SavedJobsModule />
  if (moduleId === 'resume') return <ResumeModule />
  if (moduleId === 'education' || moduleId === 'experience') {
    return (
      <div className="grid gap-6">
        <EditorForm type={moduleId} />
        <ResourceList resourceId={moduleId} />
      </div>
    )
  }
  if (moduleId === 'skills') return <SkillsModule />
  if (moduleId === 'tracker') return <ApplicationTracker />
  if (moduleId === 'career') {
    return (
      <section className="grid gap-4" aria-labelledby="career-progress-title">
        <h2 id="career-progress-title" className="text-lg font-semibold">{t('candidate.careerChart')}</h2>
        <CareerProgressChart />
      </section>
    )
  }
  if (['training', 'courses', 'saved-courses', 'learning', 'assessments', 'certificates'].includes(moduleId)) {
    return <TrainingModules viewerRole="job_seeker" moduleId={moduleId} />
  }

  const offlineMessage = moduleId === 'saved' ? 'viewOfflineUnavailable' : ''
  return (
    <div className="grid gap-4">
      <ResourceList resourceId={moduleId} offlineMessage={offlineMessage} />
    </div>
  )
}
