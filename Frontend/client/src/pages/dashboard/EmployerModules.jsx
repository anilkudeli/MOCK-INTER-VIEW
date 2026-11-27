import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import {
  Bar,
  BarChart,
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
  ResponsiveTable,
  Select,
  Skeleton,
  Textarea,
} from '@components/common'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'
import { EMPLOYER_JOB_DRAFT_KEY } from '@/utils/employerJobDraft'

const editorFields = {
  profile: [
    { name: 'fullName', labelKey: 'employer.fullName', required: true, maxLength: 120 },
    { name: 'email', labelKey: 'employer.email', required: true, type: 'email', maxLength: 254 },
    { name: 'phone', labelKey: 'employer.phone', maxLength: 40 },
  ],
}

const jobFilterFields = [
  { name: 'search', labelKey: 'employer.searchLabel', placeholderKey: 'employer.searchPlaceholder', maxLength: 120 },
  { name: 'status', labelKey: 'employer.status', placeholderKey: 'employer.statusPlaceholder', maxLength: 80 },
]
const applicationFilterFields = [
  { name: 'job', labelKey: 'employer.jobFilter', placeholderKey: 'employer.jobFilterPlaceholder', maxLength: 160 },
  { name: 'candidate', labelKey: 'employer.candidateFields.name', placeholderKey: 'employer.searchPlaceholder', maxLength: 120 },
  { name: 'status', labelKey: 'employer.status', placeholderKey: 'employer.statusPlaceholder', maxLength: 80 },
]
const candidateFilterFields = [
  { name: 'search', labelKey: 'employer.searchLabel', placeholderKey: 'employer.searchPlaceholder', maxLength: 120 },
  { name: 'location', labelKey: 'employer.location', placeholderKey: 'employer.locationPlaceholder', maxLength: 120 },
  { name: 'skill', labelKey: 'employer.skillFilter', placeholderKey: 'employer.skillPlaceholder', maxLength: 120 },
  { name: 'experience', labelKey: 'employer.experience', placeholderKey: 'employer.experiencePlaceholder', maxLength: 80 },
]

const jobPostDefaults = {
  title: '',
  location: '',
  employmentType: '',
  description: '',
  requirements: '',
  experience: '',
  salaryRange: '',
}

function readJobDraft() {
  try {
    const rawDraft = window.sessionStorage.getItem(EMPLOYER_JOB_DRAFT_KEY)
    if (!rawDraft) return { status: 'empty', values: null }
    const parsedDraft = JSON.parse(rawDraft)
    const validDraft = parsedDraft &&
      typeof parsedDraft === 'object' &&
      !Array.isArray(parsedDraft) &&
      Object.entries(parsedDraft).every(([key, value]) => Object.hasOwn(jobPostDefaults, key) && typeof value === 'string')
    if (!validDraft) throw new Error('Invalid employer job draft')
    return { status: 'saved', values: parsedDraft }
  } catch {
    return { status: 'error', values: null }
  }
}

