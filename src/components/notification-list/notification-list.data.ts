// The groups of the Notification list: one notification for each id, the number of the unread ones, and the filter.
import { useMemo } from 'react'
import { withMessages } from '@monorithm/react/lib/with-messages'
import {
  type NotificationListContentProps,
  type NotificationListFilter,
  type NotificationListGroup,
  type NotificationListMessages,
  notificationListMessages,
} from './notification-list.types'

/** notification-list/one-event: two events with the same id show as one notification. The first one stays. */
function uniqueGroups(groups: readonly NotificationListGroup[]): NotificationListGroup[] {
  const ids = new Set<string>()
  return groups.map(({ label, items }) => ({
    label,
    items: items.filter(({ id }) => {
      const first = !ids.has(id)
      ids.add(id)
      return first
    }),
  }))
}

export interface NotificationListData {
  /** undefined while the app gets the first list. */
  groups: readonly NotificationListGroup[] | undefined
  unread: number
  messages: NotificationListMessages
}

export function useNotificationData({ groups, unreadCount, messages }: Pick<NotificationListContentProps, 'groups' | 'unreadCount' | 'messages'>): NotificationListData {
  const unique = useMemo(() => groups && uniqueGroups(groups), [groups])
  const unread = unreadCount ?? (unique ?? []).reduce((sum, group) => sum + group.items.filter((item) => item.unread).length, 0)
  return { groups: unique, unread, messages: withMessages(notificationListMessages, messages) }
}

/**
 * The groups that show. A group with no notification does not show (notification-list/groups). A notification that the
 * user opened stays in the filter Unread until the filter changes (notification-list/filter).
 */
export function shownGroups(groups: readonly NotificationListGroup[], filter: NotificationListFilter, opened: ReadonlySet<string>): NotificationListGroup[] {
  return groups
    .map(({ label, items }) => ({ label, items: filter === 'all' ? items : items.filter((item) => item.unread || opened.has(item.id)) }))
    .filter((group) => group.items.length > 0)
}
