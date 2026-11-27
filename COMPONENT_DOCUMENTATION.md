# Shared component documentation

## Table of contents

- [Purpose](#purpose)
- [How it works](#how-it-works)
- [Import and usage](#import-and-usage)
- [Component API](#component-api)
- [Variants](#variants)
- [Common errors and fixes](#common-errors-and-fixes)

## Purpose

Reference for shared UI exports in `Frontend/client/src/components/common/index.jsx`, offline UI exports in `Frontend/client/src/components/common/OfflineUI.jsx`, and layout exports in `Frontend/client/src/components/layout/Layouts.jsx`. Prop names/defaults below follow source function signatures. Native HTML attributes are forwarded where noted.

## How it works

The common barrel exports native-looking React controls and composed states. Inputs forward refs; button/select variants are styled in the component; labels, dialogs, and error IDs are wired for accessibility. Layouts compose navigation and page shells around route content.

## Import and usage

```jsx
import { Button, FormField, Input } from '@components/common'

<FormField label="Email" htmlFor="email" required error={errors.email?.message}>
  <Input id="email" type="email" error={Boolean(errors.email)} {...register('email')} />
</FormField>
<Button type="submit" loading={isSubmitting}>Save</Button>
```

## Component API

| Component | Props and behavior |
| --- | --- |
| `Button` | `variant='primary'`, `size='md'`, `loading`, `loadingLabel`, `disabled`, `children`, `className`, remaining button props. Loading disables the button. |
| `Input` | `error`, `className`, remaining input props; forwards ref and sets `aria-invalid`. |
| `Textarea` | `error`, remaining textarea props; forwards ref and sets `aria-invalid`. |
| `Select` | `error`, `options=[]` (`{value,label}`), `placeholder`, remaining select props; forwards ref. |
| `Checkbox` | `label`, `error`, remaining input props. |
| `Radio` | `label`, remaining input props. |
| `Switch` | `checked`, `onChange(nextBoolean)`, `label`, `disabled`; renders `role=switch`. |
| `FormField` | `label`, `htmlFor`, `hint`, `error`, `required`, `children`. Function children receive `{hintId,errorId}` for `aria-describedby`. |
| `Modal` | `open`, `onClose`, `title`, `children`, `footer`, `closeLabel='Close dialog'`; Escape and backdrop can close it. |
| `ConfirmDialog` | `open`, `onConfirm`, `onClose`, `title='Confirm action'`, `description`, labels (`Confirm`, `Cancel`, `Close dialog`), `destructive`, `confirmDisabled`. |
| `Drawer` | `open`, `onClose`, `title`, `children`. |
| `Dropdown` | `trigger`, `items=[]`; each item has `label` and `onClick`. |
| `Tabs` | `tabs=[]` (`{value,label,panel}`), `active`, `onChange(value)`. |
| `Table` | `caption`, `columns=[]` (`{key,label}`), `rows=[]`, optional `emptyMessage`; default empty message comes from i18n. |
| `ResponsiveTable` | `caption`, `columns=[]`, `rows=[]`; desktop table and mobile definition-list cards; returns null for no rows. |
| `Pagination` | `page=1`, `totalPages`, `hasNext=false`, `onChange(nextPage)`; text uses selected locale. |
| `Badge` | `tone='neutral'`, `children`. |
| `Avatar` | `name=''`, `src`, `size='md'`; initials are derived when no image is given. |
| `Card` | `title`, `description`, `children`, `footer`. |
| `Skeleton` | `className='h-4 w-full'`, `label`; translated loading label by default. |
| `Spinner` | `label`, `compact=false`; translated loading label by default. |
| `EmptyState` | `title`, `description`, `action`. |
| `ErrorState` | `title`, `description`, `action`; default title comes from `errors.genericTitle`. |
| `Toast` | `tone='neutral'`, `title`, `description`, `onClose`. |
| `Breadcrumb` | `items=[]` (`{label,href?}`). |
| `Stepper` | `steps=[]`, `activeStep=0`; each step is a string. |
| `ProgressBar` | `value=0`, `label`, `tone='primary'`; clamps 0–100 and localizes percent display. |
| `SearchBar` | `label`, `value`, `onChange`, `onSubmit`, `placeholder`; localized search default. |
| `FilterPanel` | `title`, `children`, `onClear`; localized title and clear action defaults. |
| `OfflineBanner` | `online=true`; renders translated banner only while offline. |
| `LanguageSelector` | `compact=false`, `className=''`; supports en/te/hi and calls i18next `changeLanguage`. |
| `GlobalOfflineBanner` | No props; subscribes to online state. |
| `OnlineOnlyNotice` | `online`, `className=''`; translated network notice when offline. |
| `OfflineLastUpdated` | `date`; uses `Intl.DateTimeFormat` with the active language. |
| `PublicLayout` | `children`; public header/nav/footer and language selector. |
| `AuthLayout` | `children`; centered auth surface. |
| `DashboardLayout` | `children`, `role`, `currentItem`; role navigation, search, status, notifications, account menu, mobile drawer/nav. |

## Variants

- `Button.variant`: `primary`, `secondary`, `accent`, `danger`, `ghost`.
- `Button.size`: `sm`, `md`, `lg`.
- `Badge.tone`: `neutral`, `primary`, `success`, `warning`, `danger`.
- `Avatar.size`: `sm`, `md`, `lg`.
- `ProgressBar.tone`: `primary`, `success`, `warning`, `danger`.
- `Toast.tone`: `neutral`, `success`, `warning`, `danger`.

The source also exports `SearchBar`, `FilterPanel`, tables, dialogs, cards, and form controls from the barrel `components/common/index.jsx`. `LanguageSelector` is a separate module and imported directly as `@components/common/LanguageSelector`.

## Common errors and fixes

| Symptom | Fix |
| --- | --- |
| Field error has no associated control | Give `FormField` the input id and use its render prop IDs in `aria-describedby`. |
| Switch state does not change | Update the parent from the boolean passed to `onChange`. |
| Table is too wide | Use `ResponsiveTable`; its desktop table scrolls and mobile view wraps values. |
| Button does not submit | `Button` defaults to `type="button"`; pass `type="submit"` for forms. |
| Dialog close button has wrong label | Pass `closeLabel` matching the page's translated close action. |
