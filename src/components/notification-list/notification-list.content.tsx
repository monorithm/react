// The content of the Notification list: the header, the filter, the notifications, and See all. The page, the popover, and
// the full screen are its containers. The Button, the Segmented control, the Empty state, and the Skeleton of the
// language give their look, their accessibility, and their moments.
import { type CSSProperties, type MouseEvent, type ReactNode, type RefObject, useId, useLayoutEffect, useRef, useState } from 'react'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { IconBell, IconSuccess } from '@monorithm/react/icons'
import { opensElsewhere } from '@monorithm/react/lib/opens-elsewhere'
import { countText } from '../badge/badge.count'
import { Button } from '../button/button'
import { EmptyState } from '../empty-state/empty-state'
import { Skeleton, SkeletonShape } from '../progress/progress.skeleton'
import { SegmentedControl } from '../segmented-control/segmented-control'
import { type NotificationListData, shownGroups } from './notification-list.data'
import { NotificationArea } from './notification-list.motion'
import { NotificationRow, NotificationTarget } from './notification-list.row'
import type { NotificationListContentProps, NotificationListFilter, NotificationListItem, NotificationListSeeAll } from './notification-list.types'
import * as look from './notification-list.variants'

/** The largest number that the bell and the filter show (notification-list/count). */
export const COUNT_MAX = 9

/** In the dark theme, the hover fill of a ghost button is the fill of the popover. This fill shows on each surface. */
const VISIBLE_HOVER = { '--btn-fill-hover': 'var(--mono-color-role-selected)' } as CSSProperties

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6

interface ContentProps extends Pick<NotificationListContentProps, 'onItemOpen' | 'onMarkAllRead' | 'onFilterChange' | 'locale'> {
  data: NotificationListData
  /** The visible title. The container gives its element. */
  title: ReactNode
  /** The level of the names of the groups. */
  level: HeadingLevel
  /** On a phone, the filter has the full width. */
  phone: boolean
  seeAll?: NotificationListSeeAll
  /** The close button of the full screen. */
  close?: ReactNode
  /** Called after the user opens a notification or See all in this window. The bell closes its list. */
  onLeave?: () => void
}

const NONE: ReadonlySet<string> = new Set()

/**
 * notification-list/direction: in a text of a right-to-left script, the number and its plus sign go from left to right, as in
 * the bell. The label of a segment is a text, thus the two signs of Unicode do it.
 */
const withCount = (label: string, count: string) =>
  count && /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/.test(label) ? label.replace(count, `\u2066${count}\u2069`) : label

/**
 * notification-list/focus-stays: the notification with the focus can go away. The focus then goes to the same
 * notification in its new group, to the next one, to the previous one, or to the filter.
 */
function useFocusInList(area: RefObject<HTMLElement | null>) {
  const rows = useRef<HTMLElement[]>([])
  const find = (selector: string) => [...(area.current?.querySelectorAll<HTMLElement>(selector) ?? [])]
  useKeptFocus(area, (lost) => {
    const place = rows.current.indexOf(lost)
    const near = place < 0 ? [] : [...rows.current.slice(place + 1), ...rows.current.slice(0, place).reverse()]
    return (
      find('[data-part="item"]').find((row) => row.dataset.id === lost.dataset.id) ??
      near.find((row) => row.isConnected) ??
      find('[role="radio"][aria-checked="true"]')[0]
    )
  })
  // After each render, after the hook above: it uses the rows of the render before.
  useLayoutEffect(() => {
    rows.current = find('[data-part="item"]')
  })
}

