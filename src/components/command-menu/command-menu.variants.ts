// The look of the Command menu (contract: command-menu). The tokens give the colors and the text sizes, and
// --mono-command-menu-* gives the geometry (components.css). The small window sets local custom properties (--cmd-*).
// The base classes read them, with the value of the large window as the fallback. Thus two classes never set the same
// property.
import { ACTIVE_ROW, EDGE } from '@monorithm/react/lib/forced-colors'
import { FOCUS } from '@monorithm/react/lib/row'

// command-menu/motion: in for 150 ms with ease-out, out for 100 ms with ease-in.
const fade = [
  '[transition-duration:var(--mono-duration-fast)] [transition-timing-function:var(--mono-easing-out)]',
  'data-[ending-style]:[transition-duration:var(--mono-duration-press)] data-[ending-style]:[transition-timing-function:var(--mono-easing-in)]',
  '[&[data-starting-style],&[data-ending-style]]:opacity-0',
].join(' ')

/** The scrim: it covers the page, and it fades with the menu (command-menu/motion). */
export const commandScrim = `fixed inset-0 z-(--mono-layer-dialog) bg-mono-scrim [transition-property:opacity] ${fade}`

/** The place in the window: the top edge does not move when the list becomes shorter (command-menu/position). */
export const commandViewport = [
  'fixed inset-0 z-(--mono-layer-dialog) flex items-start justify-center overflow-hidden',
  'pt-[var(--cmd-top,var(--mono-command-menu-surface-top))]',
  // command-menu/phone: the menu fills the window. The keyboard of a phone can have round corners, thus the surface goes on
  // behind it, and its content ends above it. The keyboard covers the safe area at the bottom.
  'max-mono-tablet:[--cmd-top:0px] max-mono-tablet:[--cmd-width:100%] max-mono-tablet:[--cmd-radius:0px]',
  'max-mono-tablet:[--cmd-min-height:100dvh] max-mono-tablet:[--cmd-max-height:100dvh] max-mono-tablet:[--cmd-inset:var(--cmd-keyboard,0px)]',
  'max-mono-tablet:[--cmd-safe-top:env(safe-area-inset-top,0px)] max-mono-tablet:[--cmd-safe-bottom:max(0px,env(safe-area-inset-bottom,0px)-var(--cmd-keyboard,0px))]',
].join(' ')

/** The surface (command-menu/look). Its content stays above the keyboard of the screen: --cmd-keyboard is its height. */
export const commandSurface = [
  'flex flex-col overflow-hidden bg-mono-raised shadow-mono-overlay text-start text-mono-body text-mono-fg outline-none',
  'w-[var(--cmd-width,var(--mono-command-menu-surface-width))] rounded-[var(--cmd-radius,var(--mono-radius-lg))]',
  'pt-[var(--cmd-safe-top,0px)] pb-[var(--cmd-inset,0px)] min-h-[var(--cmd-min-height,0px)]',
  'max-h-[var(--cmd-max-height,min(var(--mono-command-menu-surface-max-height),calc(100dvh-var(--mono-command-menu-surface-top)-var(--mono-command-menu-surface-margin)-var(--cmd-keyboard,0px))))]',
  'origin-top [transition-property:opacity,scale]',
  fade,
  // command-menu/motion: from scale 0.98. A menu that fills the window only fades.
  'data-[starting-style]:scale-[var(--cmd-still,var(--mono-scale-menu-in))]',
  // command-menu/motion-reduced: no scale. The fade stays.
  'max-mono-tablet:[--cmd-still:1] motion-reduce:[--cmd-still:1] [[data-motion=reduced]_&]:[--cmd-still:1]',
  // command-menu/forced-colors: the browser removes the shadow and the fills. An outline shows the edge and the active command.
  EDGE,
].join(' ')

/** The row of the input, with a line below it (command-menu/look). */
export const commandHeader = [
  'flex shrink-0 items-center min-h-(--mono-command-menu-input-height) gap-(--mono-command-menu-input-gap)',
  'px-(--mono-command-menu-input-padding) border-b border-solid border-mono-line-subtle text-mono-fg-muted',
].join(' ')
export const commandSearchIcon = 'inline-flex size-(--mono-command-menu-input-icon) shrink-0 items-center justify-center [&>svg]:size-full'
/** The spinner in the place of the search icon (command-menu/loading). It does not turn with reduced motion. */
export const commandSpinner = [
  'size-(--mono-size-icon) rounded-mono-full border-(length:--mono-command-menu-spinner-stroke) border-solid border-mono-line-strong border-t-mono-fg-strong',
  'animate-spin [animation-duration:var(--mono-duration-spin)] motion-reduce:animate-none in-data-[motion=reduced]:animate-none',
].join(' ')
/** The input has no box: it is the only control of its row, and it always has the focus. */
export const commandInput =
  'w-full min-w-0 flex-1 self-stretch border-0 bg-transparent text-start text-mono-command-input text-mono-fg outline-none placeholder:text-mono-fg-muted'

// command-menu/hints: the key caps show only with a pointer that can hover, from a window of 768 px wide.
const HINT_FLEX = 'hidden mono-tablet:[@media(hover:hover)]:flex'

