// The tests of the Deadline notice. Each name starts with the id of a clause of ir/contracts/deadline-notice.json.
import fs from 'node:fs'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { DeadlineNotice, type DeadlineNoticeProps } from '.'
import { englishRemaining, remaining, toneOf } from './deadline-notice.time'

const contract = loadContract('deadline-notice')
const sources = ['src/components/deadline-notice/deadline-notice.test.tsx', 'test/browser/deadline-notice.browser.test.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n')

/** The time zone of the computer: the notice then shows no name of a time zone. */
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
/** A local time in October 2026. */
const at = (day: number, hour = 12, minute = 0) => new Date(2026, 9, day, hour, minute)
const NOW = at(20)
const title = (date: string) => `Send evidence before ${date}`
const Notice = (props: Partial<DeadlineNoticeProps>) => <DeadlineNotice deadline={at(26)} now={NOW} locale="en-GB" title={title} {...props} />
const root = (container: HTMLElement) => container.firstElementChild as HTMLElement
const shown = (container: HTMLElement, part: string) => container.querySelector(`[data-part="${part}"]`)?.textContent
const live = () => screen.getByRole('status').textContent

afterEach(() => vi.useRealTimers())

describe('Deadline notice', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('deadline-notice/content: the end date and the time that remains show, and axe finds no violation', async () => {
    const { container } = render(<Notice reference="Order 10421" action={{ label: 'Send evidence' }} />)
    expect(shown(container, 'title')).toBe('Send evidence before 26 Oct, 12:00')
    expect(shown(container, 'remaining')).toBe('6 days left \u00b7 Order 10421')
    expect(await violations(container)).toEqual([])
  })

  it('deadline-notice/neutral: more than 2 days', () => {
    const { container } = render(<Notice deadline={at(23, 0, 0)} />)
    expect(root(container).dataset.variant).toBe('neutral')
    expect(shown(container, 'remaining')).toBe('3 days left')
  })

  it('deadline-notice/warning: 2 days or less', () => {
    const { container, rerender } = render(<Notice deadline={at(22, 17)} />)
    expect(root(container).dataset.variant).toBe('warning')
    expect(shown(container, 'remaining')).toBe('2 days left')
    rerender(<Notice deadline={at(20, 12, 30)} />)
    expect(root(container).dataset.variant).toBe('warning')
  })

  it('deadline-notice/danger: at the end and after it, the text tells that the time ended', () => {
    const { container, rerender } = render(<Notice deadline={NOW} />)
    expect(root(container).dataset.variant).toBe('danger')
    rerender(<Notice deadline={at(18, 10)} />)
    expect(shown(container, 'title')).toBe('The time ended on 18 Oct, 10:00')
    expect(shown(container, 'remaining')).toBe('Ended')
    rerender(<Notice deadline={at(18, 10)} showTime={false} endedTitle={(date) => `The time to confirm ended on ${date}`} />)
    expect(shown(container, 'title')).toBe('The time to confirm ended on 18 Oct')
  })

  it('deadline-notice/action: after the end, the action does not start and tells the cause', async () => {
    const onClick = vi.fn()
    const { rerender } = render(<Notice action={{ label: 'Send evidence', onClick }} />)
    await userEvent.click(screen.getByRole('button', { name: 'Send evidence' }))
    expect(onClick).toHaveBeenCalledTimes(1)
    rerender(<Notice deadline={at(18, 10)} action={{ label: 'Send evidence', onClick }} />)
    const button = screen.getByRole('button', { name: 'Send evidence' })
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(document.getElementById(button.getAttribute('aria-describedby') ?? '')?.textContent).toBe('The time ended on 18 Oct, 10:00')
    button.blur()
    await userEvent.tab()
    expect(document.activeElement).toBe(button)
  })

  it('deadline-notice/remaining: days, then hours, then minutes, rounded down', () => {
    const text = (d: Date) => englishRemaining(remaining(d.getTime(), NOW.getTime(), zone))
    expect(text(at(26))).toBe('6 days left')
    expect(text(at(21, 12))).toBe('1 day left')
    expect(text(at(21, 11, 59))).toBe('23 hours left')
    expect(text(at(20, 13, 59))).toBe('1 hour left')
    expect(text(at(20, 12, 59))).toBe('59 minutes left')
    expect(text(at(20, 12, 1))).toBe('1 minute left')
    expect(englishRemaining(remaining(NOW.getTime() + 20_000, NOW.getTime()))).toBe('Less than 1 minute left')
    expect(toneOf({ unit: 'day', value: 2 })).toBe('warning')
    expect(toneOf({ unit: 'day', value: 3 })).toBe('neutral')
  })

  it('deadline-notice/update: the notice changes each minute and at the end, with no action of the user', () => {
    vi.useFakeTimers({ now: NOW })
    const onToneChange = vi.fn()
    const { container } = render(<Notice now={undefined} deadline={at(20, 12, 2)} onToneChange={onToneChange} />)
    expect(shown(container, 'remaining')).toBe('2 minutes left')
    act(() => void vi.advanceTimersByTime(60_000))
    expect(shown(container, 'remaining')).toBe('1 minute left')
    expect(onToneChange).not.toHaveBeenCalled()
    act(() => void vi.advanceTimersByTime(60_000))
    expect(shown(container, 'remaining')).toBe('Ended')
    expect(onToneChange.mock.calls).toEqual([['danger']])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('deadline-notice/announce: only a change of the state goes into the polite live region', () => {
    vi.useFakeTimers({ now: NOW })
    render(<Notice now={undefined} deadline={at(20, 12, 2)} />)
    expect(live()).toBe('')
    act(() => void vi.advanceTimersByTime(60_000))
    expect(live()).toBe('')
    act(() => void vi.advanceTimersByTime(60_000))
    expect(live()).toBe('The time ended on 20 Oct, 12:02. Ended')
  })

  it('deadline-notice/time-zone: a different time zone shows its name and its local time', () => {
    const deadline = '2026-10-26T12:00:00Z'
    const other = zone === 'Asia/Tokyo' ? 'Asia/Kolkata' : 'Asia/Tokyo'
    const { container, rerender } = render(<Notice deadline={deadline} timeZone={other} />)
    expect(shown(container, 'title')).toMatch(/GMT\+(9|5:30)$/)
    rerender(<Notice deadline={deadline} timeZone={zone} />)
    expect(shown(container, 'title')).not.toMatch(/GMT|UTC/)
  })

  it('deadline-notice/locale: the format of the locale, and the year only when it is different', () => {
    const { container, rerender } = render(<Notice locale="de-DE" showTime={false} />)
    expect(shown(container, 'title')).toBe('Send evidence before 26. Okt.')
    rerender(<Notice deadline={new Date(2027, 0, 5, 12)} showTime={false} />)
    expect(shown(container, 'title')).toBe('Send evidence before 5 Jan 2027')
  })

  it('deadline-notice/no-direct-feedback: the end of the time emits no moment; only the action emits press', async () => {
    const events: MomentEvent[] = []
    vi.useFakeTimers({ now: NOW })
    const { unmount } = render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Notice now={undefined} deadline={at(20, 12, 1)} />
      </MomentProvider>,
    )
    act(() => void vi.advanceTimersByTime(60_000))
    expect(events).toEqual([])
    unmount()
    vi.useRealTimers()
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Notice action={{ label: 'Send evidence' }} />
      </MomentProvider>,
    )
    await userEvent.click(screen.getByRole('button'))
    expect(events).toEqual([{ moment: 'press', variant: undefined, source: 'button' }])
  })
})
