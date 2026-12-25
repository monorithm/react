// The look of the Chip (contract: ir/contracts/chip.json). The base of the buttons (../button/button.variants) gives the
// press, the target, the focus ring, the transitions, and the disabled state. Each state of the chip sets the local
// custom properties of that base: the fill, the border, and the label color. Thus two classes never set the same
// property. Each size comes from the tokens of the density and from --mono-chip-* (components.css).
import { buttonBase, buttonIcon } from '../button/button.variants'
import { EDGE } from '@monorithm/react/lib/forced-colors'
import { FOCUS, OWN_HEIGHT } from '@monorithm/react/lib/row'

/** The container: the target, the fill, and the border. It has the full radius. */
export const chipBase = [
  // chip/target, chip/press, chip/focus, chip/disabled: the base of the buttons.
  buttonBase,
  // chip/density: the height and the label size of the density. The component adds no other height or text size.
  // chip/long-label: the chip is not wider than its container, and a long label makes it higher.
  OWN_HEIGHT,
  'inline-flex max-w-full min-h-(--mono-size-control-md) text-mono-small',
  // chip/shape: the full radius, a border of 1 px, and 12 px of padding at the start side and at the end side.
  'rounded-mono-full px-(--mono-chip-container-padding-inline) [--btn-border-width:var(--mono-chip-border)]',
  // chip/icon: 6 px between the check or the chevron and the label.
  'gap-(--mono-chip-icon-gap)',
  // chip/press: at pointer down, the chip scales to the press scale in dur-press.
  '[--btn-press:var(--mono-scale-press)]',
  // chip/motion: with reduced motion, the colors change with no transition. The base sets the press scale to 1.
  'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
].join(' ')

/** The colors of each state. The component picks one class in TypeScript. */
export const chipStates = {
  off: [
    // chip/off-sign: no fill, a border in the line color, and the label in the secondary text color.
    '[--btn-border:var(--mono-color-role-line)] [--btn-label:var(--mono-color-role-fg-2)]',
    // chip/hover: the hover fill and the label in the body text color. Tailwind puts hover: in @media (hover: hover).
    '[--btn-fill-hover:var(--mono-color-role-hover)] not-data-[disabled]:hover:[--btn-label:var(--mono-color-role-fg)]',
    // menu/trigger and popover/trigger-look: a chip keeps this look while its menu or its popover is open.
    'aria-expanded:[--btn-label:var(--mono-color-role-fg)]',
    // chip/press: the chip has no pressed fill. At pointer down the fill stays: no fill on a phone, the hover fill on a
    // device with hover.
    '[--btn-fill-pressed:transparent] not-data-[disabled]:hover:[--btn-fill-pressed:var(--mono-color-role-hover)]',
  ].join(' '),
  // chip/on-sign: the accent tint fill, the label in the accent text color, and the strong weight. chip/on-border: the
  // border has no color, but its width stays. chip/hover: the colors stay at hover and at pointer down.
  on: 'font-mono-strong [--btn-fill:var(--mono-color-role-accent-soft)] [--btn-label:var(--mono-color-role-accent-text)]',
} as const

/**
 * The label. chip/long-label: it goes to a second line. The base of the buttons keeps a label on one line. A long word breaks,
 * but the smallest width of the chip is its longest word: next to a long text, a short label does not break into letters.
 */
export const chipLabel = 'min-w-0 whitespace-normal text-start wrap-break-word'

/** The check and the chevron: the icon size of the density and the color of the label (chip/icon). */
export const chipIcon = buttonIcon

/**
 * A set of chips: a gap of 8 px. The chips go from the start side to the end side (chip/gap, chip/direction). A set with
 * the focus shows the ring (chip/set-focus).
 */
export const chipSet = [
  'flex flex-wrap items-center gap-x-(--mono-chip-set-gap) gap-y-[var(--chip-row-gap,var(--mono-chip-set-gap))] rounded-mono-sm',
  // chip/input-target: an input chip is lower than the minimum target. Thus the rows need more space, or the target of a
  // remove button goes below the target of the next row.
  'has-[[data-variant=input]]:[--chip-row-gap:max(var(--mono-chip-set-gap),calc(var(--mono-size-target-min)-var(--mono-chip-input-height)))]',
  FOCUS,
].join(' ')

/** chip/input-look: the selected fill and the small radius. A long label makes the chip higher. */
export const chipInput = [
  OWN_HEIGHT,
  'inline-flex max-w-full items-center gap-(--mono-chip-input-gap) min-h-(--mono-chip-input-height)',
  'ps-(--mono-chip-input-padding-start) pe-(--mono-chip-input-padding-end) rounded-mono-sm bg-mono-selected',
  'text-mono-small text-mono-fg-strong',
  // chip/forced-colors: the browser removes the fill. An outline then shows the edge.
  EDGE,
  // chip/input-disabled
  'data-[disabled]:opacity-(--mono-opacity-disabled)',
].join(' ')

export const chipInputLabel = 'min-w-0 wrap-break-word'

/** The remove button: a square with the close icon (chip/input-remove). */
export const chipRemove = [
  'relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center',
  'size-(--mono-chip-remove-size) rounded-(--mono-chip-remove-radius) text-[length:var(--mono-chip-remove-icon)]',
  'text-[color:var(--cr-color,var(--mono-color-role-fg-2))] bg-[color:var(--cr-fill,transparent)]',
  'not-data-[disabled]:hover:[--cr-color:var(--mono-color-role-fg-strong)] not-data-[disabled]:hover:[--cr-fill:var(--mono-color-role-pressed)]',
  'not-data-[disabled]:active:[--cr-color:var(--mono-color-role-fg-strong)] not-data-[disabled]:active:[--cr-fill:var(--mono-color-role-pressed)]',
  'data-[disabled]:cursor-not-allowed',
  'transition-[background-color,color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
  // chip/input-target: the minimum target of the density. It ends at the edge of the chip and goes over the label, which has no
  // action. Past the edge, it would make a page with no margin wider than the window.
  "after:absolute after:top-1/2 after:h-full after:-translate-y-1/2 after:content-['']",
  'after:-end-(--mono-chip-input-padding-end) after:w-[calc(100%+var(--mono-chip-input-padding-end))]',
  'after:min-h-(--mono-size-target-min) after:min-w-(--mono-size-target-min)',
  FOCUS,
].join(' ')
