// The row of a choice: the Checkbox and the options of the Radio group. The full row is the target, and the control is
// centered on the first line of the label.

/** The target: the full row, 44 px high or more in the touch density (checkbox/target, radio-group/target). */
export const ROW = 'flex w-full min-h-(--mono-size-target-min) cursor-pointer items-center has-[[data-disabled]]:cursor-not-allowed'
/** The control and the text. The control is centered on the first line of the label (the height of one line, 1lh). */
export const ROW_INNER = 'flex min-w-0 items-start text-mono-body'
export const LINE = 'flex h-lh shrink-0 items-center'
export const TEXT = 'flex min-w-0 flex-col gap-0.5'
/** The label. While the control is disabled, the label has the disabled opacity. The text below it stays readable: it tells why. */
export const LABEL = `text-mono-fg ${'[label:has([data-disabled])_&]:opacity-(--mono-opacity-disabled)'}`
export const DESCRIPTION = 'text-mono-small text-mono-fg-muted'
/** The focus ring of the language: 2 px in the ring color, 2 px from the control. */
export const FOCUS =
  'outline-none focus-visible:outline-solid focus-visible:outline-(length:--mono-focus-ring-width) focus-visible:outline-mono-ring focus-visible:outline-offset-(--mono-focus-ring-offset)'

/**
 * The own height of a control. A row or a grid of an app stretches its items. The height of a control is a minimum height,
 * thus the control would get the height of its neighbor. A height class of the app wins.
 */
export const OWN_HEIGHT = '[:where(&)]:h-fit'
