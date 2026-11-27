import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { formatCurrency, formatNumber } from '@/utils/intlFormat'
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
  ProgressBar,
  ResponsiveTable,
  Skeleton,
  Textarea,
  Toast,
} from '@components/common'
import { DashboardLayout, PublicLayout } from '@components/layout/Layouts'
import { useAuth } from '@/context/AuthContext'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { OfflineLastUpdated, OnlineOnlyNotice } from '@components/common/OfflineUI'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'
import {
  clearAssessmentDraft,
  loadAssessmentDraft,
  saveAssessmentDraft,
} from '@/utils/assessmentDraft'
import {
  getSavedCourse,
  getSavedCourses,
  removeSavedCourse,
  saveCourseOffline,
} from '@/utils/offlineCourseStore'

function ResourceState({ status = 'unavailable', title, detail, onRetry }) {
  const { t } = useTranslation()
  if (status === 'loading') {
    return (
      <div className="grid gap-3" aria-label={t('training.loading')}>
        <Skeleton className="h-16" label={t('training.loading')} />
        <Skeleton className="h-16" label={t('training.loading')} />
        <Skeleton className="h-16" label={t('training.loading')} />
      </div>
    )
  }
  if (status === 'empty') {
    return <EmptyState title={title || t('training.emptyTitle')} description={detail || t('training.emptyDescription')} />
  }
  return (
    <ErrorState
      title={title || t('training.backendRequiredTitle')}
      description={detail || t('training.backendRequired')}
      action={onRetry && <Button variant="secondary" onClick={onRetry}>{t('training.retry')}</Button>}
    />
  )
}

function CourseFilterForm({ searchParams, updateSearch }) {
  const { t } = useTranslation()
  const schema = z.object({
    keyword: z.string().max(120, t('training.filterTooLong', { max: 120 })),
    category: z.string().max(80, t('training.filterTooLong', { max: 80 })),
    mode: z.string().max(80, t('training.filterTooLong', { max: 80 })),
  })
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      keyword: searchParams.get('courseKeyword') || '',
      category: searchParams.get('courseCategory') || '',
      mode: searchParams.get('courseMode') || '',
    },
  })

  useEffect(() => {
    reset({
      keyword: searchParams.get('courseKeyword') || '',
      category: searchParams.get('courseCategory') || '',
      mode: searchParams.get('courseMode') || '',
    })
  }, [reset, searchParams])

  const clearFilters = () => {
    reset({ keyword: '', category: '', mode: '' })
    updateSearch({ keyword: '', category: '', mode: '' })
  }

  return (
    <FilterPanel title={t('training.filtersTitle')} onClear={clearFilters}>
      <form onSubmit={handleSubmit(updateSearch)} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <FormField label={t('training.keyword')} htmlFor="course-keyword" error={errors.keyword?.message}>
          {({ errorId }) => <Input id="course-keyword" maxLength={120} error={Boolean(errors.keyword)} aria-describedby={errorId} {...register('keyword')} />}
        </FormField>
        <FormField label={t('training.category')} htmlFor="course-category" error={errors.category?.message}>
          {({ errorId }) => <Input id="course-category" maxLength={80} error={Boolean(errors.category)} aria-describedby={errorId} {...register('category')} />}
        </FormField>
        <FormField label={t('training.mode')} htmlFor="course-mode" error={errors.mode?.message}>
          {({ errorId }) => <Input id="course-mode" maxLength={80} error={Boolean(errors.mode)} aria-describedby={errorId} {...register('mode')} />}
        </FormField>
        <div className="sm:col-span-2 lg:col-span-3"><Button type="submit">{t('training.applyFilters')}</Button></div>
      </form>
    </FilterPanel>
  )
}

