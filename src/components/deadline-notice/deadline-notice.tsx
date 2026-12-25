// The Deadline notice of the language (contract: ir/contracts/deadline-notice.json): the time limit of an action. The
// notice computes its state from the end date and from the clock of the device, and it updates itself
// (deadline-notice/update). For a server render, give now, locale, and timeZone: the server and the browser then write the
// same text.
import { type HTMLAttributes, type MouseEvent, type ReactNode, type Ref, useCallback, useEffect, useImperativeHandle, useRef, useState, useSyncExternalStore } from 'react'
import { Button } from '../button/button'
import { IconClock } from '@monorithm/react/icons'
import { useFocusAfter } from '@monorithm/react/hooks/use-focus-after'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { cx } from '@monorithm/react/lib/cx'
import { isEmpty } from '@monorithm/react/lib/is-empty'
import { FOCUS } from '@monorithm/react/lib/row'
import { type DeadlineNoticeRemaining, type DeadlineNoticeTone, englishRemaining, formatDeadline, remaining as remainingOf, toneOf, untilNextMinute, zoneOf } from './deadline-notice.time'
import { notice, noticeContent, noticeFills, noticeIcon, noticeIconColors, noticeRemaining, noticeRemainingColors, noticeTexts, noticeTitle } from './deadline-notice.variants'

/** The action that has the time limit: a small outline button (deadline-notice/action). */
export interface DeadlineNoticeAction {
  /** The action, as a verb, for example "Send evidence". */
  label: ReactNode
  /** Called at the press. The moment press of the button comes first. After the end, it is not called. */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
}

/** The other attributes, for example data-testid, go to the root. */
export interface DeadlineNoticeProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  /**
   * The end of the time: a Date, a time in milliseconds, or a text in ISO 8601 with its offset. With a value that is not a
   * date, the notice does not show, and the console tells the error.
   */
  deadline: Date | number | string
  /** The title before the end, from the end date, for example `(date) => \`Send evidence before ${date}\``. */
  title: (date: string) => ReactNode
  /** The title after the end. The default gives "The time ended on 26 Oct" (deadline-notice/danger). */
  endedTitle?: (date: string) => ReactNode
  /** The record of the time limit, for example "Order 10421". It shows after the time that remains. */
  reference?: ReactNode
  /** The text of the time that remains. The default is English, for example "2 days left" (deadline-notice/remaining). */
  remainingLabel?: (left: DeadlineNoticeRemaining) => string
  /** The action. After the end, it is disabled (deadline-notice/action). */
  action?: DeadlineNoticeAction
  /** Show the hour and the minute of the end. The default is true. */
  showTime?: boolean
  /** The locale of the date. The default is the locale of the user (deadline-notice/locale). */
  locale?: Intl.LocalesArgument
  /** The time zone of the limit, only if it is not the time zone of the user. Its name then shows (deadline-notice/time-zone). */
  timeZone?: string
  /**
   * The time of the server render. The first render in the browser uses it too, thus the two write the same text. After
   * that, the notice uses the clock of the device, and it updates itself (deadline-notice/update).
   */
  now?: Date | number
  /** Called when the state changes while the screen is open, for example at the end of the time. */
  onToneChange?: (tone: DeadlineNoticeTone) => void
  className?: string
  ref?: Ref<HTMLDivElement>
}

const englishEnded = (date: string) => `The time ended on ${date}`
/** The time zone of the user has no event that tells a change. */
const noChange = () => () => {}

/**
 * deadline-notice/update: the current time, again after each full minute before the end. It stops at the end. `first` is the
 * time of a server render. Only the first render uses it. The second result reads the clock at once.
 */
