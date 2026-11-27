import { forwardRef, useEffect, useId } from 'react'
import { AlertCircle, Check, ChevronDown, Search, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { formatNumber } from '@/utils/intlFormat'

const buttonStyles = {
  primary: 'bg-primary-600 text-white hover:bg-primary-700 disabled:bg-primary-300',
  secondary: 'border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100',
  accent: 'bg-accent-600 text-white hover:bg-accent-700 disabled:bg-accent-300',
  danger: 'bg-danger text-white hover:bg-red-800 disabled:bg-red-300',
  ghost: 'text-primary-700 hover:bg-primary-50',
}

export function Button({ variant = 'primary', size = 'md', loading, loadingLabel, disabled, children, className = '', ...props }) {
  const { t } = useTranslation()
  const sizes = { sm: 'h-9 px-3 text-sm', md: 'h-11 px-4 text-base', lg: 'h-12 px-5 text-lg' }
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={`inline-flex min-w-0 items-center justify-center gap-2 whitespace-normal break-words text-center leading-snug rounded-md font-semibold transition-colors disabled:cursor-not-allowed ${sizes[size]} ${buttonStyles[variant]} ${className}`}
      {...props}
    >
      {loading && <Spinner label={loadingLabel || t('loading')} compact />}
      {children}
    </button>
  )
}

const controlClass = 'control'

export const Input = forwardRef(function Input({ error, className = '', ...props }, ref) {
  return <input ref={ref} aria-invalid={Boolean(error)} className={`${controlClass} ${error ? 'control-error' : ''} ${className}`} {...props} />
})

export const Textarea = forwardRef(function Textarea({ error, ...props }, ref) {
  return <textarea ref={ref} aria-invalid={Boolean(error)} className={`${controlClass} min-h-28 resize-y ${error ? 'control-error' : ''}`} {...props} />
})

export const Select = forwardRef(function Select({ error, options = [], placeholder, ...props }, ref) {
  return (
    <select ref={ref} aria-invalid={Boolean(error)} className={`${controlClass} ${error ? 'control-error' : ''}`} {...props}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </select>
  )
})

export function Checkbox({ label, error, ...props }) {
  return (
    <label className="flex min-h-11 items-start gap-3">
      <input type="checkbox" aria-invalid={Boolean(error)} className="mt-1 h-5 w-5 rounded border-neutral-400 accent-primary-600" {...props} />
      <span className="text-sm text-neutral-800 dark:text-neutral-100">{label}</span>
    </label>
  )
}

export function Radio({ label, ...props }) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input type="radio" className="h-5 w-5 accent-primary-600" {...props} />
      <span className="text-sm text-neutral-800 dark:text-neutral-100">{label}</span>
    </label>
  )
}