function SaveOfflineButton({ course, onSaved }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [notice, setNotice] = useState('')
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)

  const saveOffline = async () => {
    setNotice('')
    setSaving(true)
    try {
      await saveCourseOffline(course, user?.id)
      setFailed(false)
      setNotice(t('training.courseSaved'))
      onSaved?.()
    } catch {
      setFailed(true)
      setNotice(t('training.courseSaveFailed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid justify-items-start gap-2">
      <Button variant="secondary" size="sm" loading={saving} loadingLabel={t('training.saving')} onClick={saveOffline}>{t('training.saveOffline')}</Button>
      {notice && <Toast tone={failed ? 'danger' : 'success'} title={notice} />}
    </div>
  )
}

function displayCourseValue(value, t, language = 'en', currency) {
  if (typeof value === 'number') return currency ? formatCurrency(value, currency, language) : formatNumber(value, language)
  return typeof value === 'string' ? value : t('training.notProvided')
}

function CourseRow({ course }) {
  const { t, i18n } = useTranslation()
  const courseId = encodeURIComponent(String(course.id))
  return (
    <li className="grid gap-4 border-b border-neutral-200 py-5 last:border-0 dark:border-neutral-700 sm:grid-cols-[1fr_auto] sm:items-start">
      <div className="grid gap-2">
        <h3 className="text-lg font-semibold">
          <Link className="text-primary-700 underline-offset-4 hover:underline dark:text-primary-300" to={`/training/courses/${courseId}`} state={{ course }}>
            {course.title}
          </Link>
        </h3>
        {typeof course.description === 'string' && course.description && <p className="text-sm text-neutral-700 dark:text-neutral-200">{course.description}</p>}
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div><dt className="inline font-semibold">{t('training.category')}: </dt><dd className="inline">{displayCourseValue(course.category, t, i18n.resolvedLanguage)}</dd></div>
          <div><dt className="inline font-semibold">{t('training.duration')}: </dt><dd className="inline">{displayCourseValue(course.duration, t, i18n.resolvedLanguage)}</dd></div>
          <div><dt className="inline font-semibold">{t('training.mode')}: </dt><dd className="inline">{displayCourseValue(course.mode, t, i18n.resolvedLanguage)}</dd></div>
          <div><dt className="inline font-semibold">{t('training.fee')}: </dt><dd className="inline">{displayCourseValue(course.fee, t, i18n.resolvedLanguage, course.currency)}</dd></div>
          <div><dt className="inline font-semibold">{t('training.institute')}: </dt><dd className="inline">{displayCourseValue(course.institute, t, i18n.resolvedLanguage)}</dd></div>
          <div><dt className="inline font-semibold">{t('training.seats')}: </dt><dd className="inline">{displayCourseValue(course.seats, t, i18n.resolvedLanguage)}</dd></div>
        </dl>
      </div>
      <div className="flex flex-wrap gap-2 sm:flex-col">
        <Link className="inline-flex min-h-11 items-center justify-center rounded-md border border-neutral-300 px-3 text-sm font-semibold text-primary-700 dark:text-primary-300" to={`/training/courses/${courseId}`} state={{ course }}>
          {t('training.viewDetails')}
        </Link>
        <SaveOfflineButton course={course} />
      </div>
    </li>
  )
}

export function TrainingCatalog({ courses, status }) {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const hasInvalidRecords = Array.isArray(courses) && courses.some((course) => (
    !course
    || typeof course !== 'object'
    || course.id === undefined
    || course.id === null
    || typeof course.title !== 'string'
    || course.title.trim() === ''
    || (course.description !== undefined && course.description !== null && typeof course.description !== 'string')
  ))
  const updateSearch = (values) => {
    const next = new URLSearchParams(searchParams)
    const filterKeys = { keyword: 'courseKeyword', category: 'courseCategory', mode: 'courseMode' }
    for (const [field, key] of Object.entries(filterKeys)) {
      const value = values[field].trim()
      if (value) next.set(key, value)
      else next.delete(key)
    }
    next.delete('page')
    setSearchParams(next)
  }
  const filteredCourses = useMemo(() => {
    if (!Array.isArray(courses) || hasInvalidRecords) return []
    const keyword = (searchParams.get('courseKeyword') || '').toLocaleLowerCase()
    const category = (searchParams.get('courseCategory') || '').toLocaleLowerCase()
    const mode = (searchParams.get('courseMode') || '').toLocaleLowerCase()
    return courses.filter((course) => {
      const content = `${course.title || ''} ${course.description || ''} ${course.institute || ''}`.toLocaleLowerCase()
      return content.includes(keyword)
        && String(course.category || '').toLocaleLowerCase().includes(category)
        && String(course.mode || '').toLocaleLowerCase().includes(mode)
    })
  }, [courses, hasInvalidRecords, searchParams])

  return (
    <div className="grid gap-5">
      <CourseFilterForm searchParams={searchParams} updateSearch={updateSearch} />
      {status === 'loading' ? <ResourceState status="loading" /> : !Array.isArray(courses) ? (
        <ResourceState title={t('training.catalogUnavailableTitle')} detail={t('training.catalogUnavailable')} />
      ) : hasInvalidRecords ? (
        <ResourceState title={t('training.invalidCourseDataTitle')} detail={t('training.invalidCourseData')} />
      ) : filteredCourses.length === 0 ? (
        <EmptyState title={t('training.emptyTitle')} description={t('training.emptyDescription')} />
      ) : (
        <ul className="divide-y divide-neutral-200 dark:divide-neutral-700" aria-label={t('training.catalogTitle')}>
          {filteredCourses.map((course) => <CourseRow key={course.id} course={course} />)}
        </ul>
      )}
    </div>
  )
}

function EnrollAction({ courseId }) {
  const { t } = useTranslation()
  const { isAuthenticated } = useAuth()
  const online = useOnlineStatus()
  const [showError, setShowError] = useState(false)
  if (!isAuthenticated) {
    return (
      <div className="grid justify-items-start gap-2">
        {online ? (
          <Link className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary-600 px-4 font-semibold text-white hover:bg-primary-700" to={`/login?next=${encodeURIComponent(`/training/courses/${courseId}`)}`}>{t('training.signInToEnroll')}</Link>
        ) : <Button disabled>{t('training.signInToEnroll')}</Button>}
        <OnlineOnlyNotice online={online} />
      </div>
    )
  }
  return (
    <div className="grid justify-items-start gap-2">
      <Button disabled={!online} onClick={() => setShowError(true)}>{t('training.enroll')}</Button>
      <OnlineOnlyNotice online={online} />
      {showError && <Toast tone="danger" title={t('training.enrollmentUnavailableTitle')} description={t('training.enrollmentUnavailable')} />}
    </div>
  )
}

export function TrainingCourseDetailsPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { courseId } = useParams()
  const location = useLocation()
  const stateCourse = location.state?.course
  const routeCourse = stateCourse
    && typeof stateCourse.title === 'string'
    && String(stateCourse.id) === courseId
    ? stateCourse
    : null
  const [offlineResult, setOfflineResult] = useState({ courseId: null, course: null, status: 'loading', error: false })

  useEffect(() => {
    let active = true
    getSavedCourse(courseId, user?.id)
      .then((savedCourse) => {
        if (!active) return
        setOfflineResult({
          courseId,
          course: savedCourse || null,
          status: savedCourse ? 'ready' : 'unavailable',
          error: false,
        })
      })
      .catch(() => {
        if (!active) return
        setOfflineResult({ courseId, course: null, status: 'unavailable', error: true })
      })
    return () => { active = false }
  }, [courseId, routeCourse, user?.id])

  const course = routeCourse || (offlineResult.courseId === courseId ? offlineResult.course : null)
  const loading = !routeCourse && (offlineResult.courseId !== courseId || offlineResult.status === 'loading')
  const offlineSaved = Boolean(offlineResult.courseId === courseId && offlineResult.course)
  useEffect(() => {
    const title = course?.title || t('training.courseDetails')
    document.title = `${title} | Employment Platform`
    let meta = document.querySelector('meta[name="description"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'description'
      document.head.append(meta)
    }
    meta.content = course?.description || t('training.courseUnavailable')
  }, [course?.description, course?.title, t])

  if (loading) {
    return <PublicLayout><ResourceState status="loading" /></PublicLayout>
  }
  if (!course) {
    return (
      <PublicLayout>
        <ResourceState
          title={offlineResult.error ? t('training.offlineReadFailedTitle') : t('training.courseUnavailableTitle')}
          detail={offlineResult.error ? t('training.offlineReadFailed') : t('training.courseUnavailable')}
        />
      </PublicLayout>
    )
  }

  const syllabus = typeof course.syllabus === 'string'
    ? (course.syllabus.trim() ? [course.syllabus] : [])
    : Array.isArray(course.syllabus)
      ? course.syllabus
      : []
  return (
    <PublicLayout>
      <section className="grid gap-6">
        <header className="grid gap-3">
          <h1 className="text-3xl font-bold">{course.title}</h1>
          <p className="text-neutral-700 dark:text-neutral-200">{typeof course.description === 'string' && course.description ? course.description : t('training.descriptionUnavailable')}</p>
          <Badge tone={offlineSaved ? 'success' : 'neutral'}>
            {offlineSaved ? t('training.offlineAvailable') : t('training.offlineNotSaved')}
          </Badge>
          <OfflineLastUpdated date={offlineResult.courseId === courseId ? offlineResult.course?.cachedAt : null} />
        </header>
        <dl className="grid gap-4 rounded-lg border border-neutral-200 p-4 sm:grid-cols-2 dark:border-neutral-700">
          <div><dt className="font-semibold">{t('training.duration')}</dt><dd>{displayCourseValue(course.duration, t, i18n.resolvedLanguage)}</dd></div>
          <div><dt className="font-semibold">{t('training.mode')}</dt><dd>{displayCourseValue(course.mode, t, i18n.resolvedLanguage)}</dd></div>
          <div><dt className="font-semibold">{t('training.fee')}</dt><dd>{displayCourseValue(course.fee, t, i18n.resolvedLanguage, course.currency)}</dd></div>
          <div><dt className="font-semibold">{t('training.institute')}</dt><dd>{displayCourseValue(course.institute, t, i18n.resolvedLanguage)}</dd></div>
          <div><dt className="font-semibold">{t('training.seats')}</dt><dd>{displayCourseValue(course.seats, t, i18n.resolvedLanguage)}</dd></div>
        </dl>
        <section aria-labelledby="course-syllabus-title">
          <h2 id="course-syllabus-title" className="text-xl font-semibold">{t('training.syllabus')}</h2>
          {syllabus.length ? (
            <ol className="mt-3 list-inside list-decimal space-y-2">
              {syllabus.map((item, index) => (
                <li key={`${course.id}-syllabus-${index}`}>
                  {typeof item === 'string' ? item : typeof item?.title === 'string' ? item.title : t('training.notProvided')}
                </li>
              ))}
            </ol>
          ) : <ResourceState title={t('training.syllabusUnavailableTitle')} detail={t('training.syllabusUnavailable')} />}
        </section>
        <div className="flex flex-wrap gap-3">
          <EnrollAction courseId={encodeURIComponent(String(course.id))} />
          <SaveOfflineButton course={course} onSaved={() => setOfflineResult({
            courseId,
            course: { ...course, offlineSavedAt: new Date().toISOString() },
            status: 'ready',
            error: false,
          })} />
        </div>
      </section>
    </PublicLayout>
  )
}

function SavedCourses() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const userId = user?.id
  const [courses, setCourses] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState(false)
  const [pendingCourse, setPendingCourse] = useState(null)
  const [notice, setNotice] = useState('')

  const refresh = async () => {
    setStatus('loading')
    setError(false)
    try {
      const savedCourses = await getSavedCourses(userId)
      setCourses(savedCourses)
      setStatus(savedCourses.length ? 'ready' : 'empty')
    } catch {
      setError(true)
      setStatus('unavailable')
    }
  }
  useEffect(() => {
    let active = true
    getSavedCourses(userId)
      .then((savedCourses) => {
        if (!active) return
        setCourses(savedCourses)
        setStatus(savedCourses.length ? 'ready' : 'empty')
      })
      .catch(() => {
        if (!active) return
        setError(true)
        setStatus('unavailable')
      })
    return () => { active = false }
  }, [userId])

  const removeCourse = async () => {
    try {
      await removeSavedCourse(pendingCourse.id, userId)
      setPendingCourse(null)
      setNotice(t('training.courseRemoved'))
      await refresh()
    } catch {
      setPendingCourse(null)
      setNotice(t('training.courseRemoveFailed'))
    }
  }

  return (
    <section className="grid gap-4" aria-labelledby="saved-courses-title">
      <h2 id="saved-courses-title" className="text-lg font-semibold">{t('training.savedCoursesTitle')}</h2>
      <p className="text-sm text-neutral-700 dark:text-neutral-200">{t('training.offlineSavedDescription')}</p>
      {status === 'loading' ? <ResourceState status="loading" /> : error ? (
        <ResourceState title={t('training.offlineReadFailedTitle')} detail={t('training.offlineReadFailed')} onRetry={refresh} />
      ) : status === 'empty' ? (
        <EmptyState title={t('training.emptyTitle')} description={t('training.noOfflineCourses')} />
      ) : (
        <ul className="divide-y divide-neutral-200 dark:divide-neutral-700">
          {courses.map((course) => (
            <li key={course.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div>
                <Link className="font-semibold text-primary-700 underline-offset-4 hover:underline dark:text-primary-300" to={`/training/courses/${encodeURIComponent(String(course.id))}`} state={{ course }}>
                  {course.title}
                </Link>
                <p className="text-sm text-neutral-600 dark:text-neutral-300">{course.institute || t('training.notProvided')}</p>
                <OfflineLastUpdated date={course.cachedAt} />
              </div>
              <Button variant="danger" size="sm" onClick={() => setPendingCourse(course)}>{t('training.removeOffline')}</Button>
            </li>
          ))}
        </ul>
      )}
      {notice && <Toast tone="neutral" title={notice} />}
      <ConfirmDialog
        open={Boolean(pendingCourse)}
        onClose={() => setPendingCourse(null)}
        onConfirm={removeCourse}
        title={t('training.removeOffline')}
        description={t('training.confirmRemoveOffline', { title: pendingCourse?.title || '' })}
        confirmLabel={t('training.removeOffline')}
        cancelLabel={t('training.cancel')}
        closeLabel={t('training.closeDialog')}
        destructive
      />
    </section>
  )
}

function TrainingHistory() {
  const { t } = useTranslation()
  const columns = [
    { key: 'course', label: t('training.course') },
    { key: 'institute', label: t('training.institute') },
    { key: 'progress', label: t('training.progress') },
    { key: 'status', label: t('training.status') },
  ]
  return (
    <div className="grid gap-5">
      <ResourceState title={t('training.historyUnavailableTitle')} detail={t('training.historyUnavailable')} />
      <ResponsiveTable caption={t('training.historyTitle')} columns={columns} rows={[]} />
    </div>
  )
}

function TrainingRecordList({ resourceId, columns, rows, title, unavailableTitle, unavailableDetail, status = 'unavailable' }) {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const searchKey = `training_${resourceId}_search`
  const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1)
  const schema = z.object({ search: z.string().max(120, t('training.filterTooLong', { max: 120 })) })
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { search: searchParams.get(searchKey) || '' },
  })

  useEffect(() => {
    reset({ search: searchParams.get(searchKey) || '' })
  }, [reset, searchKey, searchParams])

  const applySearch = ({ search }) => {
    const next = new URLSearchParams(searchParams)
    if (search.trim()) next.set(searchKey, search.trim())
    else next.delete(searchKey)
    next.delete('page')
    setSearchParams(next)
  }
  const updatePage = (nextPage) => {
    const next = new URLSearchParams(searchParams)
    next.set('page', String(nextPage))
    setSearchParams(next)
  }
  const displayRows = Array.isArray(rows) ? rows.map((record) => ({
    ...record,
    actions: <TrainingRecordActions record={record} resourceId={resourceId} />,
  })) : []

  return (
    <section className="grid gap-4" aria-label={title}>
      <h2 className="text-lg font-semibold">{title}</h2>
      <FilterPanel title={t('training.searchRecords')}>
        <form onSubmit={handleSubmit(applySearch)} className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <FormField label={t('training.searchRecords')} htmlFor={`${resourceId}-search`} error={errors.search?.message}>
            {({ errorId }) => <Input id={`${resourceId}-search`} maxLength={120} error={Boolean(errors.search)} aria-describedby={errorId} {...register('search')} />}
          </FormField>
          <Button type="submit">{t('training.applyFilters')}</Button>
        </form>
      </FilterPanel>
      {status === 'loading' ? <ResourceState status="loading" /> : !Array.isArray(rows) ? (
        <ResourceState title={unavailableTitle} detail={unavailableDetail} />
      ) : rows.length === 0 ? (
        <EmptyState title={t('training.emptyTitle')} description={t('training.emptyDescription')} />
      ) : (
        <>
          <ResponsiveTable caption={title} columns={columns} rows={displayRows} />
          <Pagination page={page} hasNext={false} onChange={updatePage} />
        </>
      )}
    </section>
  )
}

