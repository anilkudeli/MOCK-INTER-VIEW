import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useSearchParams } from 'react-router-dom'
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
  Toast,
} from '@components/common'
import { OnlineOnlyNotice } from '@components/common/OfflineUI'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'

const superAdminOnlyModules = new Set(['admins', 'roles', 'audit'])
const userRoles = [
  { value: 'job_seeker', labelKey: 'dashboard.roles.job_seeker' },
  { value: 'employer', labelKey: 'dashboard.roles.employer' },
  { value: 'training_institute', labelKey: 'dashboard.roles.training_institute' },
  { value: 'skill_development_coordinator', labelKey: 'dashboard.roles.skill_development_coordinator' },
  { value: 'admin', labelKey: 'dashboard.roles.admin' },
  { value: 'super_admin', labelKey: 'dashboard.roles.super_admin' },
]
const userFilterFields = [
  { name: 'search', labelKey: 'admin.filters.search', placeholderKey: 'admin.filters.searchPlaceholder', maxLength: 120 },
  {
    name: 'role',
    labelKey: 'admin.filters.role',
    placeholderKey: 'admin.filters.anyRole',
    options: userRoles,
  },
  {
    name: 'status',
    labelKey: 'admin.filters.status',
    placeholderKey: 'admin.filters.anyStatus',
    options: [
      { value: 'active', labelKey: 'admin.status.active' },
      { value: 'inactive', labelKey: 'admin.status.inactive' },
      { value: 'pending', labelKey: 'admin.status.pending' },
    ],
  },
]

const metrics = [
  ['totalUsers', 'admin.metrics.totalUsers'],
  ['jobSeekers', 'admin.metrics.jobSeekers'],
  ['employers', 'admin.metrics.employers'],
  ['vacancies', 'admin.metrics.vacancies'],
  ['applications', 'admin.metrics.applications'],
  ['trainingPrograms', 'admin.metrics.trainingPrograms'],
  ['trainingParticipants', 'admin.metrics.trainingParticipants'],
]

function AdminDataState({ status, resourceId }) {
  const { t } = useTranslation()
  if (status === 'loading') {
    return (
      <div className="grid gap-3" aria-label={t('admin.loading')}>
        <Skeleton className="h-16" label={t('admin.loading')} />
        <Skeleton className="h-16" label={t('admin.loading')} />
        <Skeleton className="h-16" label={t('admin.loading')} />
      </div>
    )
  }
  if (status === 'empty') {
    return <EmptyState title={t('admin.emptyTitle')} description={t(`admin.resources.${resourceId}`)} />
  }
  return <ErrorState title={t('admin.apiUnavailableTitle')} description={t(`admin.resources.${resourceId}`)} />
}

function AdminFilters({ resourceId, fields }) {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const schema = z.object(Object.fromEntries(fields.map((field) => [
    field.name,
    z.string().max(field.maxLength || 120, t('admin.valueTooLong', { max: field.maxLength || 120 })),
  ])))
  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: Object.fromEntries(fields.map((field) => [
      field.name,
      searchParams.get(`admin_${field.name}`) || '',
    ])),
  })

  useUnsavedChanges(isDirty)

  useEffect(() => {
    reset(Object.fromEntries(fields.map((field) => [
      field.name,
      searchParams.get(`admin_${field.name}`) || '',
    ])))
  }, [fields, reset, searchParams])

  const applyFilters = (values) => {
    const next = new URLSearchParams(searchParams)
    for (const field of fields) {
      const key = `admin_${field.name}`
      const value = values[field.name].trim()
      if (value) next.set(key, value)
      else next.delete(key)
    }
    next.delete('page')
    setSearchParams(next)
  }

  const clearFilters = () => {
    const cleared = Object.fromEntries(fields.map((field) => [field.name, '']))
    reset(cleared)
    applyFilters(cleared)
  }

  return (
    <FilterPanel title={t('admin.filters.title')} onClear={clearFilters}>
      <form onSubmit={handleSubmit(applyFilters)} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map((field) => {
          const id = `admin-${resourceId}-${field.name}`
          const error = errors[field.name]?.message
          return (
            <FormField key={field.name} label={t(field.labelKey)} htmlFor={id} error={error}>
              {({ errorId }) => (
                field.options ? (
                  <Select
                    id={id}
                    placeholder={t(field.placeholderKey)}
                    options={field.options.map((option) => ({ value: option.value, label: t(option.labelKey) }))}
                    error={Boolean(error)}
                    aria-describedby={errorId}
                    {...register(field.name)}
                  />
                ) : (
                  <Input
                    id={id}
                    maxLength={field.maxLength}
                    placeholder={t(field.placeholderKey)}
                    error={Boolean(error)}
                    aria-describedby={errorId}
                    {...register(field.name)}
                  />
                )
              )}
            </FormField>
          )
        })}
        <div className="sm:col-span-2 lg:col-span-3"><Button type="submit">{t('admin.filters.apply')}</Button></div>
      </form>
    </FilterPanel>
  )
}

