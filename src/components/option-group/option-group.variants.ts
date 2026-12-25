// The look of the Option group (contract: option-group). Each size comes from --mono-option-group-* (components.css) and
// from the tokens of the density. The label, the help text, and the error have the shared look of a field
// (text-field.variants.ts). The component knows the state of each option. Thus it selects one class for the border, the
// fill, and the text of each state, and two classes never set the same property in the same state.
import { cx } from '@monorithm/react/lib/cx'
import { FOCUS } from '@monorithm/react/lib/row'

/** The root: the label, the options, and the help text or the error, in one column. */
export const optionGroupField = [
  'flex min-w-0 flex-col gap-(--mono-option-group-label-gap)',
  // The shared look of the error reads these local custom properties.
  '[--field-icon:var(--mono-option-group-error-icon)] [--field-icon-gap:var(--mono-option-group-error-icon-gap)]',
].join(' ')

/** The container of the options. */
export const optionGroupOptions = [
  // option-group/wrap: the options go to the next line. The gap is the same on each axis.
  'relative flex flex-wrap gap-(--mono-option-group-options-gap) outline-none',
  // option-group/disabled: the opacity is on the container. Thus it applies one time, and the cause stays easy to read.
  'data-[disabled]:opacity-(--mono-opacity-disabled)',
].join(' ')

const option = [
  // option-group/target: the full box has the height of the control and the minimum width of a target.
  'inline-flex h-(--mono-size-control-md) min-w-(--mono-size-target-min) select-none items-center justify-center',
  // option-group/wrap: the text stays on one line, and the box is not wider than the line.
  'max-w-full whitespace-nowrap px-(--mono-option-group-option-padding-inline) text-mono-body',
  'rounded-mono-md border-(length:--mono-option-group-option-border)',
  // option-group/motion: only the colors of the border and the fill change. Reduced motion keeps the change of color.
  'transition-[border-color,background-color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  // option-group/focus: the focus ring of the language, for keyboard focus only.
  FOCUS,
].join(' ')

/** The state of one option. */
export interface OptionState {
  selected: boolean
  /** The option is not available (option-group/unavailable). */
  unavailable: boolean
  /** The full group is disabled (option-group/disabled). */
  disabled: boolean
  /** The group shows an error (option-group/error). */
  invalid: boolean
}

/** The color of the border. The danger color is only for an available option (option-group/error). */
function borderColor({ selected, unavailable, disabled, invalid }: OptionState): string {
  if (invalid && !unavailable) return 'border-mono-danger'
  if (selected) return 'border-mono-accent'
  // Tailwind puts hover: in @media (hover: hover). Thus only a device with hover shows it.
  return unavailable || disabled ? 'border-mono-line' : 'border-mono-line hover:border-mono-line-strong'
}

/** The box of one option in its state. */
export function optionBox(state: OptionState): string {
  const { selected, unavailable, disabled } = state
  return cx(
    option,
    borderColor(state),
    unavailable ? 'border-dashed' : 'border-solid',
    // option-group/selected-sign: the accent tint and the strong weight. In forced colors, the border keeps the sign.
    selected ? 'bg-mono-accent-soft font-mono-strong forced-colors:border-[Highlight]' : 'bg-transparent',
    unavailable ? 'text-mono-fg-muted' : selected ? 'text-mono-fg-strong' : 'text-mono-fg',
    unavailable || disabled ? 'cursor-not-allowed' : 'cursor-pointer',
  )
}

/**
 * The text and its two hidden copies, in one cell. The cell can be narrower than the text (option-group/wrap): a text that
 * is too long for the line ends with an ellipsis. The accessible name keeps the full text.
 */
export const optionText = 'grid min-w-0 grid-cols-1'
export const optionTextLayer = 'col-start-1 row-start-1 overflow-x-clip text-ellipsis'
/**
 * option-group/selected-sign: a copy in each weight. The box has the width of the wider one, thus a change of the weight
 * does not change it. In some fonts, the strong weight of a text is narrower than the regular weight.
 */
export const optionTextCopies = ['invisible font-mono-regular', 'invisible font-mono-strong'] as const
/** option-group/unavailable: the line through the text. */
export const optionTextUnavailable = 'line-through'