function TrainingRecordActions({ record, resourceId }) {
  const { t } = useTranslation()
  const [pendingAction, setPendingAction] = useState('')
  const [notice, setNotice] = useState('')
  const isCourse = resourceId === 'institute-courses'
  const editLabel = t(isCourse ? 'training.editCourse' : 'training.editBatch')
  const destructiveLabel = t(isCourse ? 'training.archiveCourse' : 'training.cancelBatch')
  const unavailable = (action) => {
    setNotice(t('training.actionUnavailable', { action }))
    setPendingAction('')
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="secondary" onClick={() => unavailable(editLabel)}>{editLabel}</Button>
      <Button size="sm" variant="danger" onClick={() => setPendingAction('destructive')}>{destructiveLabel}</Button>
      {notice && <Toast tone="danger" title={notice} />}
      <ConfirmDialog
        open={pendingAction === 'destructive'}
        onClose={() => setPendingAction('')}
        onConfirm={() => unavailable(destructiveLabel)}
        title={t('training.confirmActionTitle', { action: destructiveLabel })}
        description={t('training.confirmActionDescription', { action: destructiveLabel, title: record.title || record.name || '' })}
        confirmLabel={destructiveLabel}
        cancelLabel={t('training.cancel')}
        closeLabel={t('training.closeDialog')}
        destructive
      />
    </div>
  )
}

function getCertificateFileUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') return null
  try {
    const url = new URL(value, globalThis.location?.origin)
    return ['http:', 'https:', 'blob:'].includes(url.protocol) ? url.href : null
  } catch {
    return null
  }
}

function CertificateActions({ certificate }) {
  const { t } = useTranslation()
  const [notice, setNotice] = useState('')
  const fileUrl = getCertificateFileUrl(certificate?.fileUrl)
  return (
    <div className="flex flex-wrap gap-2">
      {fileUrl ? (
        <>
          <a className="inline-flex min-h-11 items-center rounded-md border border-neutral-300 px-3 text-sm font-semibold" href={fileUrl} target="_blank" rel="noreferrer">{t('training.viewCertificate')}</a>
          <a className="inline-flex min-h-11 items-center rounded-md border border-neutral-300 px-3 text-sm font-semibold" href={fileUrl} download>{t('training.downloadCertificate')}</a>
        </>
      ) : <Badge>{t('training.certificateFileUnavailable')}</Badge>}
      <Button size="sm" variant="secondary" onClick={() => setNotice(t('training.verifyUnavailable'))}>{t('training.verifyCertificate')}</Button>
      {notice && <Toast tone="danger" title={notice} />}
    </div>
  )
}

function Certificates({ certificates }) {
  const { t } = useTranslation()
  const columns = [
    { key: 'title', label: t('training.course') },
    { key: 'institute', label: t('training.institute') },
    { key: 'issuedAt', label: t('training.issuedAt') },
    { key: 'actions', label: t('training.actions') },
  ]
  const rows = Array.isArray(certificates) ? certificates.map((certificate) => ({
    ...certificate,
    actions: <CertificateActions certificate={certificate} />,
  })) : []

  return (
    <div className="grid gap-4">
      {Array.isArray(certificates) ? (
        certificates.length ? <ResponsiveTable caption={t('training.certificatesTitle')} columns={columns} rows={rows} /> : (
          <EmptyState title={t('training.emptyTitle')} description={t('training.noCertificates')} />
        )
      ) : <ResourceState title={t('training.certificatesUnavailableTitle')} detail={t('training.certificatesUnavailable')} />}
      <CertificateVerificationForm />
    </div>
  )
}

function CertificateVerificationForm() {
  const { t } = useTranslation()
  const [notice, setNotice] = useState('')
  const schema = z.object({ code: z.string().trim().min(1, t('training.required')).max(120, t('training.filterTooLong', { max: 120 })) })
  const { register, handleSubmit, formState: { errors, isDirty, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { code: '' },
  })
  useUnsavedChanges(isDirty)

  return (
    <form onSubmit={handleSubmit(() => setNotice(t('training.verifyUnavailable')))} className="grid gap-4 rounded-lg border border-neutral-200 p-4 sm:grid-cols-[1fr_auto] sm:items-end dark:border-neutral-700">
      <FormField label={t('training.certificateCode')} htmlFor="certificate-code" required error={errors.code?.message}>
        {({ errorId }) => <Input id="certificate-code" maxLength={120} error={Boolean(errors.code)} aria-describedby={errorId} {...register('code')} />}
      </FormField>
      <Button type="submit" loading={isSubmitting}>{t('training.verifyCertificate')}</Button>
      {notice && <p role="status" className="sm:col-span-2">{notice}</p>}
    </form>
  )
}

