// The look of the Rich text editor (contract: ir/contracts/rich-text-editor.json). The text has the look of prose, and the
// box has the shared look of a field. Each other size comes from --mono-rich-text-editor-* (components.css).
import { EDGE } from '@monorithm/react/lib/forced-colors'
import { FOCUS } from '@monorithm/react/lib/row'
import { prose } from '../prose/prose.variants'
import { fieldBox } from '../text-field/text-field.variants'

/** The geometry of the shared look of a field (text-field.variants.ts). */
export const vars = [
  '[--field-border:var(--mono-rich-text-editor-box-border)] [--field-gap:var(--mono-rich-text-editor-label-gap)]',
  '[--field-icon:var(--mono-rich-text-editor-error-icon)] [--field-icon-gap:var(--mono-rich-text-editor-error-icon-gap)]',
].join(' ')

/**
 * The focus with forced colors (rich-text-editor/forced-colors): the browser removes the soft ring, and each line has the same
 * color. An outline then shows the focus.
 */
const boxFocus = 'forced-colors:focus-within:outline-solid forced-colors:focus-within:outline-2 forced-colors:focus-within:outline-[Highlight]'
export const box = `relative flex min-w-0 flex-col ${fieldBox} ${boxFocus}`

const bar = 'flex items-center gap-(--mono-rich-text-editor-toolbar-gap) overflow-x-auto overscroll-x-contain [scrollbar-width:none] outline-none'
/** The bar above the on-screen keyboard: on a tablet and in the full-screen editor. */
const keyboardBar = [
  bar,
  'h-[calc(var(--mono-rich-text-editor-keyboard-toolbar-height)+var(--rte-safe))] px-(--mono-rich-text-editor-keyboard-toolbar-padding) pb-(--rte-safe)',
  'border-t-(length:--mono-rich-text-editor-toolbar-line) border-mono-line bg-mono-raised',
  '[--rte-radius:var(--mono-radius-md)] [--rte-line:var(--mono-rich-text-editor-keyboard-separator-height)]',
  // Above the keyboard, the icons have the text color. In a field, they have the secondary text color.
  '[--rte-icon:var(--mono-color-role-fg)]',
].join(' ')

/** The place of the toolbar. */
export type ToolbarPlace = 'field' | 'keyboard' | 'screen'
export const toolbars: Record<ToolbarPlace, string> = {
  // rich-text-editor/toolbar: at the top of the box. Only the text below it scrolls, thus the toolbar stays in view.
  field: [
    bar,
    'relative shrink-0 p-(--mono-rich-text-editor-toolbar-padding) border-b-(length:--mono-rich-text-editor-toolbar-line) border-mono-line-subtle',
    '[--rte-radius:var(--mono-radius-sm)] [--rte-line:var(--mono-rich-text-editor-separator-height)]',
  ].join(' '),
  // rich-text-editor/keyboard-toolbar: --rte-keyboard is the part of the window below the visual viewport.
  keyboard: `${keyboardBar} fixed inset-x-0 bottom-(--rte-keyboard) z-(--mono-layer-popover) [--rte-safe:0px]`,
  screen: `${keyboardBar} relative shrink-0`,
}

/** A button of the toolbar or of the menu at the selection. One variable for each state: the pressed fill is above the fill of a format that is on. */
export const formatButton = [
  'inline-flex size-(--mono-size-control-md) shrink-0 cursor-pointer select-none items-center justify-center rounded-(--rte-radius)',
  'bg-[color:var(--fb-system,var(--fb-down,var(--fb-on,var(--fb-hover,transparent))))]',
  'text-[color:var(--fb-system-text,var(--fb-text,var(--rte-icon,var(--mono-color-role-fg-2))))]',
  '[&>svg]:size-(--mono-size-icon)',
  'aria-pressed:[--fb-on:var(--mono-color-role-selected)] aria-pressed:[--fb-text:var(--mono-color-role-fg-strong)]',
  // rich-text-editor/forced-colors: only the fill shows that a format is on. The browser keeps a color of the system. The two
  // colors go together, also below the pointer and during a press.
  'forced-colors:aria-pressed:[--fb-system:Highlight] forced-colors:aria-pressed:[--fb-system-text:HighlightText]',
  'not-data-[disabled]:hover:[--fb-hover:var(--mono-color-role-hover)] not-data-[disabled]:hover:[--fb-text:var(--mono-color-role-fg-strong)]',
  'not-data-[disabled]:active:[--fb-down:var(--mono-color-role-pressed)]',
  'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-(--mono-opacity-disabled)',
  'transition-[background-color,color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  FOCUS,
].join(' ')
export const separator = 'mx-(--mono-rich-text-editor-separator-margin) h-(--rte-line) w-(--mono-rich-text-editor-separator-width) shrink-0 bg-mono-line forced-colors:bg-[CanvasText]'