function isHttpUrl(value) {
  if (!value) return true
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function EmployerEditor({ type }) {
  const { t } = useTranslation()
  const [notice, setNotice] = useState('')
  const fields = editorFields[type]
  const schema = z.object(Object.fromEntries(fields.map((field) => [
    field.name,
    field.required
      ? z.string().trim().min(1, t('employer.required'))
        .max(field.maxLength, t('employer.valueTooLong', { max: field.maxLength }))
        .pipe(field.type === 'email' ? z.string().email(t('employer.invalidEmail')) : z.string())
      : z.string().max(field.maxLength, t('employer.valueTooLong', { max: field.maxLength })).optional(),
  ])))
  const { register, handleSubmit, formState: { errors, isDirty, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: Object.fromEntries(fields.map((field) => [field.name, ''])),
  })

  useUnsavedChanges(isDirty)

  return (
    <form onSubmit={handleSubmit(
      () => setNotice(t('employer.saveUnavailable')),
      () => setNotice(t('employer.formErrors')),
    )} className="surface grid gap-4 rounded-lg p-4 sm:p-6">
      {fields.map((field) => {
        const id = `employer-${type}-${field.name}`
        const error = errors[field.name]?.message
        const Control = field.multiline ? Textarea : Input
        return (
          <FormField key={field.name} label={t(field.labelKey)} htmlFor={id} required={field.required} error={error}>
            {({ errorId }) => (
              <Control
                id={id}
                type={field.type === 'email' ? 'text' : field.type || 'text'}
                inputMode={field.type}
                maxLength={field.maxLength}
                autoComplete={field.name === 'fullName' ? 'name' : field.name === 'email' ? 'email' : undefined}
                error={Boolean(error)}
                aria-describedby={errorId}
                {...register(field.name)}
              />
            )}
          </FormField>
        )
      })}
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <Button type="submit" loading={isSubmitting} loadingLabel={t('employer.processing')}>{t('employer.saveChanges')}</Button>
        {notice && <p role="status" className="text-sm text-neutral-700 dark:text-neutral-200">{notice}</p>}
      </div>
    </form>
  )
}

function CompanyProfile() {
  const { t } = useTranslation()
  const [notice, setNotice] = useState('')
  const [selectedLogo, setSelectedLogo] = useState('')
  const logoSchema = z.custom(
    (files) => files == null || (
      typeof FileList !== 'undefined' &&
      files instanceof FileList &&
      (files.length === 0 || ['png', 'jpg', 'jpeg', 'webp'].includes(files[0]?.name.split('.').pop()?.toLowerCase()))
    ),
    { message: t('employer.invalidLogoType') },
  )
  const schema = z.object({
    companyName: z.string().trim().min(1, t('employer.required')).max(160, t('employer.valueTooLong', { max: 160 })),
    website: z.string()
      .max(240, t('employer.valueTooLong', { max: 240 }))
      .refine(isHttpUrl, t('employer.invalidUrl')),
    location: z.string().max(160, t('employer.valueTooLong', { max: 160 })),
    description: z.string().max(3000, t('employer.valueTooLong', { max: 3000 })),
    logo: logoSchema.optional(),
  })
  const { register, handleSubmit, formState: { errors, isDirty, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { companyName: '', website: '', location: '', description: '' },
  })
  const logoRegistration = register('logo')

  useUnsavedChanges(isDirty || Boolean(selectedLogo))

  return (
    <div className="grid gap-6">
      <ErrorState title={t('employer.verificationTitle')} description={t('employer.verificationUnavailable')} />
      <form onSubmit={handleSubmit(
        () => setNotice(t('employer.saveUnavailable')),
        () => setNotice(t('employer.formErrors')),
      )} className="surface grid gap-4 rounded-lg p-4 sm:p-6">
        <FormField label={t('employer.companyName')} htmlFor="employer-company-name" required error={errors.companyName?.message}>
          {({ errorId }) => <Input id="employer-company-name" maxLength={160} error={Boolean(errors.companyName)} aria-describedby={errorId} {...register('companyName')} />}
        </FormField>
        <FormField label={t('employer.website')} htmlFor="employer-company-website" error={errors.website?.message}>
          {({ errorId }) => <Input id="employer-company-website" inputMode="url" maxLength={240} error={Boolean(errors.website)} aria-describedby={errorId} {...register('website')} />}
        </FormField>
        <FormField label={t('employer.location')} htmlFor="employer-company-location" error={errors.location?.message}>
          {({ errorId }) => <Input id="employer-company-location" maxLength={160} error={Boolean(errors.location)} aria-describedby={errorId} {...register('location')} />}
        </FormField>
        <FormField label={t('employer.description')} htmlFor="employer-company-description" error={errors.description?.message}>
          {({ errorId }) => <Textarea id="employer-company-description" maxLength={3000} error={Boolean(errors.description)} aria-describedby={errorId} {...register('description')} />}
        </FormField>
        <FormField label={t('employer.companyLogo')} htmlFor="employer-company-logo" hint={t('employer.logoFormats')} error={errors.logo?.message}>
          {({ errorId, hintId }) => (
            <Input
              id="employer-company-logo"
              type="file"
              accept=".png,.jpg,.jpeg,.webp"
              error={Boolean(errors.logo)}
              aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
              {...logoRegistration}
              onChange={(event) => {
                logoRegistration.onChange(event)
                setSelectedLogo(event.target.files?.[0]?.name || '')
              }}
            />
          )}
        </FormField>
        {selectedLogo && <p role="status" className="text-sm">{t('employer.selectedLogo')}: {selectedLogo}</p>}
        <p className="text-sm text-neutral-700 dark:text-neutral-200">{t('employer.logoUploadUnavailable')}</p>
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <Button type="submit" loading={isSubmitting} loadingLabel={t('employer.processing')}>{t('employer.saveChanges')}</Button>
          {notice && <p role="status" className="text-sm">{notice}</p>}
        </div>
      </form>
    </div>
  )
}

function EmployerFilters({ resourceId, fields }) {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const schema = z.object(Object.fromEntries(fields.map((field) => [
    field.name,
    z.string().max(field.maxLength, t('employer.valueTooLong', { max: field.maxLength })),
  ])))
  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: Object.fromEntries(fields.map((field) => [
      field.name,
      searchParams.get(`employer_${field.name}`) || '',
    ])),
  })

  useUnsavedChanges(isDirty)

  useEffect(() => {
    reset(Object.fromEntries(fields.map((field) => [
      field.name,
      searchParams.get(`employer_${field.name}`) || '',
    ])))
  }, [fields, reset, searchParams])

  const applyFilters = (values) => {
    const next = new URLSearchParams(searchParams)
    for (const field of fields) {
      const key = `employer_${field.name}`
      const value = values[field.name].trim()
      if (value) next.set(key, value)
      else next.delete(key)
    }
    next.delete('page')
    setSearchParams(next)
  }

  const clearFilters = () => {
    reset(Object.fromEntries(fields.map((field) => [field.name, ''])))
    applyFilters(Object.fromEntries(fields.map((field) => [field.name, ''])))
  }

  return (
    <FilterPanel title={t('employer.filters')} onClear={clearFilters}>
      <form onSubmit={handleSubmit(applyFilters)} className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => {
          const id = `${resourceId}-${field.name}`
          const error = errors[field.name]?.message
          return (
            <FormField key={field.name} label={t(field.labelKey)} htmlFor={id} error={error}>
              {({ errorId }) => (
                <Input
                  id={id}
                  maxLength={field.maxLength}
                  error={Boolean(error)}
                  aria-describedby={errorId}
                  placeholder={t(field.placeholderKey)}
                  {...register(field.name)}
                />
              )}
            </FormField>
          )
        })}
        <div className="sm:col-span-2"><Button type="submit">{t('employer.search')}</Button></div>
      </form>
    </FilterPanel>
  )
}

