// The look of the Notification list (contract: notification-list). The tokens give the colors and the text sizes, and
// --mono-notification-list-* gives the geometry (components.css). The states of a row set local custom properties
// (--nt-*), and one class reads them. Thus two classes never set the same property.
import { FOCUS } from '@monorithm/react/lib/row'
import type { NotificationListTone } from './notification-list.types'

/**
 * The place of the count, at the top end corner of the bell (notification-list/count-look). The button is its positioned box.
 * The empty box before the count is as wide as the first half of the bell. It becomes smaller for a wide count: thus the count
 * does not go more than --mono-notification-list-count-overhang out of the bell, and it does not make the page wider.
 */
export const bellCountPlace = [
  'pointer-events-none absolute bottom-1/2 inset-s-0 -inset-e-(--mono-notification-list-count-overhang) flex',
  "before:shrink before:content-['']",
  'before:basis-[calc((100%-var(--mono-notification-list-count-overhang))/2+var(--mono-notification-list-count-offset))]',
].join(' ')
export const bellCount = 'shrink-0 shadow-[0_0_0_var(--mono-notification-list-count-ring)_var(--mono-color-role-bg)]'

export const bellNumber = 'before:content-[attr(data-count)]'

/** The list on a page. In a container with a height, the notifications scroll (notification-list/scroll). */
export const listRoot = 'flex max-h-full min-h-0 flex-col text-start text-mono-body text-mono-fg'

/** The list in the popover: the area that scrolls has a maximum height (notification-list/scroll). */
export const popoverRoot = 'flex min-h-0 flex-col [--nt-max-height:var(--mono-notification-list-scroll-max-height)]'

/** The header, the filter, the notifications, and the footer. They fill the container. */
export const content = 'flex min-h-0 flex-auto flex-col'

/** The full screen of a small window (notification-list/phone). It only fades (notification-list/motion-reduced). */
export const screenRoot = [
  'fixed inset-0 z-(--mono-layer-dialog) flex h-dvh flex-col bg-mono-bg text-start text-mono-body text-mono-fg outline-none',
  'pt-[env(safe-area-inset-top,0px)] pr-[env(safe-area-inset-right,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)]',
  // notification-list/motion: in for 150 ms with ease-out, out for 100 ms with ease-in.
  '[transition-property:opacity] [transition-duration:var(--mono-duration-fast)] [transition-timing-function:var(--mono-easing-out)]',
  'data-[ending-style]:[transition-duration:var(--mono-duration-press)] data-[ending-style]:[transition-timing-function:var(--mono-easing-in)]',
  '[&[data-starting-style],&[data-ending-style]]:opacity-0',
].join(' ')

/** The title and the actions. With long texts, the actions go to a second line. */
export const header = [
  'flex shrink-0 flex-wrap items-center gap-x-(--mono-notification-list-header-gap)',
  'pt-(--mono-notification-list-header-padding-top) pb-(--mono-notification-list-header-padding-bottom)',
  'ps-(--mono-notification-list-header-padding-start) pe-(--mono-notification-list-header-padding-end)',
].join(' ')
export const title = 'm-0 min-w-0 flex-auto text-mono-title-3 font-mono-strong text-mono-fg-strong wrap-anywhere'
/** The action becomes narrower than its text, and the text goes to more lines: the close button stays in the window (notification-list/phone). */
export const actions = [
  'ms-auto inline-flex max-w-full min-w-0 items-center gap-(--mono-notification-list-header-gap)',
  '[&>[data-mono=button]]:min-w-0 [&>[data-mono=button]]:shrink',
].join(' ')
export const filterRow = 'flex shrink-0 px-(--mono-notification-list-filter-padding-inline) pb-(--mono-notification-list-filter-padding-bottom)'

/** The area that scrolls, with a line above it (notification-list/scroll). */
export const scroll = [
  'relative max-h-[var(--nt-max-height,none)] min-h-0 flex-auto overflow-y-auto overscroll-contain',
  'border-t-(length:--mono-notification-list-line-width) border-solid border-mono-line-subtle pb-(--mono-notification-list-scroll-padding-bottom)',
].join(' ')

