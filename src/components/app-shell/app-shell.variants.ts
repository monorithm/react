// The look of the App shell (contract: ir/contracts/app-shell.json). Only CSS sets the layout, from the width of the
// window (app-shell/layouts). Thus the HTML of a server is correct for each width, and no layout flashes.
import { media } from '@monorithm/react/hooks/use-media-query'

/**
 * app-shell/safe-area: the left and the right edges of the device do not change with the direction of the text. The margin is the
 * space of an open side sheet: the shell is next to it (app-shell/side-sheet).
 */
export const shell =
  'me-[var(--bottom-sheet-side,0px)] flex min-h-dvh flex-col bg-mono-bg text-mono-fg pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]'

/**
 * The height that the app bar covers at the top. The sidebar and the rail start below it (app-shell/sticky). With no app bar,
 * the shell itself stays below the top safe area (app-shell/safe-area).
 */
export const tops = {
  header: '[--app-shell-top:calc(var(--mono-size-header)+env(safe-area-inset-top))]',
  /** The app bar shows only in the phone layout. */
  phone: '[--app-shell-top:env(safe-area-inset-top)] mono-tablet:pt-[env(safe-area-inset-top)]',
  none: '[--app-shell-top:env(safe-area-inset-top)] pt-[env(safe-area-inset-top)]',
} as const

const ring = 'var(--mono-focus-ring-width) + var(--mono-focus-ring-offset)'
/**
 * useBarHeights gives the height of an app bar with more than one row, and of a tab bar with a label on two lines. An app bar that
 * is lower than its token keeps the space of the token.
 */
const above = `calc(max(var(--app-shell-header, 0px), var(--mono-size-header) + env(safe-area-inset-top)) + ${ring})`
const below = `calc(env(safe-area-inset-bottom) + ${ring})`
const belowTabBar = `calc(var(--app-shell-tab-bar, var(--mono-size-tab-bar) + env(safe-area-inset-bottom)) + ${ring})`
/** The head of a page has a data-part. It can also show with no shell. */
const page = ':root:has([data-mono="app-shell"]:not([data-part]))'
const inBar = ':has(:focus:not(main, main *))'
/**
 * What a link or the app scrolls to. A list that scrolls by itself is not in the rule: the options of a field, and the video
 * feed, which stops at each post. With a margin, such a list moves when the focus goes to a bar.
 */
const places = 'main :is([id],[data-mono],h1,h2,h3,h4,h5,h6,section,article):not([role="option"],[data-part="feed"] *)'
/**
 * The space that the bars cover, as a scroll padding of the document. Thus the browser scrolls an element with the focus out from
 * below the bars (app-shell/focus-hidden). When the focus is in a bar, there is no padding. Without this, the browser also
 * scrolls the page to show the element of the bar (app-shell/scroll-stays). Then the places of the content have a margin: a
 * link in a bar, or the app, can scroll to them.
 */
export const SCROLL = [
  `${page}{--app-shell-scroll:${above} ${below}}`,
  `@media ${media.belowTablet}{:root:has([data-mono="app-shell"] > [data-part="tab-bar"]){--app-shell-scroll:${above} ${belowTabBar}}}`,
  `${page}:not(${inBar}){scroll-padding-block:var(--app-shell-scroll)}`,
  `${page}${inBar} ${places}{scroll-margin-block:var(--app-shell-scroll)}`,
].join('')

/** app-shell/skip: the link shows only when it has the focus, above the app bar. */
export const skip = [
  'not-focus:sr-only focus:fixed focus:z-30 start-(--mono-app-shell-skip-offset) top-(--mono-app-shell-skip-offset)',
  'focus:mt-[env(safe-area-inset-top)] focus:mr-[env(safe-area-inset-right)] focus:ml-[env(safe-area-inset-left)]',
  'inline-flex min-h-(--mono-size-control-md) items-center rounded-mono-md px-(--mono-app-shell-skip-padding)',
  'bg-mono-primary text-mono-body font-mono-strong text-mono-primary-fg no-underline',
].join(' ')