function useNow(deadline: number, first: number | undefined): [now: number, read: () => number] {
  const [clock, setClock] = useState(() => ({ deadline, now: first ?? Date.now() }))
  // The clock stops at the end, thus its time is old when the app gives a new end. The render then reads the time again. An
  // effect is too late: the user and onToneChange get a wrong state from the old time. NaN is equal to NaN.
  const current = Object.is(clock.deadline, deadline) ? clock : { deadline, now: Date.now() }
  if (current !== clock) setClock(current)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const read = useCallback(() => {
    clearTimeout(timer.current)
    const now = Date.now()
    setClock({ deadline, now })
    if (now < deadline) timer.current = setTimeout(read, untilNextMinute(deadline, now))
    return now
  }, [deadline])
  useEffect(() => {
    read()
    // A timer stops while the device sleeps, and it can be late while the page does not show.
    document.addEventListener('visibilitychange', read)
    return () => {
      clearTimeout(timer.current)
      document.removeEventListener('visibilitychange', read)
    }
  }, [read])
  return [current.now, read]
}

export function DeadlineNotice(props: DeadlineNoticeProps) {
  const deadline = new Date(props.deadline).getTime()
  const [now, read] = useNow(deadline, props.now === undefined ? undefined : new Date(props.now).getTime())
  const correct = !Number.isNaN(deadline)
  useEffect(() => {
    if (!correct) console.error('DeadlineNotice: the prop deadline is not a date. The notice does not show.')
  }, [correct])
  // The formatter of the platform stops the render of the page for a time that is not a date.
  return correct ? <Notice {...props} deadline={deadline} now={now} read={read} /> : null
}

function Notice(props: DeadlineNoticeProps & { deadline: number; now: number; read: () => number }) {
  const { deadline, now, read, title, endedTitle = englishEnded, reference, remainingLabel = englishRemaining, action, showTime = true, locale, timeZone, onToneChange, className, ref, ...native } = props
  const root = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLDivElement, [])
  // deadline-notice/focus-stays: after the press, the app can remove the action. The notice then gets the focus. The app can
  // also remove the notice.
  useKeptFocus(root, () => root.current)
  useFocusAfter(root)
  const remaining = remainingLabel(remainingOf(deadline - now))
  const tone = toneOf(deadline - now)
  const ended = tone === 'danger'
  // The first render in the browser uses the text of the server, which does not know the time zone of the user.
  const userTimeZone = useSyncExternalStore(noChange, () => zoneOf(), () => undefined)
  const date = formatDeadline(deadline, now, { locale, timeZone, userTimeZone, showTime })
  const text = ended ? endedTitle(date) : title(date)

  // deadline-notice/announce: only a change of the state while the screen is open goes into the live region. Its text goes away
  // when the notice gets a different text. Thus a screen reader finds no old time there.
  const state = `${tone} ${date} ${remaining}`
  const lastTone = useRef(tone)
  const [announced, setAnnounced] = useState('')
  useEffect(() => {
    if (lastTone.current === tone) return
    lastTone.current = tone
    setAnnounced(state)
    onToneChange?.(tone)
  }, [tone, state, onToneChange])

  return (
    <div {...native} ref={root} tabIndex={-1} data-mono="deadline-notice" data-variant={tone} className={cx(notice, noticeFills[tone], FOCUS, className)}>
      <IconClock data-part="icon" className={cx(noticeIcon, noticeIconColors[tone])} />
      <div className={noticeContent}>
        <div className={noticeTexts}>
          {/* deadline-notice/direction: bdi keeps the sequence of a date and a number in a text of the other direction. */}
          <span data-part="title" className={noticeTitle}>
            <bdi>{text}</bdi>
          </span>
          <span data-part="remaining" className={cx(noticeRemaining, noticeRemainingColors[tone])}>
            <bdi>{remaining}</bdi>
            {isEmpty(reference) ? null : (
              <span data-part="reference">
                {' \u00b7 '}
                <bdi>{reference}</bdi>
              </span>
            )}
          </span>
        </div>
        {action ? (
          <Button
            variant="outline"
            size="sm"
            onClick={(event) => {
              // The clock can be after the end before the notice knows it.
              if (read() < deadline) action.onClick?.(event)
            }}
            disabled={ended}
            disabledReason={ended && typeof text === 'string' ? text : ended ? remaining : undefined}
          >
            {action.label}
          </Button>
        ) : null}
      </div>
      <span role="status" className="sr-only">
        {announced === state ? (
          <>
            {text}. {remaining}
          </>
        ) : null}
      </span>
    </div>
  )
}
