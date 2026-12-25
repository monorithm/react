// The tests of the Popover. Each name starts with the id of a clause of the contract. The browser test
// (test/browser/popover.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, useState } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { type Clause, contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { media } from '@monorithm/react/hooks/use-media-query'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { BottomSheet } from '../bottom-sheet/bottom-sheet'
import { Button } from '../button/button'
import { Dialog } from '../dialog/dialog'
import { Tooltip } from '../tooltip/tooltip'
import { Popover, type PopoverContainer, type PopoverProps } from './popover'

const contract = loadContract('popover')
const Share = (props: Partial<PopoverProps>) => (
  <div>
    <Popover trigger={<Button>Share</Button>} title="Share the list" description="Each person with the link can see it." {...props}>
      {props.children ?? (
        <>
          <input aria-label="Link" defaultValue="example.com/list" />
          <button type="button">Copy</button>
        </>
      )}
    </Popover>
    <button type="button">After</button>
  </div>
)
/** The trigger. An open bottom sheet hides the page from assistive technology. */
const trigger = () => screen.getByRole('button', { name: 'Share', hidden: true })
const popover = () => screen.queryByRole('dialog')
const sheet = () => popover()?.closest('[data-mono="bottom-sheet"]') ?? null
const CONTAINERS: PopoverContainer[] = ['popover', 'sheet']

/** A small or a large window. The result changes it. */
function windowOf(small: boolean): (small: boolean) => void {
  let phone = small
  const listeners = new Set<() => void>()
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query === media.belowTablet && phone
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }))
  return (next) =>
    act(() => {
      phone = next
      for (const listener of listeners) listener()
    })
}

afterEach(() => vi.unstubAllGlobals())

