// The look of the combobox (contract: ir/contracts/combobox.json). The box of the field has the shared look of a field
// (../text-field/text-field.variants). The list has the tokens and the geometry of this contract: the multi-combobox
// and the other fields with a search list use the same list. Each size comes from --mono-combobox-* (components.css).
import { ACTIVE_ROW, EDGE } from '@monorithm/react/lib/forced-colors'
import { FOCUS } from '@monorithm/react/lib/row'
import { fieldBox } from '../text-field/text-field.variants'

/** The local custom properties of the shared look of a field, from the geometry of the contract. */
export const comboboxVars = [
  '[--field-border:var(--mono-combobox-field-border)] [--field-gap:var(--mono-combobox-field-gap)]',
  '[--field-icon:var(--mono-combobox-error-icon)] [--field-icon-gap:var(--mono-combobox-error-gap)]',
].join(' ')

/**
 * The focus of a box with forced colors (combobox/forced-colors): the browser removes the soft ring, and each line has the
 * same color. An outline then shows the focus. The other fields of this group use it too.
 */
export const boxFocus =
  'forced-colors:focus-within:outline-solid forced-colors:focus-within:outline-2 forced-colors:focus-within:outline-[Highlight]'

/** The box: the search icon, the input, and the buttons (combobox/field, combobox/density). */
export const comboboxBox = [
  fieldBox,
  boxFocus,
  'relative flex min-h-(--mono-size-control-md) min-w-0 items-center pe-(--mono-combobox-field-end)',
  'not-data-[disabled]:cursor-text data-[disabled]:cursor-not-allowed',
].join(' ')
/** combobox/language: a name with its own direction also starts at the start side of the field. */
export const comboboxOwnStart = '[--cb-start:left] rtl:[--cb-start:right]'

/** The search icon at the start side: the icon size of the density and the muted text color (combobox/field). */
export const comboboxSearchIcon =
  'pointer-events-none flex shrink-0 items-center ps-(--mono-combobox-field-icon-inset) text-mono-fg-muted [&>svg]:size-(--mono-size-icon)'

/** The input: no box of its own. The box shows the focus. */
export const comboboxInput = [
  'w-full min-w-0 flex-1 self-stretch bg-transparent px-(--mono-combobox-field-padding) [text-align:var(--cb-start,start)] text-mono-body text-mono-fg outline-none',
  'placeholder:text-mono-fg-muted disabled:cursor-not-allowed truncate',
].join(' ')

/**
 * The trigger of the full-screen search: the look of the input. The target is the full box (combobox/screen). A long value
 * wraps, and the box grows: at a large text size, the full value stays in view.
 */
export const comboboxTrigger = [
  'min-w-0 flex-1 self-stretch wrap-break-word px-(--mono-combobox-field-padding) py-px text-start text-mono-body outline-none cursor-pointer',
  'text-mono-fg data-[placeholder]:text-mono-fg-muted disabled:cursor-not-allowed',
  "after:absolute after:inset-0 after:content-['']",
].join(' ')

/** A name with its own language, in the trigger: the line height of its script (combobox/language). */
export const comboboxOwnName = 'leading-(--mono-line-height-body)'

/** A button of the box: the clear button and the open button (combobox/density). The hover shows a fill. */
export const comboboxButton = [
  'relative z-1 inline-flex h-(--mono-size-control-sm) min-w-[max(var(--mono-size-control-sm),var(--mono-size-target-min))] shrink-0 items-center justify-center',
  'rounded-(--mono-combobox-button-radius) text-mono-fg-2 not-disabled:cursor-pointer not-disabled:hover:bg-mono-hover not-disabled:hover:text-mono-fg-strong',
  'transition-[background-color,color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  FOCUS,
  "after:absolute after:inset-x-0 after:top-1/2 after:h-full after:min-h-(--mono-size-target-min) after:-translate-y-1/2 after:content-['']",
  '[&>svg]:size-(--mono-size-icon)',
].join(' ')
/** The chevron of the trigger of the full-screen search: the full box is the target. */
export const comboboxChevron =
  'pointer-events-none flex min-w-(--mono-size-control-sm) shrink-0 items-center justify-center text-mono-fg-2 [&>svg]:size-(--mono-size-icon)'

/** The area below a list that opens from a sheet or a dialog. While the list goes away, a press goes through it. */
export const comboboxBackdrop = 'fixed inset-0 data-[closed]:pointer-events-none'