function AdminResource({ resourceId, columns, rows = [], filterFields, status = 'unavailable' }) {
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
      {filterFields?.length > 0 && <AdminFilters resourceId={resourceId} fields={filterFields} />}
      <AdminDataState status={status} resourceId={resourceId} />
      <ResponsiveTable caption={t(`admin.tableCaptions.${resourceId}`)} columns={columns} rows={rows} />
      <Pagination page={page} hasNext={false} onChange={updatePage} />
    </div>
  )
}

function AdminToast({ message, onClose }) {
  const { t } = useTranslation()
  if (!message) return null
  return (
    <Toast
      tone="danger"
      title={t('admin.actionUnavailableTitle')}
      description={message}
      onClose={onClose}
    />
  )
}

function AdminActionButton({ disabled = false, ...props }) {
  const { t } = useTranslation()
  const online = useOnlineStatus()
  return (
    <Button
      {...props}
      disabled={!online || disabled}
      title={!online ? t('offline.operationRequiresInternet') : props.title}
    />
  )
}

function ConfirmedActions({ subject, actions }) {
  const { t } = useTranslation()
  const online = useOnlineStatus()
  const [pendingAction, setPendingAction] = useState(null)
  const [notice, setNotice] = useState('')

  const confirm = () => {
    setNotice(t('admin.mutationUnavailable', { action: pendingAction.label }))
    setPendingAction(null)
  }

  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((action) => (
        <AdminActionButton
          key={action.id}
          size="sm"
          variant={action.destructive ? 'danger' : 'secondary'}
          onClick={() => setPendingAction(action)}
        >
          {action.label}
        </AdminActionButton>
      ))}
      <AdminToast message={notice} onClose={() => setNotice('')} />
      <ConfirmDialog
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        onConfirm={confirm}
        title={t('admin.confirmTitle', { action: pendingAction?.label || '' })}
        description={t('admin.confirmDescription', { action: pendingAction?.label || '', subject })}
        confirmLabel={pendingAction?.label || t('admin.confirm')}
        cancelLabel={t('admin.cancel')}
        closeLabel={t('admin.closeDialog')}
        destructive={pendingAction?.destructive}
        confirmDisabled={!online}
      />
    </div>
  )
}

function UserActions({ user, viewerRole }) {
  const { t } = useTranslation()
  const online = useOnlineStatus()
  const [pendingAction, setPendingAction] = useState('')
  const [nextRole, setNextRole] = useState('')
  const [roleError, setRoleError] = useState('')
  const [notice, setNotice] = useState('')
  const isSuperAdmin = viewerRole === 'super_admin'
  const isProtectedAdmin = ['admin', 'super_admin'].includes(user.role) && !isSuperAdmin
  const selectableRoles = isSuperAdmin ? userRoles : userRoles.filter((item) => !['admin', 'super_admin'].includes(item.value))
  const actionLabels = {
    activate: t('admin.actions.activate'),
    deactivate: t('admin.actions.deactivate'),
    role: t('admin.actions.changeRole'),
  }

  if (isProtectedAdmin) return <Badge>{t('admin.protectedAdmin')}</Badge>

  const closeDialog = () => {
    setPendingAction('')
    setNextRole('')
    setRoleError('')
  }

  const confirm = () => {
    if (pendingAction === 'role' && !nextRole) {
      setRoleError(t('admin.roleRequired'))
      return
    }
    setNotice(t('admin.mutationUnavailable', { action: actionLabels[pendingAction] }))
    closeDialog()
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <AdminActionButton
          size="sm"
          variant={user.status === 'active' ? 'danger' : 'secondary'}
          onClick={() => setPendingAction(user.status === 'active' ? 'deactivate' : 'activate')}
        >
          {user.status === 'active' ? actionLabels.deactivate : actionLabels.activate}
        </AdminActionButton>
        <AdminActionButton size="sm" variant="secondary" onClick={() => setPendingAction('role')}>
          {actionLabels.role}
        </AdminActionButton>
      </div>
      <AdminToast message={notice} onClose={() => setNotice('')} />
      <ConfirmDialog
        open={Boolean(pendingAction)}
        onClose={closeDialog}
        onConfirm={confirm}
        title={t('admin.confirmTitle', { action: actionLabels[pendingAction] || '' })}
        description={t('admin.confirmDescription', { action: actionLabels[pendingAction] || '', subject: user.name })}
        confirmLabel={actionLabels[pendingAction] || t('admin.confirm')}
        cancelLabel={t('admin.cancel')}
        closeLabel={t('admin.closeDialog')}
        destructive={pendingAction === 'deactivate'}
        confirmDisabled={!online}
      >
        {pendingAction === 'role' && (
          <FormField label={t('admin.actions.newRole')} htmlFor={`user-role-${user.id}`} required error={roleError}>
            <Select
              id={`user-role-${user.id}`}
              placeholder={t('admin.actions.selectRole')}
              options={selectableRoles.map((item) => ({ value: item.value, label: t(item.labelKey) }))}
              value={nextRole}
              error={Boolean(roleError)}
              onChange={(event) => {
                setNextRole(event.target.value)
                setRoleError('')
              }}
            />
          </FormField>
        )}
      </ConfirmDialog>
    </div>
  )
}

