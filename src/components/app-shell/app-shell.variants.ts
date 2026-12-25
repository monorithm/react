// The look of the App shell (contract: ir/contracts/app-shell.json). Only CSS sets the layout, from the width of the
// window (app-shell/layouts). Thus the HTML of a server is correct for each width, and no layout flashes.

/** app-shell/safe-area: the left and the right edges of the device do not change with the direction of the text. */
export const shell = 'flex min-h-dvh flex-col bg-mono-bg text-mono-fg pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]'

/** The height that the app bar covers at the top. The sidebar and the rail start below it (app-shell/sticky). */
export const tops = {
  header: '[--app-shell-top:calc(var(--mono-size-header)+env(safe-area-inset-top))]',
  none: '[--app-shell-top:0px]',
} as const

/**
 * app-shell/focus-hidden: the page scrolls, thus the document gets this scroll padding. The bottom value is also correct
 * with no tab bar: it only gives more space.
 */
export const scrollPadding = {
  top: 'calc(var(--mono-size-header) + env(safe-area-inset-top))',
  bottom: 'calc(var(--mono-size-tab-bar) + env(safe-area-inset-bottom))',
} as const

/** app-shell/skip: the link shows only when it has the focus, above the app bar. */
export const skip = [
  'not-focus:sr-only focus:fixed focus:z-20 start-(--mono-app-shell-skip-offset) top-(--mono-app-shell-skip-offset)',
  'inline-flex h-(--mono-size-control-md) items-center rounded-mono-md px-(--mono-app-shell-skip-padding)',
  'bg-mono-primary text-mono-body font-mono-strong text-mono-primary-fg no-underline',
].join(' ')

/** The app bar stays at the top edge. Its layer is below each popup of the language (layer.popover). */
const top = 'sticky top-0 z-10'
export const headers = {
  /** One app bar for each width. */
  all: top,
  wide: `${top} hidden mono-tablet:block`,
  phone: `${top} mono-tablet:hidden`,
} as const

export const body = 'flex flex-1'

/** The sidebar and the rail: from the app bar to the bottom edge of the window. A long list scrolls in it. */
const side = 'sticky top-(--app-shell-top) h-[calc(100dvh-var(--app-shell-top))] shrink-0'
export const sidebars = {
  expanded: `${side} hidden mono-desktop:flex`,
  collapsed: 'hidden',
} as const
export const rails = {
  expanded: `${side} hidden mono-tablet:flex mono-desktop:hidden`,
  collapsed: `${side} hidden mono-tablet:flex`,
} as const

export const main = 'min-w-0 flex-1 outline-none'
/** app-shell/safe-area: with no tab bar, the content stays above the bottom safe area. */
export const mainBottoms = {
  primary: 'mono-tablet:pb-[env(safe-area-inset-bottom)]',
  detail: 'pb-[env(safe-area-inset-bottom)]',
} as const
/** app-shell/content */
export const contents = {
  contained: [
    'mx-auto w-full max-w-(--mono-size-content-max-width) py-(--mono-app-shell-content-padding-block)',
    'px-(--mono-app-shell-content-narrow-margin) mono-tablet:px-(--mono-space-page-margin)',
  ].join(' '),
  full: 'w-full',
} as const

export const tabBar = 'sticky bottom-0 z-10 mono-tablet:hidden'

/** app-shell/collapse: the toggle shows only where the sidebar can show. */
export const toggle = 'hidden mono-desktop:flex'