/**
 * The positioner. Its padding is the gap of 4 px between the box and the list (combobox/list). Its layer comes from the
 * place of the field (overlayLayer).
 */
export const comboboxPositioner =
  'outline-none data-[side=bottom]:pt-(--mono-combobox-list-gap) data-[side=top]:pb-(--mono-combobox-list-gap)'
/** The positioner of the full-screen search: it fills the screen, also when the keyboard is open (combobox/screen). */
export const comboboxScreenPositioner = 'z-(--mono-layer-dialog) outline-none'

const popupMotion = [
  '[transition-property:opacity,scale,translate]',
  // combobox/motion: it fades in for 150 ms with ease-out, and fades out for 100 ms with ease-in.
  '[transition-duration:var(--cb-duration,var(--mono-duration-fast))] [transition-timing-function:var(--cb-easing,var(--mono-easing-out))]',
  'data-[ending-style]:[--cb-duration:var(--mono-duration-press)] data-[ending-style]:[--cb-easing:var(--mono-easing-in)]',
  '[&[data-starting-style],&[data-ending-style]]:opacity-0',
].join(' ')

/** The list: the raised surface, with the width of the box in each state (combobox/list). */
export const comboboxPopup = [
  'relative flex max-h-[min(var(--mono-combobox-list-max-height),var(--available-height,var(--mono-combobox-list-max-height)))] flex-col overflow-hidden',
  'rounded-mono-lg bg-mono-raised text-mono-body text-mono-fg shadow-mono-overlay outline-none origin-(--transform-origin)',
  EDGE,
  popupMotion,
  // combobox/motion: it starts 4 px nearer to the box, at scale 0.98.
  'data-[side=bottom]:[--cb-from:calc(var(--mono-combobox-open-offset)*-1)] data-[side=top]:[--cb-from:var(--mono-combobox-open-offset)]',
  'data-[starting-style]:scale-[var(--cb-still-scale,var(--mono-scale-menu-in))]',
  'data-[starting-style]:translate-y-[var(--cb-still-move,var(--cb-from,0px))]',
  'motion-reduce:[--cb-still-scale:1] motion-reduce:[--cb-still-move:0px]',
  '[[data-motion=reduced]_&]:[--cb-still-scale:1] [[data-motion=reduced]_&]:[--cb-still-move:0px]',
].join(' ')
/** The width of the list: the width of the box, or the width that the owner gives (the country list of a phone field). */
export const comboboxPopupWidth = 'w-(--anchor-width)'

/**
 * The full-screen search: the input at the top, then the options (combobox/screen). The input is below the top safe area of
 * the phone, and the last option can scroll out of the bottom safe area.
 */
export const comboboxScreen = [
  'flex size-full flex-col bg-mono-bg text-mono-body text-mono-fg outline-none',
  '[--cb-safe-top:env(safe-area-inset-top,0px)] [--cb-safe-bottom:env(safe-area-inset-bottom,0px)]',
  popupMotion,
].join(' ')
export const comboboxScreenHeader = [
  'flex shrink-0 items-center gap-(--mono-combobox-screen-padding) border-b-(length:--mono-combobox-field-border) border-mono-line-subtle',
  'px-(--mono-combobox-screen-padding) pt-[calc(var(--mono-combobox-screen-padding)+var(--cb-safe-top,0px))] pb-(--mono-combobox-screen-padding)',
].join(' ')

/** The number of results, and the name of a group (combobox/count, combobox/empty-query). */
export const comboboxHeader = [
  'shrink-0 px-(--mono-combobox-header-padding-inline) pt-(--mono-combobox-header-padding-top) pb-(--mono-combobox-header-padding-bottom)',
  'text-mono-caption text-mono-fg-muted tabular-nums',
].join(' ')
/** The place of the number of results: it does not scroll. The padding of the list goes around it. */
export const comboboxCount = 'shrink-0 px-(--mono-combobox-list-padding) pt-(--mono-combobox-list-padding) -mb-(--mono-combobox-list-padding)'

