// The Feed video of the language (contract: ir/contracts/feed-video.json): one post of a vertical feed. Its video starts
// without sound when it comes into view, and stops when it goes out of view. The video element of the browser plays the
// video, with the state of the Video player. The tokens and the geometry of the contract give the look
// (feed-video.variants.ts, components.css).
import { type CSSProperties, type ReactNode, type Ref, useContext, useEffect, useId, useImperativeHandle, useRef, useState } from 'react'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { useReducedMotion } from '@monorithm/react/hooks/use-reduced-motion'
import { IconMute, IconPlayFilled, IconVolume } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { IconChange } from '@monorithm/react/lib/icon-change'
import { withMessages } from '@monorithm/react/lib/with-messages'
import { formatTime } from '../audio-player/audio-player.time'
import { Button } from '../button/button'
import { edgeRing, MediaButton, mediaPill } from '../image-frame/image-frame.on-media'
import type { ImageFrameRatio } from '../image-frame/image-frame.variants'
import { Announcer } from '../progress/progress.announcer'
import { CenterSpinner } from '../video-player/video-player.center'
import { useVideo } from '../video-player/video-player.state'
import { circle } from '../video-player/video-player.variants'
import { PostContext } from './feed-video.context'
import { Information } from './feed-video.information'
import { Length } from './feed-video.length'
import { useDataSaver } from './feed-video.saver'
import { isSoundOn, setSound, useSoundOption } from './feed-video.sound'
import { ENGLISH, type FeedVideoMessages } from './feed-video.messages'
import {
  actions as actionsClass,
  actionsInFeed,
  actionsNext,
  actionsOnPicture,
  center,
  centerIcon,
  failedParts,
  failure,
  film,
  parts,
  picture,
  pictureAlone,
  pictureInFeed,
  post,
  postAlone,
  postClip,
  postComplete,
  postInFeed,
  postNext,
  postRatios,
  progress,
  progressPart,
  safeTop,
  saverPlace,
  surface,
  top,
  topRow,
} from './feed-video.variants'
import { choose, useInView } from './feed-video.view'

export interface FeedVideoProps {
  /**
   * The address of the video. When a library gives the video to the element, for example for a stream with more than one
   * quality, give videoRef and no address.
   */
  src?: string
  /** The name of the video, for example "New bags, by Alex Kim" (feed-video/role). */
  title: string
  /** The first picture. It shows before the start, and with reduced motion or the data saver (feed-video/quiet). */
  poster?: string
  /** The length, in seconds. It shows below the play icon of a video that does not start. */
  duration?: number
  /**
   * The ratio of the video: square (1:1), portrait (4:5), story (9:16), or wide (16:9). The default is story. The picture has
   * this ratio, but in a feed on a phone it fills the screen: a video that is not 9:16 then shows complete, on a dark ground.
   */
  ratio?: ImageFrameRatio
  /**
   * The text at the top, for example the name of the feed. It can also be a control with the names of two feeds, for example
   * a SegmentedControl. It is on a dark scrim: a component in it has the dark theme.
   */
  heading?: ReactNode
  /** The actions of the post. Each one is a FeedAction. */
  actions?: ReactNode
  /**
   * The author, the text, and the links of the post. They are on a dark shade: a component in it has the dark theme. A long
   * text scrolls.
   */
  children?: ReactNode
  /** The option of the app to use less data. The default is the option of the browser. */
  dataSaver?: boolean
  /** The locale of the digits, for example "ar-EG". The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  /** The texts in the language of the user. A text that you do not give is English. */
  messages?: Partial<FeedVideoMessages>
  onPlay?: () => void
  onPause?: () => void
  /** Called when the video cannot play (feed-video/failed). */
  onError?: () => void
  /** The video element, for a library that gives the video to it. */
  videoRef?: Ref<HTMLVideoElement>
  id?: string
  className?: string
  'aria-describedby'?: string
  /** The post. The data attributes also go to it. */
  ref?: Ref<HTMLElement>
}

