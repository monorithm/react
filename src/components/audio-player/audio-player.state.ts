// The state of one audio element. The events of the element are the source of the state: the page, the keys of a headset,
// and the system can also pause it. The hook gives the state, the actions, and the attributes of the element.
import { type AudioHTMLAttributes, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { releasePlayback, takePlayback } from './audio-player.exclusive'

/** The speeds, in their sequence (audio-player/speed). */
export const SPEEDS = [1, 1.5, 2] as const

/** HTMLMediaElement.HAVE_METADATA and HAVE_FUTURE_DATA, and NETWORK_LOADING. */
const HAVE_METADATA = 1
const HAVE_FUTURE_DATA = 3
const NETWORK_LOADING = 2

export interface AudioOptions {
  src: string
  duration: number | undefined
  onPlay?: () => void
  onPause?: () => void
  onEnded?: () => void
  onError?: () => void
}

export interface AudioState {
  playing: boolean
  /** The player waits for data (audio-player/loading). */
  waiting: boolean
  failed: boolean
  /** The current time, in seconds. */
  time: number
  /** The length of the item, in seconds, or 0 when it is not known. */
  length: number
  speed: number
}

export interface AudioActions {
  toggle: () => void
  retry: () => void
  seek: (time: number) => void
  nextSpeed: () => void
}

type Handlers = Pick<
  AudioHTMLAttributes<HTMLAudioElement>,
  | 'onLoadStart'
  | 'onLoadedMetadata'
  | 'onDurationChange'
  | 'onSuspend'
  | 'onCanPlay'
  | 'onPlay'
  | 'onPlaying'
  | 'onWaiting'
  | 'onPause'
  | 'onTimeUpdate'
  | 'onEnded'
  | 'onError'
>

export function useAudio(ref: RefObject<HTMLAudioElement | null>, options: AudioOptions): [AudioState, AudioActions, Handlers] {
  const { src, duration, onPlay, onPause, onEnded, onError } = options
  const [playing, setPlaying] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [failed, setFailed] = useState(false)
  const [time, setTime] = useState(0)
  const [known, setKnown] = useState<number>()
  const [step, setStep] = useState(0)
  const speed = SPEEDS[step] ?? 1
  /** True after a press on play, until the item stops. Try again then also starts the item. */
  const wanted = useRef(false)
  /**
   * True while the item plays. A browser also sends the event ended when the user moves an item that does not play to its
   * end a second time: this is not an end of the item (audio-player/end).
   */
  const running = useRef(false)
  /** The time to go back to after a new load. */
  const resume = useRef(0)

  // A new item starts at the beginning, in the state before the first play. If there was no address, the user can wait for the
  // item: the spinner then stays.
  const [item, setItem] = useState(src)
  if (item !== src) {
    setItem(src)
    if (item) {
      setPlaying(false)
      setWaiting(false)
    }
    setFailed(false)
    setTime(0)
    setKnown(undefined)
  }
  const last = useRef(src)
  useLayoutEffect(() => {
    const el = ref.current
    const hadAddress = Boolean(last.current)
    last.current = src
    // With no address, the browser continues with the old item until the next load.
    if (el && hadAddress && !src) el.load()
    // The address can come in the same task as the press. The browser then stops the start.
    if (el?.paused && !hadAddress && src && wanted.current) return start(el)
    // The user pressed play before the app gave the address: the browser starts the item now, with no new event play.
    if (el && !el.paused) {
      setPlaying(true)
      setWaiting(el.readyState < HAVE_FUTURE_DATA)
      return
    }
    setPlaying(false)
    setWaiting(false)
    // A new address stops the item, and the browser sends no event pause.
    if (running.current) onPause?.()
    running.current = false
    wanted.current = false
    resume.current = 0
    // Only a new address starts this effect. The function of that render is the correct one.
  }, [src])

  const learn = (el: HTMLAudioElement) => {
    // A recording can have no length in its file. The length of the app then stays.
    if (Number.isFinite(el.duration) && el.duration > 0) setKnown(el.duration)
  }

  // The element can load or fail before React adds the events (server rendering).
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (el.error) setFailed(true)
    else if (el.readyState >= HAVE_METADATA) learn(el)
    else if (el.networkState === NETWORK_LOADING && duration === undefined) setWaiting(true)
  }, [ref, src, duration])

  // audio-player/speed: a new load puts the speed back to the default speed, thus the two have the value.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.defaultPlaybackRate = speed
    el.playbackRate = speed
  }, [ref, speed])

  useEffect(() => {
    const el = ref.current
    return () => {
      if (!el) return
      if (!el.paused) el.pause()
      releasePlayback(el)
    }
  }, [ref])

  const start = (el: HTMLAudioElement) => {
    wanted.current = true
    if (el.readyState < HAVE_FUTURE_DATA) setWaiting(true)
    // The browser refuses the promise when the user stops the wait, or when the item fails. The event error tells a failure.
    el.play()?.catch(() => {
      if (el.paused) setWaiting(false)
    })
  }

  const actions: AudioActions = {
    toggle: () => {
      const el = ref.current
      if (!el) return
      if (el.paused) return start(el)
      wanted.current = false
      el.pause()
    },
    retry: () => {
      const el = ref.current
      if (!el) return
      setFailed(false)
      resume.current = time
      el.load()
      // audio-player/no-autoplay: the item starts only if the user pressed play before the failure.
      if (wanted.current) start(el)
      else setWaiting(true)
    },
    seek: (next) => {
      const el = ref.current
      if (!el || !length) return
      const to = Math.min(Math.max(next, 0), length)
      el.currentTime = to
      setTime(to)
    },
    nextSpeed: () => setStep((n) => (n + 1) % SPEEDS.length),
  }

  const handlers: Handlers = {
    onLoadStart: () => {
      if (duration === undefined && !known) setWaiting(true)
    },
    onLoadedMetadata: (event) => {
      const el = event.currentTarget
      learn(el)
      if (resume.current > 0) el.currentTime = resume.current
      resume.current = 0
      if (!wanted.current) setWaiting(false)
    },
    onDurationChange: (event) => learn(event.currentTarget),
    // The browser stops the load, for example because the data saver is on. The control then shows play again.
    onSuspend: (event) => {
      if (event.currentTarget.paused) setWaiting(false)
    },
    onCanPlay: () => setWaiting(false),
    onPlay: (event) => {
      // audio-player/one-item
      takePlayback(event.currentTarget)
      running.current = true
      setPlaying(true)
      onPlay?.()
    },
    onPlaying: () => setWaiting(false),
    onWaiting: () => setWaiting(true),
    onPause: (event) => {
      setPlaying(false)
      setWaiting(false)
      // At the end, the element sends pause and then ended. After a failure, it can also send pause: the item stopped before.
      if (event.currentTarget.ended || !running.current) return
      running.current = false
      // An address that comes later does not start it again.
      wanted.current = false
      onPause?.()
    },
    onTimeUpdate: (event) => setTime(event.currentTarget.currentTime),
    onEnded: (event) => {
      if (!running.current) return
      // audio-player/end: the player goes back to the start.
      running.current = false
      wanted.current = false
      event.currentTarget.currentTime = 0
      setPlaying(false)
      setTime(0)
      onEnded?.()
    },
    onError: () => {
      running.current = false
      setPlaying(false)
      setWaiting(false)
      setFailed(true)
      onError?.()
    },
  }

  const length = known ?? duration ?? 0
  return [{ playing, waiting, failed, time, length, speed }, actions, handlers]
}
