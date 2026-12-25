// The look of the date picker (contract: ir/contracts/date-picker.json). The box has the shared look of a field
// (../text-field/text-field.variants). The date range picker uses the same calendar and the same popup. Each size comes
// from --mono-date-picker-* (components.css), thus the calendar has the attribute data-mono="date-picker".
import { EDGE } from '@monorithm/react/lib/forced-colors'
import { FOCUS } from '@monorithm/react/lib/row'
import { boxFocus } from '../combobox/combobox.variants'
import { fieldBox } from '../text-field/text-field.variants'

/** The local custom properties of the shared look of a field, from the geometry of the contract. */
export const datePickerVars = [
  '[--field-border:var(--mono-date-picker-field-border)] [--field-gap:var(--mono-date-picker-field-gap)]',
  '[--field-icon:var(--mono-date-picker-error-icon)] [--field-icon-gap:var(--mono-date-picker-error-gap)]',
].join(' ')

/** The box: the calendar icon, the input, and the open button (date-picker/field, date-picker/density). */
export const datePickerBox = [
  fieldBox,
  boxFocus,
  'relative flex min-h-(--mono-size-control-md) min-w-0 items-center gap-(--mono-date-picker-field-icon-gap)',
  'ps-(--mono-date-picker-field-padding) pe-(--mono-date-picker-field-end)',
  'not-data-[disabled]:cursor-text data-[disabled]:cursor-not-allowed',
].join(' ')

/** The calendar icon at the start side (date-picker/field). */
export const datePickerIcon = 'pointer-events-none flex shrink-0 items-center text-mono-fg-2 [&>svg]:size-(--mono-size-icon)'

/**
 * A text with the direction of its locale, at the start side of the page. Thus a date in English keeps its sequence in a
 * right-to-left page. Chrome has the value only with the prefix, and Firefox only with no prefix.
 */
export const textOfLocale = '[text-align:-webkit-match-parent] supports-[text-align:match-parent]:[text-align:match-parent]'

/** The input: no box of its own. The box shows the focus (date-picker/focus). */
export const datePickerInput = [
  'w-full min-w-0 flex-1 self-stretch bg-transparent text-mono-body text-mono-fg tabular-nums outline-none',
  textOfLocale,
  'placeholder:text-mono-fg-muted disabled:cursor-not-allowed',
].join(' ')

/** The button that opens the calendar. The hover shows a fill, and the target has the minimum of the density. */
export const datePickerButton = [
  'relative inline-flex h-(--mono-size-control-sm) min-w-[max(var(--mono-size-control-sm),var(--mono-size-target-min))] shrink-0 items-center justify-center',
  'rounded-(--mono-date-picker-button-radius) text-mono-fg-2 not-disabled:cursor-pointer not-disabled:hover:bg-mono-hover not-disabled:hover:text-mono-fg-strong',
  'transition-[background-color,color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  FOCUS,
  "after:absolute after:inset-x-0 after:top-1/2 after:h-full after:min-h-(--mono-size-target-min) after:-translate-y-1/2 after:content-['']",
  '[&>svg]:size-(--mono-size-icon)',
].join(' ')

// The date picker of the system (date-picker/system-picker). A press on each part of the box opens it: the indicator of
// the browser has no look, and it covers the box. The browser has its own placeholder. It shows only while the input has
// the focus. At rest, an empty field shows the placeholder of the language.
export const datePickerSystemInput = [
  datePickerInput,
  'appearance-none [&::-webkit-date-and-time-value]:text-start',
  '[&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:m-0',
  '[&::-webkit-calendar-picker-indicator]:size-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0',
  'data-[empty]:not-focus:opacity-0',
].join(' ')
export const datePickerSystemPlaceholder =
  'pointer-events-none absolute inset-y-0 start-[calc(var(--mono-date-picker-field-padding)+var(--mono-size-icon)+var(--mono-date-picker-field-icon-gap))] flex items-center text-mono-body text-mono-fg-muted peer-focus:hidden'
export const datePickerSystemChevron =
  'pointer-events-none flex min-w-(--mono-size-control-sm) shrink-0 items-center justify-center text-mono-fg-2 [&>svg]:size-(--mono-size-icon)'

/** The positioner. Its layer comes from overlayLayer. Its padding is the gap of 4 px between the box and the popup. */
export const popupPositioner =
  'outline-none data-[side=bottom]:pt-(--mono-date-picker-popup-gap) data-[side=top]:pb-(--mono-date-picker-popup-gap)'

/** The popup: the raised surface with the calendar (date-picker/motion). */
export const popupSurface = [
  'relative max-h-(--available-height) max-w-(--available-width) overflow-auto overscroll-contain rounded-mono-lg bg-mono-raised text-mono-body text-mono-fg shadow-mono-overlay',
  'origin-(--transform-origin) [transition-property:opacity,scale,translate]',
  // It fades in for 150 ms with ease-out, and fades out for 100 ms with ease-in.
  '[transition-duration:var(--dp-duration,var(--mono-duration-fast))] [transition-timing-function:var(--dp-easing,var(--mono-easing-out))]',
  'data-[ending-style]:[--dp-duration:var(--mono-duration-press)] data-[ending-style]:[--dp-easing:var(--mono-easing-in)]',
  '[&[data-starting-style],&[data-ending-style]]:opacity-0',
  // It starts 4 px nearer to the box, at scale 0.98.
  'data-[side=bottom]:[--dp-from:calc(var(--mono-date-picker-open-offset)*-1)] data-[side=top]:[--dp-from:var(--mono-date-picker-open-offset)]',
  'data-[starting-style]:scale-[var(--dp-still-scale,var(--mono-scale-menu-in))]',
  'data-[starting-style]:translate-y-[var(--dp-still-move,var(--dp-from,0px))]',
  // With reduced motion, it only fades.
  'motion-reduce:[--dp-still-scale:1] motion-reduce:[--dp-still-move:0px]',
  '[[data-motion=reduced]_&]:[--dp-still-scale:1] [[data-motion=reduced]_&]:[--dp-still-move:0px]',
  FOCUS,
  EDGE,
].join(' ')