function CandidateAssessments() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const assessmentId = searchParams.get('assessmentId')
  const location = useLocation()
  const assessment = location.state?.assessment
  if (assessmentId) return <AssessmentRunner key={assessmentId} assessment={assessment} assessmentId={assessmentId} />
  return <ResourceState title={t('training.assessmentsUnavailableTitle')} detail={t('training.assessmentsUnavailable')} />
}

function AssessmentResult({ result }) {
  const { t } = useTranslation()
  return (
    <section className="grid gap-4" aria-labelledby="assessment-result-title">
      <h2 id="assessment-result-title" className="text-xl font-semibold">{t('training.resultTitle')}</h2>
      <dl className="grid gap-3 sm:grid-cols-2">
        <div><dt className="font-semibold">{t('training.score')}</dt><dd>{result.score ?? t('training.notProvided')}</dd></div>
        <div><dt className="font-semibold">{t('training.resultStatus')}</dt><dd>{result.status || t('training.notProvided')}</dd></div>
      </dl>
      {result.feedback && <p>{result.feedback}</p>}
    </section>
  )
}

function AssessmentRunner({ assessment, assessmentId: providedAssessmentId }) {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const { user } = useAuth()
  const online = useOnlineStatus()
  const assessmentId = providedAssessmentId || searchParams.get('assessmentId') || assessment?.id
  const result = location.state?.result
  const questions = Array.isArray(assessment?.questions) ? assessment.questions : []
  const durationMinutes = Number(assessment?.durationMinutes)
  const hasValidQuestions = questions.length > 0 && questions.every((question) => (
    question
    && (typeof question.id === 'string' || typeof question.id === 'number')
    && typeof question.prompt === 'string'
    && question.prompt.trim() !== ''
    && Array.isArray(question.options)
    && question.options.length > 0
    && question.options.every((option) => (
      option
      && (typeof option.id === 'string' || typeof option.id === 'number')
      && typeof option.label === 'string'
      && option.label.trim() !== ''
    ))
  ))
  const hasValidAssessment = Boolean(
    assessmentId
    && typeof assessment?.title === 'string'
    && assessment.title.trim()
    && hasValidQuestions
    && Number.isInteger(durationMinutes)
    && durationMinutes > 0,
  )
  const [draft, setDraft] = useState(() => {
    const expiresAt = Date.now() + durationMinutes * 60 * 1000
    if (!hasValidAssessment || result) return { answers: {}, expiresAt: null, error: false }
    try {
      const savedDraft = loadAssessmentDraft(assessmentId, undefined, user?.id || 'anonymous')
      return {
        answers: savedDraft?.answers || {},
        expiresAt: savedDraft?.expiresAt ?? expiresAt,
        error: false,
      }
    } catch {
      return { answers: {}, expiresAt, error: true }
    }
  })
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [remainingSeconds, setRemainingSeconds] = useState(() => (
    draft.expiresAt ? Math.max(0, Math.ceil((draft.expiresAt - Date.now()) / 1000)) : 0
  ))
  const [saveError, setSaveError] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const accountId = user?.id || 'anonymous'
  const { answers, expiresAt } = draft

  useUnsavedChanges(hasValidAssessment && !result)

  useEffect(() => {
    if (!expiresAt || result) return undefined
    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000))
      setRemainingSeconds(remaining)
      if (remaining === 0) window.clearInterval(timerId)
    }
    const timerId = window.setInterval(updateRemaining, 1000)
    updateRemaining()
    return () => window.clearInterval(timerId)
  }, [expiresAt, result])

  const updateAnswer = (questionId, answer) => {
    if (remainingSeconds === 0) return
    const nextAnswers = { ...answers, [questionId]: answer }
    setDraft((current) => ({ ...current, answers: nextAnswers }))
    try {
      saveAssessmentDraft(assessmentId, { answers: nextAnswers, expiresAt }, undefined, accountId)
      setSaveError(false)
    } catch {
      setSaveError(true)
    }
  }
  const resetDraft = () => {
    try {
      clearAssessmentDraft(assessmentId, undefined, accountId)
      const nextExpiry = Date.now() + durationMinutes * 60 * 1000
      setDraft({ answers: {}, expiresAt: nextExpiry, error: false })
      setRemainingSeconds(Math.ceil((nextExpiry - Date.now()) / 1000))
      setSaveError(false)
    } catch {
      setSaveError(true)
    }
  }
  const submitAssessment = () => {
    setSubmitError(answeredCount === questions.length ? 'unavailable' : 'incomplete')
  }

  if (!hasValidAssessment) {
    return <ResourceState title={t('training.assessmentsUnavailableTitle')} detail={t('training.assessmentDetailUnavailable')} />
  }
  if (result) return <AssessmentResult result={result} />

  const question = questions[currentQuestion]
  const answeredCount = questions.filter((item) => answers[item.id] !== undefined && answers[item.id] !== '').length
  return (
    <section className="grid gap-5" aria-labelledby="assessment-title">
      <header className="grid gap-3">
        <h2 id="assessment-title" className="text-xl font-semibold">{assessment.title}</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={remainingSeconds ? 'warning' : 'danger'}>
            {t('training.timeRemaining', { time: `${Math.floor(remainingSeconds / 60)}:${String(remainingSeconds % 60).padStart(2, '0')}` })}
          </Badge>
          <ProgressBar value={Math.round((answeredCount / questions.length) * 100)} label={t('training.answerProgress', { answered: answeredCount, total: questions.length })} />
        </div>
      </header>
      {draft.error && (
        <ErrorState title={t('training.draftUnavailableTitle')} description={t('training.draftUnavailable')} action={<Button variant="secondary" onClick={resetDraft}>{t('training.resetDraft')}</Button>} />
      )}
      {saveError ? (
        <ErrorState title={t('training.draftUnavailableTitle')} description={t('training.draftSaveFailed')} />
      ) : (
        <p role="status" className="text-sm text-neutral-700 dark:text-neutral-200">
          {answeredCount ? t('training.draftSaved') : t('training.draftReady')}
        </p>
      )}
      {remainingSeconds === 0 && (
        <ErrorState title={t('training.assessmentExpiredTitle')} description={t('training.assessmentExpired')} />
      )}
      {question && (
        <fieldset className="grid gap-3 rounded-lg border border-neutral-200 p-4 dark:border-neutral-700">
          <legend className="px-2 font-semibold">
            {question.prompt}
            <span className="ml-2 text-sm font-normal text-neutral-600 dark:text-neutral-300">
              {t('training.questionPosition', { current: currentQuestion + 1, total: questions.length })}
            </span>
          </legend>
          {Array.isArray(question.options) && question.options.map((option) => (
            <label key={option.id} className="flex min-h-11 items-center gap-3">
              <input
                type="radio"
                name={`assessment-question-${question.id}`}
                value={option.id}
                checked={answers[question.id] === option.id}
                disabled={remainingSeconds === 0}
                onChange={() => updateAnswer(question.id, option.id)}
                className="h-5 w-5 accent-primary-600"
              />
              <span>{option.label}</span>
            </label>
          ))}
        </fieldset>
      )}
      <OnlineOnlyNotice online={online} />
      <nav className="flex flex-wrap items-center justify-between gap-3" aria-label={t('training.questionNavigation')}>
        <Button variant="secondary" disabled={currentQuestion === 0} onClick={() => setCurrentQuestion((index) => Math.max(0, index - 1))}>{t('training.previousQuestion')}</Button>
        {currentQuestion < questions.length - 1 ? (
          <Button onClick={() => setCurrentQuestion((index) => Math.min(questions.length - 1, index + 1))}>{t('training.nextQuestion')}</Button>
        ) : (
          <Button disabled={remainingSeconds === 0 || !online} onClick={submitAssessment}>{t('training.submitAssessment')}</Button>
        )}
      </nav>
      {submitError === 'incomplete' && <ErrorState title={t('training.assessmentIncompleteTitle')} description={t('training.assessmentIncomplete')} />}
      {submitError === 'unavailable' && <ErrorState title={t('training.resultUnavailableTitle')} description={t('training.resultUnavailable')} />}
    </section>
  )
}

