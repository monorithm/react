// The Audio player of the language (contract: ir/contracts/audio-player.json): one sound item on one line. The audio
// element of the browser plays the item, and Base UI gives the behavior of the buttons. The tokens and the geometry of
// the contract give the look (audio-player.variants.ts, components.css).
import { Button as Base } from '@base-ui/react/button'
import { type CSSProperties, type Ref, useImperativeHandle, useRef, useState } from 'react'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconPause, IconPlayFilled, IconRetry } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { IconChange } from '@monorithm/react/lib/icon-change'
import { withMessages } from '@monorithm/react/lib/with-messages'
import { Announcer } from '../progress/progress.announcer'
import { Spinner } from '../progress/progress.spinner'
import { Tooltip } from '../tooltip/tooltip'
import { type AudioPlayerMessages, ENGLISH } from './audio-player.messages'
import { useAudio } from './audio-player.state'
import { formatTime } from './audio-player.time'
import { container, message, playButton, playIcon, playPlace, playSpinner, speedButton, timeText } from './audio-player.variants'
import { Waveform } from './audio-player.waveform'

export interface AudioPlayerProps {
  /** The address of the sound file. */
  src: string
  /** The name of the item, for example "Voice note, 12 May" (audio-player/role). */
  title: string
  /** The length of the item, in seconds. Give it when the app knows it: the time then shows before the file loads. */
  duration?: number
  /**
   * The peaks of the sound, from 0 to 1. The media processing gives them. A Float32Array is also possible, with any number
   * of values. Give the same list at each render: the player then reads it one time. With none, a line shows
   * (audio-player/waveform).
   */
  peaks?: ArrayLike<number>
  /** The locale of the digits, for example "ar-EG". The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  /** Called when the item starts to play. */
  onPlay?: () => void
  /** Called when the item stops before its end: the user paused it, a different item started, or the player got a new address. */
  onPause?: () => void
  /** Called when the item comes to its end while it plays, also when the user moves it there. A move of an item that does not play does not call it. */
  onEnded?: () => void
  /** Called when the item cannot play (audio-player/failed). */
  onError?: () => void
  /** The texts in the language of the user. A text that you do not give is English. */
  messages?: Partial<AudioPlayerMessages>
  id?: string
  className?: string
  'aria-describedby'?: string
  /** The group. The data attributes also go to it. */
  ref?: Ref<HTMLDivElement>
}

export function AudioPlayer({
  src,
  title,
  duration,
  peaks,
  locale,
  onPlay,
  onPause,
  onEnded,
  onError,
  messages: own,
  id,
  className,
  'aria-describedby': description,
  ref,
  ...data
}: AudioPlayerProps) {
  const emit = useMoment('audio-player')
  const messages = withMessages(ENGLISH, own)
  const root = useRef<HTMLDivElement>(null)
  const playRef = useRef<HTMLButtonElement>(null)
  const audio = useRef<HTMLAudioElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLDivElement, [])
  // audio-player/failed: the waveform and the speed go away when the item fails. The focus then goes to the play control.
  useKeptFocus(root, () => playRef.current)
  const [{ playing, waiting, failed, time, length, speed }, { toggle, retry, seek, nextSpeed }, handlers] = useAudio(audio, { src, duration, onPlay, onPause, onEnded, onError })
  // During a drag on the waveform, the player shows the time below the pointer.
  const [scrub, setScrub] = useState<number | null>(null)
  // The waveform goes away when the item fails, also during a drag.
  if (failed && scrub !== null) setScrub(null)
  const shown = scrub ?? time
  const state = failed ? 'failed' : waiting ? 'loading' : playing ? 'playing' : 'paused'
  const text = (seconds: number) => formatTime(seconds, locale)
  const speedText = `${new Intl.NumberFormat(locale).format(speed)}\u00d7`
  const action = failed ? messages.retry : playing ? messages.pause : messages.play
  return (
    // audio-player/role: a group with the name of the item.
    <div
      {...data}
      ref={root}
      id={id}
      role="group"
      aria-label={title}
      aria-describedby={description}
      data-mono="audio-player"
      data-state={state}
      className={cx(container, className)}
    >
      {/* audio-player/no-autoplay: the browser loads only the length of the item before the first press. */}
      <audio ref={audio} src={src} preload="metadata" {...handlers} />
      <span className={playPlace}>
        {/* One button in each state, thus it keeps the focus (audio-player/failed). */}
        <Tooltip label={action}>
          <Base
            ref={playRef}
            type="button"
            data-part="play"
            data-state={state}
            aria-label={action}
            onClick={() => {
              emit('press')
              if (failed) retry()
              else toggle()
            }}
            className={playButton}
          >
            <IconChange icons={{ play: <IconPlayFilled />, pause: <IconPause />, retry: <IconRetry /> }} shown={failed ? 'retry' : playing ? 'pause' : 'play'} className={playIcon} />
          </Base>
        </Tooltip>
        {/* The spinner is on the button and not in it: assistive technology can ignore a live region in a button. */}
        {state === 'loading' ? (
          <span className={playSpinner}>
            <Spinner label={messages.loading} />
          </span>
        ) : null}
      </span>
      {failed ? null : (
        <>
          <Waveform
            peaks={peaks}
            time={shown}
            length={length}
            label={messages.seek}
            valueText={length > 0 ? messages.seekValue(text(shown), text(length)) : undefined}
            onSeek={seek}
            onScrub={setScrub}
          />
          {/* audio-player/time: the length before the first play, then the current time. */}
          <span data-part="time" style={{ '--audio-time-width': `${text(length).length}ch` } as CSSProperties} className={timeText}>
            {playing || shown > 0 ? text(shown) : length > 0 ? text(length) : null}
          </span>
          <Base
            type="button"
            data-part="speed"
            // The number comes before its sign in each language.
            dir="ltr"
            aria-label={messages.speed(speedText)}
            onClick={() => {
              emit('select')
              nextSpeed()
            }}
            className={speedButton}
          >
            {speedText}
          </Base>
        </>
      )}
      {failed ? (
        <span data-part="message" aria-hidden="true" className={message}>
          {messages.failed}
        </span>
      ) : null}
      {/* The live region is always there. Thus assistive technology tells the problem one time, when it occurs. */}
      <Announcer text={failed ? messages.failed : null} />
    </div>
  )
}
