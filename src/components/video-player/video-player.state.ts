// The state of one video element. The video player and the feed video use it. The events of the element are the source of
// the state: the page, the keys of a headset, and the system can also pause a video. The hook gives the state, the
// actions, and the event attributes of the element.
import { type RefObject, useEffect, useLayoutEffect, useRef, useState, type VideoHTMLAttributes } from 'react'
import { releasePlayback, takePlayback } from '../audio-player/audio-player.exclusive'

/** HTMLMediaElement.HAVE_METADATA and HAVE_FUTURE_DATA. */
const HAVE_METADATA = 1
const HAVE_FUTURE_DATA = 3
/** A time in the first picture of the video, in seconds. */
const FIRST_PICTURE = 0.001

export interface VideoOptions {
  src: string | undefined
  /** The length that the app knows, in seconds. */
  duration?: number
  onPlay?: () => void
  onPause?: () => void
  onEnded?: () => void
  onError?: () => void
}

interface Item {
  playing: boolean
  /** The user or the page wants to play, and the video waits for data. */
  waiting: boolean
  ended: boolean
  failed: boolean
  /** The current time, in seconds. */
  time: number
  /** The end of the loaded part at the current time, in seconds. */
  loaded: number
}

export interface VideoState extends Item {
  muted: boolean
  /** The length of the video, in seconds, or 0 when it is not known. */
  length: number
}

export interface VideoActions {
  /** Starts the video. The result is false when the browser does not permit a start with no action of the user. */
  play: () => Promise<boolean>
  pause: () => void
  toggle: () => void
  /** Loads the video again, and goes to the last time. */
  retry: () => void
  seek: (time: number) => void
  mute: (muted: boolean) => void
}

type Handlers = Pick<
  VideoHTMLAttributes<HTMLVideoElement>,
  | 'onLoadedMetadata'
  | 'onDurationChange'
  | 'onProgress'
  | 'onSuspend'
  | 'onPlay'
  | 'onPlaying'
  | 'onCanPlay'
  | 'onWaiting'
  | 'onPause'
  | 'onTimeUpdate'
  | 'onVolumeChange'
  | 'onEnded'
  | 'onError'
  | 'onEmptied'
>

const START: Item = { playing: false, waiting: false, ended: false, failed: false, time: 0, loaded: 0 }

/** The end of the loaded part that has the current time. */
function loadedTo({ buffered, currentTime }: HTMLVideoElement): number {
  for (let i = 0; i < buffered.length; i++) if (buffered.start(i) <= currentTime && currentTime <= buffered.end(i)) return buffered.end(i)
  return 0
}

/**
 * video-player/controls: Safari stops the load when it knows the length, and the picture is then dark. A very small step makes
 * it load the first picture. Other browsers have the picture at that time.
 */
function showFirstPicture(el: HTMLVideoElement): void {
  if (el.readyState === HAVE_METADATA && el.paused && !el.poster && !el.currentTime) el.currentTime = FIRST_PICTURE
}