/**
 * The calendar: one month or two months (date-picker/density). --cal-day is the height of a day: 36 px, or the minimum
 * target of the density. --cal-cell is a column: the day and the gap. A horizontal swipe stays with the calendar.
 */
export const calendarRoot = [
  '[--cal-day:max(var(--mono-date-picker-day-size),var(--mono-size-target-min))] [--cal-cell:calc(var(--cal-day)+var(--mono-date-picker-day-gap))]',
  'flex justify-center gap-(--mono-date-picker-calendar-gap) touch-pan-y select-none',
].join(' ')
/** The padding of the calendar in a popup. A bottom sheet has its own padding. */
export const calendarPadding =
  'px-(--mono-date-picker-calendar-padding-inline) pt-(--mono-date-picker-calendar-padding-top) pb-(--mono-date-picker-calendar-padding-bottom)'

export const calendarMonth = 'flex w-[calc(var(--cal-cell)*7)] min-w-0 max-w-full flex-col gap-(--mono-date-picker-month-gap)'
/**
 * The two buttons and the title between them. A month with no button keeps its place (date-picker/month). --cal-title: the height
 * of the highest title, when the titles have more than one line.
 */
export const calendarHeader =
  'grid grid-cols-[var(--mono-size-control-md)_minmax(0,1fr)_var(--mono-size-control-md)] items-center min-h-[max(var(--mono-size-control-md),var(--cal-title,0px))]'
export const calendarTitle = 'col-start-2 row-start-1 min-w-0 text-center text-mono-body font-mono-strong text-mono-fg-strong'
/** The titles are on one line. If a short title of the year does not fit, they wrap. */
export const calendarTitleFit = { line: 'whitespace-nowrap', lines: 'wrap-break-word' } as const
export const calendarPrevious = 'col-start-1 row-start-1'
export const calendarNext = 'col-start-3 row-start-1'
/** The label color of the two buttons: the second text color, and the strong text color at hover. */
export const calendarNav = '[--btn-label:var(--mono-color-role-fg-2)] not-data-[disabled]:hover:[--btn-label:var(--mono-color-role-fg-strong)]'

/** The grid: the names of the days, and six weeks. Thus the height is the same for each month (date-picker/month). */
export const calendarGrid = [
  'flex flex-col gap-(--mono-date-picker-day-gap)',
  'min-h-[calc(max(var(--mono-date-picker-weekday-height),var(--mono-line-height-caption))+(var(--cal-day)+var(--mono-date-picker-day-gap))*6)]',
].join(' ')
export const calendarWeek = 'grid grid-cols-[repeat(7,minmax(0,1fr))]'
export const calendarWeekday =
  'flex min-h-(--mono-date-picker-weekday-height) items-center justify-center text-mono-caption text-mono-fg-muted'

/** The cell of a day. The band of a range fills the cell: all of it, or the half on the side of the range. */
export const calendarCell = [
  'relative flex h-(--cal-day) items-center justify-center',
  "data-[band]:before:absolute data-[band]:before:inset-y-0 data-[band]:before:bg-mono-accent-soft data-[band]:before:content-['']",
  'data-[band=middle]:before:inset-x-0',
  'data-[band=start]:before:start-1/2 data-[band=start]:before:end-0',
  'data-[band=end]:before:start-0 data-[band=end]:before:end-1/2',
  // date-range-picker/forced-colors: the browser removes the fill of the band. Two lines then show it.
  'forced-colors:data-[band]:before:border-y-2 forced-colors:data-[band]:before:border-[Highlight]',
].join(' ')

/** A day (date-picker/day-sign, date-picker/limits). */
export const calendarDay = [
  'relative flex h-full w-full max-w-(--cal-day) items-center justify-center rounded-mono-md text-mono-small tabular-nums',
  'not-data-[disabled]:cursor-pointer data-[disabled]:cursor-not-allowed',
  'not-data-[selected]:not-data-[disabled]:text-mono-fg not-data-[selected]:data-[disabled]:text-mono-fg-faint',
  'not-data-[selected]:not-data-[disabled]:hover:bg-mono-hover not-data-[selected]:not-data-[disabled]:active:bg-mono-pressed',
  'data-[selected]:bg-mono-accent data-[selected]:font-mono-strong data-[selected]:text-mono-accent-fg',
  'data-[today]:shadow-[inset_0_0_0_var(--mono-date-picker-day-line)_var(--mono-color-role-fg-muted)]',
  // date-picker/forced-colors: the browser removes each fill and each shadow. The system colors then show the selected day, a
  // day that is not permitted, and the current day.
  'forced-colors:data-[selected]:forced-color-adjust-none forced-colors:data-[selected]:bg-[Highlight] forced-colors:data-[selected]:text-[HighlightText]',
  'forced-colors:data-[selected]:focus-visible:outline-[CanvasText] forced-colors:not-data-[selected]:data-[disabled]:text-[GrayText]',
  'forced-colors:data-[today]:not-focus-visible:outline-solid forced-colors:data-[today]:not-focus-visible:outline-1',
  'forced-colors:data-[today]:not-focus-visible:-outline-offset-1 forced-colors:data-[today]:not-focus-visible:outline-[CanvasText]',
  // The focus ring is above the days next to it.
  'focus-visible:z-1',
  FOCUS,
].join(' ')
