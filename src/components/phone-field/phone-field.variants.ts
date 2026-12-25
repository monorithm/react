// The look of the phone field (contract: ir/contracts/phone-field.json). The box has the shared look of a field
// (../text-field/text-field.variants), and the country list is the list of the combobox. Each size comes from
// --mono-phone-field-* (components.css).
import { boxFocus } from '../combobox/combobox.variants'
import { fieldBox } from '../text-field/text-field.variants'

/** The local custom properties of the shared look of a field, from the geometry of the contract. */
export const phoneFieldVars = [
  '[--field-border:var(--mono-phone-field-field-border)] [--field-gap:var(--mono-phone-field-field-gap)]',
  '[--field-icon:var(--mono-phone-field-error-icon)] [--field-icon-gap:var(--mono-phone-field-error-gap)]',
].join(' ')

/** The box: the country button and the input (phone-field/density). */
export const phoneFieldBox = `${fieldBox} ${boxFocus} flex min-h-(--mono-size-control-md) min-w-0 items-stretch data-[disabled]:cursor-not-allowed`

/**
 * The country button: the full height of the box, with a line at its end side (phone-field/country-button). Its corners
 * follow the corners of the box. The focus ring is inside the button: thus it does not go over the input.
 */
export const phoneFieldCountry = [
  'inline-flex min-w-(--mono-size-target-min) shrink-0 items-center gap-(--mono-phone-field-country-gap) px-(--mono-phone-field-country-padding)',
  'rounded-s-[calc(var(--mono-radius-md)-var(--mono-phone-field-field-border))] border-e-(length:--mono-phone-field-country-separator) border-mono-line',
  'whitespace-nowrap text-mono-body text-mono-fg tabular-nums not-disabled:cursor-pointer not-disabled:hover:bg-mono-hover data-[popup-open]:bg-mono-hover',
  'transition-[background-color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  'outline-none focus-visible:outline-solid focus-visible:outline-(length:--mono-focus-ring-width) focus-visible:outline-mono-ring focus-visible:-outline-offset-(--mono-focus-ring-width)',
  '[&>svg]:size-(--mono-phone-field-country-chevron) [&>svg]:shrink-0 [&>svg]:text-mono-fg-muted forced-colors:[&>svg]:text-inherit',
].join(' ')

/** The input. The number keeps its left-to-right sequence, at the right edge of a right-to-left layout (phone-field/direction). */
export const phoneFieldInput = [
  'w-full min-w-0 flex-1 bg-transparent px-(--mono-phone-field-field-padding) text-mono-body text-mono-fg tabular-nums outline-none rtl:text-right',
  'placeholder:text-mono-fg-muted disabled:cursor-not-allowed',
].join(' ')

/** The width of the country list: 320 px, or the width of the window (phone-field/screen). */
export const phoneFieldList = 'w-[min(var(--mono-phone-field-list-width),var(--available-width,100vw))]'
