// The look of the Audio recorder (contract: ir/contracts/audio-recorder.json). The tokens and the geometry of the
// contract (--mono-audio-recorder-*, components.css) give each value. The states set local custom properties, and one
// class for each property reads them. Thus two classes never set the same property.
import { FOCUS } from '@monorithm/react/lib/row'

export type RecorderForm = 'hold' | 'toggle'

/**
 * The row. At rest it is only as wide as the microphone, at the end side. With a recording or a text it has the full
 * width. The padding is the same in each state, thus the microphone does not move (audio-recorder/density).
 */
export const container = [
  'relative ms-auto flex min-w-0 max-w-full flex-wrap items-center text-start',
  'py-(--mono-audio-recorder-container-padding) ps-(--mono-audio-recorder-container-padding-start) pe-(--mono-audio-recorder-container-padding)',
  'w-[var(--recorder-width,fit-content)] data-[wide]:[--recorder-width:100%]',
  'bg-[color:var(--recorder-fill,transparent)]',
  'data-[state=recording]:[--recorder-fill:var(--mono-color-role-raised)] data-[state=hint]:[--recorder-fill:var(--mono-color-role-raised)]',
  'data-[state=error]:[--recorder-fill:var(--mono-color-role-danger-soft)] data-[state=error]:[--recorder-text:var(--mono-color-role-danger-text)]',
].join(' ')

/** The two forms. The hold form has the height of the microphone in each state, also when the two controls show. */
export const forms: Record<RecorderForm, string> = {
  hold: [
    'gap-(--mono-audio-recorder-container-hold-gap) rounded-(--mono-audio-recorder-container-hold-radius)',
    'min-h-[calc(var(--mono-audio-recorder-microphone-size)+2*var(--mono-audio-recorder-container-padding))]',
  ].join(' '),
  toggle: 'gap-(--mono-audio-recorder-container-toggle-gap) rounded-mono-lg',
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
].join(' ')
export const microphoneIcon = 'inline-flex size-(--mono-audio-recorder-microphone-icon) [&>svg]:size-full'

/** The sign that the microphone records. It has a neutral color when the recording stopped (audio-recorder/limit). */
export const dot = [
  'size-(--mono-audio-recorder-dot-size) shrink-0 rounded-mono-full',
  'bg-[color:var(--dot-fill,var(--mono-color-role-danger))] data-[stopped]:[--dot-fill:var(--mono-color-role-fg-faint)]',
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

/** The text in the row: the hint, or the problem and the next step. */
export const message = 'min-w-0 flex-1 text-mono-small text-[color:var(--recorder-text,var(--mono-color-role-fg-muted))] wrap-anywhere'
/** The text of a recording that stopped. In a small space, the controls go below it. */
export const stoppedText = 'min-w-0 text-mono-small text-mono-fg-muted wrap-anywhere'
/** The two controls stay together at the end side. */
export const controls = 'ms-auto inline-flex min-w-0 items-center gap-(--mono-audio-recorder-container-toggle-gap)'