function FormNotice({ message }) {
  return message ? <Toast tone="danger" title={message} /> : null
}

function CourseEditor() {
  const { t } = useTranslation()
  const [notice, setNotice] = useState('')
  const schema = z.object({
    title: z.string().trim().min(1, t('training.required')).max(160, t('training.filterTooLong', { max: 160 })),
    category: z.string().trim().min(1, t('training.required')).max(80, t('training.filterTooLong', { max: 80 })),
    description: z.string().trim().min(1, t('training.required')).max(3000, t('training.filterTooLong', { max: 3000 })),
    duration: z.string().trim().min(1, t('training.required')).max(80, t('training.filterTooLong', { max: 80 })),
    mode: z.string().trim().min(1, t('training.required')).max(80, t('training.filterTooLong', { max: 80 })),
    fee: z.string().trim().min(1, t('training.required')).max(80, t('training.filterTooLong', { max: 80 })),
    seats: z.string().trim().regex(/^\d+$/, t('training.invalidSeats')),
    syllabus: z.string().trim().min(1, t('training.required')).max(5000, t('training.filterTooLong', { max: 5000 })),
  })
  const { register, handleSubmit, formState: { errors, isDirty, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: '', category: '', description: '', duration: '', mode: '', fee: '', seats: '', syllabus: '' },
  })
  useUnsavedChanges(isDirty)
  const onSubmit = () => setNotice(t('training.courseSaveUnavailable'))

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 rounded-lg border border-neutral-200 p-4 sm:p-6 dark:border-neutral-700">
      <FormField label={t('training.courseTitle')} htmlFor="training-course-title" required error={errors.title?.message}>
        {({ errorId }) => <Input id="training-course-title" maxLength={160} error={Boolean(errors.title)} aria-describedby={errorId} {...register('title')} />}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t('training.category')} htmlFor="training-course-category" required error={errors.category?.message}>
          {({ errorId }) => <Input id="training-course-category" maxLength={80} error={Boolean(errors.category)} aria-describedby={errorId} {...register('category')} />}
        </FormField>
        <FormField label={t('training.duration')} htmlFor="training-course-duration" required error={errors.duration?.message}>
          {({ errorId }) => <Input id="training-course-duration" maxLength={80} error={Boolean(errors.duration)} aria-describedby={errorId} {...register('duration')} />}
        </FormField>
        <FormField label={t('training.mode')} htmlFor="training-course-mode" required error={errors.mode?.message}>
          {({ errorId }) => <Input id="training-course-mode" maxLength={80} error={Boolean(errors.mode)} aria-describedby={errorId} {...register('mode')} />}
        </FormField>
        <FormField label={t('training.fee')} htmlFor="training-course-fee" required error={errors.fee?.message}>
          {({ errorId }) => <Input id="training-course-fee" maxLength={80} error={Boolean(errors.fee)} aria-describedby={errorId} {...register('fee')} />}
        </FormField>
        <FormField label={t('training.seats')} htmlFor="training-course-seats" required error={errors.seats?.message}>
          {({ errorId }) => <Input id="training-course-seats" inputMode="numeric" error={Boolean(errors.seats)} aria-describedby={errorId} {...register('seats')} />}
        </FormField>
      </div>
      <FormField label={t('training.courseDescription')} htmlFor="training-course-description" required error={errors.description?.message}>
        {({ errorId }) => <Textarea id="training-course-description" maxLength={3000} error={Boolean(errors.description)} aria-describedby={errorId} {...register('description')} />}
      </FormField>
      <FormField label={t('training.syllabus')} htmlFor="training-course-syllabus" required error={errors.syllabus?.message}>
        {({ errorId }) => <Textarea id="training-course-syllabus" maxLength={5000} error={Boolean(errors.syllabus)} aria-describedby={errorId} {...register('syllabus')} />}
      </FormField>
      <Button type="submit" loading={isSubmitting}>{t('training.saveCourse')}</Button>
      <FormNotice message={notice} />
    </form>
  )
}