function VerificationActions({ employer }) {
  const { t } = useTranslation()
  const online = useOnlineStatus()
  const [pendingAction, setPendingAction] = useState('')
  const [notice, setNotice] = useState('')
  const reasonSchema = z.object({
    reason: z.string().max(1000, t('admin.valueTooLong', { max: 1000 })),
  }).refine(
    (values) => pendingAction !== 'reject' || Boolean(values.reason.trim()),
    { path: ['reason'], message: t('admin.verification.reasonRequired') },
  )
  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(reasonSchema),
    defaultValues: { reason: '' },
  })

  useUnsavedChanges(pendingAction === 'reject' && isDirty)

  const closeDialog = () => {
    setPendingAction('')
    reset()
  }
  const confirm = handleSubmit(() => {
    setNotice(t('admin.mutationUnavailable', {
      action: pendingAction === 'approve' ? t('admin.verification.approve') : t('admin.verification.reject'),
    }))
    closeDialog()
  })
  const actionLabel = pendingAction === 'approve'
    ? t('admin.verification.approve')
    : t('admin.verification.reject')

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <AdminActionButton size="sm" onClick={() => setPendingAction('approve')}>{t('admin.verification.approve')}</AdminActionButton>
        <AdminActionButton size="sm" variant="danger" onClick={() => setPendingAction('reject')}>{t('admin.verification.reject')}</AdminActionButton>
      </div>
      <AdminToast message={notice} onClose={() => setNotice('')} />
      <ConfirmDialog
        open={Boolean(pendingAction)}
        onClose={closeDialog}
        onConfirm={confirm}
        title={t('admin.confirmTitle', { action: actionLabel })}
        description={t('admin.confirmDescription', { action: actionLabel, subject: employer.name })}
        confirmLabel={actionLabel}
        cancelLabel={t('admin.cancel')}
        closeLabel={t('admin.closeDialog')}
        destructive={pendingAction === 'reject'}
        confirmDisabled={!online}
      >
        {pendingAction === 'reject' && (
          <FormField label={t('admin.verification.reason')} htmlFor={`verification-reason-${employer.id}`} required error={errors.reason?.message}>
            {({ errorId }) => (
              <Textarea
                id={`verification-reason-${employer.id}`}
                maxLength={1000}
                error={Boolean(errors.reason)}
                aria-describedby={errorId}
                {...register('reason')}
              />
            )}
          </FormField>
        )}
      </ConfirmDialog>
    </div>
  )
}

function AdminOverview() {
  const { t } = useTranslation()
  return (
    <div className="grid gap-6">
      <ErrorState title={t('admin.overviewUnavailableTitle')} description={t('admin.overviewUnavailable')} />
      <section aria-labelledby="admin-metrics-title">
        <h2 id="admin-metrics-title" className="mb-3 text-lg font-semibold">{t('admin.metrics.title')}</h2>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {metrics.map(([id, labelKey]) => (
            <div key={id} className="surface grid gap-2 rounded-lg p-4">
              <dt className="font-medium">{t(labelKey)}</dt>
              <dd><Badge tone="warning">{t('admin.valueUnavailable')}</Badge></dd>
            </div>
          ))}
        </dl>
      </section>
      <TrendChart />
    </div>
  )
}

