// The full screen of the notifications in a small window (notification-list/phone). Base UI gives the behavior and the
// accessibility: the modal dialog, the focus, Escape, and the scroll lock.
import { Dialog as Base } from '@base-ui/react/dialog'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { type ReactNode, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { useBack } from '@monorithm/react/hooks/use-back'
import { useHydrating } from '@monorithm/react/hooks/use-hydrating'
import { media, useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { useOverlayAxes } from '@monorithm/react/hooks/use-overlay-axes'
import { screenRoot, title as titleClass } from './notification-list.variants'

/**
 * True for the full screen, false for the popover. The container changes only while the list is closed: a change of the
 * container makes the content again, and the filter and the focus go away (notification-list/resize).
 */
export function useFullScreen(open: boolean): boolean {
  const small = useMediaQuery(media.belowTablet)
  // The server and the hydration do not know the width. The first value of the client counts, also for an open list.
  const known = !useHydrating()
  const [held, setHeld] = useState(known ? small : undefined)
  if (known && held !== small && (held === undefined || !open)) setHeld(small)
  return held ?? small
}

interface NotificationScreenProps {
  /** The button that opened the full screen. It gives the axes, and it gets the focus back. */
  bell: () => HTMLElement | null
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}

export function NotificationScreen({ bell, open, onOpenChange, children }: NotificationScreenProps) {
  const emit = useMoment('notification-list')
  const surface = useRef<HTMLDivElement>(null)
  const axes = useOverlayAxes(open, bell)
  const wasOpen = useRef(false)
  const onChange = useEffectEvent(() => {
    // notification-list/moment: open at the first frame of the entrance, close at the first frame of the exit.
    if (open !== wasOpen.current) emit(open ? 'open' : 'close')
    wasOpen.current = open
  })
  useLayoutEffect(() => onChange(), [open])
  // notification-list/phone: Back closes the full screen.
  useBack(open, () => onOpenChange(false))
  return (
    <Base.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <DirectionProvider direction={axes.dir}>
        <Base.Portal data-theme={axes.theme} data-density={axes.density} data-motion={axes.motion} lang={axes.lang} dir={axes.dir}>
          <Base.Popup
            ref={surface}
            data-mono="notification-list"
            data-part="screen"
            aria-modal="true"
            // notification-list/focus: the surface, not Mark all as read. Then the bell. The app can open a dialog or a page
            // with the notification, and it moves the focus into it before the list goes away: this focus stays.
            initialFocus={surface}
            finalFocus={() => {
              const { activeElement, body } = document
              const isMoved = activeElement !== null && activeElement !== body && !surface.current?.contains(activeElement)
              return isMoved ? false : (bell() ?? true)
            }}
            className={screenRoot}
          >
            {children}
          </Base.Popup>
        </Base.Portal>
      </DirectionProvider>
    </Base.Root>
  )
}

/** The title of the full screen. It is the name of the dialog. */
export function NotificationScreenTitle({ children }: { children: ReactNode }) {
  return (
    <Base.Title data-part="title" className={titleClass}>
      {children}
    </Base.Title>
  )
}
