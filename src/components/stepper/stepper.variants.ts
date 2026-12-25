// The look of the Stepper (contract: ir/contracts/stepper.json). The tokens and the geometry of the contract
// (--mono-stepper-*, components.css) give each value. The two buttons are icon buttons, and they have their own look.
// The label, the help text, and the error have the shared look of a field (text-field.variants.ts).

/** The root: the row, and one line of help text or the error below it. It gives the shared look its icon and its gap. */
export const stepperRoot = [
  'flex min-w-0 flex-col gap-(--mono-stepper-help-gap)',
  '[--field-icon:var(--mono-stepper-error-icon)] [--field-icon-gap:var(--mono-stepper-error-icon-gap)]',
].join(' ')

/** The row: the label at the start side, the control at the end side (stepper/direction). */
export const stepperRow = 'flex min-w-0 items-center justify-between gap-(--mono-stepper-label-gap)'

/** The label: a long label goes to a second line, and the control keeps its width. */
export const stepperLabel = 'min-w-0 wrap-break-word'

/** The control: the two buttons and the number. The buttons give it its height (stepper/target). */
export const stepperControl = [
  // The group gives its focus to a button, thus it shows no outline itself.
  'relative flex shrink-0 rounded-mono-md outline-none',
  // stepper/target: quick presses do not zoom the page and do not select text.
  'touch-manipulation select-none',
  // stepper/look: the line is the ::after, above the fills of the buttons. A press goes through it.
  "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:content-['']",
  'after:border-solid after:border-(length:--mono-stepper-control-border)',
  // stepper/error: the danger color. The two states do not overlap.
  'not-data-[invalid]:after:border-mono-line data-[invalid]:after:border-mono-danger',
  'after:transition-[border-color] after:duration-(--mono-duration-fast) after:ease-(--mono-easing-standard)',
  // stepper/disabled: only the line. The number and each button have their own opacity.
  'data-[disabled]:after:opacity-(--mono-opacity-disabled)',
].join(' ')

/** The number: at the center of its space, thus the buttons do not move at each step (stepper/value). */
export const stepperValue = [
  'grid min-w-(--mono-stepper-value-min-width) place-items-center whitespace-nowrap',
  // stepper/focus: the text starts after the focus ring of the button. The ring covers no digit.
  'px-[calc(var(--mono-focus-ring-offset)+var(--mono-focus-ring-width))]',
  // stepper/value: the ::before has the texts near the limits, one in each line. It has their width and no height. It is
  // in the cell of the number, and it is hidden, also from assistive technology.
  '*:col-start-1 *:row-start-1 before:invisible before:col-start-1 before:row-start-1 before:h-0 before:whitespace-pre',
  'before:content-[attr(data-widths)]',
  'text-mono-body font-mono-strong text-mono-fg-strong tabular-nums',
  // stepper/disabled
  'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-(--mono-opacity-disabled)',
].join(' ')
