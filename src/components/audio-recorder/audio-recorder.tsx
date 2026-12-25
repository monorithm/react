// The Audio recorder of the language (contract: ir/contracts/audio-recorder.json): a short sound item from the
// microphone. The recorder of the browser makes the file, and Base UI gives the behavior of the buttons. The tokens and
// the geometry of the contract give the look (audio-recorder.variants.ts, components.css).
import { Button as Base } from '@base-ui/react/button'
import { type KeyboardEvent, type ReactNode, type Ref, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconChevronRight, IconMic } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { isEmpty } from '@monorithm/react/lib/is-empty'
import { withMessages } from '@monorithm/react/lib/with-messages'
import { Button } from '../button/button'
import { IconButton } from '../icon-button/icon-button'
import { Announcer } from '../progress/progress.announcer'
import { Spinner } from '../progress/progress.spinner'
import { Tooltip } from '../tooltip/tooltip'
import { useHold } from './audio-recorder.hold'
import type { AudioRecorderError } from './audio-recorder.media'
import { type AudioRecorderMessages, ENGLISH } from './audio-recorder.messages'
import { type AudioRecorderRecording, useRecorder } from './audio-recorder.state'
import { RecorderTime } from './audio-recorder.time'
import {
  container,
  controls,
  fieldPlace,
  filled,
  forms,
  message as messageText,
  messageAbove,
  messageInRow,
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
  withField,
} from './audio-recorder.variants'

export interface AudioRecorderProps {
  /** Called with the sound file when the user sends the recording. */
  onSend: (recording: AudioRecorderRecording) => void
  /** auto (the default): hold when the main pointer is a finger, and toggle for each other device. */
  mode?: 'auto' | RecorderForm
  /**
   * A control that shares the row with the microphone, for example a message field. It goes away during a recording and keeps
   * its content. The text of a hint or of a problem is above the row, thus the two keep their places in it.
   */
  field?: ReactNode
  /** The maximum length, in seconds. The recording then stops, and the user sends it or cancels it (audio-recorder/limit). */
  maxDuration?: number
  /** The locale of the digits, for example "ar-EG". The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  /** Called when the microphone starts to record. onSend, onCancel, or onError comes after it. */
  onStart?: () => void
  /** Called when a recording ends and nothing goes out. */
  onCancel?: () => void
  /** Called when a recording cannot start or fails. The row shows the text of messages.error. */
  onError?: (reason: AudioRecorderError) => void
  /** The name of the recorder. The default is "Audio recorder". */
  label?: string
  /** The texts in the language of the user. A text that you do not give is English. */
  messages?: Partial<AudioRecorderMessages>
  id?: string
  className?: string
  'aria-describedby'?: string
  /** The group. The data attributes also go to it. */
  ref?: Ref<HTMLDivElement>
}

/**
 * The microphone, and the row that it becomes. At rest it has the width of the microphone. With a recording, a hint, or a
 * problem it has the full width of its parent. To use it with a message field, give the field to the recorder: the prop
 * field. The recorder then has the full width at all times.
 */
