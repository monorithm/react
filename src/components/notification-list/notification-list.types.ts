// The data and the texts of the Notification list (contract: notification-list).
import type { MouseEvent, ReactElement, ReactNode } from 'react'

export type NotificationListTone = 'neutral' | 'danger' | 'warning'
export type NotificationListFilter = 'all' | 'unread'

/** One change that the user did not start, for example a new message or a shared file. */
export interface NotificationListItem {
  /** The id of the event. Two events with the same id show as one notification (notification-list/one-event). */
  id: string
  /** What happened. Tell the problem in the title, not only with the tone (notification-list/item). */
  title: string
  /** The details, in a short text. */
  text?: string
  /**
   * The time for the reader, for example "10:24" or "Yesterday" (notification-list/time). For a recent time, use the result of
   * `formatRecentTime(dateTime)` (notification-list/recent-time).
   */
  time: string
  /** The machine value of the time, for example "2026-11-15T10:24Z". With only a day, `formatRecentTime` gives no hours. */
  dateTime: string
  /** The user did not read it. The app changes it. */
  unread?: boolean
  /** The type of the notification. Assistive technology does not read it. The default is a bell. */
  icon?: ReactNode
  /** The color of the circle of the icon. The default is neutral. */
  tone?: NotificationListTone
  /**
   * The URL of the related page. With no URL and no `render`, the notification is a button. Give a link only if the user
   * has authorization for the page (notification-list/authorization).
   */
  href?: string
  /** The link of the router, for example `<NextLink href="/files/7" />`. */
  render?: ReactElement
}

/** A group, for example Today or Earlier. A group with no notification does not show (notification-list/groups). */
export interface NotificationListGroup {
  /** The name of the group. It is different for each group. */
  label: string
  items: readonly NotificationListItem[]
}

/** The action See all (notification-list/see-all). */
export interface NotificationListSeeAll {
  /** The URL of the full page. With no URL and no `render`, See all is a button. */
  href?: string
  /** The link of the router, for example `<NextLink href="/notifications" />`. */
  render?: ReactElement
  /** Called at the press. The moment press comes first (notification-list/moment). */
  onClick?: (event: MouseEvent<HTMLElement>) => void
}

/** The texts. The defaults are in English. */
export interface NotificationListMessages {
  /** The name of the list and of its dialog. */
  title: string
  /** The name of the bell, from the title and the full number (notification-list/bell-name). */
  bell: (title: string, unread: number) => string
  markAllRead: string
  /** The name of the filter. */
  filter: string
  all: string
  /** The filter with the count, for example "3" or "9+". The count is empty when there is no unread notification. */
  unreadFilter: (count: string) => string
  /** Assistive technology reads this text before the title of an unread notification (notification-list/unread). */
  unread: string
  /** There is no notification (notification-list/empty). */
  noneTitle: string
  noneText: string
  /** The user read all notifications. The title is also the cause of the disabled action Mark all as read. */
  readTitle: string
  readText: string
  /** `unreadCount` tells that there are unread notifications, but `groups` has none of them. */
  partTitle: string
  partText: string
  loading: string
  seeAll: string
  /** The name of the close button of the full screen. */
  close: string
  /** The text of the live region (notification-list/arrival, notification-list/arrival-many). */
  arrived: (items: readonly NotificationListItem[]) => string
}

export const notificationListMessages: NotificationListMessages = {
  title: 'Notifications',
  bell: (title, unread) => (unread > 0 ? `${title}, ${unread} unread` : title),
  markAllRead: 'Mark all as read',
  filter: 'Show',
  all: 'All',
  unreadFilter: (count) => (count ? `Unread ${count}` : 'Unread'),
  unread: 'Unread',
  noneTitle: 'No notifications',
  noneText: 'New notifications show here.',
  readTitle: 'You read all your notifications',
  readText: 'New notifications show here.',
  partTitle: 'The unread notifications are not in this list',
  partText: 'This list shows only a part of your notifications.',
  loading: 'Loading notifications',
  seeAll: 'See all',
  close: 'Close',
  arrived: (items) => (items.length === 1 && items[0] ? `New notification: ${items[0].title}` : `${items.length} new notifications`),
}

/** The props that the list and the bell share. */
export interface NotificationListContentProps {
  /**
   * The notifications in groups, the newest first. Give undefined while the app gets the first list: the list shows
   * that it loads, and the live region does not tell the first list as new (notification-list/loading, arrival).
   */
  groups: readonly NotificationListGroup[] | undefined
  /**
   * Called when the user opens a notification: mark it as read. The browser or the router opens the page of a link. For a
   * button, open the related page here (notification-list/open-item).
   */
  onItemOpen: (item: NotificationListItem, event: MouseEvent<HTMLElement>) => void
  /** Called at the press on Mark all as read. With no function, the action does not show. */
  onMarkAllRead?: () => void
  /** The number of all unread notifications, if `groups` has only a part of them. The default is the number in `groups`. */
  unreadCount?: number
  /** Called when the user changes the filter, for example to get more unread notifications from the server. */
  onFilterChange?: (filter: NotificationListFilter) => void
  /** The locale of the digits, for example "ar-EG". The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  messages?: Partial<NotificationListMessages>
}
