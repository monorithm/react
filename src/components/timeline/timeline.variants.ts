// The look of the Timeline (contract: ir/contracts/timeline.json). Each size comes from the tokens and from
// --mono-timeline-* (components.css).

export type TimelineState = 'done' | 'current' | 'upcoming'

export const list = 'm-0 flex list-none flex-col p-0'

/**
 * One step: the mark at the start side, then the text (timeline/layout). The gap below it holds the line. A line of text can be
 * higher than the mark, for example with a larger text of the user. The mark then goes down to the center of that line.
 */
export const step = [
  'relative flex gap-(--mono-timeline-gap) not-last:pb-(--mono-timeline-step-gap)',
  '[--timeline-mark-top:max(0px,calc((var(--mono-line-height-small)-var(--mono-timeline-mark-size))/2))]',
].join(' ')

/**
 * timeline/line: from the lower edge of the mark to the upper edge of the next mark, at the center of the mark. The
 * inline start is logical, thus right-to-left mirrors it (timeline/direction).
 */
export const connector = [
  'absolute top-[calc(var(--timeline-mark-top)+var(--mono-timeline-mark-size))] bottom-[calc(var(--timeline-mark-top)*-1)] w-(--mono-timeline-line-width)',
  'start-[calc((var(--mono-timeline-mark-size)-var(--mono-timeline-line-width))/2)]',
  'transition-colors duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
].join(' ')
export const connectorColors = { done: 'bg-mono-accent forced-colors:bg-[Highlight]', rest: 'bg-mono-line forced-colors:bg-[CanvasText]' } as const

export const mark = [
  'mt-(--timeline-mark-top) inline-flex size-(--mono-timeline-mark-size) shrink-0 items-center justify-center rounded-mono-full',
  // timeline/motion: the colors change in dur-fast. Nothing moves.
  'transition-[background-color,box-shadow,color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
].join(' ')

/**
 * timeline/state-sign: the fill with a check, the ring of 2 px with a dot, and the empty ring of 1 px. timeline/forced-colors:
 * the browser removes the fill and the shadow. A system color and a border of the same width then show them.
 */
export const marks: Record<TimelineState, string> = {
  done: 'bg-mono-accent text-mono-accent-fg forced-colors:forced-color-adjust-none forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]',
  current: [
    'bg-mono-surface text-mono-accent shadow-[inset_0_0_0_var(--mono-timeline-current-ring)_var(--mono-color-role-accent)]',
    'forced-colors:border-(length:--mono-timeline-current-ring) forced-colors:border-[Highlight]',
  ].join(' '),
  upcoming: [
    'bg-mono-surface text-mono-fg-muted shadow-[inset_0_0_0_var(--mono-timeline-upcoming-ring)_var(--mono-color-role-line-strong)]',
    'forced-colors:border-(length:--mono-timeline-upcoming-ring) forced-colors:border-[CanvasText]',
  ].join(' '),
}
export const check = 'size-(--mono-timeline-check-size)'
export const dot = 'size-(--mono-timeline-dot-size) rounded-mono-full bg-current forced-colors:bg-[Highlight]'

/** The text: the first line of the label is at the center of the mark. */
export const texts = 'flex min-w-0 flex-col gap-(--mono-timeline-text-gap) pt-[max(0px,calc((var(--mono-timeline-mark-size)-var(--mono-line-height-small))/2))] wrap-anywhere'
export const label = 'text-mono-small transition-colors duration-(--mono-duration-fast) ease-(--mono-easing-standard)'
export const labels: Record<TimelineState, string> = {
  done: 'text-mono-fg',
  current: 'font-mono-strong text-mono-fg-strong',
  upcoming: 'text-mono-fg-2',
}
export const date = 'text-mono-caption text-mono-fg-muted'