export function AudioRecorder({
  onSend,
  mode = 'auto',
  field,
  maxDuration,
  locale,
  onStart,
  onCancel,
  onError,
  label = 'Audio recorder',
  messages: given,
  id,
  className,
  'aria-describedby': description,
  ref,
  ...data
}: AudioRecorderProps) {
  const emit = useMoment('audio-recorder')
  const messages = withMessages(ENGLISH, given)
  const [{ phase, grip, startedAt, stoppedAt, message }, { start, send, cancel, release, interrupt }] = useRecorder({ maxDuration, emit, onStart, onSend, onCancel, onError })
  const row = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => row.current as HTMLDivElement, [])
  const microphoneRef = useRef<HTMLButtonElement>(null)
  const sendRef = useRef<HTMLButtonElement>(null)
  const fieldRef = useRef<HTMLDivElement>(null)
  /** True after a press of a finger or a mouse. The click of that press does not start a second recording. */
  const held = useRef(false)

  // audio-recorder/hold: the form for a finger, and for each other pointer.
  const coarse = useMediaQuery('(pointer: coarse)')
  const own = mode === 'auto' ? (coarse ? 'hold' : 'toggle') : mode
  // During a hold, the form stays: the finger is on the microphone.
  const form: RecorderForm = phase !== 'idle' && grip === 'hold' ? 'hold' : own
  const recording = phase === 'recording'
  const withControls = recording && grip === 'controls'
  const state = phase !== 'idle' ? phase : message === null ? 'idle' : message === 'hint' ? 'hint' : 'error'
  const text = message === null ? null : message === 'hint' ? messages.hint : messages.error(message)
  const shared = !isEmpty(field)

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

  // The field goes away with the start of a recording, or the app removes it. A finger does not move the focus from it, thus
  // the recorder does. The user did not use the keyboard for this, thus the microphone shows no focus ring.
  const typing = useRef(false)
  useLayoutEffect(() => {
    const { activeElement, body } = document
    const inField = fieldRef.current?.contains(activeElement) ?? false
    if (recording && (inField || (typing.current && activeElement === body))) microphoneRef.current?.focus({ preventScroll: true, focusVisible: false })
    typing.current = inField
  }, [phase, recording])

  // audio-recorder/density: the field goes away during a recording, and the row keeps the height that the field gave it. The
  // field still shows while the browser asks for the microphone.
  const busy = phase !== 'idle'
  useLayoutEffect(() => {
    const el = row.current
    if (!el || !shared || !busy) return
    el.style.setProperty('--recorder-rest', getComputedStyle(el).height)
    return () => void el.style.removeProperty('--recorder-rest')
  }, [shared, busy])

  const onKeyDown = (event: KeyboardEvent) => {
    // The key that started the recording repeats while it is down. It must not press Stop and send. In the field, and in a
    // popup of the field that is not in the row, a key that repeats is text of the user.
    if (event.repeat && event.key === 'Enter' && row.current?.contains(event.target as Node) && !fieldRef.current?.contains(event.target as Node)) event.preventDefault()
    // An Escape that closes the candidates of an input method in the field is not for the recorder.
    if (event.key !== 'Escape' || !busy || event.nativeEvent.isComposing || event.keyCode === 229) return
    // Escape ends the recording, not the dialog around it.
    event.preventDefault()
    event.stopPropagation()
    cancel()
  }

  const icon = <IconMic />
  /** The live region tells the text to assistive technology. */
  const messageOf = (place: string) => (
    <span aria-hidden="true" data-part="message" className={cx(messageText, place)}>
      {text}
    </span>
  )
  return (
    // audio-recorder/role: a group with a name.
    <div
      {...data}
      ref={row}
      id={id}
      role="group"
      aria-label={label}
      aria-describedby={description}
      data-mono="audio-recorder"
      data-form={form}
      data-state={state}
      data-wide={!shared && (state === 'idle' || state === 'asking') ? undefined : ''}
      onKeyDown={onKeyDown}
      className={cx(container, forms[form], shared && withField, (recording || (text && !shared)) && filled, className)}
    >
      {text && shared ? messageOf(messageAbove) : null}
      {shared ? (
        <div ref={fieldRef} data-part="field" hidden={recording} className={fieldPlace}>
          {field}
        </div>
      ) : null}
      {recording ? <RecorderTime startedAt={startedAt} stoppedAt={stoppedAt} label={messages.recording} locale={locale} /> : null}
      {recording && grip === 'hold' ? (
        <span className={slideArea}>
          {armed ? (
            <span data-part="slide" data-armed="" className={slideArmed}>
              {messages.release}
            </span>
          ) : stoppedAt !== null ? (
            <span aria-hidden="true" data-part="stopped" className={stoppedText}>
              {messages.stopped}
            </span>
          ) : (
            <span data-part="slide" className={slideText}>
              <IconChevronRight className={slideIcon} />
              {messages.slide}
            </span>
          )}
        </span>
      ) : null}
      {withControls && stoppedAt !== null ? (
        <span aria-hidden="true" data-part="stopped" className={stoppedText}>
          {messages.stopped}
        </span>
      ) : null}
      {text && !shared ? messageOf(messageInRow) : null}
      {withControls ? (
        <span className={controls}>
          <Button variant="ghost" size="sm" onClick={cancel}>
            {messages.cancel}
          </Button>
          <Button ref={sendRef} variant="primary" size="sm" onClick={send}>
            {messages.send}
          </Button>
        </span>
      ) : (
        <span className={microphonePlace}>
          {form === 'hold' ? (
            <Tooltip label={messages.record}>
              <Base
                ref={microphoneRef}
                type="button"
                data-part="microphone"
                data-state={state}
                aria-label={messages.record}
                {...handlers}
                // A long press opens no menu: the finger records.
                onContextMenu={(event) => event.preventDefault()}
                // audio-recorder/error: the text above the row can move the microphone away from the finger. The browser then
                // gives the mouse events of the touch to the text, and the field loses the focus. A hold needs no click.
                onTouchEnd={(event) => {
                  if (!shared || !held.current || !event.cancelable) return
                  event.preventDefault()
                  held.current = false
                }}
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
            </Tooltip>
          ) : (
            <IconButton ref={microphoneRef} label={messages.record} icon={icon} size="sm" onClick={() => void start('controls')} />
          )}
          {phase === 'asking' ? (
            <span className={cx(microphoneSpinner, spinnerColors[form])}>
              <Spinner label={messages.waiting} />
            </span>
          ) : null}
        </span>
      )}
      {/* The live region is always there. Thus assistive technology tells each text one time, when it shows. */}
      <Announcer text={text ?? (stoppedAt === null ? null : messages.stopped)} />
    </div>
  )
}
