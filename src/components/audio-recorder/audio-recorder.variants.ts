// The look of the Audio recorder (contract: ir/contracts/audio-recorder.json). The tokens and the geometry of the
// contract (--mono-audio-recorder-*, components.css) give each value. The states set local custom properties, and one
// class for each property reads them. Thus two classes never set the same property.
import { CONTROL_EDGE, EDGE } from '@monorithm/react/lib/forced-colors'
import { FOCUS } from '@monorithm/react/lib/row'

export type RecorderForm = 'hold' | 'toggle'

/**
 * The row. At rest with no field, it is only as wide as the microphone, at the end side. With a field, a recording, or a
 * text it has the full width. The padding is the same in each state, thus the microphone does not move in the row
 * (audio-recorder/density).
 */
export const container = [
  'relative ms-auto flex min-w-0 max-w-full flex-wrap items-center text-start',
  'py-(--mono-audio-recorder-container-padding) ps-(--mono-audio-recorder-container-padding-start) pe-(--mono-audio-recorder-container-padding)',
  'w-[var(--recorder-width,fit-content)] data-[wide]:[--recorder-width:100%]',
  'bg-[color:var(--recorder-row,var(--recorder-fill,transparent))]',
  'data-[state=recording]:[--recorder-fill:var(--mono-color-role-raised)] data-[state=hint]:[--recorder-fill:var(--mono-color-role-raised)]',
  'data-[state=error]:[--recorder-fill:var(--mono-color-role-danger-soft)] data-[state=error]:[--recorder-text:var(--mono-color-role-danger-text)]',
].join(' ')

/** audio-recorder/forced-colors: the browser removes the fill of the row. An edge then shows the row. */
export const filled = EDGE

/** With a field in the row, the fill of a hint and of a problem is on the text only: the field has no problem. */
export const withField = 'data-[state=hint]:[--recorder-row:transparent] data-[state=error]:[--recorder-row:transparent]'
/** The field takes the space that the microphone does not use. */
export const fieldPlace = 'min-w-0 flex-1'

/**
 * The two forms. The hold form has the height of the microphone in each state, also when the two controls show. With a field,
 * --recorder-rest is the height of the row at rest: a recording keeps it (audio-recorder/density).
 */
export const forms: Record<RecorderForm, string> = {
  hold: [
    'gap-(--mono-audio-recorder-container-hold-gap) rounded-(--mono-audio-recorder-container-hold-radius)',
    'min-h-[max(var(--recorder-rest,0px),calc(var(--mono-audio-recorder-microphone-size)+2*var(--mono-audio-recorder-container-padding)))]',
  ].join(' '),
  toggle: 'min-h-[var(--recorder-rest,0px)] gap-(--mono-audio-recorder-container-toggle-gap) rounded-mono-lg',
}

/**
 * The place of the microphone, and the spinner on it. The spinner shows after its delay, and the icon then goes away.
 * Thus a short wait does not change the control.
 */
export const microphonePlace = 'relative inline-grid shrink-0 has-[[data-shown]]:[&_[data-part=icon]]:invisible'
export const microphoneSpinner = 'pointer-events-none absolute inset-0 grid place-items-center'
/** The color of the spinner in each form: the color of the icon. */
export const spinnerColors: Record<RecorderForm, string> = { hold: 'text-mono-primary-fg', toggle: 'text-mono-fg' }

