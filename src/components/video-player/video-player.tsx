// The Video player of the language (contract: ir/contracts/video-player.json): one video on a page, with the controls of
// the language. The video element of the browser plays the video. The tokens and the geometry of the contract give the look
// (video-player.variants.ts, components.css). The surface is dark in the two themes, because a picture does not change
// with the theme.
import { type KeyboardEvent, type PointerEvent, type Ref, useImperativeHandle, useRef, useState } from 'react'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconCaptions, IconFullscreen, IconMute, IconPause, IconPip, IconPlay, IconPlayFilled, IconReplay, IconVolume } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { IconChange } from '@monorithm/react/lib/icon-change'
import { withMessages } from '@monorithm/react/lib/with-messages'
import { formatTime } from '../audio-player/audio-player.time'
import { Button } from '../button/button'
import { MediaButton } from '../image-frame/image-frame.on-media'
import { Announcer } from '../progress/progress.announcer'
import { useActivity } from './video-player.active'
import { useCaptions } from './video-player.captions'
import { CenterSpinner } from './video-player.center'
import { actionOf } from './video-player.keys'
import { useScreen } from './video-player.screen'
import { useVideo } from './video-player.state'
import { ENGLISH, type VideoPlayerMessages } from './video-player.messages'
import { Timeline } from './video-player.timeline'
import { bar, captionPanel, captionPlace, center, centerButton, centerIcon, container, controls, failure, picture, replay, sizes, startControls, timeLength, timeText, wideOnly } from './video-player.variants'

export interface VideoPlayerCaptions {
  /** The address of the captions file (WebVTT). A file of a different origin needs crossOrigin. */
  src: string
  /** The language of the captions, for example "en". */
  language: string
}

export interface VideoPlayerProps {
  /**
   * The address of the video. When a library gives the video to the element, for example for a stream with more than one
   * quality, give videoRef and no address.
   */
  src?: string
  /** The name of the video (video-player/role). */
  title: string
  /** The picture before the first play. With no poster, the first picture of the video shows. */
  poster?: string
  /** The length, in seconds. Give it when the app knows it: the length then shows before the video loads. */
  duration?: number
  captions?: VideoPlayerCaptions
  /** True when the captions are on at the start. */
  defaultCaptions?: boolean
  /** Called when the user sets the captions on or off. The app can keep the option. */
  onCaptionsChange?: (on: boolean) => void
  crossOrigin?: 'anonymous' | 'use-credentials'
  /** The locale of the digits, for example "ar-EG". The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  /** The texts in the language of the user. A text that you do not give is English. */
  messages?: Partial<VideoPlayerMessages>
  onPlay?: () => void
  /** Called when the video stops before its end: the user paused it, a different item started, or the player got a new address. */
  onPause?: () => void
  /** Called when the item comes to its end while it plays, also when the user moves it there. A move of an item that does not play does not call it. */
  onEnded?: () => void
  /** Called when the video cannot play (video-player/failed). */
  onError?: () => void
  /** The video element, for a library that gives the video to it. */
  videoRef?: Ref<HTMLVideoElement>
  id?: string
  className?: string
  'aria-describedby'?: string
  /** The group. The data attributes also go to it. */
  ref?: Ref<HTMLDivElement>
}

