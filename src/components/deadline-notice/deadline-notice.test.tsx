// The tests of the Deadline notice. Each name starts with the id of a clause of ir/contracts/deadline-notice.json.
import fs from 'node:fs'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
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
const Notice = (props: Partial<DeadlineNoticeProps>) => <DeadlineNotice deadline={at(26)} locale="en-GB" title={title} {...props} />
const root = (container: HTMLElement) => container.firstElementChild as HTMLElement
const shown = (container: HTMLElement, part: string) => container.querySelector(`[data-part="${part}"]`)?.textContent
const live = () => screen.getByRole('status').textContent

// Only the date is simulated here: the timers of the simulated user stay real. A test of the timers simulates them too.
beforeEach(() => void vi.useFakeTimers({ now: NOW, toFake: ['Date'] }))
afterEach(() => vi.useRealTimers())

describe('Deadline notice', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('deadline-notice/content: the end date and the time that remains show, and axe finds no violation', async () => {
    // With 30 seconds more, no minute ends while axe examines the notice.
    const { container } = render(<Notice deadline={new Date(2026, 9, 26, 12, 0, 30)} reference="Order 10421" action={{ label: 'Send evidence' }} />)
    expect(shown(container, 'title')).toBe('Send evidence before 26 Oct, 12:00')
    expect(shown(container, 'remaining')).toBe('6 days left \u00b7 Order 10421')
    expect(await violations(container)).toEqual([])
  })

  it('deadline-notice/neutral: more than 2 days, also when the text has 2 full days', () => {
    const { container, rerender } = render(<Notice deadline={at(23, 12)} />)
    expect([root(container).dataset.variant, shown(container, 'remaining')]).toEqual(['neutral', '3 days left'])
    rerender(<Notice deadline={at(22, 12, 1)} />)
    expect([root(container).dataset.variant, shown(container, 'remaining')]).toEqual(['neutral', '2 days left'])
  })

  it('deadline-notice/warning: 2 days or less', () => {
    const { container, rerender } = render(<Notice deadline={at(22, 12)} />)
    expect([root(container).dataset.variant, shown(container, 'remaining')]).toEqual(['warning', '2 days left'])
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

  it('deadline-notice/remaining: days, then hours, then minutes, and never more than the true time', () => {
    const MINUTE = 60_000
    const HOUR = 60 * MINUTE
    const text = (left: number) => englishRemaining(remaining(left))
    expect(text(6 * 24 * HOUR)).toBe('6 days left')
    expect(text(49 * HOUR)).toBe('2 days left')
    expect(text(47 * HOUR)).toBe('1 day left')
    expect(text(25 * HOUR)).toBe('1 day left')
    expect(text(24 * HOUR)).toBe('1 day left')
    expect(text(24 * HOUR - 1)).toBe('23 hours left')
    expect(text(HOUR)).toBe('1 hour left')
    expect(text(HOUR - 1)).toBe('59 minutes left')
    expect(text(MINUTE)).toBe('1 minute left')
    expect(text(MINUTE - 1)).toBe('Less than 1 minute left')
    expect(text(0)).toBe('Ended')
    expect([toneOf(48 * HOUR + 1), toneOf(48 * HOUR), toneOf(1), toneOf(0)]).toEqual(['neutral', 'warning', 'warning', 'danger'])
  })

  it('deadline-notice/remaining: after each full minute and at the end, the text changes at once', () => {
    // The notice opens between two full minutes.
    vi.useFakeTimers({ now: NOW.getTime() + 30_000 })
    const { container } = render(<Notice deadline={at(20, 12, 2)} />)
    const after = (time: number) => {
      act(() => void vi.advanceTimersByTime(time))
      return shown(container, 'remaining')
    }
    expect([after(0), after(30_000), after(1), after(59_998), after(1)]).toEqual(['1 minute left', '1 minute left', 'Less than 1 minute left', 'Less than 1 minute left', 'Ended'])
  })

  it('deadline-notice/remaining: the app gives the time that remains in its language', () => {
    const { container } = render(<Notice remainingLabel={(left) => (left.unit === 'day' ? `Noch ${left.value} Tage` : 'Beendet')} />)
    expect(shown(container, 'remaining')).toBe('Noch 6 Tage')
  })

  it('deadline-notice/update: the notice changes each minute and at the end, with no action of the user', () => {
    vi.useFakeTimers({ now: NOW })
    const onToneChange = vi.fn()
    const { container } = render(<Notice deadline={at(20, 12, 2)} onToneChange={onToneChange} />)
    expect(shown(container, 'remaining')).toBe('2 minutes left')
    act(() => void vi.advanceTimersByTime(60_000))
    expect(shown(container, 'remaining')).toBe('1 minute left')
    expect(onToneChange).not.toHaveBeenCalled()
    act(() => void vi.advanceTimersByTime(60_000))
    expect(shown(container, 'remaining')).toBe('Ended')
    expect(onToneChange.mock.calls).toEqual([['danger']])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('deadline-notice/update: after a sleep of the device, the page shows the true time at once', () => {
    vi.useFakeTimers({ now: NOW })
    const onClick = vi.fn()
    const { container } = render(<Notice deadline={at(20, 14)} action={{ label: 'Send evidence', onClick }} />)
    // A sleep stops the timers. The clock continues.
    vi.setSystemTime(at(20, 13))
    fireEvent(document, new Event('visibilitychange'))
    expect(shown(container, 'remaining')).toMatch(/^1 hour left/)
    // The next full minute comes at its time.
    act(() => void vi.advanceTimersByTime(60_001))
    expect(shown(container, 'remaining')).toMatch(/^58 minutes left/)
    // With no event, a press reads the clock before it starts the action.
    const action = screen.getByRole('button', { name: 'Send evidence' })
    fireEvent.click(action)
    vi.setSystemTime(at(20, 15))
    fireEvent.click(action)
    expect([onClick.mock.calls.length, shown(container, 'remaining'), action.getAttribute('aria-disabled')]).toEqual([1, expect.stringMatching(/^Ended/), 'true'])
  })

  it('deadline-notice/update: after a server render, the notice uses the clock of the device', () => {
    vi.useFakeTimers({ now: at(20, 12, 5) })
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const onRecoverableError = vi.fn()
    const onClick = vi.fn()
    // The server wrote the HTML five minutes before the browser shows it. The element stays the same after that.
    const notice = <Notice now={NOW} deadline={at(20, 13)} timeZone={zone} action={{ label: 'Send evidence', onClick }} />
    const container = document.createElement('div')
    container.innerHTML = renderToString(notice)
    document.body.append(container)
    expect(shown(container, 'remaining')).toBe('1 hour left')
    render(notice, { container, hydrate: true, onRecoverableError })
    expect([errors.mock.calls, onRecoverableError.mock.calls]).toEqual([[], []])
    expect(shown(container, 'remaining')).toBe('55 minutes left')
    for (let minute = 0; minute < 55; minute += 1) act(() => void vi.advanceTimersByTime(60_000))
    expect([root(container).dataset.variant, shown(container, 'remaining')]).toEqual(['danger', 'Ended'])
    expect(container.querySelector('button')?.getAttribute('aria-disabled')).toBe('true')
    expect(vi.getTimerCount()).toBe(0)
    errors.mockRestore()
  })

  it('deadline-notice/update: a new end after the end starts with the current time', () => {
    vi.useFakeTimers({ now: NOW })
    const onToneChange = vi.fn()
    const { container, rerender } = render(<Notice deadline={at(20, 12, 1)} onToneChange={onToneChange} />)
    act(() => void vi.advanceTimersByTime(60_000))
    expect(shown(container, 'remaining')).toBe('Ended')
    // The clock of the notice stopped at the end. Three days later, the app gives a new end. The old time gives "neutral".
    act(() => void vi.advanceTimersByTime(3 * 24 * 3_600_000))
    rerender(<Notice deadline={at(23, 12, 31)} onToneChange={onToneChange} />)
    expect(shown(container, 'remaining')).toBe('30 minutes left')
    act(() => void vi.advanceTimersByTime(60_000))
    expect(shown(container, 'remaining')).toBe('29 minutes left')
    // An end that is in the past stays the ended state. The notice never offers its action for a moment.
    rerender(<Notice deadline={at(23, 12)} onToneChange={onToneChange} />)
    expect(shown(container, 'remaining')).toBe('Ended')
    expect(onToneChange.mock.calls).toEqual([['danger'], ['warning'], ['danger']])
  })

  it('deadline-notice/content: a date that is not correct shows no notice, and the page stays', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const deadline of ['', 'soon', Number.NaN]) {
      const { container, unmount } = render(
        <p>
          The page <Notice deadline={deadline} />
        </p>,
      )
      expect(container.textContent).toBe('The page ')
      unmount()
    }
    expect(errors.mock.calls.flat().join()).toContain('deadline')
    // With a correct date after that, the notice shows.
    const { container, rerender } = render(<Notice deadline="" />)
    rerender(<Notice deadline={at(26)} />)
    expect(shown(container, 'remaining')).toBe('6 days left')
    errors.mockRestore()
  })

  it('deadline-notice/announce: only a change of the state goes into the polite live region', () => {
    vi.useFakeTimers({ now: NOW })
    render(<Notice deadline={at(20, 12, 2)} />)
    // The region is polite: it does not interrupt the user.
    expect(screen.getByRole('status').getAttribute('aria-live') ?? 'polite').toBe('polite')
    expect(live()).toBe('')
    act(() => void vi.advanceTimersByTime(60_000))
    expect(live()).toBe('')
    act(() => void vi.advanceTimersByTime(60_000))
    expect(live()).toBe('The time ended on 20 Oct, 12:02. Ended')
  })

  it('deadline-notice/announce: the region tells one change, and it never has an old time', () => {
    vi.useFakeTimers({ now: NOW })
    const { container } = render(<Notice deadline={at(22, 12, 1)} />)
    act(() => void vi.advanceTimersByTime(60_001))
    expect(live()).toBe('Send evidence before 22 Oct, 12:01. 1 day left')
    act(() => void vi.advanceTimersByTime(3_600_000))
    expect(live()).toBe('Send evidence before 22 Oct, 12:01. 1 day left')
    act(() => void vi.advanceTimersByTime(24 * 3_600_000))
    expect([shown(container, 'remaining'), live()]).toEqual(['22 hours left', ''])
  })

  it('deadline-notice/announce: with a new end in the same state, the old end goes out of the region', () => {
    vi.useFakeTimers({ now: NOW })
    const { container, rerender } = render(<Notice deadline={at(22, 12, 1)} />)
    act(() => void vi.advanceTimersByTime(60_001))
    expect(live()).toBe('Send evidence before 22 Oct, 12:01. 1 day left')
    rerender(<Notice deadline={at(22, 11)} />)
    expect([shown(container, 'title'), live()]).toEqual(['Send evidence before 22 Oct, 11:00', ''])
  })

  it('deadline-notice/time-zone: a different time zone shows its name and its local time', () => {
    const deadline = '2026-10-26T12:00:00Z'
    const other = zone === 'Asia/Tokyo' ? 'Asia/Kolkata' : 'Asia/Tokyo'
    const { container, rerender } = render(<Notice deadline={deadline} timeZone={other} />)
    expect(shown(container, 'title')).toMatch(/GMT\+(9|5:30)$/)
    rerender(<Notice deadline={deadline} timeZone={zone} />)
    expect(shown(container, 'title')).not.toMatch(/GMT|UTC/)
    // One time zone can have two names.
    vi.stubEnv('TZ', 'Asia/Calcutta')
    rerender(<Notice deadline={deadline} timeZone="Asia/Kolkata" />)
    expect(shown(container, 'title')).toBe('Send evidence before 26 Oct, 17:30')
    vi.unstubAllEnvs()
  })

  it('deadline-notice/time-zone: a server in a different time zone writes the same text, then the name of the own time zone goes away', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const onRecoverableError = vi.fn()
    const notice = <Notice now={NOW} deadline={at(26)} timeZone={zone} reference={false} />
    const container = document.createElement('div')
    vi.stubEnv('TZ', zone === 'Asia/Tokyo' ? 'Asia/Kolkata' : 'Asia/Tokyo')
    container.innerHTML = renderToString(notice)
    vi.unstubAllEnvs()
    document.body.append(container)
    // The server does not know the time zone of the user, thus it writes the name.
    expect(shown(container, 'title')).toMatch(/^Send evidence before 26 Oct, 12:00 \S+/)
    render(notice, { container, hydrate: true, onRecoverableError })
    expect([errors.mock.calls, onRecoverableError.mock.calls]).toEqual([[], []])
    expect(shown(container, 'title')).toBe('Send evidence before 26 Oct, 12:00')
    // A reference with no content shows no separator.
    expect(shown(container, 'remaining')).toBe('6 days left')
    errors.mockRestore()
  })

  it('deadline-notice/locale: the format of the locale, and the year only when it is different', () => {
    const { container, rerender } = render(<Notice locale="de-DE" showTime={false} />)
    expect(shown(container, 'title')).toBe('Send evidence before 26. Okt.')
    rerender(<Notice deadline={new Date(2027, 0, 5, 12)} showTime={false} />)
    expect(shown(container, 'title')).toBe('Send evidence before 5 Jan 2027')
    // The time zone of the limit gives the year. In Tokyo, the end is in the next year. For the user, it is in this year.
    vi.stubEnv('TZ', 'UTC')
    vi.setSystemTime('2026-12-31T10:00:00Z')
    rerender(<Notice deadline="2026-12-31T20:00:00Z" timeZone="Asia/Tokyo" />)
    expect(shown(container, 'title')).toBe('Send evidence before 1 Jan 2027, 05:00 GMT+9')
    vi.unstubAllEnvs()
  })

  it('deadline-notice/no-direct-feedback: the end of the time starts no moment, no haptic, and no sound; only the action emits press', async () => {
    const feedback = watchFeedback()
    const events: MomentEvent[] = []
    vi.useFakeTimers({ now: NOW })
    const { unmount } = render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Notice deadline={at(20, 12, 1)} />
      </MomentProvider>,
    )
    act(() => void vi.advanceTimersByTime(60_000))
    expect([live(), events]).toEqual([expect.stringContaining('Ended'), []])
    feedback.expectNone()
    unmount()
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Notice action={{ label: 'Send evidence' }} />
      </MomentProvider>,
    )
    await userEvent.click(screen.getByRole('button'))
    expect(events).toEqual([{ moment: 'press', variant: undefined, source: 'button' }])
    feedback.expectNone()
  })

  it('the id, the class, the description, and the other attributes are on the root', () => {
    const ref = createRef<HTMLDivElement>()
    render(<Notice ref={ref} id="one" className="order-1" aria-describedby="note" data-testid="root" />)
    const root = screen.getByTestId('root')
    expect([root === ref.current, root.id, root.classList.contains('order-1'), root.getAttribute('aria-describedby'), root.dataset.mono]).toEqual([true, 'one', true, 'note', 'deadline-notice'])
  })

  it('deadline-notice/focus-stays: when the app removes the action, the notice gets the focus', () => {
    const { container, rerender } = render(<Notice action={{ label: 'Send evidence' }} />)
    screen.getByRole('button').focus()
    rerender(<Notice />)
    expect(document.activeElement).toBe(root(container))
  })

  it('deadline-notice/focus-stays: when the app removes the notice, the nearest control gets the focus', async () => {
    const page = (notice: boolean) => (
      <main>
        <button type="button">Back</button>
        {notice ? <Notice action={{ label: 'Send evidence' }} /> : null}
        <button type="button">Tell the customer</button>
      </main>
    )
    const { rerender } = render(page(true))
    // The user comes later than the first moment of the component.
    await act(async () => screen.getByRole('button', { name: 'Send evidence' }).focus())
    rerender(page(false))
    await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Tell the customer' })))
  })
})