function DataState({ status, resourceId }) {
  const { t } = useTranslation()
  if (status === 'loading') {
    return (
      <div className="grid gap-3" aria-label={t('employer.loading')}>
        <Skeleton className="h-16" label={t('employer.loading')} />
        <Skeleton className="h-16" label={t('employer.loading')} />
        <Skeleton className="h-16" label={t('employer.loading')} />
      </div>
    )
  }
  if (status === 'empty') {
    return <EmptyState title={t('employer.emptyTitle')} description={t(`employer.resources.${resourceId}`)} />
  }
  return <ErrorState title={t('employer.apiUnavailableTitle')} description={t(`employer.resources.${resourceId}`)} />
}

function EmployerResource({ resourceId, columns, rows = [], filterFields, status = 'unavailable' }) {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedPage = Number.parseInt(searchParams.get('page') || '1', 10)
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const updatePage = (nextPage) => {
    const next = new URLSearchParams(searchParams)
    next.set('page', String(nextPage))
    setSearchParams(next)
  }

  return (
    <div className="grid gap-4">
      {filterFields?.length > 0 && <EmployerFilters resourceId={resourceId} fields={filterFields} />}
      <DataState status={status} resourceId={resourceId} />
      <ResponsiveTable caption={t(`employer.tableCaptions.${resourceId}`)} columns={columns} rows={rows} />
      <Pagination page={page} hasNext={false} onChange={updatePage} />
    </div>
  )
}