/**
 * The app bar stays at the top edge. Its layer is above a bar of the content, for example an ActionBar (z-10), and below each
 * popup of the language (layer.popover).
 */
const top = 'sticky top-0 z-20'
export const headers = {
  /** One app bar for each width. */
  all: top,
  wide: `${top} hidden mono-tablet:block`,
  phone: `${top} mono-tablet:hidden`,
} as const

export const body = 'flex flex-1'

/** The sidebar and the rail: from the app bar to the bottom edge of the window. A long list scrolls in it. */
const side = [
  'sticky top-(--app-shell-top) h-[calc(100dvh-var(--app-shell-top))] shrink-0',
  // app-shell/safe-area: the last destination stays above the bottom safe area.
  '[--navigation-safe-bottom:env(safe-area-inset-bottom)]',
].join(' ')
export const sidebars = {
  expanded: `${side} hidden mono-desktop:flex`,
  collapsed: 'hidden',
} as const
export const rails = {
  expanded: `${side} hidden mono-tablet:flex mono-desktop:hidden`,
  collapsed: `${side} hidden mono-tablet:flex`,
} as const

/**
 * --app-shell-cover is the height that the app bar covers at the top of the content, or the top safe area with no app bar. A part of
 * the content that stays at the top of the window goes below it, for example the bulk bar of a table (useBarHeights).
 */
export const main = 'min-w-0 flex-1 outline-none [--app-shell-cover:var(--app-shell-header,env(safe-area-inset-top))]'
/** app-shell/safe-area: with no tab bar, the content stays above the bottom safe area. */
export const mainBottoms = {
  primary: 'mono-tablet:pb-[env(safe-area-inset-bottom)]',
  detail: 'pb-[env(safe-area-inset-bottom)]',
} as const
const contained = [
  'mx-auto w-full max-w-(--mono-size-content-max-width) pb-(--mono-app-shell-content-padding-end)',
  // The margin comes from the width of the window, not from the density.
  'px-(--mono-space-4) mono-tablet:px-(--mono-space-6) mono-desktop:px-(--mono-space-10)',
].join(' ')
/** app-shell/content */
export const contents = {
  contained: `${contained} pt-(--mono-app-shell-content-padding-start)`,
  /** Below 768 px, the content is below the app bar of a phone. */
  phone: `${contained} pt-(--mono-space-4) mono-tablet:pt-(--mono-app-shell-content-padding-start)`,
  full: 'w-full',
} as const

export const tabBar = 'sticky bottom-0 z-20 mono-tablet:hidden'

/** app-shell/collapse: the toggle shows only where the sidebar can show. */
export const toggle = 'hidden mono-desktop:flex'

/**
 * app-shell/page-actions: the actions are at the end side of the texts. Below 768 px, they are below the texts. The texts have
 * one third of the width or more, 14 times the text size or more, and the longest word. If the actions leave less, they also go
 * below the texts.
 */
export const pageHead = [
  'flex min-w-0 flex-col gap-(--mono-app-shell-page-head-column-gap) pb-(--mono-app-shell-page-head-padding-end)',
  'mono-tablet:flex-row mono-tablet:flex-wrap mono-tablet:items-start',
  'border-b-(length:--mono-app-shell-page-head-line) border-solid border-mono-line-subtle',
].join(' ')
/**
 * app-shell/page-title: in the phone layout, the app bar can have the title of the page. Then it does not show two times.
 * data-phone is on the app bar of this layout: the phoneHeader, or the one app bar for each width.
 */
export const inPhoneBar = 'max-mono-tablet:[[data-mono=app-shell]:has(>[data-phone]_h1)_&]:hidden'
export const pageTexts = [
  'flex min-w-0 flex-col gap-(--mono-app-shell-page-head-gap)',
  'mono-tablet:min-w-[max(100%/3,min(100%,var(--mono-app-shell-page-head-text-min-width)))] mono-tablet:grow mono-tablet:basis-[min-content]',
].join(' ')
export const pageActions = 'flex max-w-full min-w-0 flex-wrap items-center gap-(--mono-app-shell-page-head-actions-gap)'
