import {
  Bell, Bookmark, BriefcaseBusiness, Building2, ChartNoAxesColumn, FileText,
  GraduationCap, LayoutDashboard, Menu, Search, Settings, Shield, UserRound, Users,
  Wifi, WifiOff, X,
} from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, NavLink, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import roleConfig from '@/routes/roleConfig'
import { Avatar, Breadcrumb, Dropdown } from '@components/common'
import LanguageSelector from '@components/common/LanguageSelector'
import { UnsavedChangesContext } from '@/hooks/useUnsavedChanges'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'

const navigationIcons = {
  overview: LayoutDashboard,
  users: Users,
  roles: Shield,
  reports: ChartNoAxesColumn,
  settings: Settings,
  employers: Building2,
  jobs: BriefcaseBusiness,
  applicants: Users,
  company: Building2,
  findJobs: Search,
  applications: FileText,
  saved: Bookmark,
  training: GraduationCap,
  profile: UserRound,
  programs: GraduationCap,
  learners: Users,
  instructors: UserRound,
  skillPrograms: GraduationCap,
  participants: Users,
  outcomes: ChartNoAxesColumn,
  regions: Building2,
}

export function PublicLayout({ children }) {
  const { t } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)
  const links = [
    ['/about', t('nav.about')],
    ['/jobs', t('nav.jobs')],
    ['/companies', t('nav.companies')],
    ['/training', t('nav.training')],
    ['/skills-development', t('nav.skills')],
    ['/career-guidance', t('nav.guidance')],
    ['/contact', t('nav.contact')],
    ['/login', t('auth.login')],
    ['/register', t('auth.registerTitle')],
  ]
  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 dark:bg-neutral-900 dark:text-neutral-50">
      <header className="border-b border-neutral-200 bg-white px-4 dark:border-neutral-700 dark:bg-neutral-800">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4">
          <Link to="/" className="flex shrink-0 items-center gap-2 font-bold text-primary-700 dark:text-primary-300"><BriefcaseBusiness size={22} />{t('nav.brand')}</Link>
          <button type="button" aria-label={t('nav.menu')} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="grid h-11 w-11 place-items-center rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-700 md:hidden">
            {menuOpen ? <X /> : <Menu />}
          </button>
          <nav aria-label={t('nav.menu')} className={`${menuOpen ? 'flex' : 'hidden'} absolute left-0 right-0 top-16 z-40 flex-col border-b border-neutral-200 bg-white p-3 dark:border-neutral-700 dark:bg-neutral-800 md:static md:flex md:flex-row md:flex-wrap md:items-center md:justify-end md:border-0 md:bg-transparent md:p-0`}>
            {links.map(([href, label]) => (
              <Link key={href} to={href} onClick={() => setMenuOpen(false)} className="inline-flex min-h-11 items-center rounded px-3 text-sm font-medium underline-offset-4 hover:bg-neutral-100 hover:underline dark:hover:bg-neutral-700">{label}</Link>
            ))}
            <Link to="/design-system" onClick={() => setMenuOpen(false)} className="inline-flex min-h-11 items-center rounded px-3 text-sm font-medium underline-offset-4 hover:bg-neutral-100 hover:underline dark:hover:bg-neutral-700">{t('nav.designSystem')}</Link>
            <LanguageSelector className="px-3" />
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8">{children}</main>
      <footer className="border-t border-neutral-200 px-4 py-6 text-sm text-neutral-600 dark:border-neutral-700 dark:text-neutral-300">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span>{t('nav.footer')}</span>
          <nav aria-label={t('nav.legal')} className="flex flex-wrap gap-4">
            <Link to="/privacy-policy" className="min-h-11 inline-flex items-center underline-offset-4 hover:underline">{t('nav.privacy')}</Link>
            <Link to="/terms" className="min-h-11 inline-flex items-center underline-offset-4 hover:underline">{t('nav.terms')}</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}

