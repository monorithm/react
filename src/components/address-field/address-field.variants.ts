// The look of the address field (contract: ir/contracts/address-field.json). Each part has the look of its own component.
// Each size comes from --mono-address-field-* (components.css).
import { CONTROL_EDGE } from '@monorithm/react/lib/forced-colors'
import { FOCUS } from '@monorithm/react/lib/row'
import type { AddressFieldWidth } from './address-field.format'

/** The local custom properties of the shared look of a field, for the location. */
export const addressVars = [
  '[--field-border:var(--mono-address-field-field-border)] [--field-gap:var(--mono-address-field-field-gap)]',
  '[--field-icon:var(--mono-address-field-error-icon)] [--field-icon-gap:var(--mono-address-field-error-gap)]',
].join(' ')

/** The form: 560 px or less. The rows wrap (address-field/layout). */
export const addressForm = [
  'm-0 flex w-full min-w-0 max-w-(--mono-address-field-form-max-width) flex-wrap items-start border-0 p-0',
  'gap-x-(--mono-address-field-form-column-gap) gap-y-(--mono-address-field-form-row-gap)',
].join(' ')

/**
 * A cell: a part of the row, or the full row when the form has less than 480 px. The second value of max() is negative in a
 * wide form, and more than the full width in a narrow form. One pixel less than the share keeps the row on one line.
 */
export const addressCell = [
  'flex min-w-0 max-w-full grow flex-col gap-(--mono-address-field-suggestion-gap)',
  'basis-[max(calc((100%+var(--mono-address-field-form-column-gap))*var(--ad-share)-var(--mono-address-field-form-column-gap)-1px),calc((var(--mono-address-field-form-columns-from)-100%)*999))]',
].join(' ')
export const addressShare: Record<AddressFieldWidth, string> = {
  full: '[--ad-share:1]',
  'two-thirds': '[--ad-share:0.6667]',
  half: '[--ad-share:0.5]',
  third: '[--ad-share:0.3333]',
}

export const addressSuggestions = 'flex flex-wrap gap-(--mono-address-field-suggestion-gap)'
/** A suggestion: a small button with the full radius. Its target is the minimum target of the density (address-field/density). */
export const addressSuggestion = [
  'relative inline-flex min-h-(--mono-address-field-suggestion-height) min-w-(--mono-size-target-min) items-center justify-center rounded-mono-full',
  'px-(--mono-address-field-suggestion-padding) text-mono-small text-mono-fg bg-mono-selected not-aria-disabled:cursor-pointer not-aria-disabled:hover:bg-mono-pressed',
  // A suggestion with the focus stays in a disabled address (address-field/focus-stays).
  'aria-disabled:opacity-(--mono-opacity-disabled)',
  'my-[max(0px,calc((var(--mono-size-target-min)-var(--mono-address-field-suggestion-height))/2))]',
  "after:absolute after:inset-x-0 after:top-1/2 after:h-(--mono-size-target-min) after:-translate-y-1/2 after:content-['']",
  'transition-[background-color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  FOCUS,
  // address-field/forced-colors: the browser removes the fill. An edge then shows the button.
  CONTROL_EDGE,
].join(' ')

/** The location: the choice between an area and a pin, then its content (address-field/location). */
export const addressLocation = 'flex min-w-0 flex-col items-start gap-(--mono-address-field-location-gap)'
export const addressPin = 'flex w-full min-w-0 flex-col items-start gap-(--mono-address-field-location-gap)'
export const addressStatus = 'text-mono-small text-mono-fg-muted'
