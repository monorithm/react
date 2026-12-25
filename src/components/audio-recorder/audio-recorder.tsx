// The Audio recorder of the language (contract: ir/contracts/audio-recorder.json): a short sound item from the
// microphone. The recorder of the browser makes the file, and Base UI gives the behavior of the buttons. The tokens and
// the geometry of the contract give the look (audio-recorder.variants.ts, components.css).
import { Button as Base } from '@base-ui/react/button'
import { type KeyboardEvent, useLayoutEffect, useRef } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconChevronRight, IconMic } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { Button } from '../button/button'
import { IconButton } from '../icon-button/icon-button'
import { Announcer } from '../progress/progress.announcer'
import { Spinner } from '../progress/progress.spinner'
import { useCoarsePointer } from './audio-recorder.form'
import { useHold } from './audio-recorder.hold'
import type { AudioRecorderError } from './audio-recorder.media'
import { type AudioRecording, useRecorder } from './audio-recorder.state'
import { RecorderTime } from './audio-recorder.time'
import {
  container,
  controls,
  forms,
  message as messageText,
  microphone,
  microphoneIcon,
  microphonePlace,
  microphoneSpinner,
  type RecorderForm,
  slideArea,
  slideArmed,
  slideIcon,
  slideText,
  spinnerColors,
  stoppedText,
} from './audio-recorder.variants'

export interface AudioRecorderProps {
  /** Called with the sound file when the user sends the recording. */
  onSend: (recording: AudioRecording) => void
  /** auto (the default): hold when the main pointer is a finger, and toggle for each other device. */
  mode?: 'auto' | RecorderForm
  /** The maximum length, in seconds. The recording then stops, and the user sends it or cancels it (audio-recorder/limit). */
  maxDuration?: number
  /** The locale of the digits, for example "ar-EG". The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  /** Called when the microphone starts to record. onSend, onCancel, or onError comes after it. */
  onStart?: () => void
  /** Called when a recording ends and nothing goes out. */
  onCancel?: () => void
  /** Called when a recording cannot start or fails. The row shows the text of errorLabel. */
  onError?: (reason: AudioRecorderError) => void
  /** The name of the recorder. */
  label?: string
  /** The name of the microphone (audio-recorder/role). */
  recordLabel?: string
  /** The activity while the browser asks for the microphone. */
  waitingLabel?: string
  /** The text of the dot for assistive technology. */
  recordingLabel?: string
  /** The text at the maximum length, or when the microphone went off. */
  stoppedLabel?: string
  /** How to record. It shows after a short hold (audio-recorder/short). */
  hintLabel?: string
  slideLabel?: string
  /** The text after the slide got to the point where a release cancels. */
  releaseLabel?: string
  cancelLabel?: string
  sendLabel?: string
  /** The problem and the next step for each cause (audio-recorder/error). */
  errorLabel?: (reason: AudioRecorderError) => string
  id?: string
  className?: string
}

const ERRORS: Record<AudioRecorderError, string> = {
  denied: 'The microphone is blocked. Allow it in the settings of the browser, then try again.',
  'no-microphone': 'There is no microphone. Connect a microphone, then try again.',
  'not-supported': 'This browser cannot record audio. Use a different browser.',
  failed: 'Cannot record the audio. Try again.',
}
const defaultError = (reason: AudioRecorderError) => ERRORS[reason]