/** The microphone of the hold form. A slide on it does not scroll the page, and a hold opens no menu of the system. */
export const microphone = [
  'relative inline-grid shrink-0 cursor-pointer touch-none select-none place-items-center rounded-mono-full border-0 p-0 [-webkit-touch-callout:none]',
  'size-(--mono-audio-recorder-microphone-size)',
  'bg-[color:var(--mic-fill,var(--mono-color-role-primary))] text-[color:var(--mic-color,var(--mono-color-role-primary-fg))]',
  'hover:bg-[color:var(--mic-fill-hover,var(--mono-color-role-primary-hover))]',
  'shadow-[0_0_0_var(--mono-audio-recorder-microphone-ring)_var(--mic-ring,transparent)]',
  'data-[state=recording]:[--mic-fill:var(--mono-color-role-danger)] data-[state=recording]:[--mic-fill-hover:var(--mono-color-role-danger)]',
  'data-[state=recording]:[--mic-color:var(--mono-color-media-fg)] data-[state=recording]:[--mic-ring:var(--mono-color-role-danger-soft)]',
  // The press scale is only for the press: the finger stays on the microphone during a recording.
  'active:scale-[var(--mic-press,var(--mono-scale-press-icon))] data-[state=recording]:[--mic-press:1]',
  // audio-recorder/motion: no scale with reduced motion.
  'motion-reduce:[--mic-press:1] [[data-motion=reduced]_&]:[--mic-press:1]',
  '[transition-property:background-color,color,box-shadow,scale] ease-(--mono-easing-standard)',
  '[transition-duration:var(--mono-duration-fast),var(--mono-duration-fast),var(--mono-duration-fast),var(--mono-duration-press)]',
  FOCUS,
  // audio-recorder/forced-colors: the system colors show the circle, and that the microphone records.
  CONTROL_EDGE,
  'forced-colors:data-[state=recording]:bg-[Highlight] forced-colors:data-[state=recording]:text-[HighlightText]',
].join(' ')
export const microphoneIcon = 'inline-flex size-(--mono-audio-recorder-microphone-icon) [&>svg]:size-full'

/** The sign that the microphone records. It has a neutral color when the recording stopped (audio-recorder/limit). */
export const dot = [
  'size-(--mono-audio-recorder-dot-size) shrink-0 rounded-mono-full',
  'bg-[color:var(--dot-fill,var(--mono-color-role-danger))] data-[stopped]:[--dot-fill:var(--mono-color-role-fg-faint)]',
  'forced-colors:bg-[CanvasText] forced-colors:data-[stopped]:bg-[GrayText]',
].join(' ')

/** audio-recorder/time: the code font with figures of the same width. */
export const timeText = 'shrink-0 font-mono-code text-mono-code tabular-nums text-mono-fg-strong'

/** The place between the time and the microphone. The text of the slide goes out of view at its edge. */
export const slideArea = 'flex min-w-0 flex-1 justify-center overflow-x-clip text-mono-small text-mono-fg-muted wrap-anywhere'
/** audio-recorder/motion: the text follows the finger 1 : 1, and it goes out while the finger comes near the point. */
export const slideText = [
  'inline-flex min-w-0 items-center gap-(--mono-audio-recorder-slide-gap)',
  'translate-x-[var(--recorder-slide,0px)] opacity-[calc(1-var(--recorder-slide-part,0))]',
].join(' ')
/** The arrow points to the start side: the icon points to the end side, thus it turns. */
export const slideIcon = 'size-(--mono-audio-recorder-slide-icon) shrink-0 rotate-180'
export const slideArmed = 'min-w-0 text-mono-danger-text'

/** The text: the hint, or the problem and the next step. */
export const message = 'min-w-0 text-mono-small text-[color:var(--recorder-text,var(--mono-color-role-fg-muted))] wrap-anywhere'
export const messageInRow = 'flex-1'
/** audio-recorder/error: with a field, the text is on its own line above the row. */
export const messageAbove = `basis-full rounded-mono-md bg-[color:var(--recorder-fill)] p-(--mono-space-2) ${EDGE}`
/** The text of a recording that stopped. In a small space, the controls go below it. */
export const stoppedText = 'min-w-0 text-mono-small text-mono-fg-muted wrap-anywhere'
/** The two controls stay together at the end side. In a narrow row with a large text, they are one below the other. */
export const controls = 'ms-auto inline-flex min-w-0 flex-wrap items-center justify-end gap-(--mono-audio-recorder-container-toggle-gap)'
