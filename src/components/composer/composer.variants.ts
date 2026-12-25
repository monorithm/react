// The look of the Composer (contract: ir/contracts/composer.json). Each size comes from the geometry of the contract
// (--mono-composer-*, components.css) and from the tokens of the density. The message has the shared look of a field
// (text-field.variants.ts).

/**
 * The root: the message and the counter, then the row.
 * --composer-text   the maximum height of the text. The property maxLines sets it.
 * --composer-pad    the space above and below the text: one line is in the middle of the field. With a larger text size of the
 *                   user, a small space stays.
 * --composer-view   the height of the area in view. The component writes it when a keyboard opens.
 * --composer-max    composer/grow: the maximum height of the field. In a low window, it is 40 % of the area in view, but not less
 *                   than one line.
 */
export const composerRoot = [
  'relative flex min-w-0 flex-col [--composer-text:var(--mono-composer-text-max-height)]',
  '[--composer-pad:max(var(--mono-composer-field-padding-block-min),calc((var(--mono-size-control-md)-var(--mono-line-height-body))/2))]',
  '[--composer-max:calc(2_*_var(--composer-pad)_+_max(var(--mono-line-height-body),min(var(--composer-text),var(--composer-view,100dvh)_*_0.4_-_2_*_var(--composer-pad))))]',
  // The shared look of the error reads these local custom properties.
  '[--field-icon:var(--mono-composer-error-icon)] [--field-icon-gap:var(--mono-composer-error-icon-gap)]',
].join(' ')

/**
 * The line above the row: the message at the start side, the counter at the end side. The message starts at the text of the field,
 * because the field has round ends. The line has no height while it is empty. In a small space, or with a large text of the user,
 * the counter goes to its own line below the message.
 */
export const composerNotes = 'flex flex-wrap items-start justify-end gap-x-(--mono-space-3) px-(--mono-composer-field-padding-inline)'
export const composerMessage = 'min-w-0 grow basis-48'
export const composerNote = 'pb-(--mono-composer-message-gap)'
/** The counter. The digits have the same width, thus the counter does not move while the user types. */
export const composerCounter = `relative shrink-0 text-mono-small tabular-nums data-[over]:text-mono-danger-text not-data-[over]:text-mono-fg-muted ${composerNote}`

/** composer/place: Send is at the bottom edge of the field, also when the field is higher. */
export const composerRow = 'flex items-end gap-(--mono-space-2)'

/** The field: the fill, the round ends, the focus ring, and the edge of an error. It cuts the scroll bar at its round corners. */
export const composerField = [
  'relative grid min-h-(--mono-size-control-md) min-w-0 flex-1 overflow-hidden rounded-(--mono-composer-field-radius) bg-mono-selected text-mono-body text-mono-fg',
  // composer/error: the edge is inside the field, thus the field keeps its size.
  'shadow-[inset_0_0_0_var(--mono-composer-error-edge)_var(--composer-edge,transparent)] data-[invalid]:[--composer-edge:var(--mono-color-role-danger)]',
  // composer/contrast: with more contrast, the edge always shows.
  'contrast-more:not-data-[invalid]:[--composer-edge:var(--mono-color-role-field-line)]',
  // composer/hint: a long hint is not cut.
  'has-[:placeholder-shown]:[--composer-max:none]',
  // composer/focus: the ring is directly around the field. A text field shows it for each input method.
  'focus-within:outline-solid focus-within:outline-(length:--mono-focus-ring-width) focus-within:outline-mono-ring',
  // composer/forced-colors: the browser removes the fill. The edge then shows the field, and the focus ring takes its place.
  'forced-colors:not-focus-within:outline-solid forced-colors:not-focus-within:outline-1 forced-colors:not-focus-within:-outline-offset-1 forced-colors:not-focus-within:outline-[ButtonText]',
  'data-[disabled]:opacity-(--mono-opacity-disabled)',
].join(' ')

/** The input and its copy have the same place, the same space, and the same line breaks. */
const text = 'col-start-1 row-start-1 w-full min-w-0 max-h-(--composer-max) px-(--mono-composer-field-padding-inline) py-(--composer-pad)'
/** The hidden copy of the text gives the field its height (composer/grow). */
export const composerCopy = `invisible overflow-hidden whitespace-pre-wrap wrap-break-word ${text}`
export const composerInput = `resize-none bg-transparent outline-none placeholder:text-mono-fg-2 data-[disabled]:cursor-not-allowed ${text}`

/** The place of Send. The spinner is on top of the button. When it shows, the icon goes away. */
export const composerSend = 'relative inline-grid shrink-0 has-[[data-shown]]:[&_[data-part=icon]]:invisible'
export const composerSpinner = 'pointer-events-none absolute inset-0 grid place-items-center text-mono-primary-fg'
