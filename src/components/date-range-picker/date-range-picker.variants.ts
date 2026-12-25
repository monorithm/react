// The look of the date range picker (contract: ir/contracts/date-range-picker.json). The trigger has the shared look of a
// field (../text-field/text-field.variants), and the calendar and the popup are the parts of the date picker. Each size
// comes from --mono-date-range-picker-* (components.css).
import { FOCUS } from '@monorithm/react/lib/row'
import { boxFocus } from '../combobox/combobox.variants'
import { calendarPadding, textOfLocale } from '../date-picker/date-picker.variants'
import { fieldBox } from '../text-field/text-field.variants'

/** The local custom properties of the shared look of a field, from the geometry of the contract. */
export const rangeVars = [
  '[--field-border:var(--mono-date-range-picker-field-border)] [--field-gap:var(--mono-date-range-picker-field-gap)]',
  '[--field-icon:var(--mono-date-range-picker-error-icon)] [--field-icon-gap:var(--mono-date-range-picker-error-gap)]',
].join(' ')

/** The trigger: the full box is the button (date-range-picker/field, date-range-picker/density). */
export const rangeTrigger = [
  fieldBox,
  boxFocus,
  'flex w-full min-h-(--mono-size-control-md) min-w-0 items-center gap-(--mono-date-range-picker-field-icon-gap)',
  'px-(--mono-date-range-picker-field-padding) py-px text-start text-mono-body outline-none',
  'not-data-[disabled]:cursor-pointer data-[disabled]:cursor-not-allowed',
].join(' ')
export const rangeIcon = 'flex shrink-0 items-center text-mono-fg-2 [&>svg]:size-(--mono-size-icon)'
export const rangeChevron = 'flex shrink-0 items-center text-mono-fg-muted [&>svg]:size-(--mono-size-icon)'
/** The dates wrap, and the field grows: at a large text size, the two dates stay in view (date-range-picker/field). */
export const rangeText = `min-w-0 flex-1 wrap-break-word text-mono-fg tabular-nums data-[placeholder]:text-mono-fg-muted ${textOfLocale}`
/** The dates have the language of the locale. Thus they have the line height of its script, also in a page in a different language. */
export const rangeDates = 'leading-(--mono-line-height-body)'

/**
 * The popup: the presets at the start side, and the calendar with its footer (date-range-picker/presets). In a low window,
 * the presets and the calendar scroll, and the footer stays in view (date-range-picker/apply).
 */
export const rangePanel = 'flex max-h-(--available-height) w-max max-w-full items-stretch'
export const rangePresets = [
  'relative flex w-(--mono-date-range-picker-presets-width) shrink-0 flex-col gap-(--mono-date-range-picker-presets-gap) p-(--mono-date-range-picker-presets-padding)',
  'overflow-y-auto overscroll-contain',
  'border-e-(length:--mono-date-range-picker-divider-width) border-mono-line-subtle',
].join(' ')
export const rangePreset = [
  'min-h-(--mono-size-control-md) shrink-0 rounded-mono-sm px-(--mono-date-range-picker-preset-padding-inline) py-1 text-start text-mono-small',
  'not-aria-pressed:text-mono-fg aria-pressed:bg-mono-selected aria-pressed:font-mono-strong aria-pressed:text-mono-fg-strong',
  'not-disabled:cursor-pointer not-disabled:not-aria-pressed:hover:bg-mono-hover disabled:cursor-not-allowed disabled:opacity-(--mono-opacity-disabled)',
  // date-range-picker/forced-colors: the browser removes the fill. The system colors then show the selected preset.
  'forced-colors:aria-pressed:forced-color-adjust-none forced-colors:aria-pressed:bg-[Highlight] forced-colors:aria-pressed:text-[HighlightText]',
  'forced-colors:aria-pressed:focus-visible:outline-[CanvasText]',
  FOCUS,
].join(' ')

/** The calendar and the footer. The text of the footer does not change the width of the popup. */
export const rangeMain = 'flex min-w-0 flex-col justify-between'
export const rangeCalendar = `${calendarPadding} relative min-h-0 overflow-y-auto overscroll-contain`
const footer = [
  'flex w-0 min-w-full shrink-0 gap-(--mono-date-range-picker-footer-gap) border-t-(length:--mono-date-range-picker-divider-width) border-mono-line-subtle',
  'px-(--mono-date-range-picker-footer-padding-inline) py-(--mono-date-range-picker-footer-padding-block)',
].join(' ')
/** With one month, the buttons are below the text: there is no space next to it. */
export const rangeFooter = { 1: `${footer} flex-col`, 2: `${footer} items-center justify-between` } as const
export const rangeSummary = 'min-w-0 text-mono-caption text-mono-fg-2 tabular-nums'
export const rangeSummaryDates = 'leading-(--mono-line-height-caption)'
export const rangeActions = 'flex shrink-0 items-center justify-end gap-(--mono-date-range-picker-actions-gap)'

/** The content of the bottom sheet (date-range-picker/sheet). */
export const rangeSheet = 'flex flex-col gap-(--mono-date-range-picker-sheet-gap)'
/** One row of chips. It scrolls to the edges of the sheet, and its padding keeps the focus ring in view. */
export const rangeChips = [
  'relative flex gap-(--mono-date-range-picker-actions-gap) overflow-x-auto overscroll-x-contain [scrollbar-width:none]',
  '-mx-(--mono-space-4) px-(--mono-space-4) -my-1 py-1',
].join(' ')
export const rangeSheetSummary = 'flex min-h-(--mono-size-control-md) items-center justify-between gap-(--mono-date-range-picker-footer-gap)'