export const groupLabel = [
  'm-0 px-(--mono-notification-list-group-label-padding-inline)',
  'pt-(--mono-notification-list-group-label-padding-top) pb-(--mono-notification-list-group-label-padding-bottom)',
  'text-mono-caption font-mono-regular text-mono-fg-muted',
].join(' ')
export const items = 'm-0 list-none p-0'
/** A group and a notification. While the room opens or closes, it cuts the content, also a text for assistive technology only (notification-list/arrival-motion). */
export const room = 'relative overflow-clip'

/** The layout of a notification and of its shape while the list loads (notification-list/look). */
export const rowLayout = [
  'flex w-full items-start gap-(--mono-notification-list-item-gap)',
  'px-(--mono-notification-list-item-padding-inline) py-(--mono-notification-list-item-padding-block)',
].join(' ')

/** A notification: the full row is the target. */
export const row = [
  rowLayout,
  'cursor-pointer text-start text-mono-fg no-underline',
  // notification-list/hover: hover: is in @media (hover: hover). Thus a phone shows only the pressed state.
  'bg-[color:var(--nt-down,var(--nt-over,transparent))]',
  'hover:[--nt-over:var(--mono-color-role-selected)] hover:[--nt-circle-over:var(--mono-color-role-pressed)]',
  'active:[--nt-down:var(--mono-color-role-pressed)] active:[--nt-circle-down:var(--mono-color-role-selected)]',
  // notification-list/hover: the muted text color has not sufficient contrast on these fills.
  'hover:[--nt-time-over:var(--mono-color-role-fg-2)] active:[--nt-time-down:var(--mono-color-role-fg-2)]',
  // notification-list/focus-ring: the ring is inside the edge.
  'outline-none focus-visible:outline-solid focus-visible:outline-(length:--mono-focus-ring-width) focus-visible:outline-mono-ring',
  'focus-visible:-outline-offset-(--mono-focus-ring-width)',
].join(' ')

/** The circle of the icon. The tone sets its fill, else the state of the row sets it (notification-list/hover). */
export const icon = [
  'inline-flex size-(--mono-notification-list-icon-size) shrink-0 items-center justify-center rounded-mono-full',
  'bg-[color:var(--nt-tone,var(--nt-circle-down,var(--nt-circle-over,var(--mono-color-role-selected))))]',
  'text-[color:var(--nt-glyph,var(--mono-color-role-fg-2))] [&>svg]:size-(--mono-notification-list-icon-glyph)',
].join(' ')
export const iconTones: Record<NotificationListTone, string> = {
  neutral: '',
  danger: '[--nt-tone:var(--mono-color-role-danger-soft)] [--nt-glyph:var(--mono-color-role-danger-text)]',
  warning: '[--nt-tone:var(--mono-color-role-warning-soft)] [--nt-glyph:var(--mono-color-role-warning-text)]',
}

/** The texts go to more lines (notification-list/wrap). */
export const texts = 'flex min-w-0 flex-1 flex-col gap-(--mono-notification-list-texts-gap) wrap-anywhere'
export const itemTitle = 'text-mono-body'
export const itemTitleRead = 'font-mono-regular text-mono-fg'
/** notification-list/unread: medium weight, and the strong text color. */
export const itemTitleUnread = 'font-mono-strong text-mono-fg-strong'
export const itemText = 'text-mono-small text-mono-fg-2'
/** The state of the row sets the color of the time (notification-list/hover). */
export const itemTime = 'text-mono-caption text-[color:var(--nt-time-down,var(--nt-time-over,var(--mono-color-role-fg-muted)))] tabular-nums'
/** A read notification keeps the space of the dot (notification-list/look). */
export const dot = 'mt-(--mono-notification-list-dot-top) size-(--mono-notification-list-dot-size) shrink-0 rounded-mono-full bg-mono-accent forced-colors:bg-[LinkText]'

export const footer = 'shrink-0 border-t-(length:--mono-notification-list-line-width) border-solid border-mono-line-subtle p-(--mono-notification-list-footer-padding)'
export const seeAll = [
  'flex min-h-(--mono-size-control-md) w-full cursor-pointer items-center justify-center rounded-mono-md text-center text-mono-body text-mono-fg no-underline',
  'bg-[color:var(--nt-down,var(--nt-over,transparent))] hover:[--nt-over:var(--mono-color-role-selected)] active:[--nt-down:var(--mono-color-role-pressed)]',
  FOCUS,
].join(' ')
