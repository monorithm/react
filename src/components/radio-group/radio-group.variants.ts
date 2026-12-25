// The look of the Radio group (contract: ir/contracts/radio-group.json): each size comes from --mono-radio-group-*.

/** The sizes of the icon of the error, for the shared look of the error of a field (radio-group/error). */
export const radioGroupVars = '[--field-icon:var(--mono-radio-group-error-icon)] [--field-icon-gap:var(--mono-radio-group-error-icon-gap)]'

/** The name of the group, 6 px above the options (radio-group/label). The word optional has the muted text color (radio-group/optional). */
export const radioGroupLabel = { list: 'mb-(--mono-radio-group-label-gap)', cards: '-mb-[calc(var(--mono-radio-group-cards-gap)-var(--mono-radio-group-label-gap))]' } as const
export const radioGroupName = 'text-mono-small font-mono-strong text-mono-fg-2'
export const radioGroupOptional = 'font-mono-regular text-mono-fg-muted'

/** The help text or the error, below the options. The gap of the cards is there in the cards variant. */
export const radioGroupMessage = { list: 'mt-(--mono-radio-group-help-gap)', cards: '' } as const

/** The ring: the control of an option. */
export const radioRing = [
  'relative inline-flex size-(--mono-radio-group-ring-size) shrink-0 items-center justify-center rounded-mono-full',
  // radio-group/selected-sign: the accent border and the accent dot.
  'border-(length:--mono-radio-group-ring-border) border-(color:--rg-ring) bg-mono-surface [--rg-ring:var(--mono-color-role-field-line)]',
  'not-data-[invalid]:data-[checked]:[--rg-ring:var(--mono-color-role-accent)]',
  // radio-group/error: the danger border, in each state.
  'data-[invalid]:[--rg-ring:var(--mono-color-role-danger)]',
  'transition-[border-color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  // radio-group/disabled
  'data-[disabled]:opacity-(--mono-opacity-disabled)',
].join(' ')

/** The dot: the sign of the selected option. */
export const radioDot = [
  // radio-group/forced-colors: the browser removes the fill. The highlight color of the system then shows the dot.
  'size-(--mono-radio-group-dot-size) rounded-mono-full bg-mono-accent forced-colors:bg-[Highlight]',
  // radio-group/motion: the dot grows with spring-control, or with spring-quick when the keyboard moves the selection.
  'scale-0 data-[checked]:scale-100',
  'transition-[scale] duration-(--mono-spring-control-duration) ease-(--mono-spring-control)',
  '[[data-input=keyboard]_&]:duration-(--mono-spring-quick-duration) [[data-input=keyboard]_&]:ease-(--mono-spring-quick)',
  'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
].join(' ')

/** An option card: the cards variant. */
export const radioCard = [
  'flex w-full min-h-(--mono-size-target-min) cursor-pointer items-start gap-(--mono-radio-group-card-gap) text-mono-body',
  'py-(--mono-radio-group-card-padding-block) px-(--mono-radio-group-card-padding-inline) rounded-mono-lg',
  'border border-(color:--rg-card) bg-mono-surface [--rg-card:var(--mono-color-role-line)]',
  'transition-[background-color,border-color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  'not-has-[[data-disabled]]:not-has-[[data-checked]]:not-data-[invalid]:hover:[--rg-card:var(--mono-color-role-line-strong)]',
  'has-[[data-disabled]]:cursor-not-allowed',
  // radio-group/selected-sign: a selected card has the accent border and the accent tint. radio-group/contrast: the tint is
  // on the surface fill, not in its place. On the page background, the description is too light in the light theme.
  'not-data-[invalid]:has-[[data-checked]]:[--rg-card:var(--mono-color-role-accent)] has-[[data-checked]]:bg-[linear-gradient(var(--mono-color-role-accent-soft),var(--mono-color-role-accent-soft))]',
  // radio-group/error: the danger border, in each state.
  'data-[invalid]:[--rg-card:var(--mono-color-role-danger)]',
  // radio-group/focus: the focus ring shows on the full card.
  'has-[[role=radio]:focus-visible]:outline-solid has-[[role=radio]:focus-visible]:outline-(length:--mono-focus-ring-width)',
  'has-[[role=radio]:focus-visible]:outline-mono-ring has-[[role=radio]:focus-visible]:outline-offset-(--mono-focus-ring-offset)',
].join(' ')
