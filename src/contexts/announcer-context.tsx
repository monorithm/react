// The announcer: one place that sends each status message of the app to the screen reader, in the correct sequence and with no
// repeats. Without one queue, two messages at the same time can stop each other, and the user hears only the last one.
import { createContext, type ReactNode, type RefObject, useContext, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { type Announce, type AnnounceLevel, type Announcement, type Announcer, type AnnouncerState, createAnnouncer } from '../lib/announcer'
import { topSurface } from '../lib/modal-surface'
// An app can have only the provider in its first part.
import '../lib/first-popstate'

const AnnounceContext = createContext<Announce | null>(null)

const nothing: AnnouncerState = { message: null, surface: null }

/**
 * The two live regions. The attribute aria-live keeps them in the accessibility tree while Base UI hides the page behind a
 * dialog. The assertive region has no role alert: with the two together, VoiceOver on iOS speaks a message two times.
 */
function Regions({ message }: { message: Announcement | null }) {
  const text = (level: Announcement['level']) => (message?.level === level ? message.text : null)
  return (
    <>
      <span role="status" aria-live="polite" aria-atomic="true" data-mono="announcer" data-level="polite" className="sr-only">
        {text('polite')}
      </span>
      <span aria-live="assertive" aria-atomic="true" data-mono="announcer" data-level="assertive" className="sr-only">
        {text('assertive')}
      </span>
    </>
  )
}

function LiveRegions({ announcer }: { announcer: Announcer }) {
  const { message, surface } = useSyncExternalStore(announcer.subscribe, announcer.state, () => nothing)
  return (
    <>
      {/* The regions of the page are there from the first render, also in the HTML of a server. A screen reader speaks only a text
          that comes into a region that it knows. */}
      <Regions message={surface ? null : message} />
      {surface ? createPortal(<Regions message={message} />, surface) : null}
    </>
  )
}

/**
 * Sends the messages of useAnnounce to the screen reader. Put one around the app. A message also comes to the user while a modal
 * dialog or a sheet is open: then the toasts, the notifications, and the file upload also send their messages here. A provider
 * inside a different provider does nothing: the app has one queue.
 */
export function AnnouncerProvider({ children }: { children: ReactNode }) {
  const outer = useContext(AnnounceContext)
  const [announcer] = useState(() => createAnnouncer(topSurface))
  if (outer) return children
  return (
    <AnnounceContext value={announcer.announce}>
      {children}
      <LiveRegions announcer={announcer} />
    </AnnounceContext>
  )
}

let told = false
/** With no provider, a message does nothing. The app continues, and the console tells the cause one time. */
const silent: Announce = () => {
  if (!told) console.error('useAnnounce: put the app in an AnnouncerProvider. The screen reader does not get the messages.')
  told = true
}

/**
 * Gives the function that sends a status message to the screen reader. The function stays the same between renders.
 *
 *     const announce = useAnnounce()
 *     announce('Saved')
 *     announce(`${count} results`, { id: 'results' })
 *     announce('The message is not sent', { level: 'assertive' })
 *
 * Write one short sentence, and also show its text on the screen. Do not send a text that the focus speaks. Three messages wait
 * at most: then the oldest polite one goes away.
 */
export const useAnnounce = (): Announce => useContext(AnnounceContext) ?? silent

/** One message in the live region of a component. Each message has its key. A new text with the same key is a new message. */
export interface LiveLine {
  key: string | number
  text: string
  level?: AnnounceLevel
}

type Texts = ReadonlyMap<LiveLine['key'], string>

/**
 * For a component with a live region of its own, for example the toast. While a modal surface is open, a region of the page does
 * not speak in Safari (lib/modal-surface.ts). The announcer then tells each new line in the surface, and `told` has its key. The
 * region of the component must not show this line: thus the user hears each message one time in each browser. A line keeps its
 * place when a surface opens or closes later.
 *
 * Render `regions` too: the live regions of an app with no AnnouncerProvider.
 */
export function useLiveLines(region: RefObject<Element | null>, lines: readonly LiveLine[]): { told: ReadonlySet<LiveLine['key']>; regions: ReactNode } {
  const app = useContext(AnnounceContext)
  const [own] = useState(() => createAnnouncer(topSurface))
  const announce = app ?? own.announce
  const id = useId()
  /** The text of each line that the component has now. */
  const texts = useRef<Texts>(new Map())
  /** The text of each line that the announcer tells. */
  const [moved, setMoved] = useState<Texts>(new Map())
  useLayoutEffect(() => {
    const isNew = (key: LiveLine['key'], text?: string) => texts.current.get(key) !== text
    const news = lines.filter(({ key, text }) => isNew(key, text))
    texts.current = new Map(lines.map(({ key, text }) => [key, text]))
    if (news.length === 0) return
    // A line that went away and a line with a new text have no place now.
    setMoved((old) => ([...old].some(([key, text]) => isNew(key, text)) ? new Map([...old].filter(([key, text]) => !isNew(key, text))) : old))
    const move = () => {
      const surface = topSurface()
      if (!region.current || surface === null || surface?.contains(region.current)) return false
      const now = news.filter(({ key, text }) => !isNew(key, text))
      // The id: the result of a task takes the place of its start, if the start still waits.
      for (const { key, text, level } of now) announce(text, { level, id: `${id}${key}` })
      setMoved((old) => new Map([...old, ...now.map(({ key, text }) => [key, text] as const)]))
      return true
    }
    // A surface that opens in the event of the message comes into the page after this effect. Look again at the end of this task
    // and before the next paint: until then, no screen reader has the line.
    if (!move()) queueMicrotask(() => flushSync(move) || requestAnimationFrame(() => flushSync(move)))
  })
  return {
    told: new Set(lines.filter(({ key, text }) => moved.get(key) === text).map(({ key }) => key)),
    regions: app ? null : <LiveRegions announcer={own} />,
  }
}
