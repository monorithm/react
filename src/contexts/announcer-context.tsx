// The announcer: one place that sends each status message of the app to the screen reader, in the correct sequence and with no
// repeats. Without one queue, two messages at the same time can stop each other, and the user hears only the last one.
import { createContext, type ReactNode, useContext, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { type Announce, type Announcement, type Announcer, type AnnouncerState, createAnnouncer } from '../lib/announcer'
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
 * dialog or a sheet is open. A provider inside a different provider does nothing: the app has one queue.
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
