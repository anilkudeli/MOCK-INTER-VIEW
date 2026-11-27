# UI design system

## Table of contents

- [Purpose](#purpose)
- [Tokens and styles](#tokens-and-styles)
- [Components and interaction patterns](#components-and-interaction-patterns)
- [Code example](#code-example)
- [Common errors and fixes](#common-errors-and-fixes)

## Purpose

Describe visual tokens and interaction conventions from `Frontend/client/tailwind.config.js`, `src/index.css`, shared components, and the `/design-system` showcase page.

## Tokens and styles

- Tailwind dark mode is class-based (`darkMode: 'class'`). Neutral, primary blue, accent teal, success, warning, danger, and text colors are extended in `tailwind.config.js`.
- CSS custom properties in `src/index.css` define surfaces, borders, focus, radii, shadows, and fast/base/slow motion durations. `.dark` overrides surface and state colors.
- Typography sizes include `xs`, `sm`, `base`, `lg`, `xl`, `2xl`; fonts include Inter, Noto Sans Telugu, and Noto Sans Devanagari. The stylesheet imports Google Fonts with `display=swap`.
- Shared classes: `.surface`, `.control`, `.control-error`, `.section-heading`.
- Inputs/selects/textareas inherit font. Focus uses a visible 3px outline. Reduced-motion media query limits animation and transitions.

## Components and interaction patterns

Use shared components documented in `COMPONENT_DOCUMENTATION.md`. Button variants are primary, secondary, accent, danger, and ghost; sizes are sm/md/lg. Form errors should be exposed through `FormField` and `aria-describedby`. Tables use horizontal overflow and `ResponsiveTable` switches to stacked cards on small screens. Buttons wrap text to accommodate longer Telugu and Hindi labels.

`src/pages/design-system/DesignSystem.jsx` is an interactive component showcase. It is not a token source; actual tokens are in CSS/Tailwind configuration.

## Code example

Current shared styles in `src/index.css`:

```css
.control {
  @apply min-h-11 w-full rounded-md border border-neutral-300 bg-white px-3 text-neutral-900
    placeholder:text-neutral-500 disabled:cursor-not-allowed disabled:opacity-60;
}
:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
```

## Common errors and fixes

| Symptom | Cause and fix |
| --- | --- |
| Dark mode control has poor contrast | Use the `.dark` variants already defined for `.control`/`.surface`; test both themes. |
| Translated button clips | Keep `whitespace-normal`, `break-words`, and avoid fixed widths that cannot grow. |
| Wide table pushes page beyond viewport | Keep the table in overflow container or use `ResponsiveTable`. |
| Font appears as fallback | Google font import requires network unless fonts are self-hosted. Check network/CSP and glyph coverage. |
| Focus indicator disappears | Do not remove `:focus-visible`; ensure overlays do not cover it. |