export function FeedVideo({
  src,
  title,
  poster,
  duration,
  ratio = 'story',
  heading,
  actions: rail,
  children,
  dataSaver,
  locale,
  messages: own,
  onPlay,
  onPause,
  onError,
  videoRef,
  id,
  className,
  'aria-describedby': description,
  ref,
  ...data
}: FeedVideoProps) {
  const messages = withMessages(ENGLISH, own)
  const emit = useMoment('feed-video')
  const place = useContext(PostContext)
  const lengthId = useId()
  const root = useRef<HTMLElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const line = useRef<HTMLSpanElement>(null)
  const surfaceRef = useRef<HTMLButtonElement>(null)
  const retryRef = useRef<HTMLButtonElement>(null)
  useImperativeHandle(videoRef, () => video.current as HTMLVideoElement, [])
  useImperativeHandle(ref, () => root.current as HTMLElement, [])
  // feed-video/failed: the control with the focus goes away. The focus then goes to the control that replaces it.
  useKeptFocus(root, () => retryRef.current ?? surfaceRef.current)

  const view = useInView(frame)
  const inView = view === 'plays'
  // feed-video/layout: with no feed, a low picture has no room for the actions.
  const next = !place && Boolean(rail) && (ratio === 'square' || ratio === 'wide')
  const reduced = useReducedMotion(root)
  const saver = useDataSaver(dataSaver)
  /** feed-video/quiet: the video waits for a press. */
  const quiet = reduced || saver
  /** The video is in view and does not play: the user, a different item, or the browser stopped it. */
  const [stopped, setStopped] = useState(false)
  const live = useRef(false)

  const [{ playing, waiting, failed, muted, time, length }, { play, pause, retry, mute }, handlers] = useVideo(video, {
    src,
    duration,
    onPlay: () => {
      setStopped(false)
      onPlay?.()
    },
    onPause: () => {
      // The event of a post that went out of view comes later: this post has no play icon.
      if (live.current) setStopped(true)
      onPause?.()
    },
    onError,
  })
  const option = useSoundOption()

  /** Starts the video with the option of the sound. A browser can permit the start only with no sound (feed-video/sound). */
  const begin = async () => {
    mute(!isSoundOn())
    if (await play()) return
    if (live.current && isSoundOn()) {
      mute(true)
      if (await play()) return
    }
    if (live.current) setStopped(true)
  }

  // feed-video/feed: the posts near the post in view load. A post with no feed always loads.
  const near = place?.near ?? true
  const { position, enter } = place ?? {}
  // The feed also knows its post in view when a different video of the page plays.
  const entered = view !== 'no'
  useEffect(() => {
    if (entered && position !== undefined) enter?.(position)
  }, [entered, position, enter])

  // feed-video/start and feed-video/stop
  useEffect(() => {
    live.current = inView
    if (!inView) return
    if (!quiet) void begin()
    return () => {
      live.current = false
      pause()
      setStopped(false)
    }
    // The functions read the element and not the render.
  }, [inView, quiet])
  // A new address stops the last video, and the new one starts. After a press before the address, or a start with no
  // address, the element waits for the address: the browser starts the video then, also with the data saver.
  const address = useRef(src)
  useEffect(() => {
    if (address.current === src) return
    const late = !address.current
    address.current = src
    // After a start with no address, a second start changes nothing. It tells that the browser does not permit the sound.
    if (live.current && !quiet && (late || video.current?.paused)) void begin()
  }, [src, quiet])

  // feed-video/progress: the line follows the video in each frame, with no render.
  useEffect(() => {
    if (!playing) return
    let next = 0
    const step = () => {
      const { currentTime = 0, duration: total = 0 } = video.current ?? {}
      if (total > 0) line.current?.style.setProperty('--post-progress', String(currentTime / total))
      next = requestAnimationFrame(step)
    }
    step()
    return () => cancelAnimationFrame(next)
  }, [playing])

  const press = () => {
    // A press on a long text is a press on the picture. The picture of a video that failed is not a control.
    if (failed) return
    emit('press')
    if (video.current && !video.current.paused) return pause()
    choose(frame.current)
    live.current = true
    void begin()
  }

  const idle = !playing && !waiting && !failed
  /** The state before the first press of a video that does not start. */
  const first = idle && quiet && time === 0
  const paused = idle && (stopped || quiet)
  const sound = inView ? !muted : option
  const state = failed ? 'failed' : waiting ? 'waiting' : playing ? 'playing' : first ? 'poster' : paused ? 'paused' : 'idle'
  return (
    <article
      {...data}
      ref={root}
      id={id}
      aria-label={title}
      aria-describedby={description}
      aria-posinset={place?.position}
      aria-setsize={place?.count}
      data-mono="feed-video"
      data-state={state}
      className={cx(post, postRatios[ratio], place ? postInFeed : postAlone, place && ratio !== 'story' && postComplete, next ? postNext : postClip, className)}
    >
      <div ref={frame} data-part="picture" data-theme="dark" className={cx(picture, place ? pictureInFeed : pictureAlone, place && safeTop)}>
        {/* feed-video/no-sound: the element has no sound at the start. begin() sets the option of the user. A browser reads
            the attribute muted of the page that a server sends. jsdom does not read it, and React then tells a difference. */}
        <video
          ref={video}
          src={src}
          poster={near ? poster : undefined}
          preload={quiet || !near ? 'none' : 'metadata'}
          muted
          suppressHydrationWarning
          loop
          playsInline
          // A video with no controls is a stop of the Tab key in Firefox.
          tabIndex={-1}
          className={film}
          {...handlers}
        />
        {failed ? null : (
          <button
            ref={surfaceRef}
            type="button"
            // Safari goes past a native control that does not have this value.
            tabIndex={0}
            data-part="surface"
            aria-label={playing ? messages.pause : messages.play}
            aria-describedby={first && length > 0 ? lengthId : undefined}
            onClick={press}
            className={surface}
          />
        )}
        <div data-part="parts" className={failed ? failedParts : parts}>
          <div data-part="top" className={top}>
            <div data-part="heading" className={topRow}>
              {heading}
            </div>
            {first ? (
              saver ? (
                <span data-part="saver" className={cx(mediaPill, saverPlace)}>
                  {messages.saver}
                </span>
              ) : null
            ) : (
              <MediaButton
                look="bare"
                quiet
                data-part="sound"
                label={sound ? messages.soundOff : messages.soundOn}
                icon={<IconChange icons={{ on: <IconVolume />, off: <IconMute /> }} shown={sound ? 'on' : 'off'} />}
                onClick={() => {
                  emit('toggle', sound ? 'off' : 'on')
                  setSound(!sound)
                  mute(sound)
                }}
              />
            )}
          </div>
          {failed ? (
            <div data-part="failure" className={failure}>
              <span aria-hidden="true">{messages.failed}</span>
              <Button ref={retryRef} variant="secondary" size="sm" onClick={retry}>
                {messages.retry}
              </Button>
            </div>
          ) : null}
          {children ? (
            <Information shade={!failed} label={messages.information} onClick={press}>
              {children}
            </Information>
          ) : null}
        </div>
        <div data-part="center" className={center}>
          {waiting ? <CenterSpinner label={messages.loading} /> : null}
          {paused ? (
            <span aria-hidden="true" data-part="play-icon" className={cx(circle, centerIcon)}>
              <IconPlayFilled />
            </span>
          ) : null}
          {first && length > 0 ? <Length id={lengthId} text={formatTime(length, locale)} informed={Boolean(children)} /> : null}
        </div>
        <span aria-hidden="true" data-part="progress" className={progress}>
          <span ref={line} style={{ '--post-progress': 0 } as CSSProperties} className={progressPart} />
        </span>
        {place ? <span aria-hidden="true" data-part="ring" className={edgeRing} /> : null}
      </div>
      {rail ? (
        <div role="group" aria-label={messages.actions} data-part="actions" className={cx(actionsClass, next ? actionsNext : actionsOnPicture, place && actionsInFeed)}>
          {rail}
        </div>
      ) : null}
      {/* The live region is always there. Thus assistive technology tells the problem one time, when it occurs. */}
      <Announcer text={failed ? messages.failed : null} />
    </article>
  )
}