function TrendChart({ data }) {
  const { t } = useTranslation()
  if (!Array.isArray(data) || data.length === 0) {
    return <ErrorState title={t('admin.trendsTitle')} description={t('admin.trendsUnavailable')} />
  }
  return (
    <div role="img" aria-label={t('admin.trendsTitle')} className="surface h-80 rounded-lg p-4">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="date" />
          <YAxis />
          <Tooltip />
          <Line type="monotone" dataKey="users" stroke="var(--primary)" />
          <Line type="monotone" dataKey="vacancies" stroke="var(--accent)" />
          <Line type="monotone" dataKey="applications" stroke="var(--success)" />
          <Line type="monotone" dataKey="training" stroke="var(--warning)" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function UserManagement({ viewerRole, resourceId = 'users' }) {
  const { t } = useTranslation()
  const users = []
  const columns = [
    { key: 'name', label: t('admin.userFields.name') },
    { key: 'email', label: t('admin.userFields.email') },
    { key: 'roleLabel', label: t('admin.filters.role') },
    { key: 'statusLabel', label: t('admin.filters.status') },
    { key: 'actions', label: t('admin.actions.title') },
  ]
  const rows = users.map((user) => ({
    ...user,
    roleLabel: t(`dashboard.roles.${user.role}`),
    statusLabel: t(`admin.status.${user.status}`),
    actions: <UserActions user={user} viewerRole={viewerRole} />,
  }))

  return (
    <AdminResource
      resourceId={resourceId}
      columns={columns}
      rows={rows}
      filterFields={userFilterFields}
    />
  )
}

function EmployerVerificationQueue() {
  const { t } = useTranslation()
  const employers = []
  const columns = [
    { key: 'name', label: t('admin.employerFields.name') },
    { key: 'submittedAt', label: t('admin.employerFields.submittedAt') },
    { key: 'status', label: t('admin.filters.status') },
    { key: 'actions', label: t('admin.actions.title') },
  ]
  const rows = employers.map((employer) => ({
    ...employer,
    status: t(`admin.status.${employer.status}`),
    actions: <VerificationActions employer={employer} />,
  }))

  return <AdminResource resourceId="employers" columns={columns} rows={rows} />
}

function ModerationModule({ resourceId }) {
  const { t } = useTranslation()
  const data = []
  const columns = [
    { key: 'title', label: t(resourceId === 'jobs' ? 'admin.jobFields.title' : 'admin.trainingFields.title') },
    { key: 'owner', label: t(resourceId === 'jobs' ? 'admin.jobFields.employer' : 'admin.trainingFields.institute') },
    { key: 'status', label: t('admin.filters.status') },
    { key: 'actions', label: t('admin.actions.title') },
  ]
  const actions = resourceId === 'jobs'
    ? [
      { id: 'approve', label: t('admin.actions.approve'), destructive: false },
      { id: 'reject', label: t('admin.actions.reject'), destructive: true },
      { id: 'remove', label: t('admin.actions.remove'), destructive: true },
    ]
    : [
      { id: 'edit', label: t('admin.actions.edit'), destructive: false },
      { id: 'approve', label: t('admin.actions.approve'), destructive: false },
      { id: 'suspend', label: t('admin.actions.suspend'), destructive: true },
    ]
  const rows = data.map((record) => ({
    ...record,
    actions: <ConfirmedActions subject={record.title} actions={actions} />,
  }))
  const fields = [
    { name: 'search', labelKey: 'admin.filters.search', placeholderKey: 'admin.filters.searchPlaceholder', maxLength: 120 },
  ]

  return <AdminResource resourceId={resourceId} columns={columns} rows={rows} filterFields={fields} />
}

function FeedbackManagement() {
  const { t } = useTranslation()
  const feedback = []
  const columns = [
    { key: 'subject', label: t('admin.feedbackFields.subject') },
    { key: 'submittedAt', label: t('admin.feedbackFields.submittedAt') },
    { key: 'status', label: t('admin.filters.status') },
    {
      key: 'actions',
      label: t('admin.actions.title'),
    },
  ]
  const rows = feedback.map((item) => ({
    ...item,
    actions: (
      <ConfirmedActions
        subject={item.subject}
        actions={[
          { id: 'resolve', label: t('admin.actions.resolve'), destructive: false },
          { id: 'delete', label: t('admin.actions.remove'), destructive: true },
        ]}
      />
    ),
  }))
  return <AdminResource resourceId="feedback" columns={columns} rows={rows} />
}

function ReportDateFilters() {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const schema = z.object({
    from: z.string(),
    to: z.string(),
  }).refine((values) => !values.from || !values.to || values.from <= values.to, {
    path: ['to'],
    message: t('admin.dateOrder'),
  })
  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { from: searchParams.get('from') || '', to: searchParams.get('to') || '' },
  })

  useUnsavedChanges(isDirty)

  useEffect(() => {
    reset({ from: searchParams.get('from') || '', to: searchParams.get('to') || '' })
  }, [reset, searchParams])

  const applyDates = ({ from, to }) => {
    const next = new URLSearchParams(searchParams)
    if (from) next.set('from', from)
    else next.delete('from')
    if (to) next.set('to', to)
    else next.delete('to')
    setSearchParams(next)
  }

  return (
    <FilterPanel title={t('admin.dateRange.title')}>
      <form onSubmit={handleSubmit(applyDates)} className="grid gap-4 sm:grid-cols-2">
        <FormField label={t('admin.dateRange.from')} htmlFor="admin-date-from">
          <Input id="admin-date-from" type="date" {...register('from')} />
        </FormField>
        <FormField label={t('admin.dateRange.to')} htmlFor="admin-date-to" error={errors.to?.message}>
          {({ errorId }) => <Input id="admin-date-to" type="date" error={Boolean(errors.to)} aria-describedby={errorId} {...register('to')} />}
        </FormField>
        <div className="sm:col-span-2"><Button type="submit">{t('admin.dateRange.apply')}</Button></div>
      </form>
    </FilterPanel>
  )
}