export function Switch({ checked, onChange, label, disabled }) {
  const id = useId()
  return (
    <div className="flex min-h-11 items-center gap-3">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={`relative h-6 w-11 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${checked ? 'bg-primary-600' : 'bg-neutral-400'}`}
      >
        <span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-transform ${checked ? 'left-6' : 'left-1'}`} />
      </button>
      <span className="text-sm font-medium">{label}</span>
    </div>
  )
}

export function FormField({ label, htmlFor, hint, error, required, children }) {
  const hintId = hint ? `${htmlFor}-hint` : undefined
  const errorId = error ? `${htmlFor}-error` : undefined
  return (
    <div className="space-y-2">
      {label && (
        <label htmlFor={htmlFor} className="block text-sm font-semibold text-neutral-900 dark:text-neutral-50">
          {label}{required && <span aria-hidden="true" className="ml-1 text-red-700">*</span>}
        </label>
      )}
      {typeof children === 'function' ? children({ hintId, errorId }) : children}
      {hint && <p id={hintId} className="text-sm text-neutral-600 dark:text-neutral-300">{hint}</p>}
      {error && <p id={errorId} role="alert" className="flex items-center gap-1 text-sm font-medium text-red-700 dark:text-red-300"><AlertCircle size={16} />{error}</p>}
    </div>
  )
}

export function Modal({ open, onClose, title, children, footer, closeLabel = 'Close dialog' }) {
  const titleId = useId()
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement
    const onKey = (event) => event.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose?.()}>
      <section role="dialog" aria-modal="true" aria-labelledby={titleId} className="surface max-h-[90vh] w-full max-w-lg overflow-auto rounded-lg shadow-lg">
        <header className="flex items-center justify-between border-b border-neutral-200 p-4 dark:border-neutral-700">
          <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
          <button type="button" aria-label={closeLabel} onClick={onClose} className="grid h-11 w-11 place-items-center rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-700"><X size={20} /></button>
        </header>
        <div className="p-4">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-neutral-200 p-4 dark:border-neutral-700">{footer}</footer>}
      </section>
    </div>
  )
}

export function ConfirmDialog({ open, onConfirm, onClose, title = 'Confirm action', description, confirmLabel = 'Confirm', cancelLabel = 'Cancel', closeLabel = 'Close dialog', destructive, confirmDisabled = false }) {
  return (
    <Modal open={open} onClose={onClose} title={title} closeLabel={closeLabel} footer={
      <>
        <Button variant="secondary" onClick={onClose}>{cancelLabel}</Button>
        <Button variant={destructive ? 'danger' : 'primary'} disabled={confirmDisabled} onClick={onConfirm}>{confirmLabel}</Button>
      </>
    }>
      <p className="text-neutral-700 dark:text-neutral-200">{description}</p>
    </Modal>
  )
}

export function Drawer({ open, onClose, title, children }) {
  const { t } = useTranslation()
  const titleId = useId()
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 bg-black/50" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose?.()}>
      <aside role="dialog" aria-modal="true" aria-labelledby={titleId} className="surface ml-auto h-full w-full max-w-sm overflow-auto shadow-lg">
        <header className="flex items-center justify-between border-b border-neutral-200 p-4 dark:border-neutral-700">
          <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
          <button type="button" aria-label={t('offline.closeDialog')} onClick={onClose} className="grid h-11 w-11 place-items-center rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-700"><X size={20} /></button>
        </header>
        <div className="p-4">{children}</div>
      </aside>
    </div>
  )
}

export function Dropdown({ trigger, items = [] }) {
  return (
    <details className="relative">
      <summary className="inline-flex h-11 cursor-pointer list-none items-center gap-2 rounded-md border border-neutral-300 px-4 font-semibold">{trigger}<ChevronDown size={16} /></summary>
      <div className="surface absolute right-0 z-20 mt-1 min-w-48 rounded-md p-1 shadow-md">
        {items.map((item) => (
          <button key={item.label} type="button" onClick={item.onClick} className="block min-h-11 w-full rounded px-3 text-left hover:bg-neutral-100 dark:hover:bg-neutral-700">{item.label}</button>
        ))}
      </div>
    </details>
  )
}

export function Tabs({ tabs = [], active, onChange }) {
  return (
    <div>
      <div role="tablist" className="flex overflow-x-auto border-b border-neutral-200 dark:border-neutral-700">
        {tabs.map((tab) => (
          <button key={tab.value} type="button" role="tab" aria-selected={active === tab.value} onClick={() => onChange?.(tab.value)} className={`min-h-11 shrink-0 border-b-2 px-4 font-medium ${active === tab.value ? 'border-primary-600 text-primary-700 dark:text-primary-300' : 'border-transparent text-neutral-600 dark:text-neutral-300'}`}>{tab.label}</button>
        ))}
      </div>
      <div role="tabpanel" className="py-4">{tabs.find((tab) => tab.value === active)?.panel}</div>
    </div>
  )
}

export function Table({ caption, columns = [], rows = [], emptyMessage }) {
  const { t } = useTranslation()
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-neutral-100 text-sm dark:bg-neutral-700">
          <tr>{columns.map((column) => <th key={column.key} scope="col" className="max-w-64 break-words border-b border-neutral-200 px-4 py-3 font-semibold dark:border-neutral-600">{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={columns.length} className="px-4 py-8 text-center text-neutral-600 dark:text-neutral-300">{emptyMessage || t('public.noResults')}</td></tr>
          ) : rows.map((row, rowIndex) => (
            <tr key={row.id || rowIndex} className="border-b border-neutral-200 dark:border-neutral-700">
              {columns.map((column) => <td key={column.key} className="max-w-80 break-words px-4 py-3">{row[column.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ResponsiveTable({ caption, columns = [], rows = [] }) {
  if (!rows.length) return null
  return (
    <>
      <div className="hidden overflow-x-auto sm:block">
        <Table caption={caption} columns={columns} rows={rows} />
      </div>
      <ul className="grid gap-3 sm:hidden" aria-label={caption}>
        {rows.map((row, index) => (
          <li key={row.id || index} className="surface rounded-lg p-4">
            <dl className="grid gap-3">
              {columns.map((column) => (
                <div key={column.key} className="grid gap-1">
                  <dt className="text-sm font-semibold text-neutral-700 dark:text-neutral-200">{column.label}</dt>
                  <dd className="min-w-0 break-words">{row[column.key]}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  )
}

export function Pagination({ page = 1, totalPages, hasNext = false, onChange }) {
  const { t, i18n } = useTranslation()
  const hasKnownTotal = Number.isFinite(totalPages)
  const formattedPage = formatNumber(page, i18n.resolvedLanguage)
  return (
    <nav aria-label={t('public.pagination')} className="flex items-center justify-between gap-3">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onChange?.(page - 1)}>{t('public.previous')}</Button>
      <span className="text-sm text-neutral-700 dark:text-neutral-200" aria-live="polite">
        {hasKnownTotal ? t('public.pageOf', { page: formattedPage, totalPages: formatNumber(totalPages, i18n.resolvedLanguage) }) : t('public.pageNumber', { page: formattedPage })}
      </span>
      <Button variant="secondary" disabled={hasKnownTotal ? page >= totalPages : !hasNext} onClick={() => onChange?.(page + 1)}>{t('public.next')}</Button>
    </nav>
  )
}

export function Badge({ tone = 'neutral', children }) {
  const tones = { neutral: 'bg-neutral-200 text-neutral-800', primary: 'bg-primary-100 text-primary-800', success: 'bg-green-100 text-green-800', warning: 'bg-amber-100 text-amber-900', danger: 'bg-red-100 text-red-800' }
  return <span className={`inline-flex min-h-6 items-center rounded-full px-2.5 text-xs font-bold ${tones[tone]}`}>{children}</span>
}

export function Avatar({ name = '', src, size = 'md' }) {
  const sizes = { sm: 'h-8 w-8 text-xs', md: 'h-11 w-11 text-sm', lg: 'h-16 w-16 text-lg' }
  const initials = name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()
  return (
    <span className={`inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-primary-100 font-bold text-primary-800 ${sizes[size]}`} aria-label={name}>
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : initials}
    </span>
  )
}

export function Card({ title, description, children, footer }) {
  return (
    <article className="surface rounded-lg p-4 shadow-sm">
      {(title || description) && <header className="mb-3"><h3 className="font-semibold">{title}</h3>{description && <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-300">{description}</p>}</header>}
      {children}
      {footer && <footer className="mt-4 border-t border-neutral-200 pt-3 dark:border-neutral-700">{footer}</footer>}
    </article>
  )
}

export function Skeleton({ className = 'h-4 w-full', label }) {
  const { t } = useTranslation()
  return <span aria-label={label || t('loading')} role="status" className={`block animate-pulse rounded bg-neutral-200 dark:bg-neutral-700 ${className}`} />
}

export function Spinner({ label, compact = false }) {
  const { t } = useTranslation()
  const accessibleLabel = label || t('loading')
  return (
    <span role="status" className="inline-flex items-center gap-2">
      <span aria-hidden="true" className={`${compact ? 'h-4 w-4' : 'h-6 w-6'} animate-spin rounded-full border-2 border-current border-r-transparent`} />
      <span className={compact ? 'sr-only' : 'text-sm'}>{accessibleLabel}</span>
    </span>
  )
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="grid min-h-48 place-items-center rounded-lg border border-dashed border-neutral-300 p-6 text-center dark:border-neutral-600">
      <div><h3 className="font-semibold">{title}</h3><p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">{description}</p>{action && <div className="mt-4">{action}</div>}</div>
    </div>
  )
}

export function ErrorState({ title, description, action }) {
  const { t } = useTranslation()
  return (
    <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-5 text-neutral-900 dark:border-red-700 dark:bg-red-950 dark:text-neutral-50">
      <h3 className="flex items-center gap-2 font-semibold"><AlertCircle size={20} />{title || t('genericTitle', { ns: 'errors' })}</h3>
      {description && <p className="mt-2 text-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Toast({ tone = 'neutral', title, description, onClose }) {
  const { t } = useTranslation()
  const tones = { neutral: 'border-neutral-500', success: 'border-green-700', warning: 'border-amber-700', danger: 'border-red-700' }
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`surface flex min-w-72 max-w-sm items-start gap-3 rounded-lg border-l-4 p-4 shadow-lg ${tones[tone]}`}>
      {tone === 'success' && <Check className="mt-0.5 shrink-0" size={18} />}
      <div className="flex-1"><p className="font-semibold">{title}</p>{description && <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-300">{description}</p>}</div>
      {onClose && <button type="button" aria-label={t('offline.closeDialog')} onClick={onClose} className="grid h-11 w-11 -m-3 place-items-center rounded-md"><X size={18} /></button>}
    </div>
  )
}

export function Breadcrumb({ items = [] }) {
  const { t } = useTranslation()
  return (
    <nav aria-label={t('nav.breadcrumb')}>
      <ol className="flex flex-wrap items-center gap-2 text-sm">
        {items.map((item, index) => (
          <li key={item.label} className="flex items-center gap-2">
            {index > 0 && <span aria-hidden="true">/</span>}
            {item.href ? <a href={item.href} className="text-primary-700 underline-offset-4 hover:underline dark:text-primary-300">{item.label}</a> : <span aria-current="page">{item.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  )
}

export function Stepper({ steps = [], activeStep = 0 }) {
  const { t } = useTranslation()
  return (
    <ol className="grid gap-2 sm:grid-cols-3" aria-label={t('progressSteps')}>
      {steps.map((step, index) => (
        <li key={step} className="flex items-center gap-3" aria-current={index === activeStep ? 'step' : undefined}>
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold ${index <= activeStep ? 'bg-primary-600 text-white' : 'bg-neutral-200 text-neutral-700'}`}>{index + 1}</span>
          <span className="text-sm font-medium">{step}</span>
        </li>
      ))}
    </ol>
  )
}

