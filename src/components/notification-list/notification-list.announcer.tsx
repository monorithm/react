// The live region of the Notification list: it tells about a notification that arrives while the page is open.
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import type { NotificationListGroup, NotificationListItem } from './notification-list.types'

/**
 * The ids that a live region of this page told. A page can have the bell and the full list: each of them sees the same
 * arrival, and only the first one tells it (notification-list/one-event).
 */
const told = new Set<string>()

/** A region that the page hides does not speak, for example a bell for a different width. It leaves the arrival to the others. */
const speaks = (region: Element | null) => region?.checkVisibility?.() ?? true

/** What the live region knows: the ids, and the time of the newest notification. */
interface Known {
  ids: ReadonlySet<string>
  newest: number
}

const timeOf = (item: NotificationListItem) => Date.parse(item.dateTime)

/** The unread notifications of a list that are new, and what is known after it. */
export function findArrivals(items: readonly NotificationListItem[], known: Known | undefined): { arrivals: NotificationListItem[]; known: Known } {
  const next: Known = {
    ids: new Set([...(known?.ids ?? []), ...items.map((item) => item.id)]),
    newest: items.reduce((newest, item) => (timeOf(item) > newest ? timeOf(item) : newest), known?.newest ?? Number.NEGATIVE_INFINITY),
  }
  // notification-list/arrival: the first list of the page tells nothing.
  if (!known) return { arrivals: [], known: next }
  const last = items.findLastIndex((item) => known.ids.has(item.id))
  // notification-list/arrival-older: the app got more of the list. It adds these notifications at the end, and they are
  // older than the newest one.
  const isOlder = (item: NotificationListItem, index: number) => index > last && timeOf(item) < known.newest
  return { arrivals: items.filter((item, index) => item.unread && !known.ids.has(item.id) && !isOlder(item, index)), known: next }
}

export interface NotificationAnnouncerProps {
  groups: readonly NotificationListGroup[] | undefined
  text: (items: readonly NotificationListItem[]) => string
  /** A different live region speaks, for example the one in the open dialog. */
  silent?: boolean
}

export function NotificationAnnouncer({ groups, text, silent = false }: NotificationAnnouncerProps) {
  const emit = useMoment('notification-list')
  const region = useRef<HTMLSpanElement>(null)
  const known = useRef<Known>(undefined)
  const [message, setMessage] = useState({ number: 0, text: '' })

  const onList = useEffectEvent((list: readonly NotificationListGroup[]) => {
    const found = findArrivals(list.flatMap((group) => group.items), known.current)
    known.current = found.known
    const arrivals = found.arrivals.filter((item) => !told.has(item.id))
    if (arrivals.length === 0 || silent || !speaks(region.current)) return
    for (const item of arrivals) told.add(item.id)
    // notification-list/moment-notify: one time for the notifications that arrive together.
    emit('notify')
    setMessage(({ number }) => ({ number: number + 1, text: text(arrivals) }))
  })
  useEffect(() => {
    if (groups) onList(groups)
  }, [groups])

  return (
    // The attribute aria-live keeps the region in the accessibility tree while a modal dialog is open. The key makes a new
    // element: a second notification with the same title also speaks.
    <span ref={region} role="status" aria-live="polite" data-part="announcer" className="sr-only">
      <span key={message.number}>{message.text}</span>
    </span>
  )
}
