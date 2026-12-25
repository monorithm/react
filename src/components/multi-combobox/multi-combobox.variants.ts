// The look of the Multi-combobox (contract: ir/contracts/multi-combobox.json): the box with the chips, and the checkbox of
// an option. The list and the options have the look of the combobox (../combobox/combobox.variants).
import { CONTROL_EDGE } from '@monorithm/react/lib/forced-colors'
import { FOCUS } from '@monorithm/react/lib/row'
import { boxFocus } from '../combobox/combobox.variants'
import { fieldBox } from '../text-field/text-field.variants'

/** The local custom properties of the shared look of a field, from the geometry of the contract. */
export const multiVars = [
  '[--field-border:var(--mono-multi-combobox-field-border)] [--field-gap:var(--mono-multi-combobox-field-gap)]',
  '[--field-icon:var(--mono-multi-combobox-error-icon)] [--field-icon-gap:var(--mono-multi-combobox-error-gap)]',
  // The height of one line inside the border, and the space above and below a chip: a box with one line has the medium height.
  // At a large text size, a line has the height of its text.
  '[--mc-line:max(calc(var(--mono-size-control-md)-var(--mono-multi-combobox-field-border)*2),var(--mono-line-height-body))]',
  '[--mc-space:calc((var(--mc-line)-max(var(--mono-multi-combobox-chip-height),var(--mono-line-height-small)))/2)]',
].join(' ')

/** The box: it grows when the chips use more than one line (multi-combobox/chip). */
export const multiBox = [
  fieldBox,
  boxFocus,
  'relative flex min-w-0 items-start pe-(--mono-multi-combobox-field-end)',
  'not-data-[disabled]:cursor-text data-[disabled]:cursor-not-allowed',
].join(' ')

/** The chips and the input, on one line or more. */
export const multiChips = 'flex min-w-0 flex-1 flex-wrap items-center gap-x-(--mono-multi-combobox-chip-gap)'

// multi-combobox/chip: the gap and the margin of the next chip make 8 px between two chips. The first chip is 4 px from the
// line of the box, and the input is 4 px from the last chip.
const chip = [
  'my-(--mc-space) ms-(--mono-multi-combobox-chip-gap) inline-flex min-h-(--mono-multi-combobox-chip-height) max-w-full min-w-0 items-center rounded-mono-sm bg-mono-selected',
  'ps-(--mono-multi-combobox-chip-padding-start) text-mono-small text-mono-fg-strong',
  // multi-combobox/forced-colors: the browser removes the fill. An edge then shows the chip.
  CONTROL_EDGE,
].join(' ')
/** A chip: one selected value. The arrow keys can move the focus to it. */
export const multiChip = `${chip} ${FOCUS} pe-(--mono-multi-combobox-chip-padding-end)`
/** A chip with no remove button, and the number of the other values (multi-combobox/more). */
export const multiChipPlain = `${chip} pe-(--mono-multi-combobox-chip-padding-start)`
export const multiChipName = 'min-w-0 wrap-break-word'

/** The remove button. Its target goes over the name of its own chip, not over the next chip (multi-combobox/remove). */
export const multiRemove = [
  'relative z-1 inline-flex size-(--mono-multi-combobox-remove-size) shrink-0 cursor-pointer items-center justify-center',
  'rounded-(--mono-multi-combobox-remove-radius) text-mono-fg-2 hover:bg-mono-pressed hover:text-mono-fg-strong [&>svg]:size-(--mono-multi-combobox-remove-icon)',
  FOCUS,
  "after:absolute after:end-0 after:top-1/2 after:-translate-y-1/2 after:content-[''] after:size-full",
  'after:min-h-(--mono-size-target-min) after:min-w-(--mono-size-target-min)',
].join(' ')

// In a field that is narrower than its minimum width, the input gets narrower too.
const line = [
  'min-w-[min(100%,var(--mono-multi-combobox-input-min-width))] flex-1 bg-transparent px-(--mono-multi-combobox-field-padding) text-start text-mono-body outline-none',
  'disabled:cursor-not-allowed',
].join(' ')
/** The input, after the chips. */
export const multiInput = `${line} h-(--mc-line) text-mono-fg placeholder:text-mono-fg-muted`
/** The trigger of the full-screen search. The target is the full box, below the remove buttons (multi-combobox/screen). */
export const multiTrigger = `${line} min-h-(--mc-line) cursor-pointer wrap-break-word text-mono-fg-muted after:absolute after:inset-0 after:content-['']`

/** The place of the open button: the first line. */
export const multiEnd = 'flex h-(--mc-line) shrink-0 items-center'

/** The checkbox of an option: the sign that the user can select more than one (multi-combobox/checkbox). */
export const multiCheckbox = [
  'inline-flex size-(--mono-multi-combobox-checkbox-size) shrink-0 items-center justify-center rounded-(--mono-multi-combobox-checkbox-radius)',
  'border-(length:--mono-multi-combobox-checkbox-border) text-mono-accent-fg',
  'not-in-data-[selected]:border-mono-field-line not-in-data-[selected]:bg-mono-surface in-data-[selected]:border-mono-accent in-data-[selected]:bg-mono-accent',
  'in-data-[disabled]:opacity-(--mono-opacity-disabled)',
  '[&>svg]:size-(--mono-multi-combobox-checkbox-mark) not-in-data-[selected]:[&>svg]:invisible',
].join(' ')
