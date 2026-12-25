// The page of the Notification list: the bell with a count, a new notification, a repeated event, the full list, and the
// empty and the loading states.
import { useState } from 'react'
import { Button } from '@monorithm/react/components/button'
import { NotificationBell, NotificationList, type NotificationListGroup, type NotificationListItem } from '@monorithm/react/components/notification-list'
import { IconComment, IconDocument, IconLock, IconShare, IconWallet, IconWarning } from '@monorithm/react/icons'
import { Section } from '../section'

export const title = 'Notification list'
export const group = 'Overlays'

const start: readonly NotificationListGroup[] = [
  {
    label: 'Today',
    items: [
      { id: 'n9', title: 'The payment did not go through', text: 'The bank refused the card. Use a different card.', time: '10:24', dateTime: '2026-11-15T10:24Z', unread: true, tone: 'danger', icon: <IconWallet /> },
      { id: 'n8', title: 'A person shared a list with you', text: 'You can edit the list.', time: '09:50', dateTime: '2026-11-15T09:50Z', unread: true, icon: <IconShare />, href: '#list' },
      { id: 'n7', title: 'The storage is almost full', text: 'You use 14 GB of 15 GB.', time: '08:12', dateTime: '2026-11-15T08:12Z', unread: true, tone: 'warning', icon: <IconWarning /> },
    ],
  },
  {
    label: 'Earlier',
    items: [
      { id: 'n6', title: 'The report is ready', text: 'The file has 12 pages.', time: 'Yesterday', dateTime: '2026-11-14T16:05Z', icon: <IconDocument />, href: '#report' },
      {
        id: 'n5',
        title: 'New comment on the plan for the next quarter, on the page about the budget and the schedule of the team',
        text: 'The first table shows the old numbers. Can you change them before the meeting on Monday, and send the new version to each person in the group?',
        time: 'Yesterday',
        dateTime: '2026-11-14T11:30Z',
        icon: <IconComment />,
      },
      { id: 'n4', title: 'You signed in on a new device', time: '12 Nov', dateTime: '2026-11-12T07:45Z', icon: <IconLock /> },
    ],
  },
]

const change = (groups: readonly NotificationListGroup[], edit: (item: NotificationListItem) => NotificationListItem) => groups.map((g) => ({ ...g, items: g.items.map(edit) }))

export default function NotificationListPage() {
  const [groups, setGroups] = useState(start)
  const [number, setNumber] = useState(10)
  const add = (n: number) =>
    setGroups(([today, ...rest]) => {
      const item: NotificationListItem = {
        id: `n${n}`,
        title: `New file: photo-${n}.jpg`,
        text: 'A person added it to a folder that you share.',
        time: 'Now',
        dateTime: `2026-11-15T11:${String(n % 60).padStart(2, '0')}Z`,
        unread: true,
        icon: <IconDocument />,
      }
      return [{ label: 'Today', items: [item, ...(today?.items ?? [])] }, ...rest]
    })
  const props = {
    groups,
    onItemOpen: ({ id }: NotificationListItem) => setGroups((all) => change(all, (item) => (item.id === id ? { ...item, unread: false } : item))),
    onMarkAllRead: () => setGroups((all) => change(all, (item) => ({ ...item, unread: false }))),
  }
  return (
    <div className="text-mono-body text-mono-fg">
      <header className="mb-(--mono-space-8) flex flex-wrap items-center justify-between gap-2 border-b border-mono-line-subtle px-(--mono-space-4) py-2">
        <span className="font-mono-strong text-mono-fg-strong">Sample</span>
        <span className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              add(number)
              setNumber(number + 1)
            }}
          >
            New notification
          </Button>
          <Button variant="outline" onClick={() => add(number - 1)}>
            Same event
          </Button>
          <NotificationBell {...props} seeAll={{ href: '#notifications' }} />
        </span>
      </header>
      <Section title="On a page, 420 px high" column>
        <NotificationList {...props} headingLevel={3} className="h-105 rounded-mono-lg border border-mono-line-subtle" />
      </Section>
      <Section title="The counts">
        {[0, 1, 9, 12].map((count) => (
          <NotificationBell key={count} {...props} unreadCount={count} />
        ))}
      </Section>
      <Section title="No notification, and the first list loads" column>
        <NotificationList groups={[]} onItemOpen={() => undefined} onMarkAllRead={() => undefined} headingLevel={3} messages={{ title: 'Notifications of the team' }} />
        <NotificationList groups={undefined} onItemOpen={() => undefined} onMarkAllRead={() => undefined} headingLevel={3} messages={{ title: 'Notifications of the project' }} />
      </Section>
    </div>
  )
}