export function AuthLayout({ children }) {
  const { t } = useTranslation()
  return (
    <main className="grid min-h-screen place-items-center bg-neutral-100 p-4 dark:bg-neutral-900">
      <section className="surface w-full max-w-md rounded-lg p-6 shadow-md" aria-label={t('auth.authentication')}>{children}</section>
    </main>
  )
}

export function DashboardLayout({ children, role, currentItem }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const config = roleConfig[role]
  const items = config?.navigation || []
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const online = useOnlineStatus()
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const [dirtyForms, setDirtyForms] = useState(() => new Set())
  const hasUnsavedChanges = dirtyForms.size > 0
  const profileItem = items.find((item) => item.id === 'profile') || items[0]

  const updateUnsavedForm = useCallback((formId, isDirty) => {
    setDirtyForms((current) => {
      if (current.has(formId) === isDirty) return current
      const next = new Set(current)
      if (isDirty) next.add(formId)
      else next.delete(formId)
      return next
    })
  }, [])

  const navigateSafely = (path) => {
    if (hasUnsavedChanges && !window.confirm(t('dashboard.unsavedChanges'))) return
    setDrawerOpen(false)
    navigate(path)
  }

  const onSearch = (event) => {
    event.preventDefault()
    const next = new URLSearchParams(searchParams)
    if (query.trim()) next.set('q', query.trim())
    else next.delete('q')
    setSearchParams(next)
  }

  const nav = (
    <nav aria-label={t('dashboard.navigation')} className="space-y-1">
      {items.map((item) => {
        const Icon = navigationIcons[item.icon] || LayoutDashboard
        return (
          <NavLink
            key={item.id}
            to={item.path}
            end
            onClick={(event) => {
              if (hasUnsavedChanges && !window.confirm(t('dashboard.unsavedChanges'))) {
                event.preventDefault()
                return
              }
              setDrawerOpen(false)
            }}
            className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-md px-3 font-medium ${isActive ? 'bg-primary-50 text-primary-800 dark:bg-primary-900 dark:text-primary-100' : 'hover:bg-neutral-100 dark:hover:bg-neutral-700'}`}
          >
            <Icon size={18} aria-hidden="true" />
            {t(item.labelKey)}
          </NavLink>
        )
      })}
    </nav>
  )

  const breadcrumbs = [
    { label: t(config?.labelKey || 'nav.brand'), href: config?.basePath || '/' },
    { label: t(currentItem?.labelKey || 'dashboard.nav.overview') },
  ]

  return (
    <UnsavedChangesContext.Provider value={updateUnsavedForm}>
    <div className="min-h-screen bg-neutral-50 text-neutral-900 dark:bg-neutral-900 dark:text-neutral-50">
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white px-3 dark:border-neutral-700 dark:bg-neutral-800 sm:px-4">
        <div className="mx-auto flex min-h-16 max-w-[1600px] items-center gap-2">
          <button type="button" aria-label={t('dashboard.openNavigation')} aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)} className="grid h-11 w-11 shrink-0 place-items-center rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-700 lg:hidden"><Menu /></button>
          <span className="hidden shrink-0 items-center gap-2 font-semibold lg:flex"><BriefcaseBusiness size={19} />{t(config?.labelKey || 'nav.brand')}</span>
          <form role="search" onSubmit={onSearch} className="relative min-w-0 flex-1 lg:mx-8 lg:max-w-md">
            <label htmlFor="dashboard-search" className="sr-only">{t('dashboard.search')}</label>
            <Search size={18} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
            <input id="dashboard-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('dashboard.search')} className="control pl-10" />
          </form>
          <span role="status" className="hidden shrink-0 items-center gap-1.5 text-sm sm:flex">
            {online ? <Wifi size={18} aria-hidden="true" className="text-green-700" /> : <WifiOff size={18} aria-hidden="true" className="text-amber-800" />}
            <span className="sr-only sm:not-sr-only">{online ? t('dashboard.online') : t('dashboard.offline')}</span>
          </span>
          <div className="relative shrink-0">
            <button type="button" aria-label={t('dashboard.notifications')} aria-expanded={notificationsOpen} aria-controls="dashboard-notifications" onClick={() => setNotificationsOpen((open) => !open)} className="relative grid h-11 w-11 place-items-center rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-700"><Bell size={20} /></button>
            {notificationsOpen && (
              <section id="dashboard-notifications" role="dialog" aria-label={t('dashboard.notifications')} className="surface absolute right-0 top-12 z-40 w-[min(20rem,calc(100vw-1.5rem))] rounded-lg p-4 shadow-lg">
                <h2 className="font-semibold">{t('dashboard.notifications')}</h2>
                <p className="mt-2 text-sm text-neutral-700 dark:text-neutral-200">{t('dashboard.notificationsDependency')}</p>
              </section>
            )}
          </div>
          <LanguageSelector compact className="shrink-0 px-0" />
          <Dropdown
            trigger={<span className="flex items-center gap-2"><Avatar name={t(config?.labelKey || 'nav.brand')} size="sm" /><span className="hidden max-w-28 truncate text-sm font-medium md:inline">{t(config?.labelKey || 'nav.brand')}</span></span>}
            items={[
              { label: t('dashboard.profile'), onClick: () => profileItem && navigateSafely(profileItem.path) },
              { label: t('auth.logout'), onClick: () => navigateSafely('/logout') },
            ]}
          />
        </div>
      </header>
      {drawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 lg:hidden" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setDrawerOpen(false)}>
          <aside role="dialog" aria-modal="true" aria-label={t('dashboard.navigation')} className="h-full w-72 max-w-[85vw] bg-white p-4 shadow-lg dark:bg-neutral-800">
            <div className="mb-4 flex items-center justify-between"><span className="font-semibold">{t(config?.labelKey || 'nav.brand')}</span><button type="button" aria-label={t('dashboard.closeNavigation')} onClick={() => setDrawerOpen(false)} className="grid h-11 w-11 place-items-center rounded-md"><X /></button></div>
            {nav}
          </aside>
        </div>
      )}
      <aside className="fixed inset-y-16 left-0 hidden w-64 overflow-y-auto border-r border-neutral-200 bg-white p-4 dark:border-neutral-700 dark:bg-neutral-800 lg:block">
        <div className="mb-6 flex h-11 items-center gap-2 font-bold text-primary-700 dark:text-primary-300"><BriefcaseBusiness />{t(config?.labelKey || 'nav.brand')}</div>
        {nav}
      </aside>
      <main className="mx-auto max-w-[1600px] pb-20 lg:ml-64 lg:px-8 lg:pb-8">
        <div className="px-4 pt-5"><Breadcrumb items={breadcrumbs} /></div>
        {children}
      </main>
      <nav aria-label={t('dashboard.mobileNavigation')} className="fixed inset-x-0 bottom-0 z-20 flex overflow-x-auto border-t border-neutral-200 bg-white px-1 dark:border-neutral-700 dark:bg-neutral-800 lg:hidden">
        {items.map((item) => {
          const Icon = navigationIcons[item.icon] || LayoutDashboard
          return (
            <NavLink key={item.id} to={item.path} end onClick={(event) => {
              if (hasUnsavedChanges && !window.confirm(t('dashboard.unsavedChanges'))) {
                event.preventDefault()
                return
              }
              setDrawerOpen(false)
            }} className={({ isActive }) => `flex min-h-16 min-w-[4.5rem] flex-1 flex-col items-center justify-center gap-1 px-2 text-center text-xs font-medium ${isActive ? 'text-primary-700 dark:text-primary-300' : 'text-neutral-700 dark:text-neutral-200'}`}>
              <Icon size={18} aria-hidden="true" /><span className="max-w-24 truncate">{t(item.labelKey)}</span>
            </NavLink>
          )
        })}
      </nav>
    </div>
    </UnsavedChangesContext.Provider>
  )
}