function VacancyActions({ vacancy }) {
  const { t } = useTranslation()
  const [confirmAction, setConfirmAction] = useState('')
  const [notice, setNotice] = useState('')
  const actionLabel = confirmAction === 'delete' ? t('employer.deleteVacancy') : t('employer.closeVacancy')
  const confirm = () => {
    setConfirmAction('')
    setNotice(t('employer.actionUnavailable'))
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="secondary" onClick={() => setNotice(t('employer.actionUnavailable'))}>{t('employer.edit')}</Button>
      <Button size="sm" variant="secondary" onClick={() => setConfirmAction('close')}>{t('employer.closeVacancy')}</Button>
      <Button size="sm" variant="danger" onClick={() => setConfirmAction('delete')}>{t('employer.deleteVacancy')}</Button>
      {notice && <span role="status" className="basis-full text-sm">{notice}</span>}
      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction('')}
        onConfirm={confirm}
        title={t('employer.confirmTitle', { action: actionLabel })}
        description={t('employer.confirmDescription', { title: vacancy.title })}
        confirmLabel={actionLabel}
        cancelLabel={t('employer.cancel')}
        closeLabel={t('employer.closeDialog')}
        destructive={confirmAction === 'delete'}
      />
    </div>
  )
}

function JobsModule() {
  const { t } = useTranslation()
  const columns = [
    { key: 'title', label: t('employer.jobTitle') },
    { key: 'status', label: t('employer.status') },
    { key: 'postedAt', label: t('employer.postedAt') },
    { key: 'actions', label: t('employer.actions') },
  ]
  const rows = []

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-3xl text-sm text-neutral-700 dark:text-neutral-200">{t('employer.verificationUnavailable')}</p>
      </div>
      <EmployerResource
        resourceId="jobs"
        columns={columns}
        rows={rows.map((vacancy) => ({ ...vacancy, actions: <VacancyActions vacancy={vacancy} /> }))}
        filterFields={jobFilterFields}
      />
    </div>
  )
}

