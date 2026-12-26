// The tests of the Slider. Each name starts with the id of a clause of the contract. The browser test
// (test/browser/slider.browser.test.tsx) measures the clauses that jsdom cannot compute: the press, the drag, the
// sizes, the colors, and the motion.
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ReactNode, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { Slider, type SliderProps } from './slider'

const contract = loadContract('slider')
const euro = { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 } as const

const Price = (props: Partial<SliderProps<number>>) => (
  <Slider label="Maximum price" defaultValue={240} max={500} step={10} format={euro} locale="en" {...props} />
)
const Range = (props: Partial<SliderProps<readonly [number, number]>>) => (
  <Slider label="Price" defaultValue={[100, 400]} max={500} step={10} format={euro} locale="en" {...props} />
)
const slider = (name = 'Maximum price') => screen.getByRole<HTMLInputElement>('slider', { name })
const now = () => screen.getAllByRole('slider').map((el) => Number(el.getAttribute('aria-valuenow')))
const part = (name: string) => document.querySelector<HTMLElement>(`[data-part="${name}"]`)
/** Presses one key after the other, and gives the value after each one. */
async function press(...keys: string[]) {
  const user = userEvent.setup()
  const values: number[] = []
  for (const key of keys) {
    await user.keyboard(key)
    values.push(Number(document.activeElement?.getAttribute('aria-valuenow')))
  }
  return values
}

const form = () => screen.getByRole<HTMLFormElement>('form')
/** The values that the form sends for one name. */
const sent = (name: string) => new FormData(form()).getAll(name)
const Form = ({ children, onReset }: { children: ReactNode; onReset?: () => void }) => (
  <form aria-label="Filters" onReset={onReset}>
    {children}
  </form>
)
/** The fields change one task after the event. */
const reset = async () => {
  form().reset()
  await act(() => new Promise((resolve) => setTimeout(resolve)))
}

