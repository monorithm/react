// The Deadline notice of the language (contract: ir/contracts/deadline-notice.json): the time limit of an action. The
// notice computes its state from the end date and from the time, and it updates itself (deadline-notice/update).
// On a server render, give now, locale, and timeZone, so that the server and the browser write the same text.
import { type MouseEvent, type ReactNode, type Ref, useEffect, useRef, useState } from 'react'
import { Button } from '../button/button'
import { IconClock } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { type DeadlineRemaining, type DeadlineTone, englishRemaining, formatDeadline, remaining as remainingOf, toneOf, untilNextMinute } from './deadline-notice.time'
import { notice, noticeFills, noticeIcon, noticeIconColors, noticeRemaining, noticeRemainingColors, noticeTexts, noticeTitle } from './deadline-notice.variants'

/** The action that has the time limit: a small outline button (deadline-notice/action). */
export interface DeadlineAction {
  /** The action, as a verb, for example "Send evidence". */
  label: ReactNode
  /** Called at the press. The moment press of the button comes first. After the end, it is not called. */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
}

export interface DeadlineNoticeProps {
  /** The end of the time: a Date, a time in milliseconds, or a text in ISO 8601 with its offset. */
  deadline: Date | number | string
  /** The title before the end, from the end date, for example `(date) => \`Send evidence before ${date}\``. */
  title: (date: string) => ReactNode
  /** The title after the end. The default gives "The time ended on 26 Oct" (deadline-notice/danger). */
  endedTitle?: (date: string) => ReactNode
  /** The record of the time limit, for example "Order 10421". It shows after the time that remains. */
  reference?: ReactNode
  /** The text of the time that remains. The default is English, for example "2 days left" (deadline-notice/remaining). */
  remainingText?: (left: DeadlineRemaining) => string
  /** The action. After the end, it is disabled (deadline-notice/action). */
  action?: DeadlineAction
  /** Show the hour and the minute of the end. The default is true. */
  showTime?: boolean
  /** The locale of the date. The default is the locale of the user (deadline-notice/locale). */
  locale?: string
  /** The time zone of the limit, only if it is not the time zone of the user. Its name then shows (deadline-notice/time-zone). */
  timeZone?: string
  /** The current time, for a server render or a test. With it, the notice does not update itself. */
  now?: Date | number
  /** Called when the state changes while the screen is open, for example at the end of the time. */
  onToneChange?: (tone: DeadlineTone) => void
  id?: string
  className?: string
  ref?: Ref<HTMLDivElement>
}

const englishEnded = (date: string) => `The time ended on ${date}`

/** deadline-notice/update: the current time, again at each full minute before the end. It stops at the end. */
function useNow(deadline: number, fixed: number | undefined): number {
  const [clock, setClock] = useState(() => Date.now())
  const now = fixed ?? clock
  useEffect(() => {
    if (fixed !== undefined || deadline <= clock) return
    const timer = setTimeout(() => setClock(Date.now()), untilNextMinute(deadline, Date.now()))
    return () => clearTimeout(timer)
  }, [deadline, clock, fixed])
  return now
}

export function DeadlineNotice(props: DeadlineNoticeProps) {
  const { title, endedTitle = englishEnded, reference, remainingText = englishRemaining, action, showTime = true, locale, timeZone, onToneChange, id, className, ref } = props
  const deadline = new Date(props.deadline).getTime()
  const now = useNow(deadline, props.now === undefined ? undefined : new Date(props.now).getTime())
  const left = remainingOf(deadline, now, timeZone)
  const tone = toneOf(left)
  const ended = tone === 'danger'
  const date = formatDeadline(deadline, now, { locale, timeZone, showTime })
  const text = ended ? endedTitle(date) : title(date)

  // deadline-notice/announce: only a change of the state while the screen is open goes into the live region.
  const lastTone = useRef(tone)
  const [announced, setAnnounced] = useState<DeadlineTone | null>(null)
  useEffect(() => {
    if (lastTone.current === tone) return
    lastTone.current = tone
    setAnnounced(tone)
    onToneChange?.(tone)
  }, [tone, onToneChange])
  const message = announced === tone ? <AnnouncedText key={tone} title={text} remaining={remainingText(left)} /> : null

  return (
    <div ref={ref} id={id} data-mono="deadline-notice" data-variant={tone} className={cx(notice, noticeFills[tone], className)}>
      <IconClock data-part="icon" className={cx(noticeIcon, noticeIconColors[tone])} />
      <div className={noticeTexts}>
        {/* deadline-notice/direction: bdi keeps the sequence of a date and a number in a text of the other direction. */}
        <span data-part="title" className={noticeTitle}>
          <bdi>{text}</bdi>
        </span>
        <span data-part="remaining" className={cx(noticeRemaining, noticeRemainingColors[tone])}>
          <bdi>{remainingText(left)}</bdi>
          {reference === undefined || reference === null ? null : (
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
          onClick={action.onClick}
          disabled={ended}
          disabledReason={ended && typeof text === 'string' ? text : ended ? remainingText(left) : undefined}
        >
          {action.label}
        </Button>
      ) : null}
      <span role="status" className="sr-only">
        {message}
      </span>
    </div>
  )
}

/** The text of the live region: it keeps the text of the change. Thus a change of a minute does not come again. */
function AnnouncedText({ title, remaining }: { title: ReactNode; remaining: string }) {
  const [first] = useState({ title, remaining })
  return (
    <>
      {first.title}. {first.remaining}
    </>
  )
}
