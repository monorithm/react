// The look of the Checkbox (contract: ir/contracts/checkbox.json): each size comes from --mono-checkbox-*.
import { FOCUS } from '@monorithm/react/lib/row'

/** The sizes of the icon of the error, for the shared look of the error of a field (checkbox/error). */
export const checkboxVars = '[--field-icon:var(--mono-checkbox-error-icon)] [--field-icon-gap:var(--mono-checkbox-error-icon-gap)]'

/** checkbox/nested: an option of a parent checkbox starts at the label of the parent: the box and the gap. */
export const checkboxNested = 'ps-[calc(var(--mono-checkbox-box-size)+var(--mono-checkbox-row-gap))]'

/** The box: the control. */
export const checkboxBox = [
  'relative inline-flex size-(--mono-checkbox-box-size) shrink-0 items-center justify-center rounded-(--mono-checkbox-box-radius)',
  // checkbox/on-sign: off has the surface fill and the field line; on and mixed have the accent fill.
  'border-(length:--mono-checkbox-box-border) border-(color:--cb-line) bg-mono-surface [--cb-line:var(--mono-color-role-field-line)]',
  'data-[checked]:bg-mono-accent data-[indeterminate]:bg-mono-accent',
  'not-aria-invalid:data-[checked]:[--cb-line:var(--mono-color-role-accent)] not-aria-invalid:data-[indeterminate]:[--cb-line:var(--mono-color-role-accent)]',
  // checkbox/error: the danger border, in each state.
  'aria-invalid:[--cb-line:var(--mono-color-role-danger)]',
  'transition-[background-color,border-color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  FOCUS,
  // checkbox/disabled
  'data-[disabled]:opacity-(--mono-opacity-disabled)',
].join(' ')

/** The mark: a check for on, a dash for mixed. */
export const checkboxMark = [
  'flex size-full items-center justify-center text-mono-accent-fg',
  // checkbox/motion: the mark grows with spring-control. With reduced motion, it shows with no scale.
  'scale-0 data-[checked]:scale-100 data-[indeterminate]:scale-100',
  'transition-[scale] duration-(--mono-spring-control-duration) ease-(--mono-spring-control)',
  'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
].join(' ')