export function useVideo(ref: RefObject<HTMLVideoElement | null>, options: VideoOptions): [VideoState, VideoActions, Handlers] {
  const { src, duration, onPlay, onPause, onEnded, onError } = options
  const [item, setItem] = useState(START)
  const [known, setKnown] = useState<number>()
  const [muted, setMuted] = useState(false)
  const change = (next: Partial<Item>) => setItem((last) => ({ ...last, ...next }))
  /** True after a request to play, until the video stops. Try again then also starts the video. */
  const wanted = useRef(false)
  /**
   * True while the video plays. A browser also sends the event ended when the user moves a video that does not play to its
   * end a second time: the video did not play to its end, thus the app gets no onEnded.
   */
  const running = useRef(false)
  /** The time to go to after a new load. */
  const resume = useRef(0)

  // A new video starts at the beginning, in the state before the first play. If there was no address, the user can wait for the
  // video: the spinner then stays.
  const [current, setCurrent] = useState(src)
  if (current !== src) {
    setCurrent(src)
    setItem(({ playing, waiting }) => (current ? START : { ...START, playing, waiting }))
    setKnown(undefined)
  }
  const last = useRef(src)
  useLayoutEffect(() => {
    const el = ref.current
    const hadAddress = Boolean(last.current)
    last.current = src
    // With no address, the browser continues with the old video until the next load.
    if (el && hadAddress && !src) el.load()
    // The address can come in the same task as the press. The browser then stops the start.
    if (el?.paused && !hadAddress && src && wanted.current) return void start(el)
    // The user pressed play before the app gave the address: the browser starts the video now, with no new event play.
    if (el && !el.paused) return change({ playing: true, waiting: el.readyState < HAVE_FUTURE_DATA })
    setItem((item) => (item.playing || item.waiting ? { ...item, playing: false, waiting: false } : item))
    // A new address stops the video, and the browser sends no event pause.
    if (running.current) onPause?.()
    running.current = false
    wanted.current = false
    resume.current = 0
    // Only a new address starts this effect. The function of that render is the correct one.
  }, [src])

  const learn = (el: HTMLVideoElement) => {
    // A live video or a recording can have no length. The length of the app then stays.
    if (Number.isFinite(el.duration) && el.duration > 0) setKnown(el.duration)
  }

  // The element can load or fail before React adds the events (server rendering).
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setMuted(el.muted)
    if (el.error) change({ failed: true })
    else if (el.readyState >= HAVE_METADATA) {
      learn(el)
      showFirstPicture(el)
    }
  }, [ref, src])

  useEffect(() => {
    const el = ref.current
    return () => {
      if (!el) return
      if (!el.paused) el.pause()
      releasePlayback(el)
    }
  }, [ref])

  const start = async (el: HTMLVideoElement): Promise<boolean> => {
    wanted.current = true
    if (el.readyState < HAVE_FUTURE_DATA) change({ waiting: true })
    try {
      await el.play()
      return true
    } catch (error) {
      // The page stopped the wait, the video failed, or the browser does not permit the start. The event error tells a failure.
      if (el.paused) change({ waiting: false })
      return (error as { name?: string } | null)?.name !== 'NotAllowedError'
    }
  }
  const stop = (el: HTMLVideoElement) => {
    wanted.current = false
    el.pause()
  }

  const length = known ?? duration ?? 0
  /** Calls the action with the element, if the element is there. */
  const on = (action: (el: HTMLVideoElement) => void) => () => {
    if (ref.current) action(ref.current)
  }
  const actions: VideoActions = {
    play: async () => (ref.current ? start(ref.current) : false),
    pause: on(stop),
    toggle: on((el) => void (el.paused ? start(el) : stop(el))),
    retry: on((el) => {
      resume.current = item.time
      change({ failed: false })
      el.load()
      if (wanted.current) void start(el)
    }),
    seek: (next) => {
      if (!ref.current || !length) return
      const time = Math.min(Math.max(next, 0), length)
      ref.current.currentTime = time
      // video-player/ended: Safari sends no event for a move that does not change the time, for example a second move to the end.
      change({ time, ended: ref.current.ended })
    },
    mute: (next) => {
      if (!ref.current) return
      ref.current.muted = next
      setMuted(next)
    },
  }

  const handlers: Handlers = {
    onLoadedMetadata: (event) => {
      const el = event.currentTarget
      learn(el)
      if (resume.current > 0) el.currentTime = resume.current
      resume.current = 0
    },
    onDurationChange: (event) => learn(event.currentTarget),
    onProgress: (event) => change({ loaded: loadedTo(event.currentTarget) }),
    onSuspend: (event) => showFirstPicture(event.currentTarget),
    onPlay: (event) => {
      if (!event.currentTarget.muted) takePlayback(event.currentTarget)
      running.current = true
      change({ playing: true, ended: false })
      onPlay?.()
    },
    onPlaying: () => change({ waiting: false }),
    onCanPlay: () => change({ waiting: false }),
    onWaiting: () => change({ waiting: true }),
    onPause: (event) => {
      change({ playing: false, waiting: false })
      // At the end, the element sends pause and then ended. After a failure, it can also send pause: the video stopped before.
      if (event.currentTarget.ended || !running.current) return
      running.current = false
      // An address that comes later does not start it again.
      wanted.current = false
      onPause?.()
    },
    // video-player/ended: the user can also move the video to its end. Some browsers send no event ended for the first move.
    onTimeUpdate: (event) => {
      const el = event.currentTarget
      // The step to the first picture is not a movement: the time stays 0.
      change({ time: el.currentTime > FIRST_PICTURE ? el.currentTime : 0, loaded: loadedTo(el), ended: el.ended })
    },
    // A video with no sound does not stop a different item, and a different item does not stop it.
    onVolumeChange: (event) => {
      const el = event.currentTarget
      setMuted(el.muted)
      if (el.muted) releasePlayback(el)
      else if (!el.paused) takePlayback(el)
    },
    onEnded: () => {
      wanted.current = false
      change({ playing: false, waiting: false, ended: true })
      if (running.current) onEnded?.()
      running.current = false
    },
    onError: () => {
      running.current = false
      change({ playing: false, waiting: false, failed: true })
      onError?.()
    },
    // A library can give a different video to the element. The browser stops the old one, and sends no event pause.
    onEmptied: (event) => {
      if (!running.current || !event.currentTarget.paused) return
      running.current = false
      wanted.current = false
      setItem(START)
      setKnown(undefined)
      onPause?.()
    },
  }

  return [{ ...item, muted, length }, actions, handlers]
}
