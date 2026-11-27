import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import i18n from '@/translations/i18n'
import {
  Avatar, Badge, Breadcrumb, Button, Card, Checkbox, ConfirmDialog, Drawer, Dropdown,
  EmptyState, ErrorState, FilterPanel, FormField, Input, Modal, OfflineBanner, Pagination,
  ProgressBar, Radio, SearchBar, Select, Skeleton, Spinner, Switch, Table, Tabs, Textarea,
  Toast, Stepper,
} from '@components/common'
import { AuthLayout, PublicLayout } from '@components/layout/Layouts'

function Section({ title, children }) {
  return (
    <section aria-labelledby={`section-${title}`} className="mb-10">
      <h2 id={`section-${title}`} className="section-heading">{title}</h2>
      {children}
    </section>
  )
}

export default function DesignSystem() {
  const { t } = useTranslation()
  const [dark, setDark] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [switchOn, setSwitchOn] = useState(true)
  const [tab, setTab] = useState('overview')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const toggleTheme = () => {
    setDark((current) => {
      document.documentElement.classList.toggle('dark', !current)
      return !current
    })
  }

  return (
    <PublicLayout>
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-primary-700 dark:text-primary-300">{t('components')}</p>
          <h1 className="mt-1 text-2xl font-bold">{t('designSystem')}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select aria-label="Language" value={i18n.resolvedLanguage} onChange={(event) => i18n.changeLanguage(event.target.value)} options={[
            { value: 'en', label: 'English' }, { value: 'te', label: 'Telugu' }, { value: 'hi', label: 'Hindi' },
          ]} />
          <Button variant="secondary" onClick={toggleTheme} aria-pressed={dark}>{dark ? 'Light mode' : 'Dark mode'}</Button>
        </div>
      </header>

      <OfflineBanner online />

      <Section title="Foundations">
        <div className="grid gap-6 lg:grid-cols-3">
          <div>
            <h3 className="mb-3 font-semibold">Color tokens</h3>
            <div className="grid grid-cols-2 gap-2">
              {[
                ['Primary', 'bg-primary-600'], ['Accent', 'bg-accent-600'], ['Success', 'bg-success'],
                ['Warning', 'bg-warning'], ['Danger', 'bg-danger'], ['Neutral', 'bg-neutral-700'],
              ].map(([name, color]) => (
                <div key={name} className="flex items-center gap-2 text-sm"><span className={`h-8 w-8 rounded ${color}`} />{name}</div>
              ))}
            </div>
          </div>
          <div>
            <h3 className="mb-3 font-semibold">Typography scale</h3>
            <ul className="space-y-1">
              <li className="text-xs">Caption / 12px</li><li className="text-sm">Small / 14px</li>
              <li className="text-base">Base / 16px</li><li className="text-lg">Large / 18px</li>
              <li className="text-xl">Title / 20px</li><li className="text-2xl font-semibold">Display / 24px</li>
            </ul>
          </div>
          <div>
            <h3 className="mb-3 font-semibold">Motion and shape</h3>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">Fast 120ms, base 180ms, slow 280ms. Reduced motion is supported.</p>
            <div className="mt-3 flex gap-2"><span className="h-12 w-12 rounded-sm border" /><span className="h-12 w-12 rounded-md border" /><span className="h-12 w-12 rounded-lg border" /><span className="h-12 w-12 rounded-xl border" /></div>
          </div>
        </div>
      </Section>

      <Section title="Actions and form controls">
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="mb-3 font-semibold">Button variants and states</h3>
            <div className="flex flex-wrap gap-2">
              <Button>Primary</Button><Button variant="secondary">Secondary</Button><Button variant="accent">Accent</Button>
              <Button variant="danger">Danger</Button><Button variant="ghost">Ghost</Button>
              <Button loading>{t('loading')}</Button><Button disabled>{t('disabled')}</Button>
            </div>
          </div>
          <div className="grid gap-4">
            <FormField label="Input" htmlFor="input" hint="Supporting hint"><Input id="input" placeholder="Enter text" /></FormField>
            <FormField label="Disabled input" htmlFor="input-disabled"><Input id="input-disabled" value="Unavailable" disabled readOnly /></FormField>
            <FormField label="Input with error" htmlFor="input-error" error="This field is required"><Input id="input-error" aria-describedby="input-error-error" error /></FormField>
            <FormField label="Select" htmlFor="select"><Select id="select" options={[{ value: 'job', label: 'Job seeker' }, { value: 'employer', label: 'Employer' }]} placeholder="Choose a role" /></FormField>
            <FormField label="Textarea" htmlFor="textarea"><Textarea id="textarea" placeholder="Enter details" /></FormField>
            <Checkbox label="Checkbox default" /><Checkbox label="Checkbox checked" defaultChecked /><Checkbox label="Checkbox disabled" disabled />
            <div><Radio name="role" label="Radio option" /><Radio name="role" label="Selected radio" defaultChecked /></div>
            <Switch label="Switch on" checked={switchOn} onChange={setSwitchOn} /><Switch label="Switch disabled" checked={false} disabled />
          </div>
        </div>
      </Section>

      <Section title="Overlays and navigation">
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setModalOpen(true)}>Open modal</Button>
          <Button variant="secondary" onClick={() => setConfirmOpen(true)}>Open confirm dialog</Button>
          <Button variant="secondary" onClick={() => setDrawerOpen(true)}>Open drawer</Button>
          <Dropdown trigger="Actions" items={[{ label: 'Edit', onClick: () => {} }, { label: 'Archive', onClick: () => {} }]} />
        </div>
        <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Modal title" footer={<><Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={() => setModalOpen(false)}>Save</Button></>}>
          <p>Modal content with an accessible title and Escape-key dismissal.</p>
        </Modal>
        <ConfirmDialog open={confirmOpen} onClose={() => setConfirmOpen(false)} onConfirm={() => setConfirmOpen(false)} title="Delete record?" description="This action cannot be undone." confirmLabel="Delete" destructive />
        <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Filter drawer"><p>Drawer content</p></Drawer>
        <div className="mt-6">
          <Tabs active={tab} onChange={setTab} tabs={[
            { value: 'overview', label: 'Overview', panel: <p>Overview tab content</p> },
            { value: 'details', label: 'Details', panel: <p>Details tab content</p> },
          ]} />
        </div>
        <div className="mt-6"><Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Jobs', href: '/jobs' }, { label: 'Details' }]} /></div>
      </Section>

      <Section title="Data display">
        <div className="grid gap-6">
          <Table caption="Example people" columns={[{ key: 'name', label: 'Name' }, { key: 'role', label: 'Role' }, { key: 'status', label: 'Status' }]} rows={[
            { name: 'Priya Rao', role: 'Candidate', status: <Badge tone="success">Active</Badge> },
            { name: 'Asha Technologies', role: 'Employer', status: <Badge tone="primary">Verified</Badge> },
          ]} />
          <Table caption="Empty table" columns={[{ key: 'name', label: 'Name' }]} rows={[]} emptyMessage="No records found." />
          <Pagination page={page} totalPages={5} onChange={setPage} />
          <div className="flex flex-wrap items-center gap-3"><Badge>Neutral</Badge><Badge tone="primary">Primary</Badge><Badge tone="success">Success</Badge><Badge tone="warning">Warning</Badge><Badge tone="danger">Danger</Badge></div>
          <div className="flex items-center gap-3"><Avatar name="Priya Rao" /><Avatar name="Asha Technologies" size="lg" /><Avatar name="Anil Kumar" src="" /></div>
          <Card title="Card title" description="Use cards when grouped information benefits from a contained view." footer={<Button variant="secondary" size="sm">View details</Button>}>
            <p className="text-sm">Card body content</p>
          </Card>
        </div>
      </Section>

      <Section title="Feedback and progress">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4"><Skeleton className="h-5 w-1/2" /><Skeleton className="h-16 w-full" /><Spinner label="Loading content" /></div>
          <div className="space-y-4"><ProgressBar value={72} label="Profile completion" /><ProgressBar value={40} label="Warning" tone="warning" /><ProgressBar value={100} label="Complete" tone="success" /></div>
          <EmptyState title="No applications yet" description="Applications you submit will appear here." action={<Button>Find jobs</Button>} />
          <ErrorState title="Unable to load jobs" description="Check your connection and try again." action={<Button variant="secondary">Retry</Button>} />
          <Toast tone="success" title="Profile saved" description="Your changes were saved." onClose={() => {}} />
          <Toast tone="danger" title="Submission failed" description="Review the highlighted fields." />
        </div>
      </Section>

      <Section title="Search, filters and steps">
        <SearchBar value={search} onChange={setSearch} onSubmit={() => {}} />
        <div className="mt-6 grid gap-6 md:grid-cols-[260px_1fr]">
          <FilterPanel onClear={() => {}}>
            <Checkbox label="Full time" /><Checkbox label="Remote" />
            <FormField label="Location" htmlFor="filter-location"><Input id="filter-location" placeholder="City" /></FormField>
          </FilterPanel>
          <Stepper steps={['Profile', 'Skills', 'Applications']} activeStep={1} />
        </div>
      </Section>

      <Section title="Layouts">
        <p className="mb-4 text-sm text-neutral-600 dark:text-neutral-300">Public and authentication layouts are implemented. DashboardLayout provides a desktop sidebar and a mobile drawer/bottom navigation.</p>
        <div className="grid gap-4 md:grid-cols-2">
          <AuthLayout><h3 className="text-lg font-semibold">Authentication layout</h3><p className="mt-2 text-sm">Centered, mobile-first authentication surface.</p></AuthLayout>
          <div className="surface min-h-48 rounded-lg p-4"><h3 className="font-semibold">Dashboard layout</h3><p className="mt-2 text-sm">Desktop sidebar; mobile bottom navigation and drawer.</p></div>
        </div>
      </Section>
    </PublicLayout>
  )
}
