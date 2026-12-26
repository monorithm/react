// The stack of the banners of a page (contract: alert, the clauses alert/stack-*): two banners at most, in the sequence of
// their tones. The other banners wait. The app gives all its banners, and the stack selects the banners that show.
import { type HTMLAttributes, type ReactNode, type Ref, useImperativeHandle, useRef, useState } from 'react'
import { useFocusAfter } from '@monorithm/react/hooks/use-focus-after'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { cx } from '@monorithm/react/lib/cx'
import { Button } from '../button/button'
import { Alert, type AlertAction, type AlertBannerProps } from './alert'
import { type AlertBannerTone, alertClosedMessage, alertStack, type AlertTone } from './alert.variants'

interface BannerContent {
  /** The id of the message. A banner with the same id is the same message (alert/stack-close). */
  id: string
  title: ReactNode
  text: ReactNode
  /** A second line of text, in the small size. */
  secondLine?: ReactNode
  /** One action or no action (alert/action). */
  action?: AlertAction
  /** true: the user can close the banner. A banner about a blocking problem is not dismissible (alert/blocking). */
  dismissible?: boolean
}

/** One banner of the stack. A neutral banner has the icon of its message (alert/icon). */
export type AlertStackBanner = BannerContent & ({ tone?: AlertTone; icon?: never } | { tone: 'neutral'; icon: ReactNode })

/** The other attributes go to the stack. A stack with no banner is not in the document. */
export interface AlertStackProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** All the banners of the page, in the sequence of the app. The stack shows two at most (alert/stack-max). */
  banners: readonly AlertStackBanner[]
  /** The name of the region for assistive technology. The default is "Messages" (alert/stack-role). */
  label?: string
  /**
   * Called when the user closed a banner, with its id (alert/stack-close). The stack keeps the focus. When it goes away
   * with its last banner, the focus goes to the nearest control of the page (alert/stack-focus).
   */
  onDismiss?: (id: string) => void
  /** The accessible name of the close button of each banner. The default is "Close". */
  dismissLabel?: string
  /**
   * One place of the action of each banner for all widths of the window. true: below the text. false: next to the text, while it
   * has the space (alert/action-space). With no value, the action is below the text in a window less than 768 px wide, and next
   * to it from 768 px (alert/phone).
   */
  actionBelow?: boolean
  /** The line that shows when the user closed each dismissible banner. With no value, no line shows (alert/stack-again). */
  dismissedLabel?: ReactNode
  /** The action of that line. The default is "Show all messages again". */
  showAgainLabel?: ReactNode
  /** Called when the user shows the banners again. */
  onShowAgain?: () => void
  ref?: Ref<HTMLElement>
}

/** The maximum of banners (alert/stack-max). */
const MAX = 2
/** The sequence of the tones (alert/stack-order). */
const ORDER: readonly AlertBannerTone[] = ['danger', 'warning', 'info', 'neutral', 'success']
const rank = (banner: AlertStackBanner) => ORDER.indexOf(banner.tone ?? 'info')

export function AlertStack({
  banners,
  label = 'Messages',
  onDismiss,
  dismissLabel = 'Close',
  actionBelow,
  dismissedLabel,
  showAgainLabel = 'Show all messages again',
  onShowAgain,
  ...native
}: AlertStackProps) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  // alert/stack-close: when the app removes a message, the stack forgets it. Thus the message can come back later.
  const known = new Set(banners.map((b) => b.id))
  if ([...closed].some((id) => !known.has(id))) setClosed(new Set([...closed].filter((id) => known.has(id))))

  // alert/stack-order: the sort is stable. Banners with the same tone keep the sequence of the app.
  const open = banners.filter((b) => !closed.has(b.id)).sort((a, b) => rank(a) - rank(b))
  const shown = open.slice(0, MAX)
  const again = dismissedLabel !== undefined && closed.size > 0 && !open.some((b) => b.dismissible)
  if (shown.length === 0 && !again) return null

  return (
    <Stack {...native} aria-label={label}>
      {shown.map((banner) => (
        <StackItem key={banner.id}>
          <Alert
            {...bannerProps(banner, actionBelow, dismissLabel, () => {
              setClosed((ids) => new Set(ids).add(banner.id))
              onDismiss?.(banner.id)
            })}
          />
        </StackItem>
      ))}
      {again ? (
        <div role="status" data-part="closed-message" className={alertClosedMessage}>
          <span>{dismissedLabel}</span>
          <Button
            variant="link"
            size="sm"
            onClick={() => {
              setClosed(new Set())
              onShowAgain?.()
            }}
          >
            {showAgainLabel}
          </Button>
        </div>
      ) : null}
    </Stack>
  )
}

/** The region. It goes away with its last banner, thus it is a component of its own. */
function Stack({ className, ref, ...native }: HTMLAttributes<HTMLElement> & { ref?: Ref<HTMLElement> }) {
  const root = useRef<HTMLElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLElement, [])
  // alert/stack-focus: the action that shows the banners again goes away at the press. The app can remove the last message later.
  useKeptFocus(root, () => root.current)
  useFocusAfter(root)
  return <section {...native} ref={root} tabIndex={-1} data-mono="alert" data-part="stack" className={cx(alertStack, className)} />
}

/** The props of the Alert: the tone and its icon stay together, and only a dismissible banner has a close button. */
function bannerProps(banner: AlertStackBanner, actionBelow: boolean | undefined, dismissLabel: string, onDismiss: () => void): AlertBannerProps {
  const { title, text, secondLine, action } = banner
  const close = banner.dismissible ? { onDismiss, dismissLabel } : { onDismiss: undefined, dismissLabel: undefined }
  const shared = { variant: 'banner' as const, title, text, secondLine, action, actionBelow, ...close }
  return banner.tone === 'neutral' ? { ...shared, tone: banner.tone, icon: banner.icon } : { ...shared, tone: banner.tone }
}

/**
 * alert/stack-focus: after a key, the first button of the next banner, or of the previous banner. After a press with a pointer,
 * and with no button: the stack. Else the next Space, which scrolls the page, would press the action of that banner.
 */
function nearBanner(item: HTMLElement, byKey: boolean): HTMLElement | null {
  const stack = item.closest<HTMLElement>('[data-part="stack"]')
  if (!byKey) return stack
  const items = [...(stack?.querySelectorAll<HTMLElement>(':scope > [data-part="stack-item"]') ?? [])]
  const index = items.indexOf(item)
  return [items[index + 1], items[index - 1]].map((near) => near?.querySelector<HTMLElement>('button')).find(Boolean) ?? stack
}

/** One place of the stack: it moves the focus when its banner goes away (alert/stack-focus). */
function StackItem({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusAfter(ref, nearBanner)
  return (
    <div ref={ref} data-part="stack-item">
      {children}
    </div>
  )
}
