// The tests of the meter. Each name starts with the id of a clause of ir/contracts/meter.json. The browser test
// (test/browser/meter.browser.test.tsx) measures the clauses that jsdom cannot compute: the sizes, the colors, the direction,
// and the motion.
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { Meter, type MeterProps } from './index'

const contract = loadContract('meter')
const steps = (value: string, max: string) => `${value} of ${max} steps`
const Steps = (props: Partial<MeterProps>) => <Meter label="Steps today" value={8420} max={10000} valueText={steps} locale="en" {...props} />

const meter = () => screen.getByRole('meter')
const part = (name: string) => document.querySelector<HTMLElement>(`[data-mono="meter"] [data-part="${name}"]`)
const fraction = () => part('fill')?.style.getPropertyValue('--progress-fraction')

describe('Meter', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = [
      'role', 'name', 'value-text', 'minus', 'bar', 'width', 'value-sign', 'above-goal', 'no-goal', 'no-value', 'only-bar', 'label',
      'density', 'locale', 'direction', 'motion', 'print', 'forced-colors', 'static', 'quiet', 'no-direct-feedback', 'use', 'watch',
    ].map((id) => `meter/${id}`)
    expect(contract.clauses.map((clause) => clause.id).filter((id) => !tested.includes(id))).toEqual([])
  })

  it('meter/role, meter/name: a meter with the label as its name, its value, its minimum, and its goal. It is not a progress bar', () => {
    render(<Steps />)
    const bar = screen.getByRole('meter', { name: 'Steps today' })
    expect(['now', 'min', 'max'].map((name) => bar.getAttribute(`aria-value${name}`))).toEqual(['8420', '0', '10000'])
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(fraction()).toBe('0.842')
  })

  it('meter/role: axe finds no violation in each variant', async () => {
    const { container } = render(
      <div>
        <Steps />
        <Meter label="Storage" value={96} max={240} format={{ style: 'unit', unit: 'gigabyte' }} locale="en" />
        <Meter label="Steps yesterday" value={9120} variant="bar" max={10000} locale="en" />
        <Meter label="Steps on Sunday" value={12000} max={null} locale="en" />
      </div>,
    )
    expect(await violations(container)).toEqual([])
  })

  it('meter/value-text: the user sees the text that assistive technology reads', () => {
    const { rerender } = render(<Steps />)
    const same = (text: string) => {
      expect(part('value')?.textContent).toBe(text)
      expect(meter().getAttribute('aria-valuetext')).toBe(text)
    }
    same('8,420 of 10,000 steps')
    rerender(<Steps valueText={undefined} />)
    same('8,420 of 10,000')
    rerender(<Steps valueText="The storage is almost full" />)
    same('The storage is almost full')
    rerender(<Meter label="Storage" value={96} max={240} format={{ style: 'unit', unit: 'gigabyte' }} locale="en" />)
    same('96 GB of 240 GB')
  })

  it('meter/minus: a negative number has the true minus sign, on the screen and for assistive technology', () => {
    const { rerender } = render(<Meter label="Freezer" value={-5} min={-30} max={-2} locale="en" />)
    const texts = () => [part('value')?.textContent, meter().getAttribute('aria-valuetext')]
    expect(texts()).toEqual(['\u22125 of \u22122', '\u22125 of \u22122'])
    expect(meter().getAttribute('aria-valuenow')).toBe('-5')
    rerender(<Meter label="Freezer" value={-5} min={-30} max={10} valueText={(value, max) => `${value} / ${max}`} format={{ style: 'unit', unit: 'celsius' }} locale="en" />)
    expect(texts()).toEqual(['\u22125\u00b0C / 10\u00b0C', '\u22125\u00b0C / 10\u00b0C'])
    // A text of the app stays as it is.
    rerender(<Meter label="Freezer" value={-5} min={-30} max={-2} valueText="-5 C" locale="en" />)
    expect(texts()).toEqual(['-5 C', '-5 C'])
    // With no goal.
    rerender(<Meter label="Freezer" value={-5} locale="en" />)
    expect(part('value')?.textContent).toBe('\u22125')
    // Zero has no sign, also when it comes from a rounded number.
    rerender(<Meter label="Freezer" value={-0.4} min={-30} max={10} format={{ maximumFractionDigits: 0 }} locale="en" />)
    expect(texts()).toEqual(['0 of 10', '0 of 10'])
  })

  it('meter/above-goal: a value above the goal fills the track, and the text tells the full value', () => {
    const { rerender } = render(<Steps value={12000} />)
    expect(fraction()).toBe('1')
    expect(meter().getAttribute('aria-valuenow')).toBe('10000')
    expect(meter().getAttribute('aria-valuetext')).toBe('12,000 of 10,000 steps')
    expect(part('value')?.textContent).toBe('12,000 of 10,000 steps')
    rerender(<Steps value={-3} />)
    expect(fraction()).toBe('0')
    expect(meter().getAttribute('aria-valuenow')).toBe('0')
    // With a minimum, the fill starts there.
    rerender(<Steps min={35} max={43} value={37} valueText="37 degrees" />)
    expect(fraction()).toBe('0.25')
  })

  it.each([
    ['no goal', undefined],
    ['an empty goal', null],
    ['a goal of 0', 0],
    ['a goal that is not a number', Number.NaN],
  ])('meter/no-goal: with %s, the label and the value show as text, with no bar and no meter', (_, max) => {
    render(<Steps max={max} id="steps" aria-describedby="note" />)
    expect(screen.queryByRole('meter')).toBeNull()
    expect(part('track')).toBeNull()
    expect(part('label')?.textContent).toBe('Steps today')
    expect(part('value')?.textContent).toBe('8,420')
    // Assistive technology reads the two texts.
    expect(document.querySelector('[aria-hidden="true"]')).toBeNull()
    expect(document.getElementById('steps')?.textContent).toBe('Steps today8,420')
  })

  it('meter/no-goal: a goal that is not more than the minimum gives no bar', () => {
    render(<Steps min={20} max={20} />)
    expect(screen.queryByRole('meter')).toBeNull()
  })

  it.each([Number.NaN, Number.POSITIVE_INFINITY, undefined as unknown as number])('meter/no-value: the value %s shows no number, no bar, and no meter', (value) => {
    const { rerender } = render(<Steps value={value} />)
    expect(screen.queryByRole('meter')).toBeNull()
    expect([part('track'), part('value')]).toEqual([null, null])
    expect(document.querySelector('[data-mono="meter"]')?.textContent).toBe('Steps today')
    rerender(<Steps value={value} valueText="No data" />)
    expect(part('value')?.textContent).toBe('No data')
    rerender(<Steps value={value} variant="bar" />)
    expect(document.querySelector('[data-mono="meter"]')?.textContent).toBe('')
  })

  it('meter/only-bar: no text shows, and assistive technology gets the name, the value, and the goal', () => {
    render(<Steps variant="bar" />)
    const bar = screen.getByRole('meter', { name: 'Steps today' })
    expect(bar.getAttribute('aria-valuetext')).toBe('8,420 of 10,000 steps')
    expect(part('value')).toBeNull()
    expect(part('label')?.hidden).toBe(true)
    expect(part('track')).not.toBeNull()
  })

  it('meter/only-bar, meter/no-goal: with no goal, the variant with only the bar shows nothing', () => {
    render(<Steps variant="bar" max={null} />)
    expect(document.querySelector('[data-mono="meter"]')?.textContent).toBe('')
  })

  it('meter/locale: the locale gives the digits, the separators, and the unit', () => {
    const { rerender } = render(<Meter label="Speicher" value={1096.5} max={2400} format={{ style: 'unit', unit: 'gigabyte' }} valueText={(value, max) => `${value} von ${max}`} locale="de-DE" />)
    expect(part('value')?.textContent).toBe('1.096,5\u00a0GB von 2.400\u00a0GB')
    rerender(<Meter label="Steps" value={8420} max={10000} valueText={(value, max) => `${value} / ${max}`} locale="ar-EG" />)
    expect(part('value')?.textContent).toBe('\u0668\u066c\u0664\u0662\u0660 / \u0661\u0660\u066c\u0660\u0660\u0660')
  })

  it('meter/static: Tab does not stop on the meter', async () => {
    render(
      <>
        <Steps />
        <button type="button">Next</button>
      </>,
    )
    await userEvent.tab()
    expect(document.activeElement?.textContent).toBe('Next')
  })

  it('meter/quiet: a new value changes no live region', () => {
    const { rerender, container } = render(<Steps />)
    rerender(<Steps value={9999} />)
    rerender(<Steps value={10000} />)
    expect(container.querySelector('[aria-live], [role="status"], [role="alert"], output')).toBeNull()
    expect(document.querySelector('[data-part="announcer"]')).toBeNull()
  })

  it('meter/no-direct-feedback: a new value and a press emit no moment, and start no haptic and no sound', async () => {
    const moments: string[] = []
    const feedback = watchFeedback()
    const show = (value: number) => (
      <MomentProvider onMoment={(moment) => moments.push(moment.moment)}>
        <Steps value={value} />
      </MomentProvider>
    )
    const { rerender } = render(show(8420))
    rerender(show(10000))
    await userEvent.click(meter())
    expect(moments).toEqual([])
    feedback.expectNone()
  })

  it('meter/role: the id, the description, the ref, the class, and the data attributes arrive', () => {
    const ref = createRef<HTMLDivElement>()
    render(
      <>
        <Steps id="steps" aria-describedby="note" ref={ref} className="mine" data-testid="steps" />
        <p id="note">From your watch</p>
      </>,
    )
    expect(meter().id).toBe('steps')
    expect(meter().getAttribute('aria-describedby')).toBe('note')
    expect(ref.current).toBe(document.querySelector('.mine'))
    expect(ref.current?.dataset).toMatchObject({ mono: 'meter', testid: 'steps' })
  })

  it('meter/value-text: a server renders the label, the value, and the bar, and the browser keeps them', async () => {
    const page = document.createElement('div')
    page.innerHTML = renderToString(<Steps />)
    expect(page.textContent).toContain('Steps today8,420 of 10,000 steps')
    document.body.append(page)
    const errors: unknown[] = []
    const root = hydrateRoot(page, <Steps />, { onRecoverableError: (error) => errors.push(error) })
    await act(async () => {})
    expect(errors).toEqual([])
    expect(meter().getAttribute('aria-valuetext')).toBe('8,420 of 10,000 steps')
    act(() => root.unmount())
    page.remove()
  })
})
