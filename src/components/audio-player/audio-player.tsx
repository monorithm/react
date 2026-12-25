// The Audio player of the language (contract: ir/contracts/audio-player.json): one sound item on one line. The audio
// element of the browser plays the item, and Base UI gives the behavior of the buttons. The tokens and the geometry of
// the contract give the look (audio-player.variants.ts, components.css).
import { Button as Base } from '@base-ui/react/button'
import { type CSSProperties, useRef, useState } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconPause, IconPlayFilled, IconRetry } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { Announcer } from '../progress/progress.announcer'
import { Spinner } from '../progress/progress.spinner'
import { useAudio } from './audio-player.state'
import { formatTime } from './audio-player.time'
import { container, message, playButton, playPlace, playSpinner, speedButton, timeText } from './audio-player.variants'
import { Waveform } from './audio-player.waveform'

export interface AudioPlayerProps {
  /** The address of the sound file. */
  src: string
  /** The name of the item, for example "Voice note, 12 May" (audio-player/role). */
  title: string
  /** The length of the item, in seconds. Give it when the app knows it: the time then shows before the file loads. */
  duration?: number
  /** The peaks of the sound, from 0 to 1. The media processing gives them. With none, a line shows (audio-player/waveform). */
  peaks?: readonly number[]
  /** The locale of the digits, for example "ar-EG". The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  /** Called when the item starts to play. */
  onPlay?: () => void
  /** Called when the item stops before its end: the user paused it, or a different item started. */
  onPause?: () => void
  /** Called at the end of the item. */
  onEnded?: () => void
  /** Called when the item cannot play (audio-player/failed). */
  onError?: () => void
  playLabel?: string
  pauseLabel?: string
  loadingLabel?: string
  /** The name of the control that loads the item again. */
  retryLabel?: string
  /** The problem and the next step. */
  failedLabel?: string
  /** The name of the waveform as a control. */
  seekLabel?: string
  /** The value of the waveform for assistive technology. The default gives "0:14 of 0:42" (audio-player/seek). */
  seekValue?: (time: string, length: string) => string
  /** The name of the speed control. The speed has its sign, for example "1.5\u00d7" (audio-player/speed). */
  speedLabel?: (speed: string) => string
  id?: string
  className?: string
}

const defaultValue = (time: string, length: string) => `${time} of ${length}`
const defaultSpeed = (speed: string) => `Playback speed ${speed}`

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
  playLabel = 'Play audio',
  pauseLabel = 'Pause audio',
  loadingLabel = 'Loading',
  retryLabel = 'Try again',
  failedLabel = 'Cannot play the audio. Try again.',
  seekLabel = 'Seek',
  seekValue = defaultValue,
  speedLabel = defaultSpeed,
  id,
  className,
}: AudioPlayerProps) {
  const emit = useMoment('audio-player')
  const audio = useRef<HTMLAudioElement>(null)
  const [{ playing, waiting, failed, time, length, speed }, { toggle, retry, seek, nextSpeed }, handlers] = useAudio(audio, { src, duration, onPlay, onPause, onEnded, onError })
  // During a drag on the waveform, the player shows the time below the pointer.
  const [scrub, setScrub] = useState<number | null>(null)
  const shown = scrub ?? time
  const state = failed ? 'failed' : waiting ? 'loading' : playing ? 'playing' : 'paused'
  const text = (seconds: number) => formatTime(seconds, locale)
  const speedText = `${new Intl.NumberFormat(locale).format(speed)}\u00d7`
  return (
    // audio-player/role: a group with the name of the item.
    <div id={id} role="group" aria-label={title} data-mono="audio-player" data-state={state} className={cx(container, className)}>
      {/* audio-player/no-autoplay: the browser loads only the length of the item before the first press. */}
      <audio ref={audio} src={src} preload="metadata" {...handlers} />
      <span className={playPlace}>
        {/* One button in each state, thus it keeps the focus (audio-player/failed). */}
        <Base
          type="button"
          data-part="play"
          data-state={state}
          aria-label={failed ? retryLabel : playing ? pauseLabel : playLabel}
          onClick={() => {
            emit('press')
            if (failed) retry()
            else toggle()
          }}
          className={playButton}
        >
          {failed ? <IconRetry /> : playing ? <IconPause /> : <IconPlayFilled />}
        </Base>
        {/* The spinner is on the button and not in it: assistive technology can ignore a live region in a button. */}
        {state === 'loading' ? (
          <span className={playSpinner}>
            <Spinner label={loadingLabel} />
          </span>
        ) : null}
      </span>
      {failed ? null : (
        <>
          <Waveform
            peaks={peaks}
            time={shown}
            length={length}
            label={seekLabel}
            valueText={length > 0 ? seekValue(text(shown), text(length)) : undefined}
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
            aria-label={speedLabel(speedText)}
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
          {failedLabel}
        </span>
      ) : null}
      {/* The live region is always there. Thus assistive technology tells the problem one time, when it occurs. */}
      <Announcer text={failed ? failedLabel : null} />
    </div>
  )
}
