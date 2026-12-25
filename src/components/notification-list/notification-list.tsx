// The Notification list of the language (contract: notification-list), on a page. The bell opens the same list
// (notification-list.bell.tsx). The tokens and the geometry of the contract give the look (notification-list.variants.ts,
// components.css).
import { type HTMLAttributes, type Ref, useId } from 'react'
import { media, useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { cx } from '@monorithm/react/lib/cx'
import { NotificationAnnouncer } from './notification-list.announcer'
import { type HeadingLevel, NotificationContent } from './notification-list.content'
import { useNotificationData } from './notification-list.data'
import type { NotificationListContentProps } from './notification-list.types'
import { listRoot, title } from './notification-list.variants'

/** The other attributes, for example aria-describedby and data-testid, go to the section. */
export interface NotificationListProps extends NotificationListContentProps, Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The level of the title in the page. The names of the groups have the next level. The default is 2. */
  headingLevel?: 1 | 2 | 3 | 4 | 5
  className?: string
  ref?: Ref<HTMLElement>
}

/**
 * The full page of the notifications. It grows with its content. In a container with a height, the notifications scroll
 * below the header. A page can also have the bell: the live region tells a new notification one time.
 */
export function NotificationList({
  groups,
  onItemOpen,
  onMarkAllRead,
  unreadCount,
  onFilterChange,
  locale,
  messages,
  headingLevel = 2,
  className,
  ref,
  ...native
}: NotificationListProps) {
  const titleId = useId()
  const phone = useMediaQuery(media.belowTablet)
  const data = useNotificationData({ groups, unreadCount, messages })
  const Title = `h${headingLevel}` as const
  return (
    <section {...native} ref={ref} data-mono="notification-list" data-part="page" aria-labelledby={titleId} className={cx(listRoot, className)}>
      <NotificationContent
        data={data}
        title={
          <Title id={titleId} data-part="title" className={title}>
            {data.messages.title}
          </Title>
        }
        level={(headingLevel + 1) as HeadingLevel}
        phone={phone}
        onItemOpen={onItemOpen}
        onMarkAllRead={onMarkAllRead}
        onFilterChange={onFilterChange}
        locale={locale}
      />
      <NotificationAnnouncer groups={data.groups} text={data.messages.arrived} />
    </section>
  )
}