export function ProgressBar({ value = 0, label, tone = 'primary' }) {
  const { t, i18n } = useTranslation()
  const safeValue = Math.max(0, Math.min(100, value))
  const accessibleLabel = label || t('progress')
  const formattedPercent = new Intl.NumberFormat(i18n.resolvedLanguage, { style: 'percent', maximumFractionDigits: 0 }).format(safeValue / 100)
  const colors = { primary: 'bg-primary-600', success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger' }
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm"><span>{accessibleLabel}</span><span>{formattedPercent}</span></div>
      <div role="progressbar" aria-label={accessibleLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={safeValue} className="h-3 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
        <div className={`h-full transition-[width] ${colors[tone]}`} style={{ width: `${safeValue}%` }} />
      </div>
    </div>
  )
}

export function SearchBar({ label, value, onChange, onSubmit, placeholder }) {
  const { t } = useTranslation()
  const searchLabel = label || t('public.search')
  return (
    <form role="search" onSubmit={(event) => { event.preventDefault(); onSubmit?.() }} className="flex gap-2">
      <label className="sr-only" htmlFor="design-search">{searchLabel}</label>
      <div className="relative flex-1">
        <Search aria-hidden="true" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
        <input id="design-search" value={value} onChange={(event) => onChange?.(event.target.value)} placeholder={placeholder || searchLabel} className={`${controlClass} pl-10`} />
      </div>
      <Button type="submit">{searchLabel}</Button>
    </form>
  )
}

export function FilterPanel({ title, children, onClear }) {
  const { t } = useTranslation()
  const filterTitle = title || t('public.filters')
  return (
    <aside aria-label={filterTitle} className="surface rounded-lg p-4">
      <div className="mb-4 flex items-center justify-between"><h3 className="font-semibold">{filterTitle}</h3>{onClear && <button type="button" onClick={onClear} className="min-h-11 text-sm font-semibold text-primary-700 underline dark:text-primary-300">{t('public.clearFilters')}</button>}</div>
      <div className="grid gap-4">{children}</div>
    </aside>
  )
}

export function OfflineBanner({ online = true }) {
  const { t } = useTranslation()
  if (online) return null
  return <div role="status" className="border-b border-amber-700 bg-amber-100 px-4 py-3 text-center text-sm font-semibold text-amber-950">{t('dashboard.offlineBanner')}</div>
}