export function AudioRecorder({
  onSend,
  mode = 'auto',
  maxDuration,
  locale,
  onStart,
  onCancel,
  onError,
  label = 'Audio recorder',
  recordLabel = 'Record audio',
  waitingLabel = 'Waiting for the microphone',
  recordingLabel = 'Recording',
  stoppedLabel = 'Recording stopped',
  hintLabel = 'Hold to record. Release to send.',
  slideLabel = 'Slide to cancel',
  releaseLabel = 'Release to cancel',
  cancelLabel = 'Cancel',
  sendLabel = 'Stop and send',
  errorLabel = defaultError,
  id,
  className,
}: AudioRecorderProps) {
  const emit = useMoment('audio-recorder')
  const [{ phase, grip, startedAt, stoppedAt, message }, { start, send, cancel, release, interrupt }] = useRecorder({ maxDuration, emit, onStart, onSend, onCancel, onError })
  const row = useRef<HTMLDivElement>(null)
  const microphoneRef = useRef<HTMLButtonElement>(null)
  const sendRef = useRef<HTMLButtonElement>(null)
  /** True after a press of a finger or a mouse. The click of that press does not start a second recording. */
  const held = useRef(false)

  const coarse = useCoarsePointer()
  const own = mode === 'auto' ? (coarse ? 'hold' : 'toggle') : mode
  // During a hold, the form stays: the finger is on the microphone.
  const form: RecorderForm = phase !== 'idle' && grip === 'hold' ? 'hold' : own
  const recording = phase === 'recording'
  const withControls = recording && grip === 'controls'
  const state = phase !== 'idle' ? phase : message === null ? 'idle' : message === 'hint' ? 'hint' : 'error'
  const text = message === null ? null : message === 'hint' ? hintLabel : errorLabel(message)

  const { armed, handlers } = useHold({
    row,
    recording,
    onHold: () => {
      held.current = true
      emit('press')
      void start('hold')
    },
    onArm: (on) => emit('threshold', on ? 'on' : 'off'),
    onRelease: release,
    onInterrupt: interrupt,
  })

  // audio-recorder/keyboard: the microphone goes away when the two controls show, and the focus goes to the main control.
  // At the end, the focus goes back, but only if it was on a control that went away.
  const shown = useRef(false)
  useLayoutEffect(() => {
    if (withControls) sendRef.current?.focus({ preventScroll: true })
    else if (shown.current && (document.activeElement === document.body || document.activeElement === null)) microphoneRef.current?.focus({ preventScroll: true })
    shown.current = withControls
  }, [withControls])

  const onKeyDown = (event: KeyboardEvent) => {
    // The key that started the recording repeats while it is down. It must not press Stop and send.
    if (event.repeat && event.key === 'Enter') event.preventDefault()
    if (event.key !== 'Escape' || phase === 'idle') return
    // Escape ends the recording, not the dialog around it.
    event.preventDefault()
    event.stopPropagation()
    cancel()
  }

  const icon = <IconMic />
  return (
    // audio-recorder/role: a group with a name.
    <div
      ref={row}
      id={id}
      role="group"
      aria-label={label}
      data-mono="audio-recorder"
      data-form={form}
      data-state={state}
      data-wide={state === 'idle' || state === 'asking' ? undefined : ''}
      onKeyDown={onKeyDown}
      className={cx(container, forms[form], className)}
    >
      {recording ? <RecorderTime startedAt={startedAt} stoppedAt={stoppedAt} label={recordingLabel} locale={locale} /> : null}
      {recording && grip === 'hold' ? (
        <span className={slideArea}>
          {armed ? (
            <span data-part="slide" data-armed="" className={slideArmed}>
              {releaseLabel}
            </span>
          ) : stoppedAt !== null ? (
            <span aria-hidden="true" data-part="stopped" className={stoppedText}>
              {stoppedLabel}
            </span>
          ) : (
            <span data-part="slide" className={slideText}>
              <IconChevronRight className={slideIcon} />
              {slideLabel}
            </span>
          )}
        </span>
      ) : null}
      {withControls && stoppedAt !== null ? (
        <span aria-hidden="true" data-part="stopped" className={stoppedText}>
          {stoppedLabel}
        </span>
      ) : null}
      {text ? (
        <span aria-hidden="true" data-part="message" className={messageText}>
          {text}
        </span>
      ) : null}
      {withControls ? (
        <span className={controls}>
          <Button variant="ghost" size="sm" onClick={cancel}>
            {cancelLabel}
          </Button>
          <Button ref={sendRef} variant="primary" size="sm" onClick={send}>
            {sendLabel}
          </Button>
        </span>
      ) : (
        <span className={microphonePlace}>
          {form === 'hold' ? (
            <Base
              ref={microphoneRef}
              type="button"
              data-part="microphone"
              data-state={state}
              aria-label={recordLabel}
              {...handlers}
              // A long press opens no menu: the finger records.
              onContextMenu={(event) => event.preventDefault()}
              onClick={(event) => {
                // audio-recorder/keyboard: a click with no hold is a key, a screen reader, or a switch.
                const pressed = held.current
                held.current = false
                if (pressed && event.detail > 0) return
                emit('press')
                void start('controls')
              }}
              className={microphone}
            >
              <span aria-hidden="true" data-part="icon" className={microphoneIcon}>
                {icon}
              </span>
            </Base>
          ) : (
            <IconButton ref={microphoneRef} label={recordLabel} icon={icon} size="sm" onClick={() => void start('controls')} />
          )}
          {phase === 'asking' ? (
            <span className={cx(microphoneSpinner, spinnerColors[form])}>
              <Spinner label={waitingLabel} />
            </span>
          ) : null}
        </span>
      )}
      {/* The live region is always there. Thus assistive technology tells each text one time, when it shows. */}
      <Announcer text={text ?? (stoppedAt === null ? null : stoppedLabel)} />
    </div>
  )
}