function csvCell(value) {
  const text = String(value ?? '')
  const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safeText.replace(/"/g, '""')}"`
}

function ReportsAndAnalytics() {
  const { t } = useTranslation()
  const [notice, setNotice] = useState('')
  const reportRows = []
  const reportColumns = [
    { key: 'date', label: t('admin.reports.date') },
    { key: 'users', label: t('admin.metrics.totalUsers') },
    { key: 'vacancies', label: t('admin.metrics.vacancies') },
    { key: 'applications', label: t('admin.metrics.applications') },
  ]
  const exportCsv = () => {
    if (!reportRows.length) {
      setNotice(t('admin.exportUnavailable'))
      return
    }
    const csv = [
      reportColumns.map((column) => csvCell(column.label)).join(','),
      ...reportRows.map((row) => reportColumns.map((column) => csvCell(row[column.key])).join(',')),
    ].join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'admin-report.csv'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
    setNotice(t('admin.exportReady'))
  }

  return (
    <div className="grid gap-5">
      <ReportDateFilters />
      <div className="flex flex-wrap items-center gap-3">
        <AdminActionButton onClick={exportCsv}>{t('admin.exportCsv')}</AdminActionButton>
        {notice && <AdminToast message={notice} onClose={() => setNotice('')} />}
      </div>
      <ErrorState title={t('admin.reports.title')} description={t('admin.reports.unavailable')} />
      <TrendChart />
    </div>
  )
}

function AdminModules({ role, moduleId }) {
  const { t } = useTranslation()
  const online = useOnlineStatus()
  if (superAdminOnlyModules.has(moduleId) && role !== 'super_admin') {
    return <ErrorState title={t('admin.superAdminOnlyTitle')} description={t('admin.superAdminOnlyDescription')} />
  }

  let content
  if (moduleId === 'overview') content = <AdminOverview />
  else if (moduleId === 'users') content = <UserManagement viewerRole={role} />
  else if (moduleId === 'admins') content = <UserManagement viewerRole="super_admin" resourceId="admins" />
  else if (moduleId === 'employers') content = <EmployerVerificationQueue />
  else if (moduleId === 'jobs' || moduleId === 'training') content = <ModerationModule resourceId={moduleId} />
  else if (moduleId === 'reports') content = <ReportsAndAnalytics />
  else if (moduleId === 'feedback') content = <FeedbackManagement />
  else content = <AdminDataState status="unavailable" resourceId={moduleId || 'settings'} />

  return (
    <div className="grid gap-4">
      <OnlineOnlyNotice online={online} />
      {content}
    </div>
  )
}

export default AdminModules
