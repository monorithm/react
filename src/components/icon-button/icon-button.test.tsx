// The tests of the Icon button. Each name starts with the id of a clause of ir/contracts/icon-button.json. The browser
// test (test/browser/buttons.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { Menu } from '@base-ui/react/menu'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { expectTrigger, triggerProps } from '@monorithm/react/test/trigger'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { type MomentEvent } from '@monorithm/react/lib/moments'
import { Popover } from '../popover'
import { Tooltip } from '../tooltip'
import { IconButton } from './icon-button'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'

const contract = loadContract('icon-button')

const Bell = () => (
  <svg viewBox="0 0 16 16">
    <path d="M4 11V7a4 4 0 0 1 8 0v4l1 1H3z" />
  </svg>
)

const tip = () => screen.queryByRole('tooltip')

describe('IconButton', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set([
      'icon-button/role', 'icon-button/name', 'icon-button/tooltip', 'icon-button/keyboard', 'icon-button/square', 'icon-button/target',
      'icon-button/icon', 'icon-button/round', 'icon-button/primary', 'icon-button/destructive', 'icon-button/badge', 'icon-button/forced-colors', 'icon-button/direction', 'icon-button/hover',
      'icon-button/press', 'icon-button/focus', 'icon-button/disabled', 'icon-button/motion', 'icon-button/moment',
      'icon-button/no-direct-feedback',
    ])
    expect(contract.clauses.map((c: { id: string }) => c.id).filter((id: string) => !tested.has(id))).toEqual([])
  })

  it('icon-button/role: the accessibility tree shows a button with the label as its name', () => {
    render(<IconButton label="Notifications" icon={<Bell />} />)
    expect(screen.getByRole('button', { name: 'Notifications' }).tagName).toBe('BUTTON')
  })

  it('icon-button/role: axe finds no violation in each variant, with a badge, and disabled', async () => {
    const { container } = render(
      <div>
        {(['ghost', 'outline', 'secondary', 'round', 'primary', 'destructive'] as const).map((v) => (
          <IconButton key={v} variant={v} label={`Search ${v}`} icon={<Bell />} />
        ))}
        <IconButton label="Notifications" badge="New items" icon={<Bell />} />
        <IconButton label="Delete" disabled disabledReason="Select a row first" icon={<Bell />} />
      </div>,
    )
    expect(await violations(container)).toEqual([])
  })

  it('icon-button/name: the label prop is the name; the icon adds nothing to it', () => {
    render(<IconButton label="Search" icon={<Bell />} />)
    const button = screen.getByRole('button', { name: 'Search' })
    expect(button.getAttribute('aria-label')).toBe('Search')
    expect(button.textContent).toBe('')
  })

  it('icon-button/tooltip: at keyboard focus, a tooltip shows the full name, and assistive technology reads the name one time', async () => {
    const user = userEvent.setup()
    render(<IconButton label="Notifications" badge="New items" icon={<Bell />} />)
    expect(tip()).toBeNull()
    await user.tab()
    expect(tip()?.textContent).toBe('Notifications, New items')
    expect(screen.getByRole('button', { name: 'Notifications, New items' }).hasAttribute('aria-describedby')).toBe(false)
    expect(await violations(document.body)).toEqual([])
    await user.tab()
    expect(tip()).toBeNull()
  })

  it('icon-button/tooltip: at hover, the tooltip shows the name, and its text changes with the name', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<IconButton label="Mute" icon={<Bell />} />)
    await user.hover(screen.getByRole('button'))
    expect((await screen.findByRole('tooltip', {}, { timeout: 2000 })).textContent).toBe('Mute')
    rerender(<IconButton label="Unmute" icon={<Bell />} />)
    expect(tip()?.textContent).toBe('Unmute')
    // tooltip/press: the press starts the action and hides the tip.
    await user.click(screen.getByRole('button'))
    expect(tip()).toBeNull()
  })

  it('icon-button/tooltip: a disabled icon button that has a reason shows the reason in its place', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<IconButton label="Delete" disabled disabledReason="Select a row first" icon={<Bell />} />)
    await user.tab()
    expect(tip()?.textContent).toBe('Select a row first')
    // The reason is a description already: assistive technology reads it one time.
    expect(screen.getByRole('button', { name: 'Delete', description: 'Select a row first' })).toBeTruthy()
    rerender(<IconButton label="Delete" disabled icon={<Bell />} />)
    expect(tip()?.textContent).toBe('Delete')
    rerender(<IconButton label="Delete" disabledReason="Select a row first" icon={<Bell />} />)
    expect(tip()?.textContent).toBe('Delete')
  })

  it('icon-button/tooltip: a tooltip or a title of the app takes the place of this tooltip, and false removes it', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Tooltip label="Search the orders" keys="Ctrl K"><IconButton label="Search" icon={<Bell />} /></Tooltip>)
    const texts = async () => {
      act(() => (document.activeElement as HTMLElement).blur())
      await user.tab()
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Search' }))
      return screen.queryAllByRole('tooltip').map((el) => el.textContent)
    }
    expect(await texts()).toEqual(['Search the orders Ctrl K'])
    rerender(<IconButton label="Search" title="Search the orders" icon={<Bell />} />)
    expect([await texts(), screen.getByRole('button').title]).toEqual([[], 'Search the orders'])
    rerender(<IconButton label="Search" tooltip={false} icon={<Bell />} />)
    expect(await texts()).toEqual([])
    rerender(<IconButton label="Search" icon={<Bell />} />)
    expect(await texts()).toEqual(['Search'])
  })

  it('icon-button/tooltip: the handlers of the app still get their events', async () => {
    const calls: string[] = []
    const on = (name: string) => () => void calls.push(name)
    render(<IconButton label="Search" icon={<Bell />} onPointerOver={on('over')} onKeyUpCapture={on('up')} onBlur={on('blur')} />)
    const user = userEvent.setup()
    await user.tab()
    await user.hover(screen.getByRole('button'))
    await user.tab()
    expect([...new Set(calls)]).toEqual(['up', 'over', 'blur'])
  })

  it('icon-button/keyboard: Tab focuses the icon button; Enter and Space press it', async () => {
    const onClick = vi.fn()
    render(<IconButton label="Search" icon={<Bell />} onClick={onClick} />)
    const user = userEvent.setup()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button'))
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it('icon-button/square: the width and the height take the same token (measured in Chrome)', () => {
    render(<IconButton label="Search" size="sm" icon={<Bell />} />)
    const c = screen.getByRole('button').className
    expect(c).toContain('w-(--mono-size-control-sm)')
    expect(c).toContain('h-(--mono-size-control-sm)')
  })

  it('icon-button/target: the target extends past a small icon button (measured in Chrome)', () => {
    render(<IconButton label="Search" size="sm" icon={<Bell />} />)
    expect(screen.getByRole('button').className).toContain('after:min-w-(--mono-size-target-min)')
  })

  it('icon-button/icon: the icon is hidden from assistive technology and has the icon size token', () => {
    render(<IconButton label="Search" icon={<Bell />} />)
    const icon = screen.getByRole('button').querySelector('[data-part="icon"]') as HTMLElement
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.className).toContain('size-(--mono-size-icon)')
  })

  it('icon-button/icon: an action with two states has an icon for each state, and tells its state', async () => {
    const icons = { icon: <svg data-testid="off" />, pressedIcon: <svg data-testid="on" /> }
    const { rerender } = render(<IconButton label="Save" pressed={false} {...icons} />)
    const button = screen.getByRole('button', { name: 'Save', pressed: false })
    const shown = () => [...button.querySelectorAll('[data-current] > svg')].map((el) => el.getAttribute('data-testid'))
    expect(shown()).toEqual(['off'])
    rerender(<IconButton label="Save" pressed {...icons} />)
    expect(screen.getByRole('button', { name: 'Save', pressed: true })).toBe(button)
    expect([shown(), button.querySelectorAll('svg').length]).toEqual([['on'], 2])
    expect(button.querySelector('[data-part="icon"]')?.getAttribute('aria-hidden')).toBe('true')
    // With one icon, the button still tells the state.
    rerender(<IconButton label="Save" pressed icon={<svg data-testid="off" />} />)
    expect([screen.getByRole('button', { pressed: true }).querySelectorAll('svg').length]).toEqual([1])
    expect(await violations(document.body)).toEqual([])
  })

  it('icon-button/primary: a round button with the primary fill, for the main action of a row with no space for a label', () => {
    render(<IconButton label="Send" variant="primary" icon={<Bell />} />)
    const send = screen.getByRole('button', { name: 'Send' })
    expect(send.dataset.variant).toBe('primary')
    expect(send.className).toContain('rounded-mono-full')
    expect(send.className).toContain('[--btn-fill:var(--mono-color-role-primary)]')
    expect(send.className).toContain('[--btn-label:var(--mono-color-role-primary-fg)]')
    expect(contract.clauses.find((c: { id: string }) => c.id === 'icon-button/primary')?.level).toBe('SHOULD')
  })

  it('icon-button/destructive: the soft danger fill and the danger color of the icon, as a destructive button', () => {
    render(<IconButton label="Delete the photo" variant="destructive" icon={<Bell />} />)
    const remove = screen.getByRole('button', { name: 'Delete the photo' })
    expect(remove.className).toContain('[--btn-fill:var(--mono-color-role-danger-soft)]')
    expect(remove.className).toContain('[--btn-label:var(--mono-color-role-danger-text)]')
    // Only the label of a Button gets the strong text color at hover and pressed.
    expect(remove.className).not.toContain('fg-strong')
    expect(remove.className).toContain('rounded-mono-md')
  })

  it('icon-button/round: ghost is the default; the round variant is round (the use is a rule for the screen)', () => {
    render(
      <div>
        <IconButton label="Edit" icon={<Bell />} />
        <IconButton label="Search" variant="round" icon={<Bell />} />
      </div>,
    )
    expect(screen.getByRole('button', { name: 'Edit' }).dataset.variant).toBe('ghost')
    expect(screen.getByRole('button', { name: 'Search' }).className).toContain('rounded-mono-full')
    expect(contract.clauses.find((c: { id: string }) => c.id === 'icon-button/round')?.level).toBe('SHOULD')
  })

  it('icon-button/badge: the badge is a dot hidden from assistive technology, and its text goes into the name', () => {
    render(<IconButton label="Notifications" badge="New items" icon={<Bell />} />)
    const button = screen.getByRole('button', { name: 'Notifications, New items' })
    expect(button.querySelector('[data-part="badge"]')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('icon-button/forced-colors: a color of the system shows the badge (measured in Chrome)', () => {
    const { container } = render(<IconButton label="Notifications" icon={<Bell />} badge="New items" />)
    expect(container.querySelector('[data-part="badge"]')?.className).toContain('forced-colors:bg-[LinkText]')
  })

  it('icon-button/direction: the badge is at the end side, thus at the left in right-to-left (measured in Chrome)', () => {
    render(<IconButton label="Notifications" badge="New items" icon={<Bell />} />)
    expect(screen.getByRole('button').querySelector('[data-part="badge"]')?.className).toContain('inset-e-(--mono-icon-button-badge-inset)')
  })

  it('icon-button/hover, icon-button/press, and icon-button/focus: the classes of the states (measured in Chrome)', () => {
    render(<IconButton label="Search" icon={<Bell />} />)
    const c = screen.getByRole('button').className
    expect(c).toContain('not-data-[disabled]:hover:')
    expect(c).toContain('[--btn-press:var(--mono-scale-press-icon)]')
    expect(c).toContain('focus-visible:outline-solid')
  })

  it('icon-button/disabled: a disabled icon button stays in the focus order, does not act, and tells the cause', async () => {
    const onClick = vi.fn()
    render(<IconButton label="Delete" disabled disabledReason="Select a row first" icon={<Bell />} onClick={onClick} />)
    const button = screen.getByRole('button', { name: 'Delete', description: 'Select a row first' })
    expect(button.getAttribute('aria-disabled')).toBe('true')
    const user = userEvent.setup()
    await user.tab()
    expect(document.activeElement).toBe(button)
    await user.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('icon-button/motion: reduced motion sets the press scale to 1 (measured in Chrome)', () => {
    render(<IconButton label="Search" icon={<Bell />} />)
    expect(screen.getByRole('button').className).toContain('motion-reduce:[--btn-press:1]')
  })

  it('icon-button/moment: a press emits press once; a disabled icon button emits no moment', async () => {
    const onMoment = vi.fn<(e: MomentEvent) => void>()
    render(
      <MomentProvider onMoment={onMoment}>
        <IconButton label="Search" icon={<Bell />} />
        <IconButton label="Delete" disabled icon={<Bell />} />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Search' }))
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onMoment.mock.calls).toEqual([[{ moment: 'press', variant: undefined, source: 'icon-button' }]])
  })

  it('icon-button/moment: an action with two states emits toggle with its new state, and no press', async () => {
    const calls: string[] = []
    const onMoment = ({ moment, variant, source }: MomentEvent) => void calls.push(`${source} ${moment} ${variant}`)
    const save = (pressed: boolean, disabled?: boolean) => (
      <MomentProvider onMoment={onMoment}>
        <IconButton label="Save" pressed={pressed} disabled={disabled} icon={<Bell />} pressedIcon={<Bell />} onClick={() => calls.push('click')} />
      </MomentProvider>
    )
    const { rerender } = render(save(false))
    const user = userEvent.setup()
    await user.click(screen.getByRole('button'))
    rerender(save(true))
    await user.click(screen.getByRole('button'))
    rerender(save(true, true))
    await user.click(screen.getByRole('button'))
    expect(calls).toEqual(['icon-button toggle on', 'click', 'icon-button toggle off', 'click'])
  })

  it('icon-button/no-direct-feedback: a press starts no vibration and no sound', async () => {
    const feedback = watchFeedback()
    render(<IconButton label="Search" icon={<Bell />} />)
    await userEvent.setup().click(screen.getByRole('button'))
    feedback.expectNone()
  })

  it('icon-button/role: the icon button gives the attributes of a trigger to its element', () => {
    render(<IconButton label="More actions" icon={<Bell />} aria-haspopup="menu" aria-expanded />)
    const button = screen.getByRole('button', { name: 'More actions' })
    expect([button.getAttribute('aria-haspopup'), button.getAttribute('aria-expanded')]).toEqual(['menu', 'true'])
  })

  it('icon-button/role: the ref, each attribute, and each handler of an overlay arrive at the button', () => {
    const props = triggerProps()
    render(<IconButton label="Actions" icon={<Bell />} {...props} />)
    expectTrigger(screen.getByRole('button', { name: 'Actions' }), props)
  })

  it('icon-button/disabled: as a trigger, a disabled button gets the hover and the focus, but not the press', () => {
    const props = triggerProps()
    render(<IconButton label="Actions" icon={<Bell />} {...props} disabled />)
    expectTrigger(screen.getByRole('button', { name: 'Actions' }), props, { disabled: true })
  })

  it('icon-button/role: the button is the trigger of a tooltip, a popover, and a menu', async () => {
    render(
      <>
        <Tooltip label="A short fact">
          <IconButton label="Actions" icon={<Bell />} />
        </Tooltip>
        <Popover trigger={<IconButton label="Actions" icon={<Bell />} data-testid="popover" />} title="Share" container="popover">
          <p>The task</p>
        </Popover>
        <Menu.Root>
          <Menu.Trigger render={<IconButton label="Actions" icon={<Bell />} data-testid="menu" />} />
        </Menu.Root>
      </>,
    )
    const user = userEvent.setup()
    const [first] = screen.getAllByRole('button', { name: 'Actions' })
    await user.tab()
    expect(document.activeElement).toBe(first)
    expect((await screen.findByRole('tooltip')).textContent).toBe('A short fact')
    expect(first?.getAttribute('aria-describedby')).toBe(screen.getByRole('tooltip').id)
    const popover = screen.getByTestId('popover')
    expect([popover.getAttribute('aria-haspopup'), popover.getAttribute('aria-expanded')]).toEqual(['dialog', 'false'])
    await user.click(popover)
    expect(await screen.findByRole('dialog', { name: 'Share' })).toBeTruthy()
    expect(popover.getAttribute('aria-expanded')).toBe('true')
    await user.keyboard('{Escape}')
    expect(popover.getAttribute('aria-expanded')).toBe('false')
    const menu = screen.getByTestId('menu')
    expect([menu.getAttribute('aria-haspopup'), menu.getAttribute('aria-expanded')]).toEqual(['menu', 'false'])
    await user.click(menu)
    // Base UI opens the menu in the next frame.
    await waitFor(() => expect(menu.getAttribute('aria-expanded')).toBe('true'))
  })

  it('icon-button/disabled: with a tooltip that shows the cause, assistive technology reads the cause one time', async () => {
    const why = 'Add an item first'
    render(<Tooltip label={why}><IconButton label="Publish" icon={<Bell />} disabled disabledReason={why} /></Tooltip>)
    const button = screen.getByRole('button', { name: 'Publish', description: why })
    await userEvent.setup().tab()
    expect(document.activeElement).toBe(button)
    expect((await screen.findByRole('tooltip')).textContent).toBe(why)
    expect(screen.getByRole('button', { name: 'Publish', description: why })).toBe(button)
  })
})