/** The scroll area: eight options in view (combobox/list). In the full-screen search, it takes the full height. */
export const comboboxList = [
  'relative min-h-0 overflow-y-auto overscroll-contain outline-none empty:hidden',
  'px-(--mono-combobox-list-padding) pt-(--mono-combobox-list-padding) pb-[calc(var(--mono-combobox-list-padding)+var(--cb-safe-bottom,0px))]',
  'scroll-pt-(--mono-combobox-list-padding) scroll-pb-[calc(var(--mono-combobox-list-padding)+var(--cb-safe-bottom,0px))]',
].join(' ')
export const comboboxListHeight = {
  plain: 'max-h-[calc(max(var(--mono-combobox-list-options-height),var(--mono-combobox-list-target-height))+var(--mono-combobox-list-padding)*2)]',
  path: 'max-h-[calc(max(var(--mono-combobox-list-path-options-height),var(--mono-combobox-list-target-height))+var(--mono-combobox-list-padding)*2)]',
  screen: 'flex-1',
} as const

/** An option (combobox/active-option, combobox/density). */
export const comboboxOption = [
  'flex w-full cursor-pointer select-none items-center gap-(--mono-combobox-option-gap) rounded-mono-md',
  'px-(--mono-combobox-option-padding-inline) py-(--mono-combobox-option-padding-block) text-mono-body outline-none',
  'min-h-[max(var(--cb-option-height),var(--mono-size-target-min))]',
  // combobox/active-option: the selected fill and a line of 1 px inside the edge.
  'data-[highlighted]:bg-mono-selected data-[highlighted]:inset-ring data-[highlighted]:inset-ring-mono-line-strong',
  ACTIVE_ROW,
  'data-[disabled]:cursor-not-allowed',
].join(' ')
export const comboboxOptionHeight = {
  plain: '[--cb-option-height:var(--mono-combobox-option-min-height)]',
  path: '[--cb-option-height:var(--mono-combobox-option-path-min-height)]',
} as const
/** The name, the note, and the lock. A note that does not fit next to the name goes below it: the name does not break in its words. */
export const comboboxOptionContent = 'flex min-w-0 flex-1 flex-wrap items-center gap-x-(--mono-combobox-option-gap)'
export const comboboxOptionText = 'min-w-[min(100%,6em)] flex-1'
/** The name. A locked option has the second text color (combobox/locked). A name with its own language has the line height of its script. */
export const comboboxName = 'leading-(--mono-line-height-body) text-mono-fg in-data-[disabled]:text-mono-fg-2 wrap-break-word'
/** The matched part of the name: the bold weight and the strong text color, no other color (combobox/match-sign). */
export const comboboxHit = 'font-mono-bold text-mono-fg-strong'
// combobox/path: on the selected fill, the muted text color has a contrast of less than 4.5 to 1.
const muted = 'not-in-data-[highlighted]:text-mono-fg-muted in-data-[highlighted]:text-mono-fg-2'
export const comboboxPath = `wrap-break-word text-mono-caption ${muted}`
export const comboboxDetail = `min-w-0 wrap-break-word text-mono-small tabular-nums ${muted}`
export const comboboxLock =
  'inline-flex min-w-0 items-center gap-(--mono-combobox-lock-gap) wrap-anywhere text-mono-caption text-mono-warning-text [&>svg]:size-(--mono-combobox-lock-icon) [&>svg]:shrink-0'
export const comboboxCheck = 'inline-flex size-(--mono-size-icon) shrink-0 items-center justify-center text-mono-accent-text [&>svg]:size-full'

/** The message in the list: no result, loading, or an error (combobox/no-result, combobox/loading, combobox/list-error). */
export const comboboxMessage = [
  'flex shrink-0 items-center gap-(--mono-combobox-message-gap) text-mono-small',
  'px-[calc(var(--mono-combobox-list-padding)+var(--mono-combobox-option-padding-inline))] py-(--mono-combobox-message-padding-block)',
].join(' ')
export const comboboxMessageText = 'min-w-0 flex-1 wrap-break-word'
/** The spinner of the loading row. It does not turn with reduced motion. */
export const comboboxSpinner = [
  'size-(--mono-combobox-spinner-size) shrink-0 rounded-mono-full border-(length:--mono-combobox-spinner-stroke) border-mono-line-strong border-t-mono-fg-strong',
  'animate-spin [animation-duration:var(--mono-duration-spin)] motion-reduce:animate-none in-data-[motion=reduced]:animate-none',
].join(' ')
/** A text for assistive technology only. */
export const comboboxHidden = 'sr-only'