describe('Slider', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      [
        'role', 'name', 'value', 'minus', 'limits', 'help', 'range', 'keyboard', 'larger-step', 'pointer', 'target', 'look', 'density', 'focus',
        'direction', 'disabled', 'disabled-focus', 'form', 'reset', 'motion', 'motion-reduced', 'moment', 'no-direct-feedback', 'tv',
        'watch', 'xr', 'one-finger', 'forced-colors',
      ].map((id) => `slider/${id}`),
    )
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('slider/role: one thumb is a slider with its name, its value, and its limits, and it is in no group', () => {
    render(<Price min={50} />)
    const { min, max } = slider()
    expect([min, max, slider().getAttribute('aria-valuenow')]).toEqual(['50', '500', '240'])
    expect(screen.queryByRole('group')).toBeNull()
  })

  it('slider/role: a range is a group with the label as its name, and it has two sliders', () => {
    render(<Range />)
    expect(screen.getByRole('group', { name: 'Price' }).querySelectorAll('input')).toHaveLength(2)
    expect(now()).toEqual([100, 400])
  })

  it('slider/role: axe finds no violation: one value, a range, and a disabled slider', async () => {
    const { container } = render(
      <div>
        <Price limits help="Only items below this price show." />
        <Range limits />
        <Slider label="Delivery distance" defaultValue={20} disabled disabledReason="Turn on delivery first." />
      </div>,
    )
    expect(await violations(container)).toEqual([])
  })

  it('slider/name: a press on the label moves the focus to the thumb', async () => {
    render(<Price />)
    await userEvent.click(screen.getByText('Maximum price'))
    expect(document.activeElement).toBe(slider())
  })

  it('slider/name: each thumb of a range has the label and its own name, and the app can translate the names', () => {
    const { unmount } = render(<Range />)
    expect([slider('Price Minimum'), slider('Price Maximum')].map((el) => el.value)).toEqual(['100', '400'])
    unmount()
    render(<Range label="Preis" startLabel="von" endLabel="bis" />)
    expect([slider('Preis von'), slider('Preis bis')]).toHaveLength(2)
  })

  it('slider/value: the options of the format and the locale give the text, on the screen and for assistive technology', () => {
    const { rerender } = render(<Price />)
    expect([part('value')?.textContent, slider().getAttribute('aria-valuetext')]).toEqual(['\u20ac240', '\u20ac240'])
    rerender(<Price locale="de" />)
    expect([part('value')?.textContent, slider().getAttribute('aria-valuetext')]).toEqual(['240\u00a0\u20ac', '240\u00a0\u20ac'])
    // The Arabic digits 2, 4, and 0.
    rerender(<Price locale="ar-EG" format={undefined} />)
    expect([part('value')?.textContent, slider().getAttribute('aria-valuetext')]).toEqual(['\u0662\u0664\u0660', '\u0662\u0664\u0660'])
  })

  it('slider/value: a function gives the text, and the text follows the value', async () => {
    render(<Price format={(v) => `EUR ${v}`} />)
    slider().focus()
    await press('{ArrowRight}')
    expect([part('value')?.textContent, slider().getAttribute('aria-valuetext')]).toEqual(['EUR 250', 'EUR 250'])
  })

  it('slider/minus: a negative value has the true minus sign, on the screen and for assistive technology; the form sends the plain number', () => {
    const temperature = { label: 'Temperature', min: -20, max: 20, locale: 'en', limits: true, name: 'temperature' }
    const { rerender } = render(
      <Form>
        <Slider {...temperature} defaultValue={-5} />
      </Form>,
    )
    expect([part('value')?.textContent, slider('Temperature').getAttribute('aria-valuetext'), sent('temperature')]).toEqual(['\u22125', '\u22125', ['-5']])
    expect(part('limits')?.firstElementChild?.textContent).toBe('\u221220')
    // Zero has no sign, also when it comes from a rounded number.
    const { container, unmount } = render(<Slider label="Balance" min={-1} max={1} step={0.1} defaultValue={-0.4} locale="en" format={{ maximumFractionDigits: 0 }} />)
    expect([container.querySelector('[data-part="value"]')?.textContent, slider('Balance').getAttribute('aria-valuetext')]).toEqual(['0', '0'])
    unmount()
    rerender(
      <Form>
        <Slider {...temperature} defaultValue={-5} format={(v) => `${v} C`} />
      </Form>,
    )
    expect(part('value')?.textContent).toBe('-5 C')
  })

  it('slider/value: a range shows its two values, and each thumb has only its own value text', () => {
    render(<Range />)
    expect(part('value')?.textContent).toBe('\u20ac100 \u2013 \u20ac400')
    expect(screen.getAllByRole('slider').map((el) => el.getAttribute('aria-valuetext'))).toEqual(['\u20ac100', '\u20ac400'])
    expect(part('value')?.className).toContain('tabular-nums')
  })

  it('slider/limits: the limits show in the format of the value, or with the texts of the app', () => {
    const { rerender } = render(<Price />)
    expect(part('limits')).toBeNull()
    rerender(<Price limits />)
    expect([...(part('limits')?.children ?? [])].map((el) => el.textContent)).toEqual(['\u20ac0', '\u20ac500'])
    rerender(<Price limits={['Low', 'High']} />)
    expect([...(part('limits')?.children ?? [])].map((el) => el.textContent)).toEqual(['Low', 'High'])
  })

  it('slider/help: the help text is the description of each thumb, after the description of the app', () => {
    render(<Range help="Only items in this range show." aria-describedby="own" />)
    for (const el of screen.getAllByRole('slider')) {
      expect(el.getAttribute('aria-describedby')).toBe(`own ${part('help')?.id}`)
    }
    expect(part('help')?.textContent).toBe('Only items in this range show.')
  })

  it('slider/range: the start value is never larger than the end value', async () => {
    const onValueChange = vi.fn()
    render(<Range defaultValue={[380, 400]} onValueChange={onValueChange} />)
    slider('Price Minimum').focus()
    // With the keyboard, the thumb stops at the other thumb.
    expect(await press('{ArrowRight}', '{ArrowRight}', '{ArrowRight}', '{End}')).toEqual([390, 400, 400, 400])
    expect(onValueChange.mock.calls).toEqual([[[390, 400]], [[400, 400]]])
    slider('Price Maximum').focus()
    expect(await press('{ArrowLeft}', '{Home}')).toEqual([400, 400])
  })

  it('slider/range: a pair in the incorrect order shows in the correct order', () => {
    render(<Range defaultValue={[400, 100]} />)
    expect(now()).toEqual([100, 400])
  })

  it('slider/keyboard: Tab goes to the start thumb, then to the end thumb', async () => {
    const user = userEvent.setup()
    render(<Range />)
    await user.tab()
    expect(document.activeElement).toBe(slider('Price Minimum'))
    await user.tab()
    expect(document.activeElement).toBe(slider('Price Maximum'))
    // With its default setting, Safari goes past a native slider with no tabindex.
    expect(screen.getAllByRole('slider').map((thumb) => thumb.getAttribute('tabindex'))).toEqual(['0', '0'])
  })

  it('slider/keyboard: the arrow keys, Page Up, Page Down, Shift, Home, and End', async () => {
    render(<Price />)
    slider().focus()
    expect(await press('{ArrowRight}', '{ArrowUp}', '{ArrowLeft}', '{ArrowDown}')).toEqual([250, 260, 250, 240])
    expect(await press('{PageUp}', '{PageDown}', '{Shift>}{ArrowUp}{/Shift}', '{Shift>}{ArrowLeft}{/Shift}')).toEqual([290, 240, 290, 240])
    expect(await press('{Home}', '{ArrowLeft}', '{End}', '{ArrowRight}')).toEqual([0, 0, 500, 500])
  })

  it('slider/keyboard: from a value between two steps, an arrow key goes to the next full step, and the app gets it', async () => {
    const committed: unknown[] = []
    const commit = (value: unknown) => void committed.push(value)
    const { unmount } = render(<Price defaultValue={25} onValueCommitted={commit} />)
    slider().focus()
    expect(await press('{ArrowRight}', '{ArrowRight}')).toEqual([30, 40])
    unmount()
    // The other keys go as far as they do from a full step.
    for (const [key, value] of [['{Shift>}{ArrowRight}{/Shift}', 80], ['{PageUp}', 80], ['{End}', 500], ['{Home}', 0]] as const) {
      const other = render(<Price defaultValue={25} />)
      slider().focus()
      expect([key, await press(key)]).toEqual([key, [value]])
      other.unmount()
    }
    const steps = render(<Slider label="Size" defaultValue={0} step={30} onValueCommitted={commit} />)
    slider('Size').focus()
    // 100 is the maximum, and it is not a full step.
    expect(await press('{End}', '{ArrowLeft}', '{ArrowLeft}', '{End}', '{ArrowRight}')).toEqual([100, 90, 60, 100, 100])
    steps.unmount()
    render(<Slider label="Distance" defaultValue={[0.1 + 0.2, 0.95]} max={1} step={0.1} onValueCommitted={commit} />)
    slider('Distance Minimum').focus()
    // 0.1 + 0.2 is a little more than 0.3, and it is on a full step.
    expect(await press('{ArrowLeft}')).toEqual([0.2])
    slider('Distance Maximum').focus()
    expect(await press('{ArrowLeft}', '{ArrowLeft}')).toEqual([0.9, 0.8])
    expect(committed).toEqual([30, 40, 100, 90, 60, 100, [0.2, 0.95], [0.2, 0.9], [0.2, 0.8]])
  })

  it('slider/larger-step: a tenth of the distance in full steps, two steps or more, or the step of the app', async () => {
    const { unmount } = render(<Slider label="Text size" defaultValue={2} min={1} max={5} />)
    slider('Text size').focus()
    expect(await press('{PageUp}')).toEqual([4])
    unmount()
    const zoom = render(<Slider label="Zoom" defaultValue={0.5} min={0.5} max={3.5} step={0.1} />)
    slider('Zoom').focus()
    expect(await press('{PageUp}', '{PageUp}')).toEqual([0.8, 1.1])
    zoom.unmount()
    render(<Price largeStep={100} />)
    slider().focus()
    expect(await press('{PageUp}')).toEqual([340])
  })

  it('slider/direction: in right-to-left, the left arrow key increases the value, and the up arrow key does too', async () => {
    render(
      <div dir="rtl">
        <Price />
      </div>,
    )
    slider().focus()
    expect(await press('{ArrowLeft}', '{ArrowRight}', '{ArrowUp}', '{ArrowDown}')).toEqual([250, 240, 250, 240])
  })

  it('slider/disabled: the slider does not change and gets no focus, and the help text tells why', async () => {
    const onValueChange = vi.fn()
    const user = userEvent.setup()
    render(<Price disabled help="Only items below this price show." disabledReason="Select a category first." onValueChange={onValueChange} />)
    await user.tab()
    expect(document.activeElement).toBe(document.body)
    await user.click(screen.getByText('Maximum price'))
    await user.keyboard('{ArrowRight}')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(slider().disabled).toBe(true)
    expect(part('help')?.textContent).toBe('Select a category first.')
  })

  it('slider/disabled-focus: a slider that becomes disabled keeps the focus, and it does not change', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const events: MomentEvent[] = []
    const sample = (disabled: boolean) => (
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Form>
          <Price stepped name="max" disabled={disabled} onValueChange={onValueChange} onValueCommitted={onValueCommitted} />
        </Form>
      </MomentProvider>
    )
    const { rerender } = render(sample(false))
    slider().focus()
    rerender(sample(true))
    expect([document.activeElement, slider().getAttribute('aria-disabled'), part('target')?.closest('[data-disabled]')]).toEqual([
      slider(),
      'true',
      document.querySelector('[data-mono="slider"]'),
    ])
    expect(await press('{ArrowRight}', '{End}')).toEqual([240, 240])
    expect([onValueChange.mock.calls, onValueCommitted.mock.calls, events, sent('max')]).toEqual([[], [], [], []])
    // The app enables the slider again, and the user continues.
    rerender(sample(false))
    expect(slider().getAttribute('aria-disabled')).toBeNull()
    expect(await press('{ArrowRight}')).toEqual([250])
    // When the focus goes out, the slider is a usual disabled slider.
    rerender(sample(true))
    await userEvent.tab()
    expect([slider().disabled, slider().getAttribute('aria-disabled')]).toEqual([true, null])
  })

  it('slider/form: the form sends the value, the two values of a range, and no value of a disabled slider', async () => {
    render(
      <Form>
        <Price name="max" />
        <Range name="price" />
        <Slider label="Distance" name="distance" disabled />
      </Form>,
    )
    slider().focus()
    await press('{ArrowRight}')
    expect([sent('max'), sent('price'), sent('distance')]).toEqual([['250'], ['100', '400'], []])
  })

  it('slider/form: the form sends the value that shows, also when the value or the maximum is not on a full step', async () => {
    render(
      <Form>
        <Slider label="Weight" name="weight" defaultValue={25} step={10} />
        <Slider label="Share" name="share" defaultValue={33.33} />
        <Slider label="Size" name="size" step={30} />
        <Range name="price" min={5} defaultValue={[5, 305]} />
        <Slider label="High" name="high" defaultValue={900} />
      </Form>,
    )
    slider('Size').focus()
    await press('{End}')
    slider('Price Maximum').focus()
    await press('{End}')
    expect(now()).toEqual([25, 33.33, 100, 5, 500, 100])
    expect(['weight', 'share', 'size', 'price', 'high'].map(sent)).toEqual([['25'], ['33.33'], ['100'], ['5', '500'], ['100']])
  })

  it('slider/form: a slider outside its form sends its value to the form with the id', () => {
    render(
      <>
        <form id="filters" aria-label="Filters" />
        <Price name="max" form="filters" />
      </>,
    )
    expect(sent('max')).toEqual(['240'])
  })

  it('slider/reset: a reset brings the start value back, on the screen and in the form, and emits no moment', async () => {
    const onValueChange = vi.fn()
    const onRange = vi.fn()
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Form>
          <Price name="max" stepped onValueChange={onValueChange} />
          <Range name="price" onValueChange={onRange} />
          <Slider label="Distance" name="distance" min={5} />
        </Form>
      </MomentProvider>,
    )
    slider().focus()
    await press('{End}')
    slider('Price Minimum').focus()
    await press('{ArrowRight}')
    slider('Distance').focus()
    await press('{End}')
    events.length = 0
    onValueChange.mockClear()
    onRange.mockClear()
    await reset()
    expect(now()).toEqual([240, 100, 400, 5])
    expect([...document.querySelectorAll('[data-part="value"]')].map((el) => el.textContent)).toEqual(['\u20ac240', '\u20ac100 \u2013 \u20ac400', '5'])
    expect(['max', 'price', 'distance'].map(sent)).toEqual([['240'], ['100', '400'], ['5']])
    expect([onValueChange.mock.calls, onRange.mock.calls, events]).toEqual([[[240]], [[[100, 400]]], []])
    // A second reset changes nothing, thus the app gets nothing.
    await reset()
    expect([onValueChange, onRange].map((handler) => handler.mock.calls.length)).toEqual([1, 1])
    // The text on the screen follows the value after a reset.
    await press('{Home}', '{ArrowRight}')
    expect(slider('Distance').closest('[data-mono]')?.querySelector('[data-part="value"]')?.textContent).toBe('6')
  })

  it('slider/reset: an app that gives a new pair at each render gets the start values, and a value that the app sets stays', async () => {
    const changes: unknown[] = []
    function App({ own }: { own?: number }) {
      const [resets, setResets] = useState(0)
      const [[low, high], setPrice] = useState([100, 400])
      return (
        <Form
          onReset={() => {
            setResets(resets + 1)
            if (own !== undefined) setPrice([own, 400])
          }}
        >
          <Range
            name="price"
            defaultValue={undefined}
            value={[low as number, high as number]}
            onValueChange={(next) => {
              changes.push(next)
              setPrice(next)
            }}
          />
          <p data-testid="resets">{resets}</p>
        </Form>
      )
    }
    const { unmount } = render(<App />)
    slider('Price Minimum').focus()
    await press('{ArrowRight}')
    await reset()
    expect([now(), changes, screen.getByTestId('resets').textContent]).toEqual([[100, 400], [[110, 400], [100, 400]], '1'])
    unmount()
    render(<App own={200} />)
    slider('Price Minimum').focus()
    await press('{ArrowRight}')
    await reset()
    expect(now()).toEqual([200, 400])
    // The handler of the app then changes nothing: its value is the start value, and not the value of the first render.
    await reset()
    expect(now()).toEqual([200, 400])
    slider('Price Minimum').focus()
    await press('{ArrowRight}')
    await reset()
    expect([now(), changes.slice(2)]).toEqual([[200, 400], [[110, 400], [210, 400]]])
  })

  it('slider/keyboard: an app that keeps the value keeps the thumb, and each key calls the two handlers one time', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    render(<Price value={240} onValueChange={onValueChange} onValueCommitted={onValueCommitted} />)
    slider().focus()
    expect(await press('{ArrowRight}')).toEqual([240])
    expect([onValueChange.mock.calls, onValueCommitted.mock.calls]).toEqual([[[250]], [[250]]])
  })

  it('the ref gives the thumb, the attributes of the app are on the root, and each thumb has the description', () => {
    const ref = vi.fn((element: HTMLInputElement | null) => void element)
    const { container, rerender } = render(<Price ref={ref} id="price" className="own" data-testid="slider" aria-describedby="note" />)
    const root = container.firstElementChild as HTMLElement
    expect([ref.mock.calls, root.id, root.classList.contains('own'), root.dataset.testid]).toEqual([[[slider()]], 'price', true, 'slider'])
    expect(slider().getAttribute('aria-describedby')).toBe('note')
    rerender(<Range ref={ref} />)
    expect(ref.mock.calls.at(-1)).toEqual([slider('Price Minimum')])
  })

  it('onFocus and onBlur tell when the focus comes into the slider and goes out of it, not between two thumbs', async () => {
    const calls: string[] = []
    const user = userEvent.setup()
    render(<Range onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />)
    await user.tab()
    // Base UI shows the focus ring again after a key: it moves the focus out of the thumb and back.
    await user.keyboard('{ArrowRight}')
    await user.tab()
    expect(calls).toEqual(['focus'])
    await user.tab()
    expect(calls).toEqual(['focus', 'blur'])
  })

  it('slider/range: the types keep a number and a pair apart', () => {
    const one: SliderProps = { label: 'Volume', defaultValue: 4, onValueChange: (v: number) => void v }
    const two: SliderProps<[number, number]> = { label: 'Price', defaultValue: [1, 2], onValueChange: (v: [number, number]) => void v }
    // @ts-expect-error A range has two values, not three.
    const wrong: SliderProps<readonly [number, number]> = { label: 'Price', defaultValue: [1, 2, 3] }
    expect([one, two, wrong]).toHaveLength(3)
  })

  it('slider/moment: a key emits snap only on a slider with steps that the user can feel, and no other moment', async () => {
    const events: MomentEvent[] = []
    const steps = { label: 'Text size', min: 1, max: 5, defaultValue: 4, stepped: true }
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Price />
        <Slider {...steps} />
        <Slider {...steps} label="Line height" disabled />
      </MomentProvider>,
    )
    slider().focus()
    await press('{ArrowRight}', '{End}')
    expect(events).toEqual([])
    slider('Text size').focus()
    // The second key is at the maximum: no change, thus no moment.
    await press('{ArrowRight}', '{ArrowRight}')
    expect(events).toEqual([{ moment: 'snap', variant: undefined, source: 'slider' }])
  })

  it('slider/no-direct-feedback: a change starts no vibration and no audio', async () => {
    const feedback = watchFeedback()
    render(<Price stepped />)
    slider().focus()
    await press('{ArrowRight}')
    feedback.expectNone()
  })
})
