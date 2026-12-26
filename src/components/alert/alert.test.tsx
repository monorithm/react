// The tests of the Alert and the banner. Each name starts with the id of a clause of ir/contracts/alert.json. The
// browser test (test/browser/alert.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, StrictMode, useState } from 'react'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { type Clause, contract as loadContract } from '@monorithm/react/test/contract'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { EDGE } from '@monorithm/react/lib/forced-colors'
import { type MomentEvent } from '@monorithm/react/lib/moments'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { Alert } from './alert'
import { AlertStack, type AlertStackProps, type AlertStackBanner } from './alert.stack'

const contract = loadContract('alert')
const clause = (id: string) => contract.clauses.find((c) => c.id === id) as (Clause & { classes?: string[] }) | undefined
const level = (id: string) => clause(id)?.level

const Offline = () => (
  <svg viewBox="0 0 24 24" data-icon="offline">
    <path d="M3 3l18 18" />
  </svg>
)
const root = (container: HTMLElement) => container.querySelector('[data-mono="alert"]') as HTMLElement
const part = (container: HTMLElement, name: string) => container.querySelector(`[data-part="${name}"]`) as HTMLElement

afterEach(() => {
  vi.useRealTimers()
})

describe('Alert', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set([
      'alert/role', 'alert/announce', 'alert/danger-use', 'alert/title', 'alert/tone-sign', 'alert/icon', 'alert/icon-style',
      'alert/fill', 'alert/contrast', 'alert/density', 'alert/density-values', 'alert/text-color', 'alert/shape',
      'alert/padding', 'alert/gaps', 'alert/direction', 'alert/no-focus-move', 'alert/keyboard', 'alert/focus',
      'alert/target', 'alert/action', 'alert/action-solves', 'alert/close', 'alert/close-name', 'alert/blocking',
      'alert/time', 'alert/hover', 'alert/press', 'alert/disabled', 'alert/in-flow', 'alert/no-cover',
      'alert/banner-position', 'alert/banner-max', 'alert/show-again', 'alert/use', 'alert/motion', 'alert/reduced-motion',
      'alert/moment', 'alert/button-moment', 'alert/no-direct-feedback', 'alert/phone', 'alert/car', 'alert/watch', 'alert/xr',
      'alert/stack-max', 'alert/stack-order', 'alert/stack-arrival', 'alert/stack-role', 'alert/stack-close', 'alert/stack-focus',
      'alert/stack-again', 'alert/stack-gap', 'alert/stack-moment', 'alert/align', 'alert/long-word', 'alert/action-space', 'alert/focus-stays',
      'alert/forced-colors',
    ])
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('alert/role: a danger alert and a danger banner have the alert role; the other tones have the status role', () => {
    render(
      <div>
        <Alert tone="danger" title="Payment failed" text="The bank did not accept the card." />
        <Alert variant="banner" tone="danger" title="Payment did not complete" text="Pay the invoice to send orders." />
        {(['info', 'success', 'warning'] as const).map((t) => (
          <Alert key={t} tone={t} title={`Inline ${t}`} text="Text" />
        ))}
        {(['info', 'success', 'warning'] as const).map((t) => (
          <Alert key={t} variant="banner" tone={t} title={`Banner ${t}`} text="Text" />
        ))}
        <Alert variant="banner" tone="neutral" icon={<Offline />} title="You are offline" text="Changes save when you connect." />
      </div>,
    )
    expect(screen.getAllByRole('alert').map((e) => e.textContent)).toEqual([
      'Payment failedThe bank did not accept the card.',
      'Payment did not completePay the invoice to send orders.',
    ])
    expect(screen.getAllByRole('status')).toHaveLength(7)
  })

  it('alert/role: axe finds no violation in each variant and tone, with an action, a close button, and a disabled action', async () => {
    const { container } = render(
      <div>
        {(['info', 'success', 'warning', 'danger'] as const).map((t) => (
          <Alert key={t} tone={t} title={`Inline ${t}`} text="Text" action={{ label: `Fix ${t}` }} />
        ))}
        {(['info', 'success', 'warning', 'danger'] as const).map((t) => (
          <Alert
            key={t}
            variant="banner"
            tone={t}
            title={`Banner ${t}`}
            text="Text"
            secondLine="Second line"
            action={{ label: `Open ${t}` }}
            onDismiss={() => {}}
            dismissLabel={`Close ${t}`}
          />
        ))}
        <Alert variant="banner" tone="neutral" icon={<Offline />} title="You are offline" text="Text" onDismiss={() => {}} dismissLabel="Close" />
        <Alert variant="banner" tone="danger" blocking title="Account limited" text="Add an ID." action={{ label: 'Add ID' }} />
        <Alert tone="warning" title="Low stock" text="Add stock first." action={{ label: 'Update stock', disabled: true, disabledReason: 'No stock' }} />
        <Alert variant="banner" tone="warning" actionBelow title="Quote expired" text="Text" action={{ label: 'Get quote' }} onDismiss={() => {}} dismissLabel="Close quote" />
      </div>,
    )
    expect(await violations(container)).toEqual([])
  })

  it('alert/announce: the region has the title and the text, not the buttons; the roles are assertive for danger and polite for the others', () => {
    const { rerender } = render(
      <Alert variant="banner" tone="danger" title="Payment failed" text="Try a different card." action={{ label: 'Try again' }} onDismiss={() => {}} dismissLabel="Close" />,
    )
    const region = screen.getByRole('alert')
    // The alert role is assertive and atomic; the status role is polite and atomic (WAI-ARIA 1.2). No live attribute changes them.
    expect(region.hasAttribute('aria-live')).toBe(false)
    expect(region.hasAttribute('aria-atomic')).toBe(false)
    expect(within(region).queryAllByRole('button')).toEqual([])
    expect(region.textContent).toBe('Payment failedTry a different card.')
    // One time: a new render does not change the content of the region, thus the screen reader does not speak it again.
    rerender(
      <Alert variant="banner" tone="danger" title="Payment failed" text="Try a different card." action={{ label: 'Try again' }} onDismiss={() => {}} dismissLabel="Close" />,
    )
    expect(screen.getByRole('alert')).toBe(region)
    expect(region.textContent).toBe('Payment failedTry a different card.')
  })

  it('alert/danger-use: the use of the danger tone is a rule for the screen (review)', () => {
    // A component cannot know if the user must do an action. The review of a screen examines it.
    expect(level('alert/danger-use')).toBe('SHOULD')
  })

  it('alert/title: the title is necessary and comes first in the region; its words are a rule for the author (review)', () => {
    // @ts-expect-error alert/title: an alert has a title.
    const untitled = <Alert text="The bank did not accept the card." />
    expect(untitled).toBeTruthy()
    const { container } = render(<Alert tone="danger" title="Payment failed" text="The bank did not accept the card." />)
    const body = part(container, 'body')
    expect([...body.children].map((e) => e.getAttribute('data-part'))).toEqual(['title', 'text'])
    expect(part(container, 'title').textContent).toBe('Payment failed')
  })

  it('alert/tone-sign: each tone has a different icon, and the title shows the result', () => {
    const shapes = (['info', 'success', 'warning', 'danger'] as const).map((t) => {
      const { container, unmount } = render(<Alert tone={t} title={`Result ${t}`} text="Text" />)
      const shape = part(container, 'icon').innerHTML
      expect(part(container, 'title').textContent).toBe(`Result ${t}`)
      unmount()
      return shape
    })
    expect(new Set(shapes).size).toBe(4)
  })

  it('alert/icon: info has info, success has success, warning has warning, danger has error; a neutral banner has its own icon', () => {
    const icons = (['info', 'success', 'warning', 'danger'] as const).map((t) => {
      const { container, unmount } = render(<Alert tone={t} title="Title" text="Text" />)
      const name = part(container, 'icon').querySelector('svg')?.getAttribute('data-icon')
      unmount()
      return name
    })
    expect(icons).toEqual(['info', 'success', 'warning', 'error'])
    const { container } = render(<Alert variant="banner" tone="neutral" icon={<Offline />} title="You are offline" text="Text" />)
    expect(part(container, 'icon').querySelector('svg')?.getAttribute('data-icon')).toBe('offline')
    // @ts-expect-error alert/icon: a neutral banner needs the icon of its message.
    const noIcon = <Alert variant="banner" tone="neutral" title="You are offline" text="Text" />
    // @ts-expect-error alert/icon: only a neutral banner takes an icon. The other tones have the icon of the tone.
    const ownIcon = <Alert tone="info" icon={<Offline />} title="Next payout" text="Text" />
    expect([noIcon, ownIcon]).toHaveLength(2)
  })

  it('alert/icon-style: the icon is hidden from assistive technology, with the icon size and the text color of the tone (measured in Chrome)', () => {
    const { container } = render(<Alert tone="warning" title="Low stock" text="Text" />)
    const icon = part(container, 'icon')
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.className).toContain('text-mono-warning-text')
    expect(icon.className).toContain('h-lh')
    expect(icon.firstElementChild?.className).toContain('size-(--mono-size-icon)')
  })

  it('alert/fill: the soft fill of the tone; a neutral banner has the selected fill (measured in Chrome)', () => {
    const fills = (['info', 'success', 'warning', 'danger'] as const).map((t) => {
      const { container, unmount } = render(<Alert tone={t} title="Title" text="Text" />)
      const c = part(container, 'container').className
      unmount()
      return c.split(' ').find((n) => n.startsWith('bg-'))
    })
    expect(fills).toEqual(['bg-mono-accent-soft', 'bg-mono-success-soft', 'bg-mono-warning-soft', 'bg-mono-danger-soft'])
    const { container } = render(<Alert variant="banner" tone="neutral" icon={<Offline />} title="Offline" text="Text" />)
    expect(part(container, 'container').className).toContain('bg-mono-selected')
    expect(part(container, 'container').className).not.toMatch(/shadow|ring|border/)
  })

  it('alert/contrast, alert/density, alert/density-values, alert/text-color: the type classes (measured in Chrome)', () => {
    const { container } = render(
      <div>
        <Alert title="Inline" text="Inline text" />
        <Alert variant="banner" title="Banner" text="Banner text" secondLine="Second line" />
      </div>,
    )
    const [inline, banner] = [...container.querySelectorAll('[data-mono="alert"]')] as HTMLElement[]
    const cls = (el: HTMLElement | undefined, name: string) => (el?.querySelector(`[data-part="${name}"]`) as HTMLElement).className
    expect(cls(inline, 'title')).toBe('text-mono-body font-mono-strong text-mono-fg-strong')
    expect(cls(inline, 'text')).toBe('text-mono-small text-mono-fg-2')
    expect(cls(banner, 'text')).toBe('text-mono-body text-mono-fg')
    expect(cls(banner, 'second-line')).toBe('text-mono-small text-mono-fg-2')
  })

  it('alert/shape, alert/padding, alert/gaps: the radius, the padding, and the gaps come from the geometry (measured in Chrome)', () => {
    const { container } = render(
      <div>
        <Alert title="Inline" text="Text" />
        <Alert variant="banner" title="Banner" text="Text" />
      </div>,
    )
    const [inline, banner] = [...container.querySelectorAll('[data-part="container"]')].map((e) => e.className)
    expect(inline).toContain('rounded-mono-lg')
    expect(inline).toContain('px-(--mono-alert-inline-padding-inline)')
    expect(banner).toContain('rounded-(--mono-alert-banner-radius)')
    expect(banner).toContain('ps-(--mono-alert-banner-padding-start)')
    expect(banner).toContain('pe-(--mono-alert-banner-padding-end)')
  })

  it('alert/align and alert/long-word: the buttons start at the line of the title, and a long word can go to the next line (measured in Chrome)', () => {
    for (const actionBelow of [false, true]) {
      const { container, unmount } = render(<Alert actionBelow={actionBelow} title="Offline" text="Text" action={{ label: 'Retry' }} />)
      expect(part(container, 'container').className).toMatch(/(^| )items-start( |$)/)
      expect(part(container, 'container').className).not.toContain('items-center')
      expect(part(container, 'body').className).toContain('wrap-anywhere')
      unmount()
    }
  })

  it('alert/role: the description arrives at the message, and the ref and the other attributes at the root', () => {
    const ref = createRef<HTMLDivElement>()
    const { container } = render(<Alert ref={ref} id="offline" className="own" data-testid="alert" aria-describedby="note" title="Offline" text="Text" />)
    expect(screen.getByRole('status').getAttribute('aria-describedby')).toBe('note')
    expect([ref.current, screen.getByTestId('alert')]).toEqual([root(container), root(container)])
    expect([root(container).id, root(container).classList.contains('own')]).toEqual(['offline', true])
  })

  it('alert/direction: the icon comes first and the buttons come last in the DOM, on the logical sides (measured in Chrome)', () => {
    const { container } = render(
      <Alert variant="banner" title="Offline" text="Text" action={{ label: 'Retry' }} onDismiss={() => {}} dismissLabel="Close" />,
    )
    // The parts of the alert, not the parts in the buttons.
    const order = [...container.querySelectorAll('[data-part]')].filter((e) => !e.closest('button')).map((e) => e.getAttribute('data-part'))
    expect(order).toEqual(['container', 'icon', 'content', 'message', 'body', 'title', 'text', 'action', 'close'])
  })

  it('alert/no-focus-move: when an alert shows, the focus stays on the current element', async () => {
    function Page() {
      const [shown, setShown] = useState(false)
      return (
        <div>
          <button type="button" onClick={() => setShown(true)}>
            Pay
          </button>
          {shown ? (
            <Alert variant="banner" tone="danger" title="Payment failed" text="Text" action={{ label: 'Try again' }} onDismiss={() => {}} dismissLabel="Close" />
          ) : null}
        </div>
      )
    }
    render(<Page />)
    const pay = screen.getByRole('button', { name: 'Pay' })
    const user = userEvent.setup()
    await user.click(pay)
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(document.activeElement).toBe(pay)
  })

  it('alert/keyboard: the action and the close button are in the focus order at the position of the alert; Enter and Space press them', async () => {
    const onAction = vi.fn()
    const onDismiss = vi.fn()
    render(
      <div>
        <button type="button">Before</button>
        <Alert variant="banner" tone="warning" title="Offline" text="Text" action={{ label: 'Retry', onClick: onAction }} onDismiss={onDismiss} dismissLabel="Close" />
        <button type="button">After</button>
      </div>,
    )
    const user = userEvent.setup()
    const names: (string | null)[] = []
    for (let i = 0; i < 4; i++) {
      await user.tab()
      names.push(document.activeElement?.textContent || document.activeElement?.getAttribute('aria-label') || null)
    }
    expect(names).toEqual(['Before', 'Retry', 'Close', 'After'])
    screen.getByRole('button', { name: 'Retry' }).focus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onAction).toHaveBeenCalledTimes(2)
    screen.getByRole('button', { name: 'Close' }).focus()
    await user.keyboard(' ')
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('alert/focus: the action and the close button have the focus ring of the language for keyboard focus (measured in Chrome)', () => {
    render(<Alert variant="banner" title="Offline" text="Text" action={{ label: 'Retry' }} onDismiss={() => {}} dismissLabel="Close" />)
    for (const b of screen.getAllByRole('button')) expect(b.className).toContain('focus-visible:outline-solid')
  })

  it('alert/target: the action and the close button extend their target to the minimum target (measured in Chrome)', () => {
    render(<Alert variant="banner" title="Offline" text="Text" action={{ label: 'Retry' }} onDismiss={() => {}} dismissLabel="Close" />)
    for (const b of screen.getAllByRole('button')) expect(b.className).toContain('after:min-h-(--mono-size-target-min)')
  })

  it('alert/action: one action, a small button with the label of the step: outline in an inline alert, secondary in a banner', async () => {
    const onClick = vi.fn()
    render(<Alert tone="danger" title="Payment failed" text="Text" action={{ label: 'Try again', onClick }} />)
    const button = screen.getByRole('button', { name: 'Try again' })
    expect(button.getAttribute('data-mono')).toBe('button')
    expect(button.getAttribute('data-size')).toBe('sm')
    expect(button.getAttribute('data-variant')).toBe('outline')
    expect(button.getAttribute('type')).toBe('button')
    await userEvent.setup().click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
    // A banner has a button with a fill: the border of an outline button is almost not visible on the fill of the tone.
    render(<Alert variant="banner" title="Account limited" text="Text" action={{ label: 'Add an ID' }} />)
    const { variant, size } = screen.getByRole('button', { name: 'Add an ID' }).dataset
    expect([variant, size]).toEqual(['secondary', 'sm'])
    // @ts-expect-error alert/action: an alert has one action or no action, not a list.
    const two = <Alert title="Payment failed" text="Text" action={[{ label: 'Try again' }, { label: 'Help' }]} />
    expect(two).toBeTruthy()
  })

  it('alert/action-solves: the choice of the action is a rule for the screen (review)', () => {
    expect(level('alert/action-solves')).toBe('SHOULD')
  })

  it('alert/close: the close button of a banner is a small ghost icon button at the end side; a press closes the banner', async () => {
    const onDismiss = vi.fn()
    const { container } = render(
      <Alert variant="banner" tone="warning" title="Offline" text="Text" action={{ label: 'Retry' }} onDismiss={onDismiss} dismissLabel="Close" />,
    )
    const close = screen.getByRole('button', { name: 'Close' })
    expect(close.getAttribute('data-mono')).toBe('icon-button')
    expect(close.getAttribute('data-variant')).toBe('ghost')
    expect(close.getAttribute('data-size')).toBe('sm')
    expect(part(container, 'container').lastElementChild).toBe(part(container, 'close'))
    await userEvent.setup().click(close)
    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(container.querySelector('[data-mono="alert"]')).toBeNull()
  })

  it('alert/close: when the app removes the banner during its exit, onDismiss is not called', async () => {
    let finish = () => {}
    const finished = new Promise<void>((resolve) => {
      finish = resolve
    })
    Object.defineProperty(HTMLElement.prototype, 'getAnimations', { value: () => [{ finished }], configurable: true })
    onTestFinished(() => void Reflect.deleteProperty(HTMLElement.prototype, 'getAnimations'))
    const onDismiss = vi.fn()
    const { unmount } = render(<Alert variant="banner" title="Offline" text="Text" onDismiss={onDismiss} dismissLabel="Close" />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Close' }))
    unmount()
    await act(async () => finish())
    expect(onDismiss).not.toHaveBeenCalled()
  })

  it('alert/close: the banner closes after its exit transition (data-ending-style), then calls onDismiss', async () => {
    let finish = () => {}
    const finished = new Promise<void>((resolve) => {
      finish = resolve
    })
    const getAnimations = vi.fn(() => [{ finished } as unknown as Animation])
    Object.defineProperty(HTMLElement.prototype, 'getAnimations', { value: getAnimations, configurable: true })
    try {
      const onDismiss = vi.fn()
      const { container } = render(<Alert variant="banner" title="Offline" text="Text" onDismiss={onDismiss} dismissLabel="Close" />)
      await userEvent.setup().click(screen.getByRole('button', { name: 'Close' }))
      expect(root(container).hasAttribute('data-ending-style')).toBe(true)
      expect(onDismiss).not.toHaveBeenCalled()
      await act(async () => finish())
      expect(container.querySelector('[data-mono="alert"]')).toBeNull()
      expect(onDismiss).toHaveBeenCalledTimes(1)
    } finally {
      delete (HTMLElement.prototype as { getAnimations?: unknown }).getAnimations
    }
  })

  it('alert/focus-stays: when a banner with the focus goes away, the focus goes to the nearest control of the page', async () => {
    const user = userEvent.setup()
    /** The app removes the danger alert at the press on its action. */
    function Page({ onDismiss }: { onDismiss?: () => void }) {
      const [failed, setFailed] = useState(true)
      return (
        <>
          <button type="button">Before</button>
          <Alert variant="banner" title="New version" text="Text" onDismiss={() => onDismiss?.()} dismissLabel="Close" />
          <button type="button">Between</button>
          {failed ? <Alert tone="danger" title="Payment failed" text="Text" action={{ label: 'Try again', onClick: () => setFailed(false) }} /> : null}
        </>
      )
    }
    const button = (name: string) => screen.getByRole('button', { name })
    const { unmount } = render(<Page />)
    button('Close').focus()
    await user.keyboard('{Enter}')
    expect([screen.queryByText('New version'), document.activeElement]).toEqual([null, button('Between')])
    button('Try again').focus()
    await user.keyboard('{Enter}')
    // There is no next control, thus the previous one.
    expect([screen.queryByText('Payment failed'), document.activeElement]).toEqual([null, button('Between')])
    unmount()
    // The app knows a better place.
    render(<Page onDismiss={() => button('Before').focus()} />)
    button('Close').focus()
    await user.keyboard('{Enter}')
    expect([screen.queryByText('New version'), document.activeElement]).toEqual([null, button('Before')])
  })

  /** The browser does not show the focus ring after a press with a pointer. */
  const withPointer = async (press: () => Promise<void>) => {
    const matches = Element.prototype.matches
    const spy = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
      return selector === ':focus-visible' ? false : matches.call(this, selector)
    })
    await press()
    spy.mockRestore()
  }

  it('alert/focus-stays: after a press with a pointer, the focus goes to the page around the banner, and not to a control', async () => {
    const pay = vi.fn()
    render(
      <main>
        <Alert variant="banner" title="New version" text="Text" onDismiss={() => {}} dismissLabel="Close" />
        <button type="button" onClick={pay}>
          Pay now
        </button>
      </main>,
    )
    await withPointer(() => userEvent.click(screen.getByRole('button', { name: 'Close' })))
    expect([screen.queryByText('New version'), document.activeElement]).toEqual([null, screen.getByRole('main')])
    await userEvent.keyboard(' ')
    expect(pay).not.toHaveBeenCalled()
  })

  it('alert/focus-stays: when only the action goes away, the focus goes to the alert', async () => {
    function Payment() {
      const [tries, setTries] = useState(true)
      return (
        <>
          <Alert tone="danger" title={tries ? 'Payment failed' : 'Call the bank'} text="Text" action={tries ? { label: 'Try again', onClick: () => setTries(false) } : undefined} />
          <button type="button">After</button>
        </>
      )
    }
    const { container } = render(<Payment />)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect([screen.getByText('Call the bank').isConnected, document.activeElement]).toEqual([true, root(container)])
    await userEvent.tab()
    expect([document.activeElement, root(container).hasAttribute('tabindex')]).toEqual([screen.getByRole('button', { name: 'After' }), false])
  })

  it('alert/motion: after the first frames, the alert is marked, thus its entrance does not start again', async () => {
    const { container } = render(<Alert title="Next payout" text="Text" />)
    expect(root(container).hasAttribute('data-entered')).toBe(false)
    await vi.waitFor(() => expect(root(container).hasAttribute('data-entered')).toBe(true))
  })

  it('alert/announce, alert/phone: a change of the layout keeps the region of the message and the focus', () => {
    const view = (actionBelow?: boolean) => (
      <Alert variant="banner" tone="danger" actionBelow={actionBelow} title="Payment failed" text="Text" action={{ label: 'Try again' }} onDismiss={() => {}} dismissLabel="Close" />
    )
    const { rerender } = render(view())
    const region = screen.getByRole('alert')
    const action = screen.getByRole('button', { name: 'Try again' })
    action.focus()
    for (const actionBelow of [true, false]) {
      rerender(view(actionBelow))
      expect([screen.getByRole('alert'), document.activeElement]).toEqual([region, action])
    }
  })

  it('alert/time: a banner that the user closed shows the next message of a queue, and it tells it', async () => {
    const queue = [
      { title: 'New version', text: 'Text' },
      { tone: 'danger', title: 'Payment failed', text: 'Text' },
      { title: 'New version', text: 'Text' },
    ] as const
    const events: string[] = []
    function Queue() {
      const [at, setAt] = useState(0)
      return <Alert variant="banner" {...queue[at]!} onDismiss={() => setAt((n) => Math.min(n + 1, queue.length - 1))} dismissLabel="Close" />
    }
    render(
      <MomentProvider onMoment={({ source, moment }) => void (source === 'alert' && events.push(moment))}>
        <Queue />
      </MomentProvider>,
    )
    const close = () => userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await close()
    expect([screen.getByRole('alert').textContent, events]).toEqual(['Payment failedText', ['error']])
    await close()
    expect(screen.getByRole('status').textContent).toBe('New versionText')
    // The same message stays closed.
    await close()
    expect([screen.queryByRole('status'), screen.queryByRole('alert')]).toEqual([null, null])
  })

  it('alert/time: a message that comes during the exit of the closed message shows, and onDismiss is for the closed message', async () => {
    let finish = () => {}
    const finished = new Promise<void>((resolve) => {
      finish = resolve
    })
    Object.defineProperty(HTMLElement.prototype, 'getAnimations', { value: () => [{ finished }], configurable: true })
    onTestFinished(() => void Reflect.deleteProperty(HTMLElement.prototype, 'getAnimations'))
    const told: string[] = []
    const message = (title: string) => <Alert variant="banner" title={title} text="Text" onDismiss={() => told.push(title)} dismissLabel="Close" />
    const { rerender } = render(message('First'))
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    rerender(message('Second'))
    await act(async () => finish())
    expect([screen.getByRole('status').textContent, told]).toEqual(['SecondText', ['First']])
  })

  it('alert/close-name: the close button has the dismiss label as its name; the icon adds nothing to it', () => {
    render(<Alert variant="banner" title="Offline" text="Text" onDismiss={() => {}} dismissLabel="Close" />)
    const close = screen.getByRole('button', { name: 'Close' })
    expect(close.getAttribute('aria-label')).toBe('Close')
    expect(close.textContent).toBe('')
    // @ts-expect-error alert/close-name: a banner that the user can close needs the name of the close button.
    const unnamed = <Alert variant="banner" title="Offline" text="Text" onDismiss={() => {}} />
    expect(unnamed).toBeTruthy()
  })

  it('alert/blocking: a banner about a blocking problem has no close button', () => {
    // @ts-expect-error alert/blocking: a blocking banner takes no close button.
    const dismissible = <Alert variant="banner" blocking onDismiss={() => {}} dismissLabel="Close" title="Account limited" text="Text" />
    render(dismissible)
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('Account limitedText')
  })

  it('alert/time: an alert does not close after a time; an inline alert has no close button', () => {
    vi.useFakeTimers()
    const onDismiss = vi.fn()
    render(
      <div>
        <Alert tone="warning" title="Quote expired" text="Get a new quote." />
        <Alert variant="banner" tone="success" title="Payout sent" text="Text" onDismiss={onDismiss} dismissLabel="Close" />
      </div>,
    )
    act(() => {
      vi.advanceTimersByTime(10 * 60 * 1000)
    })
    expect(screen.getAllByRole('status')).toHaveLength(2)
    expect(onDismiss).not.toHaveBeenCalled()
    // @ts-expect-error alert/time: an inline alert has no close button.
    const inline = <Alert title="Quote expired" text="Text" onDismiss={() => {}} dismissLabel="Close" />
    expect(inline).toBeTruthy()
  })

  it('alert/hover: the close button gets the hover fill on a fill and the strong icon color, only with hover (measured in Chrome)', () => {
    const { container } = render(<Alert variant="banner" title="Offline" text="Text" onDismiss={() => {}} dismissLabel="Close" />)
    const close = part(container, 'close').className
    expect(close).toContain('[--btn-label:var(--mono-color-role-fg-2)]')
    expect(close).toContain('hover:[--btn-label:var(--mono-color-role-fg-strong)]')
    expect(close).toContain('[&>button]:[--btn-fill-hover:var(--mono-color-role-hover-on-fill)]')
  })

  it('alert/forced-colors: the area with the fill has the edge, not the root, because the root has no outline while it has the focus (measured in Chrome)', () => {
    const { container } = render(<Alert title="Offline" text="Text" />)
    expect(part(container, 'container').className).toContain(EDGE)
    expect(root(container).className).not.toContain('outline')
  })

  it('alert/press: the close button scales with press-icon and the action with press (measured in Chrome)', () => {
    render(<Alert variant="banner" title="Offline" text="Text" action={{ label: 'Retry' }} onDismiss={() => {}} dismissLabel="Close" />)
    expect(screen.getByRole('button', { name: 'Retry' }).className).toContain('[--btn-press:var(--mono-scale-press)]')
    expect(screen.getByRole('button', { name: 'Close' }).className).toContain('[--btn-press:var(--mono-scale-press-icon)]')
  })

  it('alert/disabled: an alert has no disabled state; a disabled action stays in the focus order, does not act, and tells the cause', async () => {
    const onClick = vi.fn()
    render(<Alert tone="warning" title="Low stock" text="Add a product first." action={{ label: 'Update stock', onClick, disabled: true, disabledReason: 'Add a product first' }} />)
    const button = screen.getByRole('button', { name: 'Update stock', description: 'Add a product first' })
    expect(button.getAttribute('aria-disabled')).toBe('true')
    const user = userEvent.setup()
    await user.tab()
    expect(document.activeElement).toBe(button)
    await user.click(button)
    expect(onClick).not.toHaveBeenCalled()
    // @ts-expect-error alert/disabled: the alert has no disabled prop.
    const disabled = <Alert disabled title="Low stock" text="Text" />
    expect(disabled).toBeTruthy()
  })

  it('alert/in-flow and alert/no-cover: the alert has no fixed and no absolute position (measured in Chrome)', () => {
    const { container } = render(<Alert variant="banner" title="Offline" text="Text" />)
    expect(root(container).className).not.toMatch(/(^| )(fixed|absolute|sticky)( |$)/)
    expect(root(container).className).toContain('grid')
  })

  it('alert/banner-position, alert/banner-max, alert/show-again, alert/use: rules for the screen, not for one component (review)', () => {
    // A component cannot see the header of the page, the other banners, or the choice of the component. The review of a
    // screen examines them.
    for (const id of ['alert/banner-position', 'alert/banner-max', 'alert/show-again', 'alert/use']) expect(level(id)).toBe('SHOULD')
  })

  it('alert/motion: a banner and an inline warning alert expand, an inline danger alert fades, the others have no motion (measured in Chrome)', () => {
    const { container } = render(
      <div>
        <Alert variant="banner" tone="info" title="Banner" text="Text" />
        <Alert tone="warning" title="Warning" text="Text" />
        <Alert tone="danger" title="Danger" text="Text" />
        <Alert tone="info" title="Info" text="Text" />
        <Alert tone="success" title="Success" text="Text" />
      </div>,
    )
    const roots = [...container.querySelectorAll('[data-mono="alert"]')].map((e) => e.className)
    expect(roots.map((c) => (c.includes('[--alert-rows-hidden:0fr]') ? 'expand' : c.includes('[--alert-opacity-hidden:0]') ? 'fade' : 'none'))).toEqual([
      'expand',
      'expand',
      'fade',
      'none',
      'none',
    ])
    // No shake: the root has no translate and no animation.
    for (const c of roots) expect(c).not.toMatch(/translate|animate-/)
  })

  it('alert/reduced-motion: reduced motion replaces the expand with a fade in and a fade out (measured in Chrome)', () => {
    const { container } = render(<Alert variant="banner" title="Banner" text="Text" />)
    const c = root(container).className
    expect(c).toContain('motion-reduce:[--alert-rows-hidden:1fr]')
    expect(c).toContain('[[data-motion=reduced]_&]:[--alert-opacity-hidden:0]')
    expect(c).toContain('motion-reduce:data-[ending-style]:[--alert-fade-duration:var(--mono-duration-press)]')
  })

  it('alert/moment: at the first frame of its entrance, an alert emits the moment of its tone; info and neutral emit none', () => {
    const cases = [
      [<Alert tone="success" title="Payment confirmed" text="Text" />, [{ moment: 'success', variant: undefined, source: 'alert' }]],
      [<Alert variant="banner" tone="warning" title="Offline" text="Text" />, [{ moment: 'warning', variant: undefined, source: 'alert' }]],
      [<Alert tone="danger" title="Payment failed" text="Text" />, [{ moment: 'error', variant: undefined, source: 'alert' }]],
      [<Alert tone="info" title="Next payout" text="Text" />, []],
      [<Alert variant="banner" tone="neutral" icon={<Offline />} title="Offline" text="Text" />, []],
    ] as const
    for (const [node, want] of cases) {
      const onMoment = vi.fn<(e: MomentEvent) => void>()
      const { unmount } = render(<MomentProvider onMoment={onMoment}>{node}</MomentProvider>)
      expect(onMoment.mock.calls.map((c) => c[0])).toEqual(want)
      unmount()
    }
  })

  it('alert/moment: the moment comes when the alert shows, in a layout effect (before the paint); a new render and strict mode emit no second moment', async () => {
    const onMoment = vi.fn<(e: MomentEvent) => void>()
    const order: string[] = []
    function Page() {
      const [shown, setShown] = useState(false)
      const [count, setCount] = useState(0)
      return (
        <div>
          <button type="button" onClick={() => setShown(true)}>
            Pay
          </button>
          <button type="button" onClick={() => setCount(count + 1)}>
            Render
          </button>
          {shown ? <Alert tone="danger" title="Payment failed" text={`Attempt ${count}`} /> : null}
        </div>
      )
    }
    render(
      <StrictMode>
        <MomentProvider
          onMoment={(e) => {
            // The alert is in the DOM when the moment comes: the moment and the first frame are at the same time.
            order.push(`${e.moment}:${document.querySelector('[role="alert"]') ? 'in' : 'out'}`)
            onMoment(e)
          }}
        >
          <Page />
        </MomentProvider>
      </StrictMode>,
    )
    expect(onMoment).not.toHaveBeenCalled()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Pay' }))
    await user.click(screen.getByRole('button', { name: 'Render' }))
    expect(order).toEqual(['error:in'])
  })

  it('alert/button-moment: the action and the close button emit the moment press, as each button does', async () => {
    const onMoment = vi.fn<(e: MomentEvent) => void>()
    render(
      <MomentProvider onMoment={onMoment}>
        <Alert variant="banner" tone="info" title="Offline" text="Text" action={{ label: 'Retry' }} onDismiss={() => {}} dismissLabel="Close" />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onMoment.mock.calls.map((c) => c[0])).toEqual([
      { moment: 'press', variant: undefined, source: 'button' },
      { moment: 'press', variant: undefined, source: 'icon-button' },
    ])
  })

  it('alert/no-direct-feedback: the entrance and a press start no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<Alert variant="banner" tone="danger" title="Payment failed" text="Text" action={{ label: 'Try again' }} onDismiss={() => {}} dismissLabel="Close" />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    feedback.expectNone()
  })

  it('alert/phone: each layout has the same sequence: the message, the action, and the close button (measured in Chrome)', () => {
    for (const actionBelow of [undefined, true, false]) {
      const { container, unmount } = render(
        <Alert variant="banner" actionBelow={actionBelow} title="Offline" text="Text" action={{ label: 'Retry' }} onDismiss={() => {}} dismissLabel="Close" />,
      )
      expect(part(container, 'message').nextElementSibling).toBe(part(container, 'action'))
      expect(part(container, 'container').lastElementChild).toBe(part(container, 'close'))
      unmount()
    }
    expect(clause('alert/phone')?.classes).toEqual(['phone'])
  })

  it('alert/phone: with no actionBelow, a media query gives the layout of a banner, also in a stack, and not of an inline alert (measured in Chrome)', () => {
    const message = { title: 'Offline', text: 'Text', action: { label: 'Retry' } }
    const { container } = render(
      <>
        <Alert variant="banner" {...message} />
        <AlertStack banners={[{ id: 'offline', ...message }]} />
        <Alert {...message} />
        <Alert variant="banner" actionBelow {...message} />
        <AlertStack actionBelow={false} banners={[{ id: 'offline', ...message }]} />
      </>,
    )
    const columns = [...container.querySelectorAll('[data-part="content"]')].map((e) => [...e.classList].filter((name) => name.endsWith('flex-col')))
    expect(columns).toEqual([['max-mono-tablet:flex-col'], ['max-mono-tablet:flex-col'], [], ['flex-col'], []])
  })

  it('alert/car, alert/watch, alert/xr: rules for the platform of the class, not for the web (review)', () => {
    // A web page cannot know the class of the device. In a car, the platform shows its own alert. On a watch and in an XR
    // headset, the app puts the banner at the top of the list or of the window.
    expect(clause('alert/car')?.classes).toEqual(['car'])
    expect(clause('alert/watch')?.classes).toEqual(['watch'])
    expect(clause('alert/xr')?.classes).toEqual(['xr'])
  })

  describe('the stack of banners', () => {
    const danger: AlertStackBanner = { id: 'danger', tone: 'danger', title: 'Payment failed', text: 'Try again', action: { label: 'Try again' } }
    const warning: AlertStackBanner = { id: 'warning', tone: 'warning', title: 'Limited account', text: 'Add an ID', action: { label: 'Add an ID' } }
    const info: AlertStackBanner = { id: 'info', title: 'New version', text: 'It installs later', dismissible: true }
    const neutral: AlertStackBanner = { id: 'neutral', tone: 'neutral', icon: <Offline />, title: 'You are offline', text: 'Changes stay here' }
    const success: AlertStackBanner = { id: 'success', tone: 'success', title: 'Account verified', text: 'You can start', dismissible: true }
    const titles = () => [...document.querySelectorAll('[data-part="stack-item"] [data-part="title"]')].map((e) => e.textContent)
    const close = () => screen.getAllByRole('button', { name: 'Close' })[0] as HTMLElement
    /** The app gives its banners. It does not remove a closed banner. */
    const Stack = (props: Partial<AlertStackProps>) => <AlertStack banners={[success, neutral, info, warning, danger]} {...props} />

    it('alert/stack-max and alert/stack-order: two banners at most: danger, warning, info, neutral, success', () => {
      const all = [success, neutral, info, warning, danger]
      const { rerender } = render(<Stack />)
      expect(titles()).toEqual(['Payment failed', 'Limited account'])
      const expected = ['Payment failed', 'Limited account', 'New version', 'You are offline', 'Account verified']
      for (let n = 4; n >= 1; n -= 1) {
        rerender(<Stack banners={all.slice(0, n)} />)
        expect(titles()).toEqual(expected.slice(5 - n).slice(0, 2))
      }
    })

    it('alert/stack-order: banners with the same tone keep the sequence of the app', () => {
      render(<Stack banners={[{ ...info, id: 'b', title: 'B' }, { ...info, id: 'a', title: 'A' }]} />)
      expect(titles()).toEqual(['B', 'A'])
    })

    it('alert/stack-arrival: a danger banner goes to the top, and the last banner waits', () => {
      const { rerender } = render(<Stack banners={[warning, info]} />)
      rerender(<Stack banners={[warning, info, danger]} />)
      expect(titles()).toEqual(['Payment failed', 'Limited account'])
      rerender(<Stack banners={[warning, info]} />)
      expect(titles()).toEqual(['Limited account', 'New version'])
    })

    it('alert/stack-role: a region with a name, and no region with no banner; axe finds no violation', async () => {
      const { container, rerender } = render(<Stack />)
      expect(screen.getByRole('region', { name: 'Messages' })).toBeTruthy()
      expect(await violations(container)).toEqual([])
      rerender(<Stack banners={[]} />)
      expect(container.innerHTML).toBe('')
    })

    it('alert/stack-close: the stack removes the banner, tells the app, and shows the next banner', async () => {
      const onDismiss = vi.fn()
      const { rerender } = render(<Stack banners={[info, success, neutral]} onDismiss={onDismiss} />)
      expect(titles()).toEqual(['New version', 'You are offline'])
      await userEvent.click(close())
      expect(onDismiss).toHaveBeenCalledExactlyOnceWith('info')
      expect(titles()).toEqual(['You are offline', 'Account verified'])
      // The same message stays closed. After the app removes the message, a new message with this id shows again.
      rerender(<Stack banners={[info, neutral]} onDismiss={onDismiss} />)
      expect(titles()).toEqual(['You are offline'])
      rerender(<Stack banners={[neutral]} onDismiss={onDismiss} />)
      rerender(<Stack banners={[info, neutral]} onDismiss={onDismiss} />)
      expect(titles()).toEqual(['New version', 'You are offline'])
    })

    it('alert/stack-focus: the focus goes to the button of the next banner, or to the stack', async () => {
      const user = userEvent.setup()
      const { unmount } = render(<Stack banners={[info, success]} />)
      await user.tab()
      expect(document.activeElement).toBe(close())
      await user.keyboard('{Enter}')
      await vi.waitFor(() => expect(titles()).toEqual(['Account verified']))
      expect(document.activeElement).toBe(close())
      unmount()
      render(<Stack banners={[info, neutral]} />)
      await user.click(close())
      await vi.waitFor(() => expect(titles()).toEqual(['You are offline']))
      expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Messages' }))
    })

    it('alert/stack-focus: the focus goes to the stack when its banners show again, and to the page when the stack goes away', async () => {
      const user = userEvent.setup()
      const page = (dismissedLabel?: string) => (
        <>
          <Stack banners={[info]} dismissedLabel={dismissedLabel} />
          <button type="button">Next</button>
        </>
      )
      const { unmount } = render(page('You closed all the messages.'))
      await user.tab()
      await user.keyboard('{Enter}')
      const stack = screen.getByRole('region', { name: 'Messages' })
      expect([titles(), document.activeElement]).toEqual([[], stack])
      await user.tab()
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Show all messages again' }))
      await user.keyboard('{Enter}')
      expect([titles(), document.activeElement]).toEqual([['New version'], stack])
      unmount()
      render(page())
      await user.tab()
      await user.keyboard('{Enter}')
      expect([screen.queryByRole('region'), document.activeElement]).toEqual([null, screen.getByRole('button', { name: 'Next' })])
    })

    it('alert/stack-focus: after a press with a pointer, the stack gets the focus, and not the action of the next banner', async () => {
      const pay = vi.fn()
      render(<Stack banners={[{ ...info, id: 'a' }, { ...info, id: 'b', title: 'Card expired', action: { label: 'Pay again', onClick: pay } }]} />)
      const [first] = screen.getAllByRole('button', { name: 'Close' })
      await withPointer(() => userEvent.click(first as HTMLElement))
      await vi.waitFor(() => expect(titles()).toEqual(['Card expired']))
      expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Messages' }))
      await userEvent.keyboard(' ')
      expect(pay).not.toHaveBeenCalled()
    })

    it('alert/stack-focus: when the app removes the last message some time after the close, the focus goes to the page', async () => {
      const page = (banners: AlertStackBanner[]) => (
        <>
          <Stack banners={banners} dismissedLabel="You closed all the messages." />
          <button type="button">After</button>
        </>
      )
      const { rerender } = render(page([info]))
      close().focus()
      await userEvent.keyboard('{Enter}')
      expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Messages' }))
      await act(async () => rerender(page([])))
      expect([screen.queryByRole('region'), document.activeElement]).toEqual([null, screen.getByRole('button', { name: 'After' })])
    })

    it('alert/stack-role: the ref and the attributes arrive at the region', () => {
      const ref = createRef<HTMLElement>()
      render(<Stack ref={ref} id="messages" className="own" data-testid="stack" aria-describedby="note" />)
      const stack = screen.getByRole('region', { name: 'Messages' })
      expect([ref.current, screen.getByTestId('stack')]).toEqual([stack, stack])
      expect([stack.id, stack.classList.contains('own'), stack.getAttribute('aria-describedby')]).toEqual(['messages', true, 'note'])
    })

    it('alert/stack-again: the closed message shows after the last dismissible banner, and its action shows the banners again', async () => {
      const user = userEvent.setup()
      const onShowAgain = vi.fn()
      render(<Stack banners={[danger, info]} dismissedLabel="You closed all the messages." onShowAgain={onShowAgain} />)
      expect(screen.queryByText('You closed all the messages.')).toBeNull()
      await user.click(close())
      await vi.waitFor(() => expect(screen.getByText('You closed all the messages.')).toBeTruthy())
      expect(titles()).toEqual(['Payment failed'])
      await user.click(screen.getByRole('button', { name: 'Show all messages again' }))
      expect(onShowAgain).toHaveBeenCalledTimes(1)
      expect(titles()).toEqual(['Payment failed', 'New version'])
    })

    it('alert/stack-moment: a banner that waits emits no moment; it emits its moment when it shows', async () => {
      const events: MomentEvent[] = []
      const stack = (banners: AlertStackBanner[]) => (
        <MomentProvider onMoment={(e) => events.push(e)}>
          <Stack banners={banners} />
        </MomentProvider>
      )
      const { rerender } = render(stack([danger, warning, success]))
      expect(events.map((e) => e.moment)).toEqual(['error', 'warning'])
      rerender(stack([danger, success]))
      expect(events.map((e) => e.moment)).toEqual(['error', 'warning', 'success'])
    })
  })
})