/** The text and the placeholder have the same padding. */
const textPadding = 'pt-(--rte-top) px-(--rte-side) pb-(--rte-bottom)'
const fieldPadding = [
  '[--rte-top:var(--mono-rich-text-editor-text-padding-top)] [--rte-side:var(--mono-rich-text-editor-text-padding-inline)]',
  '[--rte-bottom:var(--mono-rich-text-editor-text-padding-bottom)]',
].join(' ')
const screenPadding = [
  '[--rte-top:var(--mono-rich-text-editor-screen-text-padding-top)] [--rte-side:var(--mono-rich-text-editor-screen-text-padding-inline)]',
  '[--rte-bottom:0px]',
].join(' ')
/** The area around the text. It is not a flex box: in one, a press next to the text can put the caret at a wrong place. */
export const textAreas = { field: `relative ${fieldPadding}`, screen: `relative grow ${screenPadding}` } as const

const text = [
  prose,
  textPadding,
  'cursor-text outline-none',
  // The selected text: the soft accent and a line in the accent color.
  'selection:bg-mono-accent-soft selection:underline selection:decoration-mono-accent',
].join(' ')
export const texts = {
  // rich-text-editor/size: 480 px, or half of the screen on a touch device. Then the text scrolls. On paper, all of it shows.
  // A box that does not scroll on paper keeps its place on the screen.
  field: [
    text,
    'relative min-h-(--mono-rich-text-editor-text-min-height) max-h-(--rte-max) overflow-y-auto print:max-h-none print:overflow-visible',
    '[--rte-max:var(--mono-rich-text-editor-text-max-height)] pointer-coarse:[--rte-max:50dvh]',
  ].join(' '),
  screen: `${text} min-h-full`,
} as const
export const placeholder = `pointer-events-none absolute inset-x-0 top-0 text-mono-prose text-mono-fg-muted ${textPadding}`

/** rich-text-editor/count: when the line has no space for the formats and the count, the count goes to the next line. */
const status = 'flex flex-wrap justify-between gap-x-(--mono-rich-text-editor-footer-gap) text-mono-caption text-mono-fg-muted tabular-nums'
export const footers = {
  field: `${status} border-t-(length:--mono-rich-text-editor-footer-line) border-mono-line-subtle px-(--mono-rich-text-editor-footer-padding-inline) py-(--mono-rich-text-editor-footer-padding-block)`,
  screen: `${status} mt-(--mono-rich-text-editor-screen-footer-gap) px-(--mono-rich-text-editor-screen-text-padding-inline) pb-(--mono-rich-text-editor-screen-text-padding-bottom)`,
} as const
/** The count is at the end side, also when no format shows. */
export const count = 'ms-auto text-end'
export const countOver = 'text-mono-danger-text'

/** rich-text-editor/screen: the button covers the box. The ring of the box shows its focus. */
export const openButton = 'absolute inset-0 cursor-pointer rounded-mono-md outline-none'
/** The text of the field on a phone: the full-screen editor shows the rest. */
export const preview = `${fieldPadding} ${textPadding} min-h-(--mono-rich-text-editor-text-min-height) relative max-h-[50dvh] overflow-hidden print:max-h-none`

