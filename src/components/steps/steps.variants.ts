// The look of the Steps (contract: ir/contracts/steps.json). Each size comes from the tokens and from --mono-steps-*
// (components.css).

export type StepState = 'done' | 'current' | 'upcoming'

/** The container of the steps: its width, not the width of the window, sets the labels that show (steps/narrow). */
export const container = '@container w-full'
export const list = 'm-0 flex list-none items-center gap-(--mono-steps-gap) p-0'

/** One step, with the line before it. The line fills the space between two steps (steps/line). */
export const step = 'flex min-w-0 items-center gap-(--mono-steps-gap) not-first:flex-auto'
export const line = [
  'h-(--mono-steps-line-width) min-w-(--mono-steps-line-min-length) flex-1 @max-md:[--mono-steps-line-min-length:var(--mono-steps-line-min-length-narrow)]',
  'transition-colors duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
].join(' ')
export const lineColors = { done: 'bg-mono-accent', rest: 'bg-mono-line' } as const

export const body = 'flex min-w-0 items-center gap-(--mono-steps-label-gap)'
export const mark = [
  'inline-flex size-(--mono-steps-mark-size) shrink-0 items-center justify-center rounded-mono-full',
  'text-mono-caption tabular-nums',
  // steps/motion: the colors change in dur-fast. Nothing moves.
  'transition-[background-color,box-shadow,color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
].join(' ')
/** steps/state-sign: the accent fill with a check, the ring of 2 px, and the ring of 1 px. */
export const marks: Record<StepState, string> = {
  done: 'bg-mono-accent text-mono-accent-fg',
  current: 'text-mono-accent-text shadow-[inset_0_0_0_var(--mono-steps-current-ring)_var(--mono-color-role-accent)]',
  upcoming: 'text-mono-fg-muted shadow-[inset_0_0_0_var(--mono-steps-upcoming-ring)_var(--mono-color-role-line-strong)]',
}
export const check = 'size-(--mono-steps-check-size)'

export const label = 'text-mono-small transition-colors duration-(--mono-duration-fast) ease-(--mono-easing-standard)'
/** steps/narrow: in a narrow container, assistive technology reads the labels that do not show. */
export const labels: Record<StepState, string> = {
  done: 'text-mono-fg-2 @max-md:sr-only',
  current: 'font-mono-strong text-mono-fg-strong wrap-anywhere',
  upcoming: 'text-mono-fg-muted @max-md:sr-only',
}