describe('Popover', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      [
        'role', 'trigger-state', 'use', 'title', 'pointer', 'keyboard', 'tab', 'escape', 'close-action', 'position', 'look', 'width', 'density',
        'trigger-hidden', 'trigger-look', 'layer', 'axes', 'phone', 'direction', 'motion', 'motion-reduced', 'moment', 'no-direct-feedback', 'tv', 'car', 'watch', 'xr',
        'forced-colors',
      ].map((id) => `popover/${id}`),
    )
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('popover/role: a dialog that is not modal, with the title as its name and the line as its description', () => {
    render(<Share defaultOpen />)
    const dialog = screen.getByRole('dialog', { name: 'Share the list' })
    expect(dialog.getAttribute('aria-modal')).not.toBe('true')
    expect(document.getElementById(dialog.getAttribute('aria-describedby') as string)?.textContent).toBe('Each person with the link can see it.')
  })

  it('popover/role: axe finds no violation, closed and open', async () => {
    const { baseElement } = render(<Share />)
    expect(await violations(baseElement)).toEqual([])
    await userEvent.click(trigger())
    expect(popover()).toBeTruthy()
    expect(await violations(baseElement)).toEqual([])
  })

  it('popover/trigger-state: the trigger tells that it opens a dialog and if it is open', async () => {
    render(<Share />)
    expect(trigger().getAttribute('aria-haspopup')).toBe('dialog')
    expect(trigger().getAttribute('aria-expanded')).toBe('false')
    await userEvent.click(trigger())
    expect(trigger().getAttribute('aria-expanded')).toBe('true')
    expect(trigger().getAttribute('aria-controls')).toBe(popover()?.id)
  })

  it('popover/trigger-state: a component of the app keeps the disabled state that it sets in itself', async () => {
    const user = userEvent.setup()
    const Locked = (props: object) => (
      <Button disabled {...props}>
        Share
      </Button>
    )
    render(
      <Popover trigger={<Locked />} title="Share the list">
        <p>Text</p>
      </Popover>,
    )
    const button = screen.getByRole('button', { name: 'Share' })
    expect(button.getAttribute('aria-disabled')).toBe('true')
    await user.click(button)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('popover/trigger-state: a tooltip can be on the trigger of a popover', async () => {
    render(
      <Popover trigger={<Tooltip label="Share a link"><Button>Share</Button></Tooltip>} title="Share the list">
        <button type="button">Copy</button>
      </Popover>,
    )
    await userEvent.click(trigger())
    expect(popover()).toBeTruthy()
    expect(trigger().getAttribute('aria-expanded')).toBe('true')
  })

  it.each(CONTAINERS)('popover/title: a hidden title stays the name, in the container %s', (container) => {
    render(<Share defaultOpen titleHidden container={container} />)
    expect(screen.getByRole('dialog', { name: 'Share the list' })).toBeTruthy()
    expect(screen.getByText('Share the list').closest('.sr-only')).toBeTruthy()
    expect(screen.getByText('Each person with the link can see it.').closest('.sr-only')).toBeTruthy()
  })

  it.each(CONTAINERS)('popover/role: the surface gets the attributes, the classes, and the ref, in the container %s', (container) => {
    const ref = createRef<HTMLElement>()
    render(
      <>
        <p id="more">One more description</p>
        <Share defaultOpen container={container} ref={ref} id="share" className="mine" data-testid="surface" aria-describedby="more" />
      </>,
    )
    const surface = popover() as HTMLElement
    expect(ref.current).toBe(surface)
    expect([surface.id, surface.dataset.testid, surface.classList.contains('mine')]).toEqual(['share', 'surface', true])
    const ids = surface.getAttribute('aria-describedby')?.split(' ') ?? []
    expect(ids.map((id) => document.getElementById(id)?.textContent)).toEqual(['Each person with the link can see it.', 'One more description'])
    expect(trigger().getAttribute('aria-controls')).toBe('share')
  })

  it.each(CONTAINERS)('popover/look: a content with no padding draws its rows to the edges, in the container %s', (container) => {
    const { rerender } = render(<Share open container={container} />)
    const none = () => popover()?.outerHTML.includes(container === 'sheet' ? '-mx-(--mono-space-4)' : 'p-(--mono-popover-surface-padding)')
    expect(none()).toBe(container !== 'sheet')
    rerender(<Share open container={container} flush />)
    expect(none()).toBe(container === 'sheet')
  })

  it('popover/pointer: a press opens, a second press closes, and a press out of the popover closes', async () => {
    const user = userEvent.setup()
    render(<Share />)
    await user.click(trigger())
    expect(popover()).toBeTruthy()
    await user.click(trigger())
    await waitFor(() => expect(popover()).toBeNull())
    await user.click(trigger())
    await user.click(document.body)
    await waitFor(() => expect(popover()).toBeNull())
  })

  it('popover/keyboard and popover/escape: the focus goes to the first control, and Escape brings it back', async () => {
    const user = userEvent.setup()
    render(<Share />)
    await user.tab()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Link')))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(popover()).toBeNull())
    expect(document.activeElement).toBe(trigger())
    await user.keyboard(' ')
    await waitFor(() => expect(popover()).toBeTruthy())
  })

  it('popover/keyboard: the app selects the control that gets the focus, in the popover and in the bottom sheet', async () => {
    const user = userEvent.setup()
    const copy = createRef<HTMLButtonElement>()
    for (const container of CONTAINERS) {
      const { unmount } = render(
        <Share container={container} initialFocus={copy}>
          <input aria-label="Link" />
          <button type="button" ref={copy}>
            Copy
          </button>
        </Share>,
      )
      await user.click(trigger())
      await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Copy' })))
      unmount()
    }
  })

  it('popover/close-action: an action of the content closes the popover', async () => {
    const user = userEvent.setup()
    render(<Share>{({ close }) => <button type="button" onClick={close}>Copy</button>}</Share>)
    await user.click(trigger())
    await user.click(screen.getByRole('button', { name: 'Copy' }))
    await waitFor(() => expect(popover()).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(trigger()))
  })

  it('popover/close-action: after a dialog that an action of the content opens, the focus goes to the trigger', async () => {
    function Remove({ container }: { container: PopoverContainer }) {
      const [ask, setAsk] = useState(false)
      const own = (
        <Tooltip label="A link">
          <Button id="own">Share</Button>
        </Tooltip>
      )
      return (
        <>
          <Share container={container} {...(container === 'popover' && { trigger: own })}>
            {({ close }) => (
              <button
                type="button"
                onClick={() => {
                  close()
                  setAsk(true)
                }}
              >
                Remove
              </button>
            )}
          </Share>
          <Dialog title="Remove the list?" description="You cannot get it back." confirmLabel="Remove" cancelLabel="Keep" open={ask} onOpenChange={setAsk} />
        </>
      )
    }
    const user = userEvent.setup()
    for (const container of CONTAINERS) {
      const { unmount } = render(<Remove container={container} />)
      await user.click(trigger())
      await user.click(await screen.findByRole('button', { name: 'Remove' }))
      const dialog = await screen.findByRole('alertdialog', { name: 'Remove the list?' })
      // The focus is on the trigger for one frame. The app moved it, thus no tip shows (tooltip/focus): Escape is for the dialog.
      await waitFor(() => expect([popover(), document.querySelector('[role="tooltip"]'), dialog.contains(document.activeElement)]).toEqual([null, null, true]))
      await user.keyboard('{Escape}')
      await waitFor(() => expect([screen.queryByRole('alertdialog'), document.activeElement]).toEqual([null, trigger()]))
      unmount()
    }
  })

  it('popover/close-action: after a dialog that opens from the open popover, the focus goes back to the control in the popover', async () => {
    const user = userEvent.setup()
    for (const container of CONTAINERS) {
      const { unmount } = render(
        <Share container={container}>
          <Dialog title="Reset the link?" description="You cannot get it back." confirmLabel="Reset" cancelLabel="Keep" trigger={<Button>Reset</Button>} />
        </Share>,
      )
      await user.click(trigger())
      await user.click(await screen.findByRole('button', { name: 'Reset' }))
      const dialog = await screen.findByRole('alertdialog', { name: 'Reset the link?' })
      await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))
      await user.keyboard('{Escape}')
      await waitFor(() => expect([screen.queryByRole('alertdialog'), document.activeElement]).toEqual([null, screen.getByRole('button', { name: 'Reset' })]))
      unmount()
    }
  })

  it('popover/close-action: when the action removes the trigger, the focus goes to a place near it', async () => {
    function Rows() {
      const [rows, setRows] = useState(['Blue', 'Green', 'Red'])
      return (
        <>
          <button type="button">Before</button>
          <ul>
            {rows.map((row) => (
              <li key={row}>
                <Popover trigger={<Button>{row}</Button>} title="Options">
                  {({ close }) => (
                    <button
                      type="button"
                      onClick={() => {
                        close()
                        setRows((all) => all.filter((name) => name !== row))
                      }}
                    >
                      Remove
                    </button>
                  )}
                </Popover>
              </li>
            ))}
          </ul>
        </>
      )
    }
    const user = userEvent.setup()
    render(<Rows />)
    const row = (name: string) => screen.getByRole('button', { name })
    row('Green').focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(document.activeElement).toBe(row('Remove')))
    await user.keyboard('{Enter}')
    await waitFor(() => expect([popover(), document.activeElement]).toEqual([null, row('Red')]))
    // After a press with a pointer: the list, and not a control that the next Space would press.
    const matches = Element.prototype.matches
    const spy = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
      return selector === ':focus-visible' ? false : matches.call(this, selector)
    })
    onTestFinished(() => spy.mockRestore())
    await user.click(row('Red'))
    await user.click(row('Remove'))
    await waitFor(() => expect([popover(), document.activeElement]).toEqual([null, screen.getByRole('list')]))
  })

  it('popover/trigger-hidden: when the page hid the trigger, the focus goes to a control near it', async () => {
    const page = (hidden: boolean) => (
      <>
        <header hidden={hidden}>
          <Share />
        </header>
        <button type="button">Next page</button>
      </>
    )
    const { rerender } = render(page(false))
    const user = userEvent.setup()
    const next = () => expect([popover(), document.activeElement]).toEqual([null, screen.getByRole('button', { name: 'Next page' })])
    await user.click(trigger())
    await waitFor(() => expect(popover()?.contains(document.activeElement)).toBe(true))
    rerender(page(true))
    await user.keyboard('{Escape}')
    await waitFor(next)
    // The popover closes before its first frame: the focus is still on the trigger.
    rerender(page(false))
    fireEvent.click(trigger())
    trigger().focus()
    rerender(page(true))
    fireEvent.keyDown(trigger(), { key: 'Escape' })
    await waitFor(next)
  })

  it('popover/pointer: a press on a different control closes the popover, and this control keeps the focus', async () => {
    const user = userEvent.setup()
    render(<Share />)
    await user.click(trigger())
    await user.click(screen.getByRole('button', { name: 'After' }))
    await waitFor(() => expect(popover()).toBeNull())
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'After' }))
  })

  it('popover/width: two sizes, and a content with no padding', () => {
    const { rerender } = render(<Share open />)
    expect(popover()?.className).toContain('--pop-width:var(--mono-popover-surface-width)]')
    expect(popover()?.className).toContain('p-(--mono-popover-surface-padding)')
    rerender(<Share open size="lg" flush />)
    expect(popover()?.className).toContain('--pop-width:var(--mono-popover-surface-width-large)]')
    expect(popover()?.className).not.toContain('p-(--mono-popover-surface-padding)')
  })

  it('popover/density and popover/direction: the surface gets the axes of the trigger', () => {
    render(
      <div data-theme="light" data-density="touch" data-motion="reduced" dir="rtl">
        <Share defaultOpen />
      </div>,
    )
    const positioner = popover()?.closest('[data-mono="popover"]') as HTMLElement
    expect([positioner.dataset.theme, positioner.dataset.density, positioner.dataset.motion, positioner.dir]).toEqual(['light', 'touch', 'reduced', 'rtl'])
  })

  it('popover/axes and popover/layer: the open popover follows the theme, the direction, and the layer of its trigger', async () => {
    const page = (theme: string, dir: string, layer?: string) => (
      <div data-theme={theme} dir={dir} className={layer}>
        <Share defaultOpen />
      </div>
    )
    const axes = () => {
      const positioner = popover()?.closest('[data-mono="popover"]') as HTMLElement
      return [positioner.dataset.theme, positioner.dir, positioner.classList.contains('z-(--mono-layer-dialog)')]
    }
    const { rerender } = render(page('light', 'ltr'))
    expect(axes()).toEqual(['light', 'ltr', false])
    // A press on a switch in the popover changes the theme.
    rerender(page('dark', 'ltr'))
    await waitFor(() => expect(axes()).toEqual(['dark', 'ltr', false]))
    rerender(page('dark', 'rtl'))
    await waitFor(() => expect(axes()).toEqual(['dark', 'rtl', false]))
    // A side sheet becomes a modal sheet when the window becomes narrow.
    rerender(page('dark', 'rtl', 'z-(--mono-layer-dialog)'))
    await waitFor(() => expect(axes()).toEqual(['dark', 'rtl', true]))
  })

  it('popover/layer: a popover in the page and a popover in a bottom sheet have the layer of their place', () => {
    const layer = () => screen.getByRole('dialog', { name: 'Share the list' }).closest('[data-mono="popover"]')?.className
    const { unmount } = render(<Share defaultOpen />)
    expect(layer()).toContain('z-(--mono-layer-popover)')
    unmount()
    render(
      <BottomSheet defaultOpen history={false} title="Filters">
        <Share defaultOpen />
      </BottomSheet>,
    )
    expect(layer()).toContain('z-(--mono-layer-dialog)')
    expect(layer()).not.toContain('z-(--mono-layer-popover)')
  })

  it('popover/phone: a change of the window keeps the open popover and the typed text', async () => {
    const resize = windowOf(false)
    const user = userEvent.setup()
    render(<Share />)
    await user.click(trigger())
    await user.clear(screen.getByLabelText('Link'))
    await user.type(screen.getByLabelText('Link'), 'hello')
    resize(true)
    expect(sheet()).toBeNull()
    expect((screen.getByLabelText('Link') as HTMLInputElement).value).toBe('hello')
    expect(document.activeElement).toBe(screen.getByLabelText('Link'))
    // The trigger is the same element, thus the focus goes back to it. The next opening uses the new window.
    await user.keyboard('{Escape}')
    await waitFor(() => expect(popover()).toBeNull())
    expect(document.activeElement).toBe(trigger())
    await user.keyboard('{Enter}')
    await waitFor(() => expect(sheet()).toBeTruthy())
    resize(false)
    expect(sheet()).toBeTruthy()
  })

  it('popover/phone: Back closes the popover, and the popover does not change the history of the page', async () => {
    windowOf(true)
    const watchers: { onclose?: () => void; destroy: () => void }[] = []
    vi.stubGlobal(
      'CloseWatcher',
      class {
        onclose?: () => void
        destroy = vi.fn()
        constructor() {
          watchers.push(this)
        }
      },
    )
    const [push, back] = [vi.spyOn(window.history, 'pushState'), vi.spyOn(window.history, 'back')]
    onTestFinished(() => {
      push.mockRestore()
      back.mockRestore()
    })
    render(<Share>{({ close }) => <button type="button" onClick={close}>Copy</button>}</Share>)
    const user = userEvent.setup()
    await user.click(trigger())
    await waitFor(() => expect(sheet()).toBeTruthy())
    act(() => watchers[0]?.onclose?.())
    await waitFor(() => expect(popover()).toBeNull())
    await user.click(trigger())
    await user.click(await screen.findByRole('button', { name: 'Copy' }))
    await waitFor(() => expect(popover()).toBeNull())
    expect([push.mock.calls.length, back.mock.calls.length]).toEqual([0, 0])
  })

  it('popover/phone: a change of the window keeps the focus on the closed trigger', async () => {
    const resize = windowOf(false)
    render(<Share />)
    await userEvent.setup().tab()
    resize(true)
    expect(document.activeElement).toBe(trigger())
  })

  it('popover/phone: after the HTML of the server, an open popover of a small window opens in the bottom sheet', async () => {
    windowOf(true)
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const events: MomentEvent[] = []
    const app = (
      <MomentProvider onMoment={(event) => events.push(event)}>
        <Share defaultOpen />
      </MomentProvider>
    )
    const host = document.createElement('div')
    document.body.append(host)
    let root: Root | undefined
    onTestFinished(async () => {
      await act(async () => root?.unmount())
      host.remove()
      errors.mockRestore()
    })
    host.innerHTML = renderToString(app)
    await act(async () => {
      root = hydrateRoot(host, app)
    })
    expect(sheet()).toBeTruthy()
    expect(trigger().getAttribute('aria-expanded')).toBe('true')
    expect(events.map((event) => `${event.source}:${event.moment}`)).toEqual(['bottom-sheet:open'])
    expect(errors).not.toHaveBeenCalled()
  })

  it('popover/escape: the bottom sheet gives the focus to the trigger, also when no element had it at the opening', async () => {
    const user = userEvent.setup()
    render(<Share container="sheet" defaultOpen />)
    await waitFor(() => expect(popover()?.contains(document.activeElement)).toBe(true))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(popover()).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(trigger()))
  })

  it('popover/phone: in a small window, the same task is in a modal bottom sheet', async () => {
    windowOf(true)
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<Share onOpenChange={onOpenChange} />)
    await user.click(trigger())
    await screen.findByRole('dialog', { name: 'Share the list' })
    expect(sheet()).toBeTruthy()
    expect(within(sheet() as HTMLElement).getByLabelText('Link')).toBeTruthy()
    expect(within(sheet() as HTMLElement).getByText('Each person with the link can see it.')).toBeTruthy()
    expect(onOpenChange.mock.calls).toEqual([[true]])
    // popover/trigger-state: the trigger tells the state of the sheet.
    expect([trigger().getAttribute('aria-expanded'), trigger().getAttribute('aria-controls')]).toEqual(['true', popover()?.id])
  })

  it('popover/moment: open and close, one time each, from the popover', async () => {
    const events: MomentEvent[] = []
    const user = userEvent.setup()
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Share trigger={<button type="button">Share</button>} />
      </MomentProvider>,
    )
    await user.click(trigger())
    await user.keyboard('{Escape}')
    await waitFor(() => expect(popover()).toBeNull())
    expect(events).toEqual([
      { moment: 'open', variant: undefined, source: 'popover' },
      { moment: 'close', variant: undefined, source: 'popover' },
    ])
  })

  it('popover/no-direct-feedback: the popover starts no vibration and no audio', async () => {
    const feedback = watchFeedback()
    render(<Share />)
    await userEvent.click(trigger())
    expect(popover()).toBeTruthy()
    feedback.expectNone()
  })

  it('popover/tv, popover/car, popover/watch, and popover/xr: device classes that this package does not target (review)', () => {
    for (const id of ['tv', 'car', 'watch', 'xr']) {
      expect((contract.clauses.find((c) => c.id === `popover/${id}`) as Clause & { classes?: string[] }).classes).toEqual([id])
    }
  })
})
