// The tests of the Popover. Each name starts with the id of a clause of the contract. The browser test
// (test/browser/popover.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { type Clause, contract as loadContract } from '@monorithm/react/test/contract'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { Button } from '../button/button'
import { Tooltip } from '../tooltip/tooltip'
import { Popover, type PopoverProps } from './popover'
import { SHEET_MEDIA } from './popover.axes'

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
const trigger = () => screen.getByRole('button', { name: 'Share' })
const popover = () => screen.queryByRole('dialog')
const small = () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === SHEET_MEDIA, addEventListener: vi.fn(), removeEventListener: vi.fn() }))

afterEach(() => vi.unstubAllGlobals())

describe('Popover', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      [
        'role', 'trigger-state', 'use', 'title', 'pointer', 'keyboard', 'tab', 'escape', 'close-action', 'position', 'look', 'width', 'density',
        'trigger-look', 'phone', 'direction', 'motion', 'motion-reduced', 'moment', 'no-direct-feedback', 'tv', 'car', 'watch', 'xr',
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

  it('popover/title: a hidden title stays the name', () => {
    render(<Share defaultOpen titleHidden />)
    expect(screen.getByRole('dialog', { name: 'Share the list' })).toBeTruthy()
    expect(screen.getByText('Share the list').parentElement?.className).toBe('sr-only')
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

  it('popover/close-action: an action of the content closes the popover', async () => {
    const user = userEvent.setup()
    render(<Share>{({ close }) => <button type="button" onClick={close}>Copy</button>}</Share>)
    await user.click(trigger())
    await user.click(screen.getByRole('button', { name: 'Copy' }))
    await waitFor(() => expect(popover()).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(trigger()))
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

  it('popover/phone: in a small window, the same task is in a modal bottom sheet', async () => {
    small()
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<Share onOpenChange={onOpenChange} />)
    await user.click(trigger())
    const sheet = await screen.findByRole('dialog', { name: 'Share the list' })
    expect(sheet.closest('[data-mono="bottom-sheet"]') ?? sheet.querySelector('[data-mono="bottom-sheet"]')).toBeTruthy()
    expect(screen.getByLabelText('Link')).toBeTruthy()
    expect(screen.getByText('Each person with the link can see it.')).toBeTruthy()
    expect(onOpenChange).toHaveBeenCalledWith(true)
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
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
    const audio = vi.fn()
    vi.stubGlobal('AudioContext', audio)
    render(<Share />)
    await userEvent.click(trigger())
    expect(vibrate).not.toHaveBeenCalled()
    expect(audio).not.toHaveBeenCalled()
  })

  it('popover/tv, popover/car, popover/watch, and popover/xr: device classes that this package does not target (review)', () => {
    for (const id of ['tv', 'car', 'watch', 'xr']) {
      expect((contract.clauses.find((c) => c.id === `popover/${id}`) as Clause & { classes?: string[] }).classes).toEqual([id])
    }
  })
})