const cap = [
  'shrink-0 items-center justify-center min-h-(--mono-command-menu-key-height) min-w-(--mono-command-menu-key-min-width) px-(--mono-command-menu-key-padding)',
  'rounded-(--mono-command-menu-key-radius) bg-mono-selected border-b-(length:--mono-command-menu-key-line) border-solid border-mono-line-strong',
  'font-mono-code text-(length:--mono-command-menu-key-text) leading-none tracking-(--mono-letter-spacing-code) text-mono-fg-2',
].join(' ')

/** A key cap in the footer (command-menu/hints). */
export const commandKey = `inline-flex ${cap}`

/** The key cap of a command. In a small window it does not show next to a detail: the label needs the space (command-menu/end). */
export const commandItemKey = `[display:var(--cmd-cap,inline-flex)] max-mono-tablet:[[data-part=detail]~&]:[--cmd-cap:none] ${cap}`

/** The close button: a key cap with a pointer, and an icon in other windows (command-menu/hints). */
export const commandClose = [
  'relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-(--mono-command-menu-key-radius) text-mono-fg-2 hover:text-mono-fg-strong',
  'min-h-[var(--cmd-close,var(--mono-size-control-md))] min-w-[var(--cmd-close,var(--mono-size-control-md))]',
  // The icon, not the edge of its target, aligns with the padding of the row.
  'me-[var(--cmd-close-end,calc((var(--mono-size-icon)-var(--mono-size-control-md))/2))]',
  'mono-tablet:[@media(hover:hover)]:[--cmd-close:0px] mono-tablet:[@media(hover:hover)]:[--cmd-close-end:0px]',
  // The target has the minimum size of the density, also when the key cap is smaller.
  "after:absolute after:top-1/2 after:left-1/2 after:-translate-1/2 after:content-['']",
  'after:size-full after:min-h-(--mono-size-target-min) after:min-w-(--mono-size-target-min)',
  FOCUS,
].join(' ')
export const commandCloseKey = `${HINT_FLEX} ${cap}`
export const commandCloseIcon = 'size-(--mono-size-icon) mono-tablet:[@media(hover:hover)]:hidden'

/** The list scrolls below the input (command-menu/position). */
export const commandList = [
  'relative min-h-0 flex-auto overflow-y-auto overscroll-contain outline-none scroll-py-(--mono-command-menu-list-padding)',
  'px-(--mono-command-menu-list-padding) pt-(--mono-command-menu-list-padding)',
  'pb-[calc(var(--mono-command-menu-list-padding)+var(--cmd-safe-bottom,0px))]',
].join(' ')
export const commandGroup = 'flex flex-col not-first:mt-(--mono-command-menu-list-group-gap)'
export const commandGroupLabel = [
  'pt-(--mono-command-menu-group-label-padding-top) px-(--mono-command-menu-group-label-padding-side) pb-(--mono-command-menu-group-label-padding-bottom)',
  'text-mono-caption text-mono-fg-muted select-none',
].join(' ')

/** A command (command-menu/active, command-menu/density). One class reads the pressed fill, then the active fill. */
export const commandItem = [
  'flex min-h-(--mono-size-control-md) w-full cursor-pointer select-none items-center gap-(--mono-command-menu-item-gap) outline-none',
  'px-(--mono-command-menu-item-padding) py-(--mono-command-menu-item-padding-block) rounded-mono-sm text-start text-mono-body text-mono-fg',
  'bg-[color:var(--cmd-down,var(--cmd-on,transparent))]',
  // command-menu/active: the fill and a line inside the edge. The focus stays in the input, thus there is no focus ring.
  'data-[highlighted]:[--cmd-on:var(--mono-color-role-selected)] active:[--cmd-down:var(--mono-color-role-pressed)]',
  'data-[highlighted]:inset-ring data-[highlighted]:inset-ring-mono-line-strong',
  ACTIVE_ROW,
  // The muted color has only 4.47:1 on this fill in the light theme, and 4.04:1 on the pressed fill.
  '[&[data-highlighted],&:active]:[--cmd-detail:var(--mono-color-role-fg-2)]',
].join(' ')
export const commandItemIcon = 'inline-flex size-(--mono-size-icon) shrink-0 items-center justify-center text-mono-fg-muted [&>svg]:size-full'
/** The label goes to a second line. It does not truncate (command-menu/end). */
export const commandItemLabel = 'min-w-0 flex-1 wrap-anywhere'
/** The matched part of the label (command-menu/match-sign). */
export const commandHit = 'font-mono-bold text-mono-fg-strong'
/** A long detail goes to a second line. It takes two fifths of the row at most, thus the label stays readable (command-menu/end). */
export const commandDetail = 'max-w-2/5 shrink-0 wrap-anywhere text-end text-mono-caption text-[color:var(--cmd-detail,var(--mono-color-role-fg-muted))] tabular-nums'

/** The text when no command matches (command-menu/no-result). */
export const commandEmpty = 'flex-auto px-(--mono-command-menu-input-padding) py-(--mono-command-menu-empty-padding) text-mono-small text-mono-fg-2 wrap-anywhere'

/** The footer with the keys, and a line above it (command-menu/look, command-menu/hints). */
export const commandFooter = [
  HINT_FLEX,
  'shrink-0 items-center gap-(--mono-command-menu-footer-gap) px-(--mono-command-menu-footer-padding-inline) py-(--mono-command-menu-footer-padding-block)',
  'border-t border-solid border-mono-line-subtle text-mono-caption text-mono-fg-muted',
].join(' ')
export const commandHint = 'inline-flex items-center gap-(--mono-command-menu-key-gap)'