function JobPostingWizard() {
  const { t } = useTranslation()
  const [step, setStep] = useState(0)
  const [preview, setPreview] = useState(null)
  const [initialDraft] = useState(readJobDraft)
  const [draftStatus, setDraftStatus] = useState(initialDraft.status === 'saved' ? 'saved' : '')
  const [draftError, setDraftError] = useState(() => initialDraft.status === 'error' ? t('employer.draftLoadError') : '')
  const [notice, setNotice] = useState('')
  const timer = useRef(null)
  const schema = z.object({
    title: z.string().trim().min(1, t('employer.required')).max(160, t('employer.valueTooLong', { max: 160 })),
    location: z.string().trim().min(1, t('employer.required')).max(160, t('employer.valueTooLong', { max: 160 })),
    employmentType: z.string().trim().min(1, t('employer.required')),
    description: z.string().trim().min(1, t('employer.required')).max(4000, t('employer.valueTooLong', { max: 4000 })),
    requirements: z.string().max(3000, t('employer.valueTooLong', { max: 3000 })),
    experience: z.string().max(120, t('employer.valueTooLong', { max: 120 })),
    salaryRange: z.string().max(120, t('employer.valueTooLong', { max: 120 })),
  })
  const { register, handleSubmit, trigger, getValues, formState: { errors, isDirty, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { ...jobPostDefaults, ...initialDraft.values },
  })
  const steps = [
    { title: t('employer.stepBasics'), fields: ['title', 'location', 'employmentType'] },
    { title: t('employer.stepDetails'), fields: ['description', 'requirements', 'experience', 'salaryRange'] },
    { title: t('employer.stepReview'), fields: [] },
  ]

  useUnsavedChanges(isDirty)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const saveDraft = () => {
    window.clearTimeout(timer.current)
    try {
      window.sessionStorage.setItem(EMPLOYER_JOB_DRAFT_KEY, JSON.stringify(getValues()))
      setDraftStatus('saved')
      setDraftError('')
    } catch {
      setDraftError(t('employer.draftSaveError'))
    }
  }

  const onChange = () => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(saveDraft, 400)
  }

  const next = async () => {
    const isValid = await trigger(steps[step].fields)
    if (!isValid) return
    if (step === 1) setPreview(getValues())
    setStep((current) => Math.min(current + 1, steps.length - 1))
  }

  const field = (name, labelKey, options = {}) => {
    const id = `job-post-${name}`
    const error = errors[name]?.message
    const Control = options.multiline ? Textarea : Input
    return (
      <FormField key={name} label={t(labelKey)} htmlFor={id} required={options.required} error={error}>
        {({ errorId }) => (
          <Control
            id={id}
            type={options.type || 'text'}
            maxLength={options.maxLength}
            error={Boolean(error)}
            aria-describedby={errorId}
            {...register(name)}
          />
        )}
      </FormField>
    )
  }

  return (
    <section className="grid gap-5">
      <p className="text-sm text-neutral-700 dark:text-neutral-200">{t('employer.draftSessionInfo')}</p>
      {draftError && <ErrorState title={t('employer.draftLoadError')} description={draftError} />}
      {draftStatus === 'saved' && <p role="status" className="text-sm text-green-800 dark:text-green-300">{t('employer.draftSaved')}</p>}
      <div className="surface rounded-lg p-4 sm:p-6">
        <ol className="mb-6 grid gap-3 sm:grid-cols-3" aria-label={t('employer.postingSteps')}>
          {steps.map((item, index) => (
            <li key={item.title} aria-current={index === step ? 'step' : undefined} className="flex items-center gap-2">
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full font-semibold ${index === step ? 'bg-primary-600 text-white' : 'bg-neutral-200 text-neutral-800 dark:bg-neutral-700 dark:text-neutral-100'}`}>{index + 1}</span>
              <span className="text-sm font-medium">{item.title}</span>
            </li>
          ))}
        </ol>
        <form onChange={onChange} onBlur={saveDraft} onSubmit={handleSubmit(
          () => setNotice(t('employer.publishUnavailable')),
          () => setNotice(t('employer.formErrors')),
        )} className="grid gap-4">
          {step === 0 && (
            <>
              {field('title', 'employer.jobTitle', { required: true, maxLength: 160 })}
              {field('location', 'employer.location', { required: true, maxLength: 160 })}
              <FormField label={t('employer.employmentType')} htmlFor="job-post-employment-type" required error={errors.employmentType?.message}>
                {({ errorId }) => (
                  <Select
                    id="job-post-employment-type"
                    placeholder={t('employer.selectEmploymentType')}
                    options={[
                      { value: 'full-time', label: t('employer.fullTime') },
                      { value: 'part-time', label: t('employer.partTime') },
                      { value: 'contract', label: t('employer.contract') },
                      { value: 'internship', label: t('employer.internship') },
                    ]}
                    error={Boolean(errors.employmentType)}
                    aria-describedby={errorId}
                    {...register('employmentType')}
                  />
                )}
              </FormField>
            </>
          )}
          {step === 1 && (
            <>
              {field('description', 'employer.jobDescription', { required: true, maxLength: 4000, multiline: true })}
              {field('requirements', 'employer.requirements', { maxLength: 3000, multiline: true })}
              {field('experience', 'employer.experience', { maxLength: 120 })}
              {field('salaryRange', 'employer.salaryRange', { maxLength: 120 })}
            </>
          )}
          {step === 2 && preview && (
            <section aria-labelledby="job-post-review-title" className="grid gap-3 rounded-lg border border-neutral-200 p-4 dark:border-neutral-700">
              <h2 id="job-post-review-title" className="font-semibold">{t('employer.reviewTitle')}</h2>
              {['title', 'location', 'employmentType', 'description', 'requirements', 'experience', 'salaryRange'].map((name) => (
                <div key={name}>
                  <h3 className="text-sm font-semibold">{t(`employer.fields.${name}`)}</h3>
                  <p className="whitespace-pre-wrap text-sm text-neutral-700 dark:text-neutral-200">{preview[name] || t('employer.notProvided')}</p>
                </div>
              ))}
              <ErrorState title={t('employer.verificationTitle')} description={t('employer.publishUnavailable')} />
            </section>
          )}
          <div className="flex flex-wrap items-center gap-3">
            {step > 0 && <Button variant="secondary" onClick={() => setStep((current) => current - 1)}>{t('employer.back')}</Button>}
            {step < steps.length - 1 && <Button onClick={next}>{t('employer.continue')}</Button>}
            <Button variant="secondary" onClick={saveDraft}>{t('employer.saveDraft')}</Button>
            {step === steps.length - 1 && (
              <Button type="submit" loading={isSubmitting} loadingLabel={t('employer.processing')} disabled aria-describedby="job-publish-blocked">
                {t('employer.publishJob')}
              </Button>
            )}
            {notice && <p role="status" className="text-sm">{notice}</p>}
          </div>
          {step === steps.length - 1 && <p id="job-publish-blocked" className="text-sm text-neutral-700 dark:text-neutral-200">{t('employer.publishUnavailable')}</p>}
        </form>
      </div>
    </section>
  )
}

function CandidateActions({ candidate, onView, onFeedback }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="secondary" onClick={() => onView(candidate)}>{t('employer.viewCandidate')}</Button>
      <Button size="sm" onClick={() => onFeedback(t('employer.shortlistUnavailable'))}>{t('employer.shortlist')}</Button>
    </div>
  )
}

function CandidateProfile({ candidate }) {
  const { t } = useTranslation()
  if (!candidate) return null
  return (
    <section className="surface grid gap-3 rounded-lg p-4 sm:p-6" aria-labelledby="candidate-profile-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id="candidate-profile-title" className="text-lg font-semibold">{t('employer.candidateProfile')}: {candidate.fullName}</h2>
        <Badge>{t('employer.profileDataRequiresApi')}</Badge>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        {[
          ['location', candidate.location],
          ['experience', candidate.experience],
          ['skills', candidate.skills],
          ['summary', candidate.summary],
        ].map(([key, value]) => (
          <div key={key}>
            <dt className="text-sm font-semibold">{t(`employer.candidateFields.${key}`)}</dt>
            <dd className="mt-1 whitespace-pre-wrap text-sm text-neutral-700 dark:text-neutral-200">
              {Array.isArray(value) ? value.join(', ') : value || t('employer.notProvided')}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function CandidateSearch() {
  const { t } = useTranslation()
  const [selectedCandidate, setSelectedCandidate] = useState(null)
  const [feedback, setFeedback] = useState('')
  const columns = [
    { key: 'fullName', label: t('employer.candidateFields.name') },
    { key: 'location', label: t('employer.location') },
    { key: 'experience', label: t('employer.experience') },
    { key: 'skills', label: t('employer.candidateFields.skills') },
    { key: 'actions', label: t('employer.actions') },
  ]
  const candidates = []
  const rows = candidates.map((candidate) => ({
    ...candidate,
    skills: Array.isArray(candidate.skills) ? candidate.skills.join(', ') : candidate.skills,
    actions: <CandidateActions candidate={candidate} onView={setSelectedCandidate} onFeedback={setFeedback} />,
  }))

  return (
    <div className="grid gap-5">
      <EmployerResource
        resourceId="candidates"
        columns={columns}
        rows={rows}
        filterFields={candidateFilterFields}
      />
      {feedback && <ErrorState title={t('employer.actionUnavailableTitle')} description={feedback} />}
      <CandidateProfile candidate={selectedCandidate} />
    </div>
  )
}

function ApplicationsInbox() {
  const { t } = useTranslation()
  const columns = [
    { key: 'jobTitle', label: t('employer.jobTitle') },
    { key: 'candidateName', label: t('employer.candidateFields.name') },
    { key: 'appliedAt', label: t('employer.appliedAt') },
    { key: 'status', label: t('employer.status') },
  ]
  return (
    <EmployerResource
      resourceId="applications"
      columns={columns}
      filterFields={applicationFilterFields}
    />
  )
}

function InterviewForm() {
  const { t } = useTranslation()
  const [mode, setMode] = useState('online')
  const [notice, setNotice] = useState('')
  const schema = z.object({
    applicationReference: z.string().trim().min(1, t('employer.required')).max(160, t('employer.valueTooLong', { max: 160 })),
    date: z.string().trim().min(1, t('employer.required')),
    time: z.string().trim().min(1, t('employer.required')),
    mode: z.enum(['online', 'in_person'], { error: t('employer.required') }),
    meetingLink: z.string().refine(isHttpUrl, t('employer.invalidUrl')),
    address: z.string().max(500, t('employer.valueTooLong', { max: 500 })),
  }).refine(
    (values) => values.mode !== 'online' || Boolean(values.meetingLink),
    { path: ['meetingLink'], message: t('employer.required') },
  ).refine(
    (values) => values.mode !== 'in_person' || Boolean(values.address.trim()),
    { path: ['address'], message: t('employer.required') },
  )
  const { register, handleSubmit, formState: { errors, isDirty, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { applicationReference: '', date: '', time: '', mode: 'online', meetingLink: '', address: '' },
  })
  const modeRegistration = register('mode')

  useUnsavedChanges(isDirty)

  return (
    <form onSubmit={handleSubmit(
      () => setNotice(t('employer.interviewUnavailable')),
      () => setNotice(t('employer.formErrors')),
    )} className="surface grid gap-4 rounded-lg p-4 sm:p-6">
      <FormField label={t('employer.applicationReference')} htmlFor="interview-application" required error={errors.applicationReference?.message}>
        {({ errorId }) => <Input id="interview-application" maxLength={160} error={Boolean(errors.applicationReference)} aria-describedby={errorId} {...register('applicationReference')} />}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t('employer.interviewDate')} htmlFor="interview-date" required error={errors.date?.message}>
          {({ errorId }) => <Input id="interview-date" type="date" error={Boolean(errors.date)} aria-describedby={errorId} {...register('date')} />}
        </FormField>
        <FormField label={t('employer.interviewTime')} htmlFor="interview-time" required error={errors.time?.message}>
          {({ errorId }) => <Input id="interview-time" type="time" error={Boolean(errors.time)} aria-describedby={errorId} {...register('time')} />}
        </FormField>
      </div>
      <FormField label={t('employer.interviewMode')} htmlFor="interview-mode" required error={errors.mode?.message}>
        {({ errorId }) => (
          <Select
            id="interview-mode"
            options={[
              { value: 'online', label: t('employer.online') },
              { value: 'in_person', label: t('employer.inPerson') },
            ]}
            error={Boolean(errors.mode)}
            aria-describedby={errorId}
            {...modeRegistration}
            onChange={(event) => {
              modeRegistration.onChange(event)
              setMode(event.target.value)
            }}
          />
        )}
      </FormField>
      {mode === 'online' ? (
        <FormField label={t('employer.meetingLink')} htmlFor="interview-link" required={mode === 'online'} error={errors.meetingLink?.message}>
        {({ errorId }) => <Input id="interview-link" inputMode="url" error={Boolean(errors.meetingLink)} aria-describedby={errorId} {...register('meetingLink')} />}
        </FormField>
      ) : (
        <FormField label={t('employer.interviewAddress')} htmlFor="interview-address" required={mode === 'in_person'} error={errors.address?.message}>
          {({ errorId }) => <Textarea id="interview-address" maxLength={500} error={Boolean(errors.address)} aria-describedby={errorId} {...register('address')} />}
        </FormField>
      )}
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <Button type="submit" loading={isSubmitting} loadingLabel={t('employer.processing')}>{t('employer.scheduleInterview')}</Button>
        {notice && <p role="status" className="text-sm">{notice}</p>}
      </div>
    </form>
  )
}

function InterviewsModule() {
  const { t } = useTranslation()
  const columns = [
    { key: 'candidateName', label: t('employer.candidateFields.name') },
    { key: 'jobTitle', label: t('employer.jobTitle') },
    { key: 'scheduledAt', label: t('employer.scheduledAt') },
    { key: 'mode', label: t('employer.interviewMode') },
  ]
  return (
    <div className="grid gap-6">
      <EmployerResource resourceId="interviews" columns={columns} />
      <section className="grid gap-3" aria-labelledby="interview-form-title">
        <h2 id="interview-form-title" className="text-lg font-semibold">{t('employer.scheduleInterview')}</h2>
        <InterviewForm />
      </section>
    </div>
  )
}

function ViewsChart({ data }) {
  const { t } = useTranslation()
  if (!data?.length) return <ErrorState title={t('employer.views')} description={t('employer.analyticsUnavailable')} />
  return (
    <div role="img" aria-label={t('employer.views')} className="surface h-72 rounded-lg p-4">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="period" />
          <YAxis />
          <Tooltip />
          <Line type="monotone" dataKey="views" stroke="var(--primary)" />
          <Line type="monotone" dataKey="applications" stroke="var(--accent)" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function FunnelChart({ data }) {
  const { t } = useTranslation()
  if (!data?.length) return <ErrorState title={t('employer.conversionFunnel')} description={t('employer.analyticsUnavailable')} />
  return (
    <div role="img" aria-label={t('employer.conversionFunnel')} className="surface h-72 rounded-lg p-4">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="stage" />
          <YAxis />
          <Tooltip />
          <Bar dataKey="count" fill="var(--primary)" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function RecruitmentAnalytics() {
  const { t } = useTranslation()
  return (
    <div className="grid gap-5">
      <p className="text-sm text-neutral-700 dark:text-neutral-200">{t('employer.analyticsUnavailable')}</p>
      <ViewsChart />
      <FunnelChart />
      <ErrorState title={t('employer.timeToHire')} description={t('employer.analyticsUnavailable')} />
    </div>
  )
}

export default function EmployerModules({ moduleId }) {
  const { t } = useTranslation()
  if (moduleId === 'company') return <CompanyProfile />
  if (moduleId === 'profile') return (
    <div className="grid gap-6">
      <section className="surface grid gap-3 rounded-lg p-4 sm:p-6" aria-labelledby="profile-language-title">
        <h2 id="profile-language-title" className="text-lg font-semibold">{t('nav.language')}</h2>
        <LanguageSelector />
      </section>
      <EmployerEditor type="profile" />
    </div>
  )
  if (moduleId === 'job-posting') return <JobPostingWizard />
  if (moduleId === 'jobs') return <JobsModule />
  if (moduleId === 'applicants') return <ApplicationsInbox />
  if (moduleId === 'candidates') return <CandidateSearch />
  if (moduleId === 'interviews') return <InterviewsModule />
  if (moduleId === 'analytics') return <RecruitmentAnalytics />
  return <DataState status="unavailable" resourceId={moduleId || 'notifications'} />
}
