// The queue of the announcer: which status message a screen reader speaks, and when. It has no React. The provider
// (contexts/announcer-context.tsx) puts the message in a live region.

/** How a message comes to the user. See AnnounceOptions. */
export type AnnounceLevel = 'polite' | 'assertive'

export interface AnnounceOptions {
  /**
   * polite (the default): the message waits for the messages before it. Use it for results, counts, and saved changes.
   * assertive: the message comes before the polite messages, and it stops the current one. Use it only for an error that stops
   * the task, or for a time limit.
   */
  level?: AnnounceLevel
  /**
   * A name for the messages about one thing, for example "results". A new message takes the place of the message with the same
   * id that waits. Thus the user hears the last count of a search, and not each count.
   */
  id?: string
}

/** Sends a status message to the screen reader. */
export type Announce = (text: string, options?: AnnounceOptions) => void

export interface Announcement {
  text: string
  level: AnnounceLevel
  id: string | undefined
}

/** What the live regions show now. */
export interface AnnouncerState {
  message: Announcement | null
  /** The modal surface that has the live regions now. Null: the regions of the page. */
  surface: Element | null
}

/** The number of messages that can wait. An assertive message is never dropped. */
const LIMIT = 3
/**
 * The time in milliseconds between two messages, and between a new region and its first text. Without it, a screen reader does
 * not see a change, for example when the same text comes again.
 */
const GAP = 100
/** The number of times that a message waits for a surface that closes. */
const TRIES = 10

/**
 * The time in milliseconds that the speech of a text needs. A page cannot know when a screen reader stops, thus this is an
 * estimate for a usual speed.
 */
export function speechTime(text: string): number {
  // A Chinese or a Japanese character and a Korean syllable need the time of three letters.
  const signs = text.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g)?.length ?? 0
  return Math.min(7000, Math.max(1500, 500 + 60 * (text.length + 2 * signs)))
}

export interface Announcer {
  announce: Announce
  /** For useSyncExternalStore. The announcer speaks while it has a listener. */
  subscribe: (listener: () => void) => () => void
  state: () => AnnouncerState
}

/**
 * Makes an announcer. findSurface gives the element that must have the live regions, null for the page, or undefined while a
 * surface closes (lib/modal-surface.ts).
 */
export function createAnnouncer(findSurface: () => Element | null | undefined): Announcer {
  const queue: Announcement[] = []
  const listeners = new Set<() => void>()
  let state: AnnouncerState = { message: null, surface: null }
  let timer: ReturnType<typeof setTimeout> | undefined
  /** The place of the empty region that waits for its text. */
  let place: Element | null | undefined
  let tries = 0

  const show = (message: Announcement | null, surface: Element | null) => {
    if (message === state.message && surface === state.surface) return
    state = { message, surface }
    for (const listener of listeners) listener()
  }

  /** Empties the regions, and puts them in the place of the next message. */
  const prepare = () => {
    clearTimeout(timer)
    // A screen reader does not read a page that is not in view. The messages wait until the user comes back.
    const waits = queue.length > 0 && listeners.size > 0 && !document.hidden
    place = waits ? findSurface() : null
    timer = waits ? setTimeout(speak, GAP) : undefined
    show(null, place ?? null)
  }

  const speak = () => {
    // A surface opened or closed in the time between.
    const now = findSurface()
    if (now !== place || (now === undefined && ++tries < TRIES)) return prepare()
    tries = 0
    const message = queue.shift()
    if (!message) return prepare()
    timer = setTimeout(prepare, speechTime(message.text))
    show(message, state.surface)
  }

  const start = () => {
    if (timer === undefined) prepare()
  }

  return {
    announce: (value, { level = 'polite', id } = {}) => {
      const text = value.trim()
      if (!text) return
      const message: Announcement = { text, level, id }
      // No repeats: the new message takes the place of the same message, and of the message with the same id. Thus the last
      // message that the user hears is the last one of the app, also for "On", "Off", "On".
      for (const old of queue.filter((m) => m.text === text || (id !== undefined && m.id === id))) {
        if (old.text === text && old.level === 'assertive') message.level = 'assertive'
        queue.splice(queue.indexOf(old), 1)
      }
      // An assertive message is before the polite ones, and after the other assertive ones.
      if (message.level === 'assertive') queue.splice(queue.findLastIndex((m) => m.level === 'assertive') + 1, 0, message)
      else queue.push(message)
      const oldest = queue.findIndex((m) => m.level === 'polite')
      if (queue.length > LIMIT && oldest >= 0) queue.splice(oldest, 1)
      // The same message two times, one after the other, is one message.
      if (state.message && queue[0]?.text === state.message.text) queue.shift()
      // An assertive message stops a polite one. It does not stop a different assertive one.
      if (queue[0]?.level === 'assertive' && state.message?.level === 'polite') prepare()
      else start()
    },
    subscribe: (listener) => {
      listeners.add(listener)
      document.addEventListener('visibilitychange', start)
      start()
      return () => {
        listeners.delete(listener)
        if (listeners.size) return
        document.removeEventListener('visibilitychange', start)
        prepare()
      }
    },
    state: () => state,
  }
}
