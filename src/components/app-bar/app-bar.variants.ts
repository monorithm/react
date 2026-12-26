// The look of the App bar (contract: ir/contracts/app-bar.json). Each size comes from the tokens and from
// --mono-app-bar-* (components.css).

export type AppBarVariant = 'header' | 'primary' | 'account' | 'detail'

/** app-bar/safe-area: the fill continues behind the status bar. The row of the bar stays below it. */
export const bar = 'w-full bg-mono-bg pt-[env(safe-area-inset-top)]'
/** The line is an inset shadow. Thus it does not add to the height of the bar (app-bar/header, app-bar/detail). */
const line = 'shadow-[inset_0_calc(var(--mono-app-bar-line)*-1)_0_0_var(--mono-color-role-line-subtle)]'
export const barLines: Record<AppBarVariant, string> = { header: line, primary: '', account: '', detail: line }

const phoneRow = [
  'h-(--mono-app-bar-phone-height) gap-(--mono-app-bar-phone-gap) pe-(--mono-app-bar-phone-padding-end)',
  // app-bar/target: the actions of a phone bar have an icon of 24 px.
  '[--mono-size-icon:var(--mono-size-icon-nav)]',
].join(' ')

export const rows: Record<AppBarVariant, string> = {
  header: 'flex h-(--mono-size-header) items-center gap-(--mono-app-bar-header-gap) px-(--mono-app-bar-header-padding)',
  primary: `flex items-center ps-(--mono-app-bar-primary-padding-start) ${phoneRow}`,
  account: `flex items-center ps-(--mono-app-bar-primary-padding-start) ${phoneRow}`,
  // app-bar/detail: the two side columns have the same width, thus the title is at the center of the bar. When a side
  // has more actions, the title becomes narrow and does not go below them (app-bar/long-title).
  detail: `grid grid-cols-[minmax(min-content,1fr)_minmax(0,auto)_minmax(min-content,1fr)] items-center ps-(--mono-app-bar-detail-padding-start) ${phoneRow}`,
}

/** The line between the control of the sidebar and the breadcrumb. app-bar/forced-colors: the browser removes a fill. */
export const separator = 'h-(--mono-app-bar-separator-height) w-(--mono-app-bar-separator-width) shrink-0 bg-mono-line forced-colors:bg-[CanvasText]'
/** The toggle of the App shell shows only from 1024 px. Below it, a start with only the toggle does not show, and its line also does not show. */
export const start = 'flex shrink-0 items-center gap-(--mono-app-bar-header-gap) max-mono-desktop:has-[>[data-wide-only]:first-child:nth-last-child(2)]:hidden'
/** app-bar/long-title: a long name next to the mark becomes shorter, and the breadcrumb keeps one quarter of the bar. */
export const brand = 'flex min-w-0 items-center gap-(--mono-app-bar-header-gap)'
export const content = 'flex flex-1 items-center empty:min-w-0 not-empty:min-w-1/4'
export const end = 'flex shrink-0 items-center justify-end gap-(--mono-app-bar-header-gap)'
export const phoneEnd = 'flex shrink-0 items-center justify-end gap-(--mono-app-bar-phone-gap)'

const title = 'm-0 flex min-w-0 font-mono-strong text-mono-fg-strong'
export const titles = {
  primary: `${title} flex-1 text-mono-title-2`,
  detail: `${title} text-mono-title-3`,
} as const
/** app-bar/long-title: one line. The text is as wide as its content, thus a short text stays at the start of its space. */
export const titleText = 'min-w-0 truncate'

/** app-bar/switcher: the switcher takes the space of the title. A long name becomes shorter, not the actions. */
export const switcherSlot = 'flex min-w-0 flex-1'
/**
 * The switcher. Its content starts at the margin of the page, thus the fill of its states goes out of the button. One class
 * reads the pressed fill, then the hover fill. Tailwind puts hover: in @media (hover: hover).
 */
export const switcher = [
  'relative isolate box-border flex min-h-(--mono-size-target-min) max-w-full min-w-0 cursor-pointer items-center gap-(--mono-app-bar-switcher-gap)',
  'rounded-mono-md border-0 bg-transparent p-0 text-start text-mono-fg select-none',
  "before:absolute before:-inset-x-(--mono-app-bar-switcher-fill-outset) before:inset-y-0 before:-z-1 before:rounded-[inherit] before:content-['']",
  'before:bg-[color:var(--switcher-down,var(--switcher-over,transparent))]',
  'hover:[--switcher-over:var(--mono-color-role-hover)] active:[--switcher-down:var(--mono-color-role-pressed)]',
  'before:transition-[background-color] before:duration-(--mono-duration-fast) before:ease-(--mono-easing-standard)',
].join(' ')
export const switcherName = 'min-w-0 truncate text-mono-body font-mono-strong'
/** With forced colors, an icon with a color of its own does not get the color of the system. */
export const switcherChevron = 'size-(--mono-app-bar-switcher-chevron-size) shrink-0 text-mono-fg-muted forced-colors:text-inherit'
