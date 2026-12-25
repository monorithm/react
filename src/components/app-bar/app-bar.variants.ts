// The look of the App bar (contract: ir/contracts/app-bar.json). Each size comes from the tokens and from
// --mono-app-bar-* (components.css).

export type AppBarVariant = 'header' | 'primary' | 'detail'

/** app-bar/safe-area: the fill continues behind the status bar. The row of the bar stays below it. */
export const bar = 'w-full bg-mono-bg pt-[env(safe-area-inset-top)]'
/** The line is an inset shadow. Thus it does not add to the height of the bar (app-bar/header, app-bar/detail). */
const line = 'shadow-[inset_0_calc(var(--mono-app-bar-line)*-1)_0_0_var(--mono-color-role-line-subtle)]'
export const barLines: Record<AppBarVariant, string> = { header: line, primary: '', detail: line }

const phoneRow = [
  'h-(--mono-app-bar-phone-height) gap-(--mono-app-bar-phone-gap) pe-(--mono-app-bar-phone-padding-end)',
  // app-bar/target: the actions of a phone bar have an icon of 24 px.
  '[--mono-size-icon:var(--mono-size-icon-nav)]',
].join(' ')

export const rows: Record<AppBarVariant, string> = {
  header: 'flex h-(--mono-size-header) items-center gap-(--mono-app-bar-header-gap) px-(--mono-app-bar-header-padding)',
  primary: `flex items-center ps-(--mono-app-bar-primary-padding-start) ${phoneRow}`,
  // app-bar/detail: the two side columns have the same width, thus the title is at the center of the bar. When a side
  // has more actions, the title becomes narrow and does not go below them (app-bar/long-title).
  detail: `grid grid-cols-[minmax(min-content,1fr)_minmax(0,auto)_minmax(min-content,1fr)] items-center ps-(--mono-app-bar-detail-padding-start) ${phoneRow}`,
}

/** The line between the control of the sidebar and the breadcrumb. */
export const separator = 'h-(--mono-app-bar-separator-height) w-(--mono-app-bar-separator-width) shrink-0 bg-mono-line'
/** The toggle of the App shell shows only from 1024 px. Below it, a start with only the toggle does not show, and its line also does not show. */
export const start = 'flex shrink-0 items-center gap-(--mono-app-bar-header-gap) max-mono-desktop:has-[>[data-wide-only]:first-child:nth-last-child(2)]:hidden'
export const content = 'flex min-w-0 flex-1 items-center'
export const end = 'flex shrink-0 items-center justify-end gap-(--mono-app-bar-header-gap)'
export const phoneEnd = 'flex shrink-0 items-center justify-end gap-(--mono-app-bar-phone-gap)'

const title = 'm-0 min-w-0 truncate font-mono-strong text-mono-fg-strong'
export const titles = {
  primary: `${title} flex-1 text-mono-title-2`,
  detail: `${title} text-center text-mono-title-3`,
} as const