function BatchManager() {
  const { t } = useTranslation()
  const [notice, setNotice] = useState('')
  const schema = z.object({
    title: z.string().trim().min(1, t('training.required')).max(160, t('training.filterTooLong', { max: 160 })),
    courseId: z.string().trim().min(1, t('training.required')).max(120, t('training.filterTooLong', { max: 120 })),
    startDate: z.string().min(1, t('training.required')),
    endDate: z.string().min(1, t('training.required')),
    seats: z.string().trim().regex(/^\d+$/, t('training.invalidSeats')),
  }).refine((values) => values.endDate >= values.startDate, { path: ['endDate'], message: t('training.dateOrder') })
  const { register, handleSubmit, formState: { errors, isDirty, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: '', courseId: '', startDate: '', endDate: '', seats: '' },
  })
  useUnsavedChanges(isDirty)

  return (
    <div className="grid gap-5">
      <form onSubmit={handleSubmit(() => setNotice(t('training.batchSaveUnavailable')))} className="grid gap-4 rounded-lg border border-neutral-200 p-4 sm:grid-cols-2 dark:border-neutral-700">
        <FormField label={t('training.batchTitle')} htmlFor="training-batch-title" required error={errors.title?.message}>
          {({ errorId }) => <Input id="training-batch-title" error={Boolean(errors.title)} aria-describedby={errorId} {...register('title')} />}
        </FormField>
        <FormField label={t('training.courseId')} htmlFor="training-batch-course" required error={errors.courseId?.message}>
          {({ errorId }) => <Input id="training-batch-course" error={Boolean(errors.courseId)} aria-describedby={errorId} {...register('courseId')} />}
        </FormField>
        <FormField label={t('training.startDate')} htmlFor="training-batch-start" required error={errors.startDate?.message}>
          {({ errorId }) => <Input id="training-batch-start" type="date" error={Boolean(errors.startDate)} aria-describedby={errorId} {...register('startDate')} />}
        </FormField>
        <FormField label={t('training.endDate')} htmlFor="training-batch-end" required error={errors.endDate?.message}>
          {({ errorId }) => <Input id="training-batch-end" type="date" error={Boolean(errors.endDate)} aria-describedby={errorId} {...register('endDate')} />}
        </FormField>
        <FormField label={t('training.seats')} htmlFor="training-batch-seats" required error={errors.seats?.message}>
          {({ errorId }) => <Input id="training-batch-seats" inputMode="numeric" error={Boolean(errors.seats)} aria-describedby={errorId} {...register('seats')} />}
        </FormField>
        <div className="sm:col-span-2"><Button type="submit" loading={isSubmitting}>{t('training.createBatch')}</Button></div>
        <div className="sm:col-span-2"><FormNotice message={notice} /></div>
      </form>
    </div>
  )
}

function LearnerProgressForm() {
  const { t } = useTranslation()
  const [notice, setNotice] = useState('')
  const schema = z.object({
    learnerId: z.string().trim().min(1, t('training.required')).max(120, t('training.filterTooLong', { max: 120 })),
    courseId: z.string().trim().min(1, t('training.required')).max(120, t('training.filterTooLong', { max: 120 })),
    progress: z.coerce.number().min(0, t('training.invalidProgress')).max(100, t('training.invalidProgress')),
  })
  const { register, handleSubmit, formState: { errors, isDirty, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { learnerId: '', courseId: '', progress: 0 },
  })
  useUnsavedChanges(isDirty)
  return (
    <form onSubmit={handleSubmit(() => setNotice(t('training.progressSaveUnavailable')))} className="grid gap-4 rounded-lg border border-neutral-200 p-4 sm:grid-cols-2 dark:border-neutral-700">
      <FormField label={t('training.learnerId')} htmlFor="learner-progress-id" required error={errors.learnerId?.message}>
        {({ errorId }) => <Input id="learner-progress-id" error={Boolean(errors.learnerId)} aria-describedby={errorId} {...register('learnerId')} />}
      </FormField>
      <FormField label={t('training.courseId')} htmlFor="learner-progress-course" required error={errors.courseId?.message}>
        {({ errorId }) => <Input id="learner-progress-course" error={Boolean(errors.courseId)} aria-describedby={errorId} {...register('courseId')} />}
      </FormField>
      <FormField label={t('training.progressPercent')} htmlFor="learner-progress-value" required error={errors.progress?.message}>
        {({ errorId }) => <Input id="learner-progress-value" type="number" min="0" max="100" error={Boolean(errors.progress)} aria-describedby={errorId} {...register('progress')} />}
      </FormField>
      <div className="flex items-end"><Button type="submit" loading={isSubmitting}>{t('training.markProgress')}</Button></div>
      {notice && <div className="sm:col-span-2"><FormNotice message={notice} /></div>}
    </form>
  )
}

function IssueCertificateForm() {
  const { t } = useTranslation()
  const [notice, setNotice] = useState('')
  const schema = z.object({
    learnerId: z.string().trim().min(1, t('training.required')).max(120, t('training.filterTooLong', { max: 120 })),
    courseId: z.string().trim().min(1, t('training.required')).max(120, t('training.filterTooLong', { max: 120 })),
  })
  const { register, handleSubmit, formState: { errors, isDirty, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { learnerId: '', courseId: '' },
  })
  useUnsavedChanges(isDirty)
  return (
    <form onSubmit={handleSubmit(() => setNotice(t('training.certificateIssueUnavailable')))} className="grid gap-4 rounded-lg border border-neutral-200 p-4 sm:grid-cols-2 dark:border-neutral-700">
      <FormField label={t('training.learnerId')} htmlFor="certificate-learner" required error={errors.learnerId?.message}>
        {({ errorId }) => <Input id="certificate-learner" error={Boolean(errors.learnerId)} aria-describedby={errorId} {...register('learnerId')} />}
      </FormField>
      <FormField label={t('training.courseId')} htmlFor="certificate-course" required error={errors.courseId?.message}>
        {({ errorId }) => <Input id="certificate-course" error={Boolean(errors.courseId)} aria-describedby={errorId} {...register('courseId')} />}
      </FormField>
      <div className="sm:col-span-2"><Button type="submit" loading={isSubmitting}>{t('training.issueCertificate')}</Button></div>
      {notice && <div className="sm:col-span-2"><FormNotice message={notice} /></div>}
    </form>
  )
}