export function NotificationContent({ data, title, level, phone, seeAll, close, onLeave, onItemOpen, onMarkAllRead, onFilterChange, locale }: ContentProps) {
  const { groups, unread, messages } = data
  const [filter, setFilter] = useState<NotificationListFilter>('all')
  // notification-list/filter: the notifications that the user opened stay in the filter Unread.
  const [opened, setOpened] = useState(NONE)
  const area = useRef<HTMLDivElement>(null)
  const id = useId()
  const Label = `h${level}` as const
  useFocusInList(area)

  const open = (item: NotificationListItem, event: MouseEvent<HTMLElement>) => {
    setOpened((before) => new Set([...before, item.id]))
    onItemOpen(item, event)
    if (!opensElsewhere(event)) onLeave?.()
  }
  const changeFilter = (next: string) => {
    setFilter(next as NotificationListFilter)
    setOpened(NONE)
    onFilterChange?.(next as NotificationListFilter)
  }
  const markAll = () => {
    setOpened(NONE)
    onMarkAllRead?.()
  }

  const shown = groups && shownGroups(groups, filter, opened)
  const count = unread > 0 ? countText(unread, COUNT_MAX, locale) : ''
  return (
    <div ref={area} data-part="content" className={look.content}>
      <div data-part="header" className={look.header}>
        {title}
        {onMarkAllRead || close ? (
          <span className={look.actions}>
            {onMarkAllRead ? (
              <Button
                variant="ghost"
                size="sm"
                disabled={unread === 0}
                disabledReason={groups ? messages.readTitle : messages.loading}
                onClick={markAll}
                style={VISIBLE_HOVER}
              >
                {messages.markAllRead}
              </Button>
            ) : null}
            {close}
          </span>
        ) : null}
      </div>
      <div data-part="filter" className={look.filterRow}>
        <SegmentedControl
          label={messages.filter}
          segments={[
            { value: 'all', label: messages.all },
            { value: 'unread', label: withCount(messages.unreadFilter(count), count) },
          ]}
          value={filter}
          onValueChange={changeFilter}
          block={phone}
        />
      </div>
      {/* The key: a new filter starts at the top of its list. The first list and the empty state show with no motion. */}
      <NotificationArea key={shown?.length ? filter : `${filter}-none`} ids={(shown ?? []).flatMap(({ items }) => items.map(({ id }) => id))} className={look.scroll}>
        {!shown ? (
          <Skeleton label={messages.loading} loading shapes={<Shapes />} />
        ) : shown.length === 0 ? (
          filter === 'unread' && unread > 0 ? (
            // The app has only a part of the list, and the unread notifications are in the other part.
            <EmptyState icon={<IconBell />} title={messages.partTitle} text={messages.partText} headingLevel={level} />
          ) : filter === 'unread' ? (
            <EmptyState icon={<IconSuccess />} title={messages.readTitle} text={messages.readText} headingLevel={level} />
          ) : (
            <EmptyState icon={<IconBell />} title={messages.noneTitle} text={messages.noneText} headingLevel={level} />
          )
        ) : (
          shown.map((group, index) => (
            <div key={group.label} data-part="group" className={look.room}>
              <Label id={`${id}-${index}`} data-part="group-label" className={look.groupLabel}>
                {group.label}
              </Label>
              {/* The role: a list with no markers loses its role in one browser. */}
              <ul role="list" aria-labelledby={`${id}-${index}`} className={look.items}>
                {group.items.map((item) => (
                  <li key={item.id} className={look.room}>
                    <NotificationRow item={item} unread={messages.unread} onOpen={open} />
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </NotificationArea>
      {seeAll ? (
        <div data-part="footer" className={look.footer}>
          <NotificationTarget
            part="see-all"
            href={seeAll.href}
            render={seeAll.render}
            onClick={(event) => {
              seeAll.onClick?.(event)
              if (!opensElsewhere(event)) onLeave?.()
            }}
            className={look.seeAll}
          >
            {messages.seeAll}
          </NotificationTarget>
        </div>
      ) : null}
    </div>
  )
}

/** The shapes of three notifications (notification-list/loading). */
function Shapes() {
  return ['one', 'two', 'three'].map((shape) => (
    <div key={shape} className={look.rowLayout}>
      <SkeletonShape kind="media" radius="full" className="size-(--mono-notification-list-icon-size)" />
      <div className={look.texts}>
        <SkeletonShape className="w-2/5 text-mono-body" />
        <SkeletonShape className="w-4/5 text-mono-small" />
      </div>
    </div>
  ))
}
