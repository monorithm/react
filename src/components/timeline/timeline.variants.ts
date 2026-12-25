// The look of the Timeline (contract: ir/contracts/timeline.json). Each size comes from the tokens and from
// --mono-timeline-* (components.css).

export type TimelineState = 'done' | 'current' | 'upcoming'

export const list = 'm-0 flex list-none flex-col p-0'

/** One step: the mark at the start side, then the text (timeline/layout). The gap below it holds the line. */
export const step = 'relative flex gap-(--mono-timeline-gap) not-last:pb-(--mono-timeline-step-gap)'

/**
 * timeline/line: from the lower edge of the mark to the upper edge of the next mark, at the center of the mark. The
 * inline start is logical, thus right-to-left mirrors it (timeline/direction).
 */
export const connector = [
  'absolute top-(--mono-timeline-mark-size) bottom-0 w-(--mono-timeline-line-width)',
  'start-[calc((var(--mono-timeline-mark-size)-var(--mono-timeline-line-width))/2)]',
  'transition-colors duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
].join(' ')
export const connectorColors = { done: 'bg-mono-accent', rest: 'bg-mono-line' } as const

export const mark = [
  'inline-flex size-(--mono-timeline-mark-size) shrink-0 items-center justify-center rounded-mono-full',
  // timeline/motion: the colors change in dur-fast. Nothing moves.
  'transition-[background-color,box-shadow,color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
].join(' ')

/** timeline/state-sign: the fill with a check, the ring of 2 px with a dot, and the empty ring of 1 px. */
export const marks: Record<TimelineState, string> = {
  done: 'bg-mono-accent text-mono-accent-fg',
  current: 'bg-mono-surface text-mono-accent shadow-[inset_0_0_0_var(--mono-timeline-current-ring)_var(--mono-color-role-accent)]',
  upcoming: 'bg-mono-surface text-mono-fg-muted shadow-[inset_0_0_0_var(--mono-timeline-upcoming-ring)_var(--mono-color-role-line-strong)]',
}
export const check = 'size-(--mono-timeline-check-size)'
export const dot = 'size-(--mono-timeline-dot-size) rounded-mono-full bg-current'

/** The text: the first line of the label is at the center of the mark. */
export const texts = 'flex min-w-0 flex-col gap-(--mono-timeline-text-gap) pt-[max(0px,calc((var(--mono-timeline-mark-size)-var(--mono-line-height-small))/2))] wrap-anywhere'
export const label = 'text-mono-small transition-colors duration-(--mono-duration-fast) ease-(--mono-easing-standard)'
export const labels: Record<TimelineState, string> = {
  done: 'text-mono-fg',
  current: 'font-mono-strong text-mono-fg-strong',
  upcoming: 'text-mono-fg-2',
}
export const date = 'text-mono-caption text-mono-fg-muted'
