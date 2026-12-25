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
  many: '@max-[38rem]:[--steps-body:var(--mono-steps-mark-size)]',
}
export const line = [
  'h-(--mono-steps-line-width) min-w-(--mono-steps-line-min-length) flex-1',
  'transition-colors duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
].join(' ')
/** steps/line: the shorter lines of a narrow container. The class is on the list, thus the steps read the value too. */
export const narrowLines: Record<StepCount, string> = {
  few: '@max-md:[--mono-steps-line-min-length:var(--mono-steps-line-min-length-narrow)]',
  many: '@max-[38rem]:[--mono-steps-line-min-length:var(--mono-steps-line-min-length-narrow)]',
}
export const lineColors = { done: 'bg-mono-accent forced-colors:bg-[Highlight]', rest: 'bg-mono-line forced-colors:bg-[CanvasText]' } as const

export const body = 'flex min-w-0 items-center gap-(--mono-steps-label-gap)'
export const mark = [
  'inline-flex size-(--mono-steps-mark-size) shrink-0 items-center justify-center rounded-mono-full',
  // steps/style: a larger text of the user makes the number larger only while it stays in the mark.
  'text-(length:--steps-number) leading-none tabular-nums [--steps-number:min(var(--mono-font-size-caption),var(--mono-steps-number-max-size))]',
  // steps/motion: the colors change in dur-fast. Nothing moves.
  'transition-[background-color,box-shadow,color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
].join(' ')
/**
 * steps/state-sign: the accent fill with a check, the ring of 2 px, and the ring of 1 px. steps/forced-colors: the browser
 * removes the fill and the shadow. A system color and a border of the same width then show them.
 */
export const marks: Record<StepsState, string> = {
  done: 'bg-mono-accent text-mono-accent-fg forced-colors:forced-color-adjust-none forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]',
  current: [
    'text-mono-accent-text shadow-[inset_0_0_0_var(--mono-steps-current-ring)_var(--mono-color-role-accent)]',
    'forced-colors:border-(length:--mono-steps-current-ring) forced-colors:border-[Highlight]',
  ].join(' '),
  upcoming: [
    'text-mono-fg-muted shadow-[inset_0_0_0_var(--mono-steps-upcoming-ring)_var(--mono-color-role-line-strong)]',
    'forced-colors:border-(length:--mono-steps-upcoming-ring) forced-colors:border-[CanvasText]',
  ].join(' '),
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
export const narrowLabels: Record<StepCount, string> = { few: '@max-md:sr-only', many: '@max-[38rem]:sr-only' }