const popupMotion = [
  // rich-text-editor/motion: a fade in for 150 ms with ease-out, and a fade out for 100 ms with ease-in.
  '[transition-duration:var(--mono-duration-fast)] [transition-timing-function:var(--mono-easing-out)]',
  'data-[ending-style]:[transition-duration:var(--mono-duration-press)] data-[ending-style]:[transition-timing-function:var(--mono-easing-in)]',
  '[&[data-starting-style],&[data-ending-style]]:opacity-0',
].join(' ')

/** The menu at the selection (rich-text-editor/selection-menu). */
export const selectionMenu = [
  'flex items-center gap-(--mono-rich-text-editor-selection-menu-gap) p-(--mono-rich-text-editor-selection-menu-padding)',
  'rounded-(--mono-rich-text-editor-selection-menu-radius) bg-mono-raised shadow-mono-overlay [--rte-radius:var(--mono-radius-sm)]',
  `outline-none ${EDGE}`,
  'origin-(--transform-origin) [transition-property:opacity,scale,translate]',
  popupMotion,
  // It starts 4 px nearer to the selection, at scale 0.98.
  'data-[side=bottom]:[--sm-from:calc(var(--mono-rich-text-editor-selection-menu-travel)*-1)] data-[side=top]:[--sm-from:var(--mono-rich-text-editor-selection-menu-travel)]',
  'data-[starting-style]:scale-[var(--sm-still-scale,var(--mono-scale-menu-in))]',
  'data-[starting-style]:translate-y-[var(--sm-still-move,var(--sm-from,0px))]',
  'motion-reduce:[--sm-still-scale:1] motion-reduce:[--sm-still-move:0px]',
  '[[data-motion=reduced]_&]:[--sm-still-scale:1] [[data-motion=reduced]_&]:[--sm-still-move:0px]',
].join(' ')

/** The full-screen editor. The visual viewport gives its top and its height, thus its toolbar is above the keyboard. */
export const screen = [
  'fixed inset-x-0 top-(--rte-view-top,0px) z-(--mono-layer-dialog) flex h-(--rte-view-height,100dvh) flex-col bg-mono-bg text-mono-fg outline-none',
  '[--rte-safe:env(safe-area-inset-bottom,0px)] data-[keyboard]:[--rte-safe:0px]',
  // The area of the keyboard has the fill of the toolbar. If not, the page behind shows while the keyboard moves.
  'after:absolute after:inset-x-0 after:top-full after:h-dvh after:bg-mono-raised',
  '[transition-property:opacity]',
  popupMotion,
].join(' ')
/** Three columns: the title is in the center, and a long title does not go below the buttons. */
export const header = [
  'grid shrink-0 grid-cols-[minmax(min-content,1fr)_minmax(0,auto)_minmax(min-content,1fr)] items-center',
  'min-h-[calc(var(--mono-rich-text-editor-header-height)+env(safe-area-inset-top,0px))] px-(--mono-rich-text-editor-header-padding) pt-[env(safe-area-inset-top,0px)]',
  'border-b-(length:--mono-rich-text-editor-toolbar-line) border-mono-line-subtle',
].join(' ')
export const title = 'm-0 min-w-0 truncate text-mono-title-3 font-mono-strong text-mono-fg-strong'
const action = [
  'inline-flex min-h-(--mono-size-control-md) min-w-(--mono-size-target-min) cursor-pointer select-none items-center justify-center',
  'px-(--mono-rich-text-editor-action-padding) rounded-(--mono-rich-text-editor-action-radius) text-mono-body',
  'transition-[background-color] duration-(--mono-duration-fast) ease-(--mono-easing-standard) hover:bg-mono-hover active:bg-mono-pressed',
  FOCUS,
].join(' ')
export const cancel = `${action} justify-self-start text-mono-fg-2`
/** On the pressed fill, the accent text has a low contrast. */
export const done = `${action} justify-self-end font-mono-strong text-mono-accent-text active:text-mono-fg-strong`
/** The area of the full-screen editor that scrolls: the text, and the formats with the count below it. */
export const scroller = 'relative flex min-h-0 grow flex-col overflow-y-auto overscroll-y-contain'
