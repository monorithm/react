// The look of the Deadline notice (contract: ir/contracts/deadline-notice.json). Each size comes from the tokens and from
// --mono-deadline-notice-* (components.css).
import type { DeadlineNoticeTone } from './deadline-notice.time'

export const notice = [
  'flex w-full items-center gap-(--mono-deadline-notice-gap) rounded-(--mono-deadline-notice-radius)',
  'px-(--mono-deadline-notice-padding-inline) py-(--mono-deadline-notice-padding-block)',
].join(' ')

export const noticeFills: Record<DeadlineNoticeTone, string> = {
  neutral: 'bg-mono-surface shadow-[inset_0_0_0_var(--mono-deadline-notice-border)_var(--mono-color-role-line)]',
  warning: 'bg-mono-warning-soft',
  danger: 'bg-mono-danger-soft',
}

/** The clock: 18 px (deadline-notice/layout). */
export const noticeIcon = 'size-(--mono-deadline-notice-icon-size) shrink-0'
export const noticeIconColors: Record<DeadlineNoticeTone, string> = {
  neutral: 'text-mono-fg-2',
  warning: 'text-mono-warning-text',
  danger: 'text-mono-danger-text',
}

export const noticeTexts = 'flex min-w-0 flex-1 flex-col gap-(--mono-deadline-notice-text-gap) wrap-anywhere'
export const noticeTitle = 'text-mono-small text-mono-fg-strong'
export const noticeRemaining = 'text-mono-caption tabular-nums'
export const noticeRemainingColors: Record<DeadlineNoticeTone, string> = {
  neutral: 'text-mono-fg-muted',
  warning: 'text-mono-warning-text',
  danger: 'text-mono-danger-text',
}
