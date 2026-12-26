// The Alert and the banner of the language (contract: ir/contracts/alert.json). The Button gives the action and the Icon
// button gives the close button: they bring their behavior, their accessibility, and their moment press. The tokens and
// the geometry of the contract give the look (alert.variants.ts, components.css).
import { type HTMLAttributes, type MouseEvent, type ReactNode, type Ref, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '../button/button'
import { IconButton } from '../icon-button/icon-button'
import { IconClose } from '@monorithm/react/icons'
import { toneIcons } from './alert.icons'
import {
  type AlertBannerTone,
  type AlertLayout,
  type AlertMotion,
  type AlertTone,
  type AlertVariant,
  alertAction,
  alertBody,
  alertClip,
  alertClose,
  alertEnd,
  alertContainer,
  alertContents,
  alertFills,
  alertIconBox,
  alertIconColors,
  alertIconLine,
  alertMessage,
  alertMotions,
  alertRoot,
  alertSecondLine,
  alertShapes,
  alertTexts,
  alertTitle,
} from './alert.variants'
import { cx } from '@monorithm/react/lib/cx'
import { focusBox, useFocusAfter } from '@monorithm/react/hooks/use-focus-after'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import type { Moment } from '@monorithm/react/lib/moments'

/** The one action of an alert: a small button that solves the problem (alert/action, alert/action-solves). */
export interface AlertAction {
  /** The label: the step for the user, as a verb. "Try again", "Update stock" (alert/action). */
  label: ReactNode
  /** Called at the press. The moment press comes first (alert/button-moment). */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  disabled?: boolean
  /** The cause of the disabled state, for assistive technology. Also tell it in the text of the alert (alert/disabled). */
  disabledReason?: string
}

/** The description goes to the message, the element with the role. The other attributes go to the root. */
interface CommonProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'children' | 'role'> {
  /** The result of the message: "Payment failed", "Message not sent". Never only the word Error (alert/title). */
  title: ReactNode
  /** The details of the message and the step for the user. */
  text: ReactNode
  /** One action or no action (alert/action). */
  action?: AlertAction
  /**
   * One place of the action for all widths of the window. true: below the text. false: next to the text, while it has the space
   * (alert/action-space). With no value, the action of a banner is below the text in a window less than 768 px wide, and next
   * to it from 768 px (alert/phone). The action of an inline alert is next to the text.
   */
  actionBelow?: boolean
  ref?: Ref<HTMLDivElement>
}

/** An inline alert: in a section or in a form. It has no close button, and it stays until its section changes (alert/time). */
export interface AlertInlineProps extends CommonProps {
  variant?: 'inline'
  /** The type of the message. The default is info. Use danger only when the user must do an action (alert/danger-use). */
  tone?: AlertTone
  icon?: never
  secondLine?: never
  blocking?: never
  onDismiss?: never
  dismissLabel?: never
}

/** The tone of a banner. A neutral banner has the icon of its message, for example offline (alert/icon). */
type BannerToneProps = { tone?: AlertTone; icon?: never } | { tone: 'neutral'; icon: ReactNode }

/**
 * The close button of a banner. A banner about a blocking problem has no close button (alert/blocking). The close button
 * needs its accessible name (alert/close-name).
 */
type BannerCloseProps =
  | { blocking?: false; onDismiss?: undefined; dismissLabel?: undefined }
  | {
      blocking?: false
      /**
       * Called when the banner closes: after the press on the close button and the exit motion (alert/close). The focus
       * then goes to the nearest control of the page. For a different element, move the focus here (alert/focus-stays).
       *
       * The banner stays closed for its message. When the app gives a different title or text, the banner shows again. If they
       * are not strings, give each message its own `key`.
       */
      onDismiss: () => void
      /** The accessible name of the close button: the action, for example "Close" (alert/close-name). */
      dismissLabel: string
    }
  | { blocking: true; onDismiss?: never; dismissLabel?: never }

/** A banner: below the header of a page or the app bar of a screen. It is about the page or the account (alert/use). */
export type AlertBannerProps = CommonProps &
  BannerToneProps &
  BannerCloseProps & {
    variant: 'banner'
    /** A second line of text, in the small size. */
    secondLine?: ReactNode
  }

export type AlertProps = AlertInlineProps | AlertBannerProps

/** alert/moment: the moment of each tone. An info alert and a neutral banner emit no moment. */
const toneMoments: Partial<Record<AlertBannerTone, Moment>> = { success: 'success', warning: 'warning', danger: 'error' }

/** alert/motion: a banner and an inline warning alert expand, an inline danger alert fades, the others show. */
const motionOf = (variant: AlertVariant, tone: AlertBannerTone): AlertMotion =>
  variant === 'banner' || tone === 'warning' ? 'expand' : tone === 'danger' ? 'fade' : 'none'

/** The words of a message. An element is a different one at each render, thus it does not tell if the message is new. */
const wordsOf = ({ title, text }: AlertProps) => [title, text].map((node) => (typeof node === 'string' ? node : '')).join('\n')

export function Alert(props: AlertProps) {
  const words = wordsOf(props)
  // alert/time: the message that the user closed. One alert can show the messages of a queue, one after the other.
  const [closed, setClosed] = useState<{ words: string | null; count: number }>({ words: null, count: 0 })
  if (closed.words !== null && closed.words !== words) setClosed({ ...closed, words: null })
  if (closed.words === words) return null
  // The box is a component of its own: its hooks see that it goes away (alert/focus-stays).
  return <AlertBox key={closed.count} {...props} onClosed={() => setClosed({ words, count: closed.count + 1 })} />
}

function AlertBox({
  variant = 'inline',
  tone = 'info',
  title,
  text,
  secondLine,
  icon,
  action,
  actionBelow,
  blocking,
  onDismiss,
  dismissLabel,
  onClosed,
  className,
  ref,
  'aria-describedby': description,
  ...native
}: AlertProps & { onClosed: () => void }) {
  const banner = variant === 'banner'
  // alert/blocking and alert/time: only a banner that the user can close has a close button.
  const dismissible = banner && !blocking && onDismiss !== undefined
  const emit = useMoment('alert')
  const root = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLDivElement, [])
  // alert/focus-stays: the user closed the banner, or the app removed the alert, or only its action, after a press on the action.
  useFocusAfter(root)
  useKeptFocus(root, () => {
    if (root.current) focusBox(root.current)
    return null
  })
  const entered = useRef(false)
  const [close, setClose] = useState<(() => void) | null>(null)

  // alert/moment: the moment of the tone at the first frame of the entrance. A layout effect runs before the browser
  // paints that frame. The ref stops a second moment: a new render, or a new tone, is not a new entrance.
  useLayoutEffect(() => {
    if (entered.current) return
    entered.current = true
    const moment = toneMoments[tone]
    if (moment) emit(moment)
  }, [emit, tone])

  // alert/motion: two frames after the entrance starts, the first style of the entrance has no effect.
  useEffect(() => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => root.current?.setAttribute('data-entered', ''))
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  // alert/close and alert/motion: the banner goes back, then it closes. The exit motion is a transition of the root
  // (data-ending-style). With no running transition (for example in jsdom), the banner closes immediately. The functions are
  // those of the press: a new message that comes during the exit is not the message that the user closed.
  const dismiss = () => {
    onClosed()
    onDismiss?.()
  }
  useEffect(() => {
    if (!close) return
    let active = true
    const end = () => {
      if (active) close()
    }
    const running = root.current?.getAnimations?.() ?? []
    if (running.length === 0) end()
    else void Promise.allSettled(running.map((a) => a.finished)).then(end)
    return () => {
      active = false
    }
  }, [close])

  const Icon = tone === 'neutral' ? null : toneIcons[tone]
  // alert/phone: with no value, the width of the window gives the layout of a banner.
  const layout: AlertLayout = banner && actionBelow === undefined ? 'auto' : actionBelow ? 'below' : 'beside'

  return (
    <div
      {...native}
      ref={root}
      data-mono="alert"
      data-variant={variant}
      data-tone={tone}
      data-ending-style={close ? '' : undefined}
      className={cx(alertRoot, alertMotions[motionOf(variant, tone)], className)}
    >
      <div className={alertClip}>
        <div data-part="container" className={cx(alertContainer, alertShapes[variant], alertFills[tone], dismissible && alertEnd)}>
          <span aria-hidden="true" data-part="icon" className={cx(alertIconLine, alertIconColors[tone])}>
            <span className={alertIconBox}>{Icon ? <Icon /> : icon}</span>
          </span>
          <div data-part="content" className={alertContents[layout]}>
            {/* alert/role and alert/announce: the region has the title and the text, not the buttons. A danger alert is an
                alert (assertive: it stops the current speech). The others are a status (polite: they wait). The two roles are
                atomic, so the screen reader speaks the title and the text one time, together. */}
            <div role={tone === 'danger' ? 'alert' : 'status'} aria-describedby={description} data-part="message" className={alertMessage}>
              <div data-part="body" className={alertBody}>
                <div data-part="title" className={alertTitle}>
                  {title}
                </div>
                <div data-part="text" className={alertTexts[variant]}>
                  {text}
                </div>
                {banner && secondLine ? (
                  <div data-part="second-line" className={alertSecondLine}>
                    {secondLine}
                  </div>
                ) : null}
              </div>
            </div>
            {/* alert/action: one small button, with a fill in a banner. alert/press: it scales to 0.97 at pointer down (the
                Button). alert/phone: the layout gives its place. */}
            {action ? (
              <div data-part="action" className={alertAction}>
                <Button size="sm" variant={banner ? 'secondary' : 'outline'} disabled={action.disabled} disabledReason={action.disabledReason} onClick={action.onClick}>
                  {action.label}
                </Button>
              </div>
            ) : null}
          </div>
          {/* alert/close: a small ghost icon button at the end side. alert/press: it scales to 0.96 at pointer down. */}
          {dismissible ? (
            <div data-part="close" className={alertClose}>
              <IconButton size="sm" variant="ghost" label={dismissLabel ?? ''} icon={<IconClose />} onClick={() => setClose(() => dismiss)} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
