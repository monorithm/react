// The look of the Deadline notice (contract: ir/contracts/deadline-notice.json). Each size comes from the tokens and from
// --mono-deadline-notice-* (components.css).
import type { DeadlineNoticeTone } from './deadline-notice.time'

export const notice = [
  'flex w-full items-center gap-(--mono-deadline-notice-gap) rounded-(--mono-deadline-notice-radius)',
  'px-(--mono-deadline-notice-padding-inline) py-(--mono-deadline-notice-padding-block)',
  // With forced colors, the browser removes the fill and the shadow. A border then shows the shape.
  'forced-colors:border-(length:--mono-deadline-notice-border)',
].join(' ')

export const noticeFills: Record<DeadlineNoticeTone, string> = {
  neutral: 'bg-mono-surface shadow-[inset_0_0_0_var(--mono-deadline-notice-border)_var(--mono-color-role-line)]',
  warning: 'bg-mono-warning-soft',
  danger: 'bg-mono-danger-soft',
}

/** The clock: 18 px (deadline-notice/layout). With forced colors, an icon with a color of its own does not get the color of the system. */
export const noticeIcon = 'size-(--mono-deadline-notice-icon-size) shrink-0 forced-colors:text-inherit'
export const noticeIconColors: Record<DeadlineNoticeTone, string> = {
  neutral: 'text-mono-fg-2',
  warning: 'text-mono-warning-text',
  danger: 'text-mono-danger-text',
}

/** The texts and the action. deadline-notice/layout: an action that leaves too little space for the texts goes below them. */
export const noticeContent = 'flex min-w-0 flex-1 flex-wrap items-center gap-(--mono-deadline-notice-gap)'
/** The minimum width is about 24 letters, or the longest word when that is more. A word that is longer than the line wraps. */
export const noticeTexts = [
  'flex min-w-[min(100%,var(--mono-deadline-notice-text-min-width))] grow basis-[min-content] flex-col',
  'gap-(--mono-deadline-notice-text-gap) wrap-break-word',
].join(' ')
export const noticeTitle = 'text-mono-small text-mono-fg-strong'
export const noticeRemaining = 'text-mono-caption tabular-nums'
export const noticeRemainingColors: Record<DeadlineNoticeTone, string> = {
  neutral: 'text-mono-fg-muted',
  warning: 'text-mono-warning-text',
  danger: 'text-mono-danger-text',
}
