// The bell with its count (contract: notification-list). It opens the list in the popover of the language, or in a full
// screen in a small window (notification-list.screen.tsx).
import { type Ref, useCallback, useRef, useState } from 'react'
import { IconBell, IconClose } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { giveRef } from '@monorithm/react/lib/give-ref'
import { countText } from '../badge/badge.count'
import { badgeCount, badgeCountVariants } from '../badge/badge.variants'
import type { ButtonNativeProps } from '../button/button'
import { IconButton } from '../icon-button/icon-button'
import { Popover } from '../popover/popover'
import { NotificationAnnouncer } from './notification-list.announcer'
import { COUNT_MAX, NotificationContent } from './notification-list.content'
import { useNotificationData } from './notification-list.data'
import { NotificationScreen, NotificationScreenTitle, useFullScreen } from './notification-list.screen'
import type { NotificationListContentProps, NotificationListSeeAll } from './notification-list.types'
import { bellCount, bellNumber, popoverRoot, title } from './notification-list.variants'

/**
 * The other attributes and handlers go to the button, for example the id, aria-describedby, and data-testid. Thus the
 * bell can be the trigger of a tooltip.
 */
export interface NotificationBellProps extends NotificationListContentProps, ButtonNativeProps {
  /** The action that opens the full page of the notifications (notification-list/see-all). */
  seeAll?: NotificationListSeeAll
  open?: boolean
  defaultOpen?: boolean
  /** Called when the list opens or closes. */
  onOpenChange?: (open: boolean) => void
  /** The class of the button, which is the root. */
  className?: string
  /** The button. */
  ref?: Ref<HTMLButtonElement>
}

export function NotificationBell({
  groups,
  onItemOpen,
  onMarkAllRead,
  unreadCount,
  onFilterChange,
  locale,
  messages,
  seeAll,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  className,
  ref,
  ...native
}: NotificationBellProps) {
  const data = useNotificationData({ groups, unreadCount, messages })
  const text = data.messages
  const [state, setState] = useState(defaultOpen)
  const open = openProp ?? state
  const controlled = openProp !== undefined
  const setOpen = useCallback(
    (next: boolean) => {
      if (!controlled) setState(next)
      onOpenChange?.(next)
    },
    [controlled, onOpenChange],
  )
  const screen = useFullScreen(open)
  const surface = useRef<HTMLElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const giveButton = useCallback(
    (element: HTMLButtonElement) => {
      button.current = element
      const takeBack = giveRef(ref, element)
      return () => {
        button.current = null
        takeBack()
      }
    },
    [ref],
  )

  const content = { data, seeAll, level: 3, onLeave: () => setOpen(false), onItemOpen, onMarkAllRead, onFilterChange, locale } as const
  return (
    <>
      {/* Before the button: thus the button is the last element for a layout that gives a space to each other element. */}
      <NotificationAnnouncer groups={data.groups} text={text.arrived} silent={open && screen} />
      {/* The button is always the trigger of the popover. Thus it keeps the focus when the container changes. */}
      <Popover
        trigger={
          <IconButton
            data-part="bell"
            {...native}
            {...(screen ? { 'aria-expanded': open } : {})}
            ref={giveButton}
            className={className}
            label={text.bell(text.title, data.unread)}
            icon={
              <>
                <IconBell />
                {data.unread > 0 ? <BellCount text={countText(data.unread, COUNT_MAX, locale)} /> : null}
              </>
            }
          />
        }
        title={text.title}
        titleHidden
        size="lg"
        flush
        align="end"
        container="popover"
        open={open && !screen}
        onOpenChange={setOpen}
        // notification-list/focus: the surface, not Mark all as read.
        initialFocus={surface}
      >
        <div
          ref={(element) => {
            surface.current = element?.closest<HTMLElement>('[role="dialog"]') ?? null
          }}
          data-mono="notification-list"
          data-part="popover"
          className={popoverRoot}
        >
          <NotificationContent
            {...content}
            phone={false}
            title={
              // The hidden title of the popover is the heading. Assistive technology reads the title one time.
              <span aria-hidden="true" data-part="title" className={title}>
                {text.title}
              </span>
            }
          />
        </div>
      </Popover>
      <NotificationScreen bell={() => button.current} open={open && screen} onOpenChange={setOpen}>
        <NotificationContent
          {...content}
          phone
          title={<NotificationScreenTitle>{text.title}</NotificationScreenTitle>}
          close={<IconButton label={text.close} icon={<IconClose />} onClick={() => setOpen(false)} />}
        />
        {/* A screen reader can ignore a live region that is out of a modal dialog. While the dialog is open, only this one speaks. */}
        <NotificationAnnouncer groups={data.groups} text={text.arrived} />
      </NotificationScreen>
    </>
  )
}

/**
 * The count, with the look of the Badge count. CSS draws the number, thus it is not a text of the button: the name of the
 * button has the full number, for example 12, and a text "9+" that is not in the name is an error (WCAG 2.5.3).
 */
function BellCount({ text }: { text: string }) {
  return (
    <span data-mono="notification-list" className="contents">
      <span data-mono="badge" data-variant="count" className={cx(badgeCount, badgeCountVariants.accent, bellCount)}>
        {/* badge/direction: the number and its plus sign go from left to right in each layout. */}
        <span dir="ltr" data-count={text} className={bellNumber} />
      </span>
    </span>
  )
}