export function VideoPlayer({
  src,
  title,
  poster,
  duration,
  captions,
  defaultCaptions = false,
  onCaptionsChange,
  crossOrigin,
  locale,
  messages: own,
  onPlay,
  onPause,
  onEnded,
  onError,
  videoRef,
  id,
  className,
  'aria-describedby': description,
  ref,
  ...data
}: VideoPlayerProps) {
  const messages = withMessages(ENGLISH, own)
  const emit = useMoment('video-player')
  const root = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const track = useRef<HTMLTrackElement>(null)
  const playRef = useRef<HTMLButtonElement>(null)
  const retryRef = useRef<HTMLButtonElement>(null)
  useImperativeHandle(videoRef, () => video.current as HTMLVideoElement, [])
  useImperativeHandle(ref, () => root.current as HTMLDivElement, [])
  // video-player/failed: the control with the focus goes away. The focus then goes to the control that replaces it.
  useKeptFocus(root, () => retryRef.current ?? playRef.current)

  const { active, wake, sleep } = useActivity()
  const [{ playing, waiting, ended, failed, muted, time, loaded, length }, { toggle, retry, seek, mute }, handlers] = useVideo(video, {
    src,
    duration,
    onPlay: () => {
      // video-player/hide: the time starts with the play.
      wake()
      onPlay?.()
    },
    onPause,
    onEnded,
    onError,
  })
  const { full, system, canFull, canFloat, toggleFull, toggleFloat } = useScreen(root, video)
  const [captionsOn, setCaptionsOn] = useState(defaultCaptions)
  const cue = useCaptions(track, captions?.src, captions !== undefined && captionsOn, system)
  // Safari also gives the text of the start before the first play. It is then on the poster, and the button at the center of a
  // small player goes away.
  const caption = playing || time > 0 ? cue : ''

  /** During a drag on the timeline, the player shows the time below the pointer. */
  const [scrub, setScrub] = useState<number | null>(null)
  // The timeline goes away when the video fails, also during a drag.
  if (failed && scrub !== null) setScrub(null)
  const shown = scrub ?? time
  /** The last pointer was a finger. A finger has the pause button at the center. */
  const [touch, setTouch] = useState(false)
  const last = useRef({ x: 0, y: 0 })

  const press = (action: () => void) => () => {
    emit('press')
    wake()
    action()
  }
  const sound = () => {
    emit('toggle', muted ? 'on' : 'off')
    wake()
    mute(!muted)
  }
  const switchCaptions = () => {
    emit('toggle', captionsOn ? 'off' : 'on')
    wake()
    setCaptionsOn(!captionsOn)
    onCaptionsChange?.(!captionsOn)
  }
  /** The player gets the focus from a press on the picture or at the center, thus its keys operate (video-player/keys). */
  const takeFocus = () => root.current?.focus({ preventScroll: true, focusVisible: false })
  const pressCenter = () => {
    takeFocus()
    press(toggle)()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (failed) return
    const action = actionOf(event, {
      toggle: press(toggle),
      sound,
      move: (seconds) => {
        wake()
        seek(time + seconds)
      },
      captions: captions && switchCaptions,
      full: canFull ? press(toggleFull) : undefined,
    })
    if (!action) return
    // The page does not scroll, and the slider does not move by its own step.
    event.preventDefault()
    if (event.repeat && !event.key.startsWith('Arrow')) return
    action()
  }
  const onPointerMove = (event: PointerEvent) => {
    // A change of the cursor also sends this event, with no movement.
    const moved = event.clientX !== last.current.x || event.clientY !== last.current.y
    last.current = { x: event.clientX, y: event.clientY }
    if (moved && event.pointerType !== 'touch') wake()
  }

  const text = (seconds: number) => formatTime(seconds, locale)
  const state = failed ? 'failed' : waiting ? 'waiting' : playing ? 'playing' : ended ? 'ended' : 'paused'
  const visible = !playing || active || scrub !== null
  const playLabel = ended ? messages.replay : playing ? messages.pause : messages.play
  return (
    // video-player/role: a group with the name of the video. It takes the focus from a press on the picture.
    <div
      {...data}
      ref={root}
      id={id}
      role="group"
      aria-label={title}
      aria-describedby={description}
      tabIndex={-1}
      data-mono="video-player"
      data-theme="dark"
      data-state={state}
      data-controls={visible ? 'shown' : 'hidden'}
      onKeyDown={onKeyDown}
      onPointerDownCapture={(event) => {
        setTouch(event.pointerType === 'touch')
        if (active) wake()
      }}
      onPointerMove={onPointerMove}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'touch') sleep()
      }}
      className={cx(container, sizes, className)}
    >
      {/* video-player/no-autoplay: the browser loads only the length of the video before the first play. */}
      <video
        ref={video}
        src={src}
        poster={poster}
        crossOrigin={crossOrigin}
        preload="metadata"
        playsInline
        // A video with no controls is a stop of the Tab key in Firefox.
        tabIndex={-1}
        // The focus of a press goes to the player: a focus on the video would keep the controls after a key.
        onMouseDown={(event) => {
          event.preventDefault()
          takeFocus()
        }}
        onClick={() => {
          if (!touch) return press(toggle)()
          if (active) sleep()
          else wake()
        }}
        className={picture}
        {...handlers}
      >
        {captions ? <track key={captions.src} ref={track} kind="captions" src={captions.src} srcLang={captions.language} /> : null}
      </video>
      {failed ? (
        <div data-part="failure" className={failure}>
          <span aria-hidden="true">{messages.failed}</span>
          <Button ref={retryRef} variant="secondary" size="sm" onClick={retry}>
            {messages.retry}
          </Button>
        </div>
      ) : (
        <>
          <div data-part="bar" className={bar}>
            <Timeline
              time={shown}
              loaded={loaded}
              length={length}
              label={messages.seek}
              valueText={length > 0 ? messages.seekValue(text(shown), text(length)) : undefined}
              onSeek={seek}
              onScrub={setScrub}
            />
            <div className={controls}>
              <MediaButton
                ref={playRef}
                look="flat"
                quiet
                data-part="play"
                label={playLabel}
                icon={<IconChange icons={{ play: <IconPlay />, pause: <IconPause />, replay: <IconReplay /> }} shown={ended ? 'replay' : playing ? 'pause' : 'play'} />}
                onClick={press(toggle)}
              />
              <MediaButton
                look="flat"
                quiet
                data-part="sound"
                label={muted ? messages.unmute : messages.mute}
                icon={<IconChange icons={{ on: <IconVolume />, off: <IconMute /> }} shown={muted ? 'off' : 'on'} />}
                onClick={sound}
                className={startControls}
              />
              {/* The time keeps its sequence in each language: the current time, then the length. */}
              <span data-part="time" className={timeText}>
                <span dir="ltr">
                  <bdi>{text(shown)}</bdi>
                  {length > 0 ? (
                    <>
                      {' '}
                      <span data-part="length" className={timeLength}>
                        / <bdi>{text(length)}</bdi>
                      </span>
                    </>
                  ) : null}
                </span>
              </span>
              {captions ? <MediaButton look="flat" quiet data-part="captions-switch" label={messages.captions} aria-pressed={captionsOn} icon={<IconCaptions />} onClick={switchCaptions} /> : null}
              {canFloat ? <MediaButton look="flat" quiet data-part="float" label={messages.float} icon={<IconPip />} onClick={press(toggleFloat)} className={wideOnly} /> : null}
              {canFull ? <MediaButton look="flat" quiet data-part="full" label={full ? messages.exitFull : messages.full} icon={<IconFullscreen />} onClick={press(toggleFull)} /> : null}
            </div>
          </div>
          {caption ? (
            <div className={captionPlace}>
              <p data-part="captions" lang={captions?.language} dir="auto" className={captionPanel}>
                {caption}
              </p>
            </div>
          ) : null}
          {/* The center is above the shade of the bar. */}
          <div data-part="center" className={center}>
            {waiting ? (
              <CenterSpinner label={messages.loading} />
            ) : ended ? (
              // The buttons at the center are a second target for a pointer. The keyboard and assistive technology use the
              // same control in the bar.
              <button type="button" tabIndex={-1} aria-hidden="true" data-part="replay" onMouseDown={(event) => event.preventDefault()} onClick={pressCenter} className={replay}>
                <IconReplay />
                {messages.replay}
              </button>
            ) : !playing || touch ? (
              <button type="button" tabIndex={-1} aria-hidden="true" data-part="play-large" onMouseDown={(event) => event.preventDefault()} onClick={pressCenter} className={centerButton}>
                <IconChange icons={{ play: <IconPlayFilled />, pause: <IconPause /> }} shown={playing ? 'pause' : 'play'} className={centerIcon} />
              </button>
            ) : null}
          </div>
        </>
      )}
      {/* The live region is always there. Thus assistive technology tells the problem one time, when it occurs. */}
      <Announcer text={failed ? messages.failed : null} />
    </div>
  )
}
