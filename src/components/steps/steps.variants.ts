// The look of the Steps (contract: ir/contracts/steps.json). Each size comes from the tokens and from --mono-steps-*
// (components.css).

export type StepsState = 'done' | 'current' | 'upcoming'

/** few: two or three steps. many: four or five steps. They need a wider container for all the labels (steps/narrow). */
export type StepCount = 'few' | 'many'

/** The container of the steps: its width, not the width of the window, sets the labels that show (steps/narrow). */
export const container = '@container w-full'
export const list = 'm-0 flex list-none items-center gap-(--mono-steps-gap) p-0'

/**
 * One step, with the line before it. The line fills the space between two steps (steps/line). steps/narrow: only the label
 * can become shorter. The minimum width holds the line, the mark, and the first letters of the label.
 */
export const step = [
  'flex min-w-[calc(var(--steps-line,0px)+var(--steps-body))] items-center gap-(--mono-steps-gap) not-first:flex-auto',
  'not-first:[--steps-line:calc(var(--mono-steps-line-min-length)+var(--mono-steps-gap))]',
  '[--steps-body:calc(var(--mono-steps-mark-size)+var(--mono-steps-label-gap)+2ch)]',
].join(' ')
/** steps/narrow: a step with no label that shows has only its mark. */
export const narrowSteps: Record<StepCount, string> = {
  few: '@max-md:[--steps-body:var(--mono-steps-mark-size)]',
  many: '@max-xl:[--steps-body:var(--mono-steps-mark-size)]',
}
export const line = [
  'h-(--mono-steps-line-width) min-w-(--mono-steps-line-min-length) flex-1',
  'transition-colors duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
].join(' ')
/** steps/line: the shorter lines of a narrow container. The class is on the list, thus the steps read the value too. */
export const narrowLines: Record<StepCount, string> = {
  few: '@max-md:[--mono-steps-line-min-length:var(--mono-steps-line-min-length-narrow)]',
  many: '@max-xl:[--mono-steps-line-min-length:var(--mono-steps-line-min-length-narrow)]',
}
export const lineColors = { done: 'bg-mono-accent', rest: 'bg-mono-line' } as const

export const body = 'flex min-w-0 items-center gap-(--mono-steps-label-gap)'
export const mark = [
  'inline-flex size-(--mono-steps-mark-size) shrink-0 items-center justify-center rounded-mono-full',
  'text-mono-caption tabular-nums',
  // steps/motion: the colors change in dur-fast. Nothing moves.
  'transition-[background-color,box-shadow,color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
].join(' ')
/** steps/state-sign: the accent fill with a check, the ring of 2 px, and the ring of 1 px. */
export const marks: Record<StepsState, string> = {
  done: 'bg-mono-accent text-mono-accent-fg',
  current: 'text-mono-accent-text shadow-[inset_0_0_0_var(--mono-steps-current-ring)_var(--mono-color-role-accent)]',
  upcoming: 'text-mono-fg-muted shadow-[inset_0_0_0_var(--mono-steps-upcoming-ring)_var(--mono-color-role-line-strong)]',
}
export const check = 'size-(--mono-steps-check-size)'

/** steps/narrow: a long label wraps between two words, and a word that is too long ends with an ellipsis. */
export const label = [
  'min-w-0 overflow-hidden text-ellipsis text-mono-small',
  'transition-colors duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
].join(' ')
export const labels: Record<StepsState, string> = {
  done: 'text-mono-fg-2',
  current: 'font-mono-strong text-mono-fg-strong',
  upcoming: 'text-mono-fg-muted',
}
/** steps/narrow: in a narrow container, assistive technology reads the labels that do not show. */
export const narrowLabels: Record<StepCount, string> = { few: '@max-md:sr-only', many: '@max-xl:sr-only' }
