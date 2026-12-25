// The stack of the banners of a page (contract: alert, the clauses alert/stack-*): two banners at most, in the sequence of
// their tones. The other banners wait. The app gives all its banners, and the stack selects the banners that show.
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { Button } from '../button/button'
import { Alert, type AlertAction, type BannerProps } from './alert'
import { alertClosedMessage, alertStack, type AlertTone, type BannerTone } from './alert.variants'

interface StackBannerContent {
  /** The id of the message. A banner with the same id is the same message (alert/stack-close). */
  id: string
  title: ReactNode
  text: ReactNode
  /** A second line of text, in the small size. */
  secondLine?: ReactNode
  /** One action or no action (alert/action). */
  action?: AlertAction
  /** true: the user can close the banner. A banner about a blocking problem is not closable (alert/blocking). */
  closable?: boolean
}

/** One banner of the stack. A neutral banner has the icon of its message (alert/icon). */
export type StackBanner = StackBannerContent & ({ tone?: AlertTone; icon?: never } | { tone: 'neutral'; icon: ReactNode })

export interface AlertStackProps {
  /** All the banners of the page, in the sequence of the app. The stack shows two at most (alert/stack-max). */
  banners: readonly StackBanner[]
  /** The name of the region for assistive technology. The default is "Messages" (alert/stack-role). */
  label?: string
  /** Called when the user closed a banner, with its id (alert/stack-close). */
  onClose?: (id: string) => void
  /** The accessible name of the close button of each banner. The default is "Close". */
  closeLabel?: string
  /** Put the action of each banner below its text. Set it on a phone (alert/phone). */
  actionBelow?: boolean
  /** The line that shows when the user closed all the closable banners. With no value, no line shows (alert/stack-again). */
  closedText?: ReactNode
  /** The action of that line. The default is "Show all messages again". */
  showAgainLabel?: ReactNode
  /** Called when the user shows the banners again. */
  onShowAgain?: () => void
  id?: string
  className?: string
}

/** The maximum of banners (alert/stack-max). */
const MAX = 2
/** The sequence of the tones (alert/stack-order). */
const ORDER: readonly BannerTone[] = ['danger', 'warning', 'info', 'neutral', 'success']
const rank = (banner: StackBanner) => ORDER.indexOf(banner.tone ?? 'info')

export function AlertStack(props: AlertStackProps) {
  const { banners, label = 'Messages', closeLabel = 'Close', showAgainLabel = 'Show all messages again', closedText, className } = props
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  // alert/stack-close: when the app removes a message, the stack forgets it. Thus the message can come back later.
  const known = new Set(banners.map((b) => b.id))
  if ([...closed].some((id) => !known.has(id))) setClosed(new Set([...closed].filter((id) => known.has(id))))

  // alert/stack-order: the sort is stable. Banners with the same tone keep the sequence of the app.
  const open = banners.filter((b) => !closed.has(b.id)).sort((a, b) => rank(a) - rank(b))
  const shown = open.slice(0, MAX)
  const again = closedText !== undefined && closed.size > 0 && !open.some((b) => b.closable)
  if (shown.length === 0 && !again) return null

  return (
    <section aria-label={label} id={props.id} tabIndex={-1} data-mono="alert" data-part="stack" className={cx(alertStack, className)}>
      {shown.map((banner) => (
        <StackItem key={banner.id}>
          <Alert
            {...bannerProps(banner, props.actionBelow, closeLabel, () => {
              setClosed((ids) => new Set(ids).add(banner.id))
              props.onClose?.(banner.id)
            })}
          />
        </StackItem>
      ))}
      {again ? (
        <div role="status" data-part="closed-message" className={alertClosedMessage}>
          <span>{closedText}</span>
          <Button
            variant="link"
            size="sm"
            onClick={() => {
              setClosed(new Set())
              props.onShowAgain?.()
            }}
          >
            {showAgainLabel}
          </Button>
        </div>
      ) : null}
    </section>
  )
}

/** The props of the Alert: the tone and its icon stay together, and only a closable banner has a close button. */
function bannerProps(banner: StackBanner, actionBelow: boolean | undefined, dismissLabel: string, onDismiss: () => void): BannerProps {
  const { title, text, secondLine, action } = banner
  const close = banner.closable ? { onDismiss, dismissLabel } : { onDismiss: undefined, dismissLabel: undefined }
  const shared = { variant: 'banner' as const, title, text, secondLine, action, actionBelow, ...close }
  return banner.tone === 'neutral' ? { ...shared, tone: banner.tone, icon: banner.icon } : { ...shared, tone: banner.tone }
}

/** One place of the stack: it moves the focus when its banner goes away (alert/stack-focus). */
function StackItem({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    // The cleanup runs before React removes the element. Thus the button of the banner still has the focus.
    return () => {
      if (!el?.contains(document.activeElement)) return
      const stack = el.closest<HTMLElement>('[data-part="stack"]')
      const items = [...(stack?.querySelectorAll<HTMLElement>(':scope > [data-part="stack-item"]') ?? [])]
      const index = items.indexOf(el)
      const target = [items[index + 1], items[index - 1]].map((item) => item?.querySelector<HTMLElement>('button')).find(Boolean)
      ;(target ?? stack)?.focus()
    }
  }, [])
  return (
    <div ref={ref} data-part="stack-item">
      {children}
    </div>
  )
}