function InstituteModule({ moduleId }) {
  const { t } = useTranslation()
  if (moduleId === 'overview') return <ResourceState title={t('training.instituteOverviewUnavailableTitle')} detail={t('training.instituteOverviewUnavailable')} />
  if (moduleId === 'programs') {
    const columns = [
      { key: 'title', label: t('training.courseTitle') },
      { key: 'category', label: t('training.category') },
      { key: 'status', label: t('training.status') },
      { key: 'actions', label: t('training.actions') },
    ]
    return (
      <div className="grid gap-5">
        <h2 className="text-lg font-semibold">{t('training.manageCourses')}</h2>
        <CourseEditor />
        <TrainingRecordList
          resourceId="institute-courses"
          title={t('training.manageCourses')}
          columns={columns}
          unavailableTitle={t('training.coursesUnavailableTitle')}
          unavailableDetail={t('training.coursesUnavailable')}
        />
      </div>
    )
  }
  if (moduleId === 'batches') {
    const columns = [
      { key: 'title', label: t('training.batchTitle') },
      { key: 'course', label: t('training.course') },
      { key: 'startDate', label: t('training.startDate') },
      { key: 'status', label: t('training.status') },
      { key: 'actions', label: t('training.actions') },
    ]
    return (
      <div className="grid gap-5">
        <BatchManager />
        <TrainingRecordList
          resourceId="institute-batches"
          title={t('training.manageBatches')}
          columns={columns}
          unavailableTitle={t('training.batchesUnavailableTitle')}
          unavailableDetail={t('training.batchesUnavailable')}
        />
      </div>
    )
  }
  if (moduleId === 'learners') {
    const columns = [
      { key: 'name', label: t('training.learner') },
      { key: 'course', label: t('training.course') },
      { key: 'progress', label: t('training.progress') },
      { key: 'status', label: t('training.status') },
    ]
    return (
      <div className="grid gap-5">
        <TrainingRecordList
          resourceId="institute-learners"
          title={t('training.enrolledCandidates')}
          columns={columns}
          unavailableTitle={t('training.learnersUnavailableTitle')}
          unavailableDetail={t('training.learnersUnavailable')}
        />
        <LearnerProgressForm />
      </div>
    )
  }
  if (moduleId === 'certificates') {
    return (
      <div className="grid gap-5">
        <h2 className="text-lg font-semibold">{t('training.issueCertificate')}</h2>
        <IssueCertificateForm />
        <Certificates />
      </div>
    )
  }
  return <ResourceState title={t('training.instituteResourceUnavailableTitle')} detail={t('training.instituteResourceUnavailable')} />
}

function CoordinatorModule({ moduleId }) {
  const { t } = useTranslation()
  const labels = {
    overview: ['training.coordinatorOverviewTitle', 'training.coordinatorOverviewUnavailable'],
    programs: ['training.coordinatorProgramsTitle', 'training.coordinatorProgramsUnavailable'],
    enrollments: ['training.coordinatorEnrollmentsTitle', 'training.coordinatorEnrollmentsUnavailable'],
    participants: ['training.coordinatorParticipantsTitle', 'training.coordinatorParticipantsUnavailable'],
    outcomes: ['training.coordinatorOutcomesTitle', 'training.coordinatorOutcomesUnavailable'],
    regions: ['training.coordinatorRegionsTitle', 'training.coordinatorRegionsUnavailable'],
  }
  const [titleKey, detailKey] = labels[moduleId] || ['training.coordinatorResourceUnavailableTitle', 'training.coordinatorResourceUnavailable']
  return (
    <div className="grid gap-5">
      <ResourceState title={t(titleKey)} detail={t(detailKey)} />
      {moduleId !== 'overview' && <CoordinatorFilters />}
    </div>
  )
}

function CoordinatorFilters() {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const schema = z.object({
    institute: z.string().max(120, t('training.filterTooLong', { max: 120 })),
    region: z.string().max(120, t('training.filterTooLong', { max: 120 })),
    from: z.string(),
    to: z.string(),
  }).refine((values) => !values.from || !values.to || values.to >= values.from, {
    path: ['to'],
    message: t('training.dateOrder'),
  })
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      institute: searchParams.get('institute') || '',
      region: searchParams.get('region') || '',
      from: searchParams.get('from') || '',
      to: searchParams.get('to') || '',
    },
  })
  useEffect(() => {
    reset({
      institute: searchParams.get('institute') || '',
      region: searchParams.get('region') || '',
      from: searchParams.get('from') || '',
      to: searchParams.get('to') || '',
    })
  }, [reset, searchParams])

  const applyFilters = (values) => {
    const next = new URLSearchParams(searchParams)
    for (const key of ['institute', 'region', 'from', 'to']) {
      if (values[key]) next.set(key, values[key].trim())
      else next.delete(key)
    }
    setSearchParams(next)
  }

  return (
    <FilterPanel title={t('training.coordinatorFilters')}>
      <form onSubmit={handleSubmit(applyFilters)} className="grid gap-4 sm:grid-cols-2">
        <FormField label={t('training.institute')} htmlFor="coordinator-institute">
          <Input id="coordinator-institute" maxLength={120} {...register('institute')} />
        </FormField>
        <FormField label={t('training.region')} htmlFor="coordinator-region">
          <Input id="coordinator-region" maxLength={120} {...register('region')} />
        </FormField>
        <FormField label={t('training.from')} htmlFor="coordinator-from">
          <Input id="coordinator-from" type="date" {...register('from')} />
        </FormField>
        <FormField label={t('training.to')} htmlFor="coordinator-to" error={errors.to?.message}>
          {({ errorId }) => <Input id="coordinator-to" type="date" error={Boolean(errors.to)} aria-describedby={errorId} {...register('to')} />}
        </FormField>
        <div className="sm:col-span-2"><Button type="submit">{t('training.applyFilters')}</Button></div>
      </form>
    </FilterPanel>
  )
}

export default function TrainingModules({ viewerRole, moduleId }) {
  const { t } = useTranslation()
  if (viewerRole === 'training_institute') return <InstituteModule moduleId={moduleId} />
  if (viewerRole === 'skill_development_coordinator') return <CoordinatorModule moduleId={moduleId} />
  if (moduleId === 'courses') return <TrainingCatalog />
  if (moduleId === 'saved-courses') return <SavedCourses />
  if (moduleId === 'learning') return <TrainingHistory />
  if (moduleId === 'assessments') return <CandidateAssessments />
  if (moduleId === 'certificates') return <Certificates />
  if (moduleId === 'training') {
    return (
      <div className="grid gap-5">
        <ResourceState title={t('training.recommendationsUnavailableTitle')} detail={t('training.recommendationsUnavailable')} />
        <TrainingCatalog />
      </div>
    )
  }
  return <ResourceState />
}

export function TrainingAssessmentRoute() {
  const { assessmentId } = useParams()
  const location = useLocation()
  const role = 'job_seeker'
  return (
    <DashboardLayout role={role} currentItem={{ labelKey: 'candidate.nav.assessments' }}>
      <div className="px-4 pb-8 pt-5">
        <AssessmentRunner key={assessmentId} assessmentId={assessmentId} assessment={location.state?.assessment} />
      </div>
    </DashboardLayout>
  )
}
