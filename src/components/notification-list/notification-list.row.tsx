// One notification: a link or a button (notification-list/role). Base UI (useRender) gives the render prop for the link
// of the router.
import { useRender } from '@base-ui/react/use-render'
import type { MouseEvent, ReactElement, ReactNode } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconBell } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import type { NotificationListItem } from './notification-list.types'
import * as look from './notification-list.variants'

interface TargetProps {
  href?: string
  render?: ReactElement
  onClick?: (event: MouseEvent<HTMLElement>) => void
  part: string
  /** The id of the notification. The list finds it again when its element changes. */
  id?: string
  className: string
  children: ReactNode
  /** A press with the middle button opens a link in a new tab, and it also calls onClick (notification-list/open-item). */
  middle?: boolean
}

/** A link with a URL or with the link of the router, else a button. */
export function NotificationTarget({ href, render, onClick, part, id, className, children, middle }: TargetProps) {
  const emit = useMoment('notification-list')
  const isLink = href !== undefined || render !== undefined
  // notification-list/moment: the click comes at the release, or at Enter or Space.
  const press = (event: MouseEvent<HTMLElement>) => {
    emit('press')
    onClick?.(event)
  }
  return useRender({
    defaultTagName: isLink ? 'a' : 'button',
    render,
    props: {
      // notification-list/keyboard: with its default setting, Safari goes past a native button with no tabindex.
      ...(isLink ? {} : { type: 'button', tabIndex: 0 }),
      ...(href === undefined ? {} : { href }),
      'data-part': part,
      'data-id': id,
      className,
      onClick: press,
      // The browser sends no click for the middle button.
      ...(isLink && middle ? { onAuxClick: (event: MouseEvent<HTMLElement>) => (event.button === 1 ? press(event) : undefined) } : {}),
      children,
    },
  })
}

/** A text that ends with a mark that makes a pause: a point, a comma, a question mark. A quotation mark can come after it. */
const PAUSE = /[.,;:!?\u2026\u060c\u061b\u061f\u06d4\u0964\u3001\u3002\uff01\uff0c\uff1f][\p{Pe}\p{Pf}\p{Pi}"']*$/u

/**
 * notification-list/item-name: a hidden comma after a text that has no pause at its end. Thus a screen reader makes a pause
 * between the texts. A browser can put a space before it, and some screen readers read a point after a space as a word.
 */
const Pause = ({ after }: { after: string }) => (PAUSE.test(after.trimEnd()) ? null : <span className="sr-only">, </span>)

interface RowProps {
  item: NotificationListItem
  /** The text that tells that the notification is unread. */
  unread: string
  onOpen: (item: NotificationListItem, event: MouseEvent<HTMLElement>) => void
}

export function NotificationRow({ item, unread, onOpen }: RowProps) {
  const tone = item.tone ?? 'neutral'
  return (
    <NotificationTarget
      part="item"
      id={item.id}
      href={item.href}
      render={item.render}
      onClick={(event) => onOpen(item, event)}
      middle
      className={look.row}
    >
      <span aria-hidden="true" data-part="icon" data-tone={tone} className={cx(look.icon, look.iconTones[tone])}>
        {item.icon ?? <IconBell />}
      </span>
      {/* notification-list/direction: bdi keeps the direction of the script. The texts can come from a user. */}
      <span data-part="texts" className={look.texts}>
        <span data-part="item-title" className={cx(look.itemTitle, item.unread ? look.itemTitleUnread : look.itemTitleRead)}>
          {item.unread ? <span className="sr-only">{`${unread}, `}</span> : null}
          <bdi>{item.title}</bdi>
          <Pause after={item.title} />
        </span>
        {item.text ? (
          <span data-part="text" className={look.itemText}>
            <bdi>{item.text}</bdi>
            <Pause after={item.text} />
          </span>
        ) : null}
        <time data-part="time" dateTime={item.dateTime} className={look.itemTime}>
          <bdi>{item.time}</bdi>
        </time>
      </span>
      <span aria-hidden="true" data-part="dot" className={cx(look.dot, !item.unread && 'invisible')} />
    </NotificationTarget>
  )
}
