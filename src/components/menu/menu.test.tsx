// The tests of the Menu. Each name starts with the id of a clause of ir/contracts/menu.json. The browser test
// (test/browser/menu.browser.test.tsx) renders the menu in Chrome and measures the clauses that jsdom cannot compute.
import fs from 'node:fs'
import path from 'node:path'
import { Dialog } from '@base-ui/react/dialog'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, useState } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { type Clause, contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { media } from '@monorithm/react/hooks/use-media-query'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { type MomentEvent } from '@monorithm/react/lib/moments'
import { BottomSheet } from '../bottom-sheet/bottom-sheet'
import { AvatarButton } from '../avatar/avatar.button'
import { Button } from '../button/button'
import { Chip } from '../chip/chip'
import { Dialog as MonoDialog } from '../dialog/dialog'
import { Tooltip } from '../tooltip/tooltip'
import { Menu, type MenuProps } from './menu'
import type { MenuGroup, MenuItem } from './menu.item'

const contract = loadContract('menu')
const clause = (id: string) => contract.clauses.find((c) => c.id === id) as (Clause & { classes?: string[]; inputs?: string[] }) | undefined

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 16 16">
    <path d={d} />
  </svg>
)
const Dots = () => <Icon d="M3 8h1M8 8h1M13 8h1" />

/** The actions of a product: a group with a name, a group with no name, and the destructive item. */
function actions(spy?: (label: string) => void): { groups: MenuGroup[]; destructive: MenuItem } {
  const item = (label: string, more: Partial<MenuItem> = {}): MenuItem => ({ label, onSelect: () => spy?.(label), ...more })
  return {
    groups: [
      {
        label: 'Blue shirt',
        items: [item('Edit', { icon: <Icon d="M3 13l8-8" />, shortcut: 'E' }), item('Duplicate', { icon: <Icon d="M4 4h8v8" />, shortcut: 'D' })],
      },
      { items: [item('Share link', { icon: <Icon d="M5 8h6" /> }), item('Archive', { disabled: true, disabledReason: 'Publish the product first' })] },
    ],
    destructive: item('Delete product', { icon: <Icon d="M4 4l8 8" /> }),
  }
}

/** The menu of a product. The props replace the props of the trigger and of the menu, not the items. */
const Product = ({ spy, ...rest }: Partial<Omit<MenuProps, 'items' | 'groups' | 'trigger'>> & { spy?: (label: string) => void }) => (
  <Menu label="Product actions" icon={<Dots />} {...actions(spy)} {...rest} />
)

const trigger = (name = 'Product actions') => screen.getByRole('button', { name })
const menu = () => screen.queryByRole('menu')
const names = (role: 'menuitem' | 'button', root: HTMLElement) => within(root).getAllByRole(role).map((e) => e.getAttribute('aria-labelledby') && document.getElementById(e.getAttribute('aria-labelledby') ?? '')?.textContent)
/** The label of the focused item, or null. */
const focused = () => (document.activeElement?.getAttribute('role') === 'menuitem' ? document.activeElement.querySelector('[data-part="label"]')?.textContent : null)

type User = ReturnType<typeof userEvent.setup>
/** Presses one key. Then waits for the focused item (null: the menu is closed). Base UI applies a key after a tick. */
async function press(user: User, key: string, expected: string | null) {
  await user.keyboard(key)
  await waitFor(() => {
    if (expected === null) return expect(menu()).toBeNull()
    expect(focused()).toBe(expected)
  })
}
/** Waits 50 ms: a key or a press that does nothing has no state to wait for. */
const tick = () => act(() => new Promise((resolve) => setTimeout(resolve, 50)))
/** Presses the trigger, then waits for the open menu. */
async function openMenu(user: User, name = 'Product actions') {
  await user.click(trigger(name))
  return screen.findByRole('menu')
}
/** The width of the window for the media of the action sheet: a phone, or a larger screen. */
function stubWidth(phone: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === media.belowTablet ? phone : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

beforeAll(() => {
  // The geometry of the contracts: the menu reads its offset from --mono-menu-menu-offset.
  const style = document.createElement('style')
  style.textContent = fs.readFileSync(path.join(import.meta.dirname, '../../tokens/components.css'), 'utf8')
  document.head.append(style)
  // jsdom has no scrollIntoView. Base UI calls it to show the item with the focus.
  HTMLElement.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Menu', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set([
      'menu/role', 'menu/item-name', 'menu/name', 'menu/use', 'menu/trigger', 'menu/position', 'menu/position-flip',
      'menu/surface', 'menu/item', 'menu/density', 'menu/target', 'menu/wrap', 'menu/no-truncate', 'menu/shortcut',
      'menu/shortcut-look', 'menu/shortcut-desktop', 'menu/group', 'menu/separator', 'menu/destructive',
      'menu/destructive-sign', 'menu/confirm', 'menu/keyboard', 'menu/arrow-keys', 'menu/skip', 'menu/home-end',
      'menu/typeahead', 'menu/activate', 'menu/escape', 'menu/focus', 'menu/trigger-focus', 'menu/pointer', 'menu/hover',
      'menu/disabled', 'menu/forced-colors', 'menu/disabled-trigger', 'menu/action-sheet', 'menu/action-sheet-items', 'menu/action-sheet-look',
      'menu/action-sheet-rows', 'menu/action-sheet-role', 'menu/action-sheet-close', 'menu/action-sheet-motion',
      'menu/tablet', 'menu/direction', 'menu/direction-motion', 'menu/motion', 'menu/motion-reduced', 'menu/moment',
      'menu/moment-trigger', 'menu/no-direct-feedback', 'menu/surfaces', 'menu/tv', 'menu/tv-focus', 'menu/car',
      'menu/watch', 'menu/xr', 'menu/layer', 'menu/container-change', 'menu/trigger-tooltip',
      'menu/trigger-element', 'menu/choice',
    ])
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('menu/role: a button tells that it opens a menu and if it is open; the menu has the name of the trigger', async () => {
    render(<Product />)
    const t = trigger()
    expect(t.tagName).toBe('BUTTON')
    expect(t.getAttribute('aria-haspopup')).toBe('menu')
    expect(t.getAttribute('aria-expanded')).toBe('false')
    const m = await openMenu(userEvent.setup())
    expect(t.getAttribute('aria-expanded')).toBe('true')
    expect(t.getAttribute('aria-controls')).toBe(m.id)
    expect(screen.getByRole('menu', { name: 'Product actions' })).toBe(m)
    expect(names('menuitem', m)).toEqual(['Edit', 'Duplicate', 'Share link', 'Archive', 'Delete product'])
    expect(screen.getByRole('menuitem', { name: 'Delete product' })).toBeTruthy()
  })

  it('menu/role: axe finds no violation in each trigger, with the menu open, and with the action sheet open', async () => {
    const { container } = render(
      <div>
        <Product />
        <Product label="Order actions" icon={undefined} variant="outline" size="sm" />
        <Product label="Shop actions" disabled disabledReason="Open the shop first" />
        <Product label="Sheet actions" container="action-sheet" />
      </div>,
    )
    expect(await violations(container)).toEqual([])
    const user = userEvent.setup()
    await openMenu(user)
    expect(await violations(document.body)).toEqual([])
    await press(user, '{Escape}', null)
    await user.click(trigger('Sheet actions'))
    await screen.findByRole('dialog')
    expect(await violations(document.body)).toEqual([])
  })

  it('menu/item-name: the name is the label; the item tells its shortcut; the icon is hidden; a group has its label as its name', async () => {
    render(<Product />)
    const m = await openMenu(userEvent.setup())
    const edit = screen.getByRole('menuitem', { name: 'Edit' })
    expect(edit.getAttribute('aria-keyshortcuts')).toBe('E')
    expect(edit.querySelector('[data-part="icon"]')?.getAttribute('aria-hidden')).toBe('true')
    expect(edit.querySelector('[data-part="shortcut"]')?.getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByRole('menuitem', { name: 'Share link' }).hasAttribute('aria-keyshortcuts')).toBe(false)
    const group = within(m).getByRole('group', { name: 'Blue shirt' })
    expect(within(group).getAllByRole('menuitem').map((e) => e.textContent)).toEqual(['EditE', 'DuplicateD'])
  })

  it('menu/name: the trigger has a name; a trigger with only an icon has the label as its text name', () => {
    render(
      <div>
        <Product />
        <Product label="Order actions" icon={undefined} />
      </div>,
    )
    expect(trigger().getAttribute('aria-label')).toBe('Product actions')
    expect(trigger().querySelector('[data-part="icon"]')?.getAttribute('aria-hidden')).toBe('true')
    expect(trigger('Order actions').textContent).toBe('Order actions')
    expect(trigger('Order actions').hasAttribute('aria-label')).toBe(false)
    // @ts-expect-error menu/name: the trigger has a name.
    const noName = <Menu items={[]} />
    expect(noName).toBeTruthy()
  })

  it('menu/use and menu/confirm: the choice of a menu and the confirm dialog are rules for the screen (review)', () => {
    expect(clause('menu/use')?.level).toBe('SHOULD')
    expect(clause('menu/confirm')?.level).toBe('SHOULD')
  })

  it('menu/trigger: an icon button or a button; while the menu is open, the trigger keeps its hover look', async () => {
    render(
      <div>
        <Product />
        <Product label="Order actions" icon={undefined} />
      </div>,
    )
    expect(trigger().dataset.mono).toBe('icon-button')
    expect(trigger().dataset.variant).toBe('ghost')
    expect(trigger('Order actions').dataset.mono).toBe('button')
    expect(trigger('Order actions').dataset.variant).toBe('secondary')
    await openMenu(userEvent.setup())
    expect(trigger().hasAttribute('data-popup-open')).toBe(true)
    // The hover fill while the menu is open (measured in Chrome).
    expect(trigger().className).toContain('data-[popup-open]:bg-[color:var(--btn-fill-hover,var(--btn-fill,transparent))]')
  })

  it('menu/position and menu/position-flip: 4 px below the trigger at its start edge, from the geometry (measured in Chrome)', async () => {
    render(<Product />)
    const m = await openMenu(userEvent.setup())
    const positioner = m.parentElement as HTMLElement
    expect(positioner.dataset.side).toBe('bottom')
    expect(positioner.dataset.align).toBe('start')
    expect(positioner.dataset.mono).toBe('menu')
  })

  it('menu/surface: the raised fill, the overlay shadow, the large radius, and the padding; no scrim (measured in Chrome)', async () => {
    render(<Product />)
    const m = await openMenu(userEvent.setup())
    for (const name of ['bg-mono-raised', 'shadow-mono-overlay', 'rounded-mono-lg', 'p-(--mono-menu-menu-padding)', 'min-w-(--mono-menu-menu-min-width)']) {
      expect(m.className).toContain(name)
    }
    expect(document.querySelector('[class*="bg-mono-scrim"]')).toBeNull()
  })

  it('menu/item and menu/density: the item takes the tokens of the density and the geometry (measured in Chrome)', async () => {
    render(<Product />)
    await openMenu(userEvent.setup())
    const edit = screen.getByRole('menuitem', { name: 'Edit' })
    for (const name of ['min-h-(--mono-size-control-md)', 'px-(--mono-menu-item-padding)', 'rounded-mono-sm', 'text-mono-body']) {
      expect(edit.className).toContain(name)
    }
    const icon = edit.querySelector('[data-part="icon"]') as HTMLElement
    expect(icon.className).toContain('size-(--mono-size-icon)')
    expect(icon.className).toContain('me-(--mono-menu-icon-gap)')
    expect(icon.className).toContain('text-mono-fg-muted')
  })

  it('menu/target: the full item is the target; a separator and a group label are not targets and get no focus', async () => {
    render(<Product size="sm" />)
    expect(trigger().className).toContain('after:min-h-(--mono-size-target-min)')
    const m = await openMenu(userEvent.setup())
    for (const el of m.querySelectorAll('[data-part="separator"], [data-part="group-label"]')) {
      expect(el.getAttribute('role')).not.toBe('menuitem')
      expect(el.hasAttribute('tabindex')).toBe(false)
    }
    // The icon, the label, and the key cap are inside the item: a press on each is a press on the item.
    const edit = screen.getByRole('menuitem', { name: 'Edit' })
    expect(edit.querySelectorAll('[data-part="icon"], [data-part="label"], [data-part="shortcut"]')).toHaveLength(3)
  })

  it('menu/wrap and menu/no-truncate: a long label goes to a second line, and the menu has a minimum width only', async () => {
    render(<Menu label="Product actions" items={[{ label: 'Move the product to a different shop and keep its orders' }]} />)
    const m = await openMenu(userEvent.setup())
    expect(m.className).toContain('w-max')
    expect(m.className).toContain('max-w-(--available-width)')
    const label = m.querySelector('[data-part="label"]') as HTMLElement
    expect(label.className).toContain('whitespace-normal')
    expect(label.className).not.toContain('truncate')
    expect(label.className).not.toContain('text-ellipsis')
  })

  it('menu/shortcut, menu/shortcut-look, and menu/shortcut-desktop: the key cap at the end side, only at 1024 px or more', async () => {
    render(<Product />)
    await openMenu(userEvent.setup())
    const key = screen.getByRole('menuitem', { name: 'Edit' }).querySelector('[data-part="shortcut"]') as HTMLElement
    expect(key.tagName).toBe('KBD')
    expect(key.textContent).toBe('E')
    // The last child of the item, thus at the end side (measured in Chrome).
    expect(key.parentElement?.lastElementChild === key || key.nextElementSibling?.hasAttribute('hidden')).toBe(true)
    for (const name of ['hidden', 'mono-desktop:inline-flex', 'bg-mono-selected', 'border-mono-line-strong', 'font-mono', 'text-mono-fg-2']) {
      expect(key.className.split(' ')).toContain(name)
    }
  })

  it('menu/group: a group label names the items below it, with the caption size and the muted text color', async () => {
    render(<Product />)
    const m = await openMenu(userEvent.setup())
    const label = m.querySelector('[data-part="group-label"]') as HTMLElement
    expect(label.textContent).toBe('Blue shirt')
    expect(label.className).toContain('text-mono-caption')
    expect(label.className).toContain('text-mono-fg-muted')
    // The label is at the top of the group: the first child.
    expect(label.parentElement?.firstElementChild).toBe(label)
  })

  it('menu/separator: a separator divides two groups, and the accessibility tree shows it as a separator', async () => {
    render(<Product />)
    const m = await openMenu(userEvent.setup())
    const separators = within(m).getAllByRole('separator')
    // One between the two groups, one before the destructive item.
    expect(separators).toHaveLength(2)
    expect(separators[0]?.className).toContain('bg-mono-line-subtle')
    expect(separators[0]?.className).toContain('-mx-(--mono-menu-menu-padding)')
  })

  it('menu/destructive and menu/destructive-sign: the last item, after a separator, with a verb and the danger text color', async () => {
    render(<Product />)
    const m = await openMenu(userEvent.setup())
    const items = within(m).getAllByRole('menuitem')
    const last = items.at(-1) as HTMLElement
    expect(last).toBe(screen.getByRole('menuitem', { name: 'Delete product' }))
    expect(last.dataset.part).toBe('destructive-item')
    expect(last.previousElementSibling?.getAttribute('role')).toBe('separator')
    expect(last.className).toContain('text-mono-danger-text')
    expect(last.className).toContain('[--mi-active:var(--mono-color-role-danger-soft)]')
    expect(last.querySelector('[data-part="icon"]')?.className).toContain('text-mono-danger-text')
  })

  it('menu/keyboard: Tab focuses the trigger; Enter, Space, and the down arrow open at the first item; the up arrow at the last', async () => {
    render(
      <div>
        <button type="button">Before</button>
        <Product />
      </div>,
    )
    const user = userEvent.setup()
    await user.tab()
    await user.tab()
    expect(document.activeElement).toBe(trigger())
    for (const key of ['{Enter}', ' ', '{ArrowDown}']) {
      await press(user, key, 'Edit')
      await press(user, '{Escape}', null)
    }
    await press(user, '{ArrowUp}', 'Delete product')
  })

  it('menu/arrow-keys and menu/skip: the arrows move the focus, go around at the ends, and pass over the separators and labels', async () => {
    render(<Product />)
    const user = userEvent.setup()
    await user.tab()
    await press(user, '{Enter}', 'Edit')
    for (const name of ['Duplicate', 'Share link', 'Archive', 'Delete product', 'Edit']) await press(user, '{ArrowDown}', name)
    await press(user, '{ArrowUp}', 'Delete product')
    await press(user, '{ArrowUp}', 'Archive')
  })

  it('menu/home-end: Home moves the focus to the first item, and End to the last item', async () => {
    render(<Product />)
    const user = userEvent.setup()
    await user.tab()
    await press(user, '{ArrowDown}', 'Edit')
    await press(user, '{End}', 'Delete product')
    await press(user, '{Home}', 'Edit')
  })

  it('menu/typeahead: typed characters move the focus to the next item with that start; the menu does not filter', async () => {
    render(<Product />)
    const user = userEvent.setup()
    await user.tab()
    await press(user, '{Enter}', 'Edit')
    await press(user, 's', 'Share link')
    await tick()
    await act(() => new Promise((resolve) => setTimeout(resolve, 600)))
    await press(user, 'd', 'Delete product')
    expect(screen.getAllByRole('menuitem')).toHaveLength(5)
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('menu/activate: Enter and Space start the action and close the menu; the focus goes back to the trigger', async () => {
    const spy = vi.fn()
    render(<Product spy={spy} />)
    const user = userEvent.setup()
    await user.tab()
    await press(user, '{Enter}', 'Edit')
    await press(user, '{Enter}', null)
    expect(spy).toHaveBeenLastCalledWith('Edit')
    await waitFor(() => expect(document.activeElement).toBe(trigger()))
    await press(user, '{Enter}', 'Edit')
    await press(user, '{ArrowDown}', 'Duplicate')
    await press(user, ' ', null)
    expect(spy).toHaveBeenLastCalledWith('Duplicate')
    await waitFor(() => expect(document.activeElement).toBe(trigger()))
    expect(spy).toHaveBeenCalledTimes(2)
  })

  it('menu/activate and menu/confirm: if the action opens a dialog, the focus goes into the dialog', async () => {
    function WithConfirm() {
      const [confirm, setConfirm] = useState(false)
      return (
        <>
          <Menu label="Product actions" items={[{ label: 'Edit' }]} destructive={{ label: 'Delete product', onSelect: () => setConfirm(true) }} />
          <Dialog.Root open={confirm} onOpenChange={setConfirm}>
            <Dialog.Portal>
              <Dialog.Popup aria-label="Delete the product">
                <button type="button">Cancel</button>
                <button type="button">Delete</button>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </>
      )
    }
    render(<WithConfirm />)
    const user = userEvent.setup()
    await user.tab()
    await press(user, '{ArrowUp}', 'Delete product')
    await user.keyboard('{Enter}')
    const dialog = await screen.findByRole('dialog', { name: 'Delete the product' })
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))
    expect(menu()).toBeNull()
  })

  it('menu/escape: Escape closes with no action and the focus goes to the trigger; Tab closes and goes to the next control', async () => {
    const spy = vi.fn()
    render(
      <div>
        <Product spy={spy} />
        <button type="button">After</button>
      </div>,
    )
    const user = userEvent.setup()
    await user.tab()
    await press(user, '{Enter}', 'Edit')
    await press(user, '{Escape}', null)
    expect(document.activeElement).toBe(trigger())
    await press(user, '{Enter}', 'Edit')
    await press(user, '{ArrowDown}', 'Duplicate')
    await user.tab()
    await waitFor(() => expect(menu()).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'After' })))
    expect(spy).not.toHaveBeenCalled()
  })

  it('menu/focus: the focus goes into the menu; the item with the focus has the selected fill and the focus ring', async () => {
    render(<Product />)
    const user = userEvent.setup()
    const m = await openMenu(user)
    await waitFor(() => expect(m.contains(document.activeElement)).toBe(true))
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(focused()).not.toBeNull())
    const item = document.activeElement as HTMLElement
    expect(item.hasAttribute('data-highlighted')).toBe(true)
    expect(item.className).toContain('data-[highlighted]:[--mi-on:var(--mi-active)]')
    expect(item.className).toContain('[--mi-active:var(--mono-color-role-selected)]')
    expect(item.className).toContain('focus-visible:outline-solid')
    expect(item.className).toContain('focus-visible:outline-offset-(--mono-focus-ring-offset)')
  })

  it('menu/trigger-focus: the trigger has the focus ring of a button, for keyboard focus only (measured in Chrome)', () => {
    render(<Product />)
    expect(trigger().className).toContain('focus-visible:outline-solid')
    expect(trigger().className).toContain('focus-visible:outline-(length:--mono-focus-ring-width)')
  })

  it('menu/pointer: a press opens and a second press closes; a press on an item acts and closes; a press out closes', async () => {
    const spy = vi.fn()
    render(
      <div>
        <Product spy={spy} />
        <p>Outside</p>
      </div>,
    )
    const user = userEvent.setup()
    await openMenu(user)
    await user.click(trigger())
    await waitFor(() => expect(menu()).toBeNull())
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Share link' }))
    await waitFor(() => expect(menu()).toBeNull())
    expect(spy).toHaveBeenCalledWith('Share link')
    await openMenu(user)
    await user.click(document.body)
    await waitFor(() => expect(menu()).toBeNull())
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('menu/hover: the hover class is only for a device with hover; at pointer down, the pressed fill; a fill change of 150 ms', async () => {
    render(<Product />)
    const user = userEvent.setup()
    await openMenu(user)
    const share = screen.getByRole('menuitem', { name: 'Share link' })
    // Tailwind puts hover: in @media (hover: hover). Thus a phone shows only the pressed fill.
    expect(share.className).toContain('hover:[--mi-on:var(--mi-active)]')
    expect(share.className).toContain('not-data-[disabled]:active:[--mi-down:var(--mi-pressed)]')
    expect(share.className).toContain('[--mi-pressed:var(--mono-color-role-pressed)]')
    expect(share.className).toContain('duration-(--mono-duration-fast)')
    await user.hover(share)
    await waitFor(() => expect(share.hasAttribute('data-highlighted')).toBe(true))
  })

  it('menu/disabled: a disabled item can get the focus, does not act, and tells why', async () => {
    const spy = vi.fn()
    render(<Product spy={spy} />)
    const user = userEvent.setup()
    await user.tab()
    await press(user, '{Enter}', 'Edit')
    for (const name of ['Duplicate', 'Share link', 'Archive']) await press(user, '{ArrowDown}', name)
    const archive = screen.getByRole('menuitem', { name: 'Archive', description: 'Publish the product first' })
    expect(archive.getAttribute('aria-disabled')).toBe('true')
    expect(archive.className).toContain('data-[disabled]:*:opacity-(--mono-opacity-disabled)')
    await user.keyboard('{Enter}')
    await tick()
    await user.click(archive)
    await tick()
    expect(spy).not.toHaveBeenCalled()
    expect(menu()).not.toBeNull()
  })

  it('menu/disabled-trigger: the disabled opacity; it stays in the focus order, tells why, and its menu does not open', async () => {
    const onOpenChange = vi.fn()
    render(<Product disabled disabledReason="Open the shop first" onOpenChange={onOpenChange} />)
    const t = screen.getByRole('button', { name: 'Product actions', description: 'Open the shop first' })
    expect(t.getAttribute('aria-disabled')).toBe('true')
    expect(t.hasAttribute('disabled')).toBe(false)
    expect(t.className).toContain('data-[disabled]:not-data-[loading]:opacity-(--mono-opacity-disabled)')
    const user = userEvent.setup()
    await user.tab()
    expect(document.activeElement).toBe(t)
    for (const key of ['{Enter}', ' ', '{ArrowDown}', '{ArrowUp}']) {
      await user.keyboard(key)
      await tick()
    }
    await user.click(t)
    await tick()
    expect(menu()).toBeNull()
    expect(t.getAttribute('aria-expanded')).toBe('false')
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('menu/action-sheet: at a width of less than 768 px, the menu opens as an action sheet; the prop container selects it', async () => {
    stubWidth(true)
    render(
      <div>
        <Product />
        <Product label="Order actions" container="menu" />
      </div>,
    )
    expect(trigger().getAttribute('aria-haspopup')).toBe('dialog')
    expect(trigger('Order actions').getAttribute('aria-haspopup')).toBe('menu')
    const user = userEvent.setup()
    await user.click(trigger())
    const sheet = await screen.findByRole('dialog', { name: 'Product actions' })
    expect(sheet.dataset.part).toBe('action-sheet')
    expect(menu()).toBeNull()
  })

  it('menu/tablet: at a width of 768 px or more, the menu opens at its trigger, not as an action sheet', async () => {
    stubWidth(false)
    render(<Product />)
    expect(trigger().getAttribute('aria-haspopup')).toBe('menu')
    await openMenu(userEvent.setup())
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('menu/action-sheet-items and menu/surfaces: the same items, order, labels, icons, and actions in the two containers', async () => {
    const spy = vi.fn()
    render(
      <div>
        <Product spy={spy} />
        <Product label="Sheet actions" container="action-sheet" spy={spy} />
      </div>,
    )
    const user = userEvent.setup()
    const m = await openMenu(user)
    const inMenu = names('menuitem', m)
    const menuIcons = within(m).getAllByRole('menuitem').map((e) => e.querySelector('[data-part="icon"]')?.innerHTML ?? null)
    await press(user, '{Escape}', null)
    await user.click(trigger('Sheet actions'))
    const sheet = await screen.findByRole('dialog')
    const items = [...sheet.querySelectorAll<HTMLElement>('[data-part="item"], [data-part="destructive-item"]')]
    expect(items.map((e) => document.getElementById(e.getAttribute('aria-labelledby') ?? '')?.textContent)).toEqual(inMenu)
    expect(items.map((e) => e.querySelector('[data-part="icon"]')?.innerHTML ?? null)).toEqual(menuIcons)
    expect(within(sheet).getByRole('group', { name: 'Blue shirt' })).toBeTruthy()
    // The destructive item stays last, after a separator. The sheet shows no shortcut.
    const last = items.at(-1) as HTMLElement
    expect(last.dataset.part).toBe('destructive-item')
    expect(last.previousElementSibling?.getAttribute('role')).toBe('separator')
    expect(sheet.querySelector('[data-part="shortcut"]')).toBeNull()
    await user.click(within(sheet).getByRole('button', { name: 'Share link' }))
    expect(spy).toHaveBeenCalledWith('Share link')
  })

  it('menu/action-sheet-look and menu/action-sheet-rows: the tokens of the sheet; the touch density (measured in Chrome)', async () => {
    render(<Product container="action-sheet" />)
    await userEvent.setup().click(trigger())
    const sheet = await screen.findByRole('dialog')
    for (const name of ['bg-mono-raised', 'shadow-mono-overlay', 'rounded-t-mono-xl', 'px-(--mono-menu-sheet-padding)']) {
      expect(sheet.className).toContain(name)
    }
    expect(sheet.className).toContain('env(safe-area-inset-bottom')
    expect(sheet.closest('[data-mono="menu"]')?.getAttribute('data-density')).toBe('touch')
    const handle = sheet.querySelector('[data-part="handle"]') as HTMLElement
    expect(handle.getAttribute('aria-hidden')).toBe('true')
    expect(handle.className).toContain('bg-mono-line-strong')
  })

  it('menu/action-sheet-role: a modal dialog with the name of the menu; the focus stays inside and goes back to the trigger', async () => {
    render(
      <div>
        <Product container="action-sheet" />
        <button type="button">After</button>
      </div>,
    )
    const user = userEvent.setup()
    await user.tab()
    await user.keyboard('{Enter}')
    const sheet = await screen.findByRole('dialog', { name: 'Product actions' })
    expect(sheet.getAttribute('aria-modal')).toBe('true')
    await waitFor(() => expect(sheet.contains(document.activeElement)).toBe(true))
    // The focus trap: Tab goes around inside the sheet.
    for (let i = 0; i < 8; i++) {
      await user.tab()
      // Base UI moves the focus from a focus guard back into the sheet after a tick.
      await tick()
      expect(sheet.contains(document.activeElement)).toBe(true)
    }
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(trigger()))
  })

  it('menu/action-sheet-close: a tap on an item acts and closes; the scrim and Escape close with no action', async () => {
    const spy = vi.fn()
    render(<Product container="action-sheet" spy={spy} />)
    const user = userEvent.setup()
    await user.click(trigger())
    const sheet = await screen.findByRole('dialog')
    const scrim = document.querySelector('[data-part="scrim"]') as HTMLElement
    expect(scrim.className).toContain('bg-mono-scrim')
    await user.click(scrim)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(trigger())
    await screen.findByRole('dialog')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(spy).not.toHaveBeenCalled()
    await user.click(trigger())
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Edit' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(spy).toHaveBeenCalledWith('Edit')
    // A disabled item does not act and does not close the sheet.
    await user.click(trigger())
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Archive' }))
    await tick()
    expect(screen.queryByRole('dialog')).not.toBeNull()
    expect(sheet).toBeTruthy()
    expect(clause('menu/action-sheet-close')?.classes).toEqual(['phone'])
  })

  it('menu/action-sheet-close and menu/moment: a drag down closes the sheet with no action; the moment close comes at the release', async () => {
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300)
    const onMoment = vi.fn<(e: MomentEvent) => void>()
    const spy = vi.fn()
    render(
      <MomentProvider onMoment={onMoment}>
        <Product container="action-sheet" spy={spy} />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.click(trigger())
    const edit = within(await screen.findByRole('dialog')).getByRole('button', { name: 'Edit' })
    const pointer = { pointerId: 1, isPrimary: true, button: 0, clientX: 100, bubbles: true }
    fireEvent.pointerDown(edit, { ...pointer, clientY: 500 })
    for (const clientY of [520, 600, 700]) act(() => void window.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientY })))
    act(() => void window.dispatchEvent(new PointerEvent('pointerup', { ...pointer, clientY: 700 })))
    fireEvent.click(edit)
    expect(onMoment.mock.calls.map(([e]) => e.moment)).toEqual(['open', 'close'])
    expect(screen.queryByRole('dialog')).not.toBeNull()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(onMoment.mock.calls.map(([e]) => e.moment)).toEqual(['open', 'close'])
    expect(spy).not.toHaveBeenCalled()
    // The next open and close have their moments.
    await user.click(trigger())
    await screen.findByRole('dialog')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(onMoment.mock.calls.map(([e]) => e.moment)).toEqual(['open', 'close', 'open', 'close'])
    height.mockRestore()
  })

  it('menu/action-sheet-close: Back (the CloseWatcher of the browser) closes the sheet with no action', async () => {
    const watchers: { onclose: (() => void) | null }[] = []
    vi.stubGlobal(
      'CloseWatcher',
      class {
        onclose: (() => void) | null = null
        constructor() {
          watchers.push(this)
        }
        destroy() {
          watchers.splice(watchers.indexOf(this), 1)
        }
      },
    )
    const spy = vi.fn()
    render(<Product container="action-sheet" spy={spy} />)
    expect(watchers).toHaveLength(0)
    await userEvent.setup().click(trigger())
    await screen.findByRole('dialog')
    expect(watchers).toHaveLength(1)
    act(() => watchers[0]?.onclose?.())
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(watchers).toHaveLength(0)
    expect(spy).not.toHaveBeenCalled()
  })

  it('menu/action-sheet-motion, menu/motion, and menu/motion-reduced: the motion classes (measured in Chrome)', async () => {
    render(
      <div>
        <Product />
        <Product label="Sheet actions" container="action-sheet" />
      </div>,
    )
    const user = userEvent.setup()
    const m = await openMenu(user)
    expect(m.className).toContain('origin-(--transform-origin)')
    expect(m.className).toContain('data-[starting-style]:scale-[var(--menu-still-scale,var(--mono-scale-menu-in))]')
    expect(m.className).toContain('motion-reduce:[--menu-still-scale:1]')
    await press(user, '{Escape}', null)
    await user.click(trigger('Sheet actions'))
    const sheet = await screen.findByRole('dialog')
    expect(sheet.className).toContain('[transition-duration:var(--ms-in,var(--mono-duration-sheet))]')
    expect(sheet.className).toContain('motion-reduce:[--ms-slide:0px]')
  })

  it('menu/direction and menu/direction-motion: the icon comes first and the shortcut last; the menu gets the direction', async () => {
    render(
      <div dir="rtl">
        <Product />
      </div>,
    )
    const m = await openMenu(userEvent.setup())
    const parts = [...screen.getByRole('menuitem', { name: 'Edit' }).children].map((e) => e.getAttribute('data-part'))
    expect(parts).toEqual(['icon', 'label', 'shortcut'])
    expect(m.parentElement?.getAttribute('dir')).toBe('rtl')
    // The offset of the entrance is vertical: translate-y only (measured in Chrome).
    expect(m.className).not.toContain('translate-x')
  })

  it('menu/moment: open, then select before close; a move of the focus emits no moment', async () => {
    const onMoment = vi.fn<(e: MomentEvent) => void>()
    render(
      <MomentProvider onMoment={onMoment}>
        <Product />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.tab()
    await press(user, '{Enter}', 'Edit')
    await press(user, '{ArrowDown}', 'Duplicate')
    await press(user, '{Enter}', null)
    await openMenu(user)
    await press(user, '{Escape}', null)
    expect(onMoment.mock.calls.map(([e]) => e.moment)).toEqual(['open', 'select', 'close', 'open', 'close'])
    expect(new Set(onMoment.mock.calls.map(([e]) => e.source))).toEqual(new Set(['menu']))
  })

  it('menu/moment: the action sheet emits open, then select before close', async () => {
    const onMoment = vi.fn<(e: MomentEvent) => void>()
    render(
      <MomentProvider onMoment={onMoment}>
        <Product container="action-sheet" />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.click(trigger())
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Edit' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(trigger())
    await screen.findByRole('dialog')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(onMoment.mock.calls.map(([e]) => e.moment)).toEqual(['open', 'select', 'close', 'open', 'close'])
  })

  it('menu/moment-trigger: a press on the trigger emits only open; a disabled trigger and a disabled item emit no moment', async () => {
    const onMoment = vi.fn<(e: MomentEvent) => void>()
    render(
      <MomentProvider onMoment={onMoment}>
        <Product />
        <Product label="Shop actions" disabled />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.click(trigger('Shop actions'))
    await tick()
    expect(onMoment).not.toHaveBeenCalled()
    await openMenu(user)
    expect(onMoment.mock.calls).toEqual([[{ moment: 'open', variant: undefined, source: 'menu' }]])
    await user.click(screen.getByRole('menuitem', { name: 'Archive' }))
    await tick()
    expect(onMoment).toHaveBeenCalledTimes(1)
  })

  it('menu/layer: the menu is above the page; from a bottom sheet or a dialog, it has the layer of that surface', async () => {
    const layers = async () => {
      const m = await openMenu(userEvent.setup())
      return [...(m.closest('[data-mono="menu"]') as HTMLElement).classList].filter((c) => c.startsWith('z-'))
    }
    const page = render(<Product />)
    expect(await layers()).toEqual(['z-(--mono-layer-popover)'])
    page.unmount()
    const sheet = render(
      <BottomSheet title="Product" defaultOpen>
        <Product />
      </BottomSheet>,
    )
    expect(await layers()).toEqual(['z-(--mono-layer-dialog)'])
    await userEvent.setup().keyboard('{Escape}')
    await waitFor(() => expect(menu()).toBeNull())
    // Escape closes the menu only.
    expect(screen.getByRole('dialog', { name: 'Product' })).toBeTruthy()
    sheet.unmount()
    render(<MonoDialog defaultOpen title="Move the product?" description={<Product />} confirmLabel="Move product" cancelLabel="Keep" />)
    expect(await layers()).toEqual(['z-(--mono-layer-dialog)'])
  })

  it('menu/layer: the open menu and the open action sheet follow the theme, the direction, and the layer of the trigger', async () => {
    for (const container of ['menu', 'action-sheet'] as const) {
      const page = (theme: string, dir: string, layer?: string) => (
        <div data-theme={theme} dir={dir} className={layer}>
          <Product container={container} defaultOpen />
        </div>
      )
      const surface = () => document.querySelector(`[data-part="${container}"]`)?.closest('[data-mono="menu"]') as HTMLElement
      const { rerender, unmount } = render(page('light', 'ltr'))
      await waitFor(() => expect([surface().dataset.theme, surface().dir]).toEqual(['light', 'ltr']))
      rerender(page('dark', 'rtl'))
      await waitFor(() => expect([surface().dataset.theme, surface().dir]).toEqual(['dark', 'rtl']))
      // A side sheet becomes a modal sheet when the window becomes narrow. The action sheet always has the layer of a dialog.
      if (container === 'menu') {
        expect(surface().classList.contains('z-(--mono-layer-dialog)')).toBe(false)
        rerender(page('dark', 'rtl', 'z-(--mono-layer-dialog)'))
        await waitFor(() => expect(surface().classList.contains('z-(--mono-layer-dialog)')).toBe(true))
      }
      unmount()
    }
  })

  /** A window that can change its width. */
  function changingWidth() {
    let phone = false
    const listeners = new Set<() => void>()
    vi.stubGlobal('matchMedia', (query: string) => ({
      get matches() {
        return phone && query === media.belowTablet
      },
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    }))
    return (next: boolean) =>
      act(() => {
        phone = next
        for (const listener of [...listeners]) listener()
      })
  }

  it('menu/container-change: the trigger keeps the focus, and an open menu stays open', async () => {
    const setPhone = changingWidth()
    const onOpenChange = vi.fn()
    const ref = createRef<HTMLButtonElement>()
    render(<Product ref={ref} onOpenChange={onOpenChange} />)
    act(() => trigger().focus())
    const first = trigger()
    setPhone(true)
    expect(trigger()).not.toBe(first)
    expect(document.activeElement).toBe(trigger())
    expect(ref.current).toBe(trigger())
    setPhone(false)
    expect(document.activeElement).toBe(trigger())
    const user = userEvent.setup()
    await openMenu(user)
    setPhone(true)
    const sheet = await screen.findByRole('dialog', { name: 'Product actions' })
    expect(menu()).toBeNull()
    await waitFor(() => expect(sheet.contains(document.activeElement)).toBe(true))
    expect(onOpenChange.mock.calls).toEqual([[true]])
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(trigger()))
  })

  it.each(['menu', 'action-sheet'] as const)('menu/trigger-tooltip: a tooltip around the menu names the trigger, and the menu opens, with the container %s', async (container) => {
    const onOpenChange = vi.fn()
    render(
      <Tooltip label="All the actions">
        <Product container={container} onOpenChange={onOpenChange} />
      </Tooltip>,
    )
    const user = userEvent.setup()
    await user.tab()
    expect(document.activeElement).toBe(trigger())
    const tip = await screen.findByRole('tooltip')
    expect(tip.textContent).toBe('All the actions')
    expect(trigger().getAttribute('aria-describedby')).toContain(tip.id)
    // An open action sheet hides the page from assistive technology, thus the test keeps the element.
    const element = trigger()
    await user.click(element)
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(true))
    expect(element.getAttribute('aria-expanded')).toBe('true')
  })

  it.each(['menu', 'action-sheet'] as const)('menu/trigger-tooltip: a trigger with only an icon shows its name, or the reason, with the container %s', async (container) => {
    const user = userEvent.setup()
    const menu = (props: Partial<MenuProps>) => <Menu {...({ label: 'More actions', icon: <Dots />, container, items: [{ label: 'Print' }], ...props } as MenuProps)} />
    const { rerender } = render(menu({}))
    const texts = () => screen.queryAllByRole('tooltip', { hidden: true }).map((el) => el.textContent)
    await user.tab()
    expect(texts()).toEqual(['More actions'])
    // The name is in the trigger already: assistive technology reads it one time.
    const element = screen.getByRole('button', { name: 'More actions' })
    expect(element.hasAttribute('aria-describedby')).toBe(false)
    await user.click(element)
    await waitFor(() => expect(element.getAttribute('aria-expanded')).toBe('true'))
    expect(texts()).toEqual([])
    await user.keyboard('{Escape}')
    await waitFor(() => expect(document.activeElement).toBe(element))
    // The app moves the focus back, thus no tip shows.
    expect(texts()).toEqual([])
    act(() => element.blur())
    rerender(menu({ disabled: true, disabledReason: 'Select a row first' }))
    await user.tab()
    expect(texts()).toEqual(['Select a row first'])
    expect(screen.getByRole('button', { name: 'More actions', description: 'Select a row first' })).toBe(element)
    // A trigger that shows its label needs no tip.
    act(() => element.blur())
    rerender(menu({ icon: undefined }))
    await user.tab()
    expect([document.activeElement?.textContent, texts()]).toEqual([expect.stringContaining('More actions'), []])
  })

  it.each(['menu', 'action-sheet'] as const)('menu/trigger: an open tooltip does not give the look of an open menu, with the container %s', async (container) => {
    render(
      <Tooltip label="All the actions">
        <Product container={container} />
      </Tooltip>,
    )
    const user = userEvent.setup()
    const element = trigger()
    await user.tab()
    await screen.findByRole('tooltip')
    expect(element.hasAttribute('data-popup-open')).toBe(false)
    await user.click(element)
    await waitFor(() => expect(element.hasAttribute('data-popup-open')).toBe(true))
  })

  it.each(['menu', 'action-sheet'] as const)('menu/trigger: the ref, the attributes, and the handlers go to the trigger, with the container %s', async (container) => {
    const ref = createRef<HTMLButtonElement>()
    const onClick = vi.fn()
    const onKeyDown = vi.fn()
    const props = { container, id: 'actions', className: 'mine', 'aria-describedby': 'more', 'data-testid': 'trigger', onClick, onKeyDown }
    const view = render(<Product ref={ref} {...props} />)
    expect(ref.current).toBe(trigger())
    expect(screen.getByTestId('trigger')).toBe(trigger())
    expect(trigger().id).toBe('actions')
    expect(trigger().classList.contains('mine')).toBe(true)
    expect(trigger().getAttribute('aria-describedby')).toBe('more')
    const user = userEvent.setup()
    await user.click(trigger())
    expect(onClick).toHaveBeenCalledTimes(1)
    // An open action sheet hides the page from assistive technology, thus the test uses the ref.
    await waitFor(() => expect(ref.current?.getAttribute('aria-expanded')).toBe('true'))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(ref.current?.getAttribute('aria-expanded')).toBe('false'))
    await waitFor(() => expect(trigger()).toBe(ref.current))
    act(() => trigger().focus())
    await user.keyboard('{Shift}')
    expect(onKeyDown).toHaveBeenCalled()
    // A disabled trigger does not act.
    onClick.mockClear()
    view.rerender(<Product ref={ref} {...props} disabled />)
    await user.click(trigger())
    expect(onClick).not.toHaveBeenCalled()
  })

  it('menu/trigger-element: an avatar button opens the menu, and it keeps its look, its name, and its focus', async () => {
    const onSelect = vi.fn()
    const ref = createRef<HTMLButtonElement>()
    render(<Menu ref={ref} label="Account" trigger={<AvatarButton id="account" name="Alex Kim" />} items={[{ label: 'Open the settings', onSelect }]} />)
    const button = screen.getByRole('button', { name: 'Account' })
    expect([button.dataset.mono, button.id, ref.current === button]).toEqual(['avatar', 'account', true])
    expect([button.getAttribute('aria-haspopup'), button.getAttribute('aria-expanded')]).toEqual(['menu', 'false'])
    const user = userEvent.setup()
    await user.click(button)
    expect((await screen.findByRole('menu', { name: 'Account' })).getAttribute('data-trigger')).toBe('account')
    expect(button.getAttribute('aria-expanded')).toBe('true')
    await user.click(screen.getByRole('menuitem', { name: 'Open the settings' }))
    expect(onSelect).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(menu()).toBeNull())
    expect(document.activeElement).toBe(button)
    // The keyboard opens it too.
    await press(user, '{ArrowDown}', 'Open the settings')
    await press(user, '{Escape}', null)
  })

  it.each(['menu', 'action-sheet'] as const)('menu/trigger-element: a component of the app keeps the disabled state that it sets in itself, with the container %s', async (container) => {
    const user = userEvent.setup()
    const Locked = (props: object) => (
      <Button variant="ghost" disabled disabledReason="You need a role" {...props}>
        Tools
      </Button>
    )
    render(<Menu label="Tools" container={container} trigger={<Locked />} items={[{ label: 'Print' }]} />)
    const button = screen.getByRole('button', { name: 'Tools' })
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(document.getElementById(button.getAttribute('aria-describedby') ?? '')?.textContent).toBe('You need a role')
    await user.click(button)
    await user.keyboard('{Enter}')
    expect(screen.queryByText('Print')).toBeNull()
  })

  it('menu/trigger-element: on a phone, the same control opens the action sheet, with the label as its name', async () => {
    stubWidth(true)
    render(<Menu label="Account of the shop" trigger={<AvatarButton name="Alex Kim" />} items={[{ label: 'Open the settings' }]} />)
    await userEvent.click(screen.getByRole('button', { name: 'Account' }))
    expect(screen.getByRole('dialog', { name: 'Account of the shop' })).toBeTruthy()
  })

  it.each(['menu', 'action-sheet'] as const)(
    'menu/trigger-element: with a tooltip, a dialog of an item gives the focus back to the control, which has its own id, with the container %s',
    async (container) => {
      function Account() {
        const [open, setOpen] = useState(false)
        return (
          <>
            <Tooltip label="Your account">
              <Menu
                label="Account"
                container={container}
                trigger={<AvatarButton id="account" name="Alex Kim" aria-describedby="note" />}
                items={[{ label: 'Open the settings' }]}
                destructive={{ label: 'Delete the account', onSelect: () => setOpen(true) }}
              />
            </Tooltip>
            <p id="note">You are signed in</p>
            <button>Help</button>
            <MonoDialog open={open} onOpenChange={setOpen} title="Delete the account?" description="You cannot undo it." confirmLabel="Delete account" cancelLabel="Keep" />
          </>
        )
      }
      render(<Account />)
      const user = userEvent.setup()
      const button = screen.getByRole('button', { name: 'Account' })
      await user.tab()
      // The description has the text of the control and the text of the tip.
      await waitFor(() => expect(button.getAttribute('aria-describedby')?.split(' ')).toHaveLength(2))
      expect(button.getAttribute('aria-describedby')).toContain('note')
      await user.keyboard('{Enter}')
      await user.click(await screen.findByText('Delete the account'))
      const dialog = await screen.findByRole('alertdialog')
      // The dialog has the focus, thus it gets the key.
      await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
      await waitFor(() => expect(document.activeElement).toBe(button))
    },
  )

  it.each(['menu', 'action-sheet'] as const)('menu/escape: the app can move the focus from the trigger to a different place, with the container %s', async (container) => {
    render(
      <>
        <Menu label="More" container={container} onFocus={() => screen.getByRole('textbox').focus()} items={[{ label: 'Undo' }]} />
        <button>After</button>
        <textarea aria-label="Text" />
      </>,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'More' }))
    await user.click(await screen.findByText('Undo'))
    await waitFor(() => expect(screen.queryByText('Undo')).toBeNull())
    await tick()
    expect(document.activeElement).toBe(screen.getByRole('textbox'))
  })

  it.each(['menu', 'action-sheet'] as const)('menu/escape: when an action removes the menu from the page, the focus goes to the next control, with the container %s', async (container) => {
    function Filters() {
      const [left, setLeft] = useState(['Color'])
      return (
        <div>
          <button>On sale</button>
          {left.length ? <Menu label="Add a filter" container={container} trigger={<Chip variant="menu">Add a filter</Chip>} items={[{ label: 'Color', onSelect: () => setLeft([]) }]} /> : null}
          <button>New</button>
        </div>
      )
    }
    render(<Filters />)
    const user = userEvent.setup()
    await user.tab()
    await user.tab()
    await user.keyboard('{Enter}')
    ;(await screen.findByText('Color')).closest<HTMLElement>('[role="menuitem"],button')?.focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.queryByText('Color')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'New' })))
  })

  it('menu/disabled-trigger: a disabled control of the app does not open the menu', async () => {
    const onOpenChange = vi.fn()
    render(
      <Menu
        label="Account"
        trigger={<AvatarButton name="Alex Kim" disabled disabledReason="Sign in first" />}
        items={[{ label: 'Open the settings' }]}
        onOpenChange={onOpenChange}
      />,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Account' }))
    await user.keyboard('{Enter}{ArrowDown}')
    await tick()
    expect(menu()).toBeNull()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByRole('button').getAttribute('aria-describedby')).toBeTruthy()
  })

  /** A chip that shows the category that applies. Its menu selects it. */
  function Category({ onChange, ...rest }: { onChange?: (value: string) => void } & Partial<Pick<MenuProps, 'container' | 'onOpenChange'>>) {
    const [value, setValue] = useState<string | null>(null)
    const items = [
      { value: 'bags', label: 'Bags' },
      { value: 'shoes', label: 'Shoes' },
      { value: 'hats', label: 'Hats', disabled: true, disabledReason: 'No hats in stock' },
    ]
    return (
      <Menu
        label="Category"
        trigger={
          <Chip variant="menu" value={items.find((item) => item.value === value)?.label}>
            Category
          </Chip>
        }
        groups={[
          {
            label: 'Show one category',
            value,
            onValueChange: (next) => {
              setValue(next)
              onChange?.(next)
            },
            items,
          },
          { items: [{ label: 'Open all categories' }] },
        ]}
        {...rest}
      />
    )
  }

  it('menu/choice: a chip opens the values of a filter; the value that applies has a check, and a press closes the menu', async () => {
    const calls: string[] = []
    render(
      <MomentProvider onMoment={({ moment, source }) => void calls.push(`${source} ${moment}`)}>
        <Category onChange={(value) => void calls.push(value)} onOpenChange={(open) => void calls.push(String(open))} />
      </MomentProvider>,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Category' }))
    await screen.findByRole('menu')
    const values = () => screen.getAllByRole('menuitemradio').map((e) => [e.querySelector('[data-part="label"]')?.textContent, e.getAttribute('aria-checked'), e.querySelector('[data-part="check"]') !== null])
    expect(values()).toEqual([['Bags', 'false', false], ['Shoes', 'false', false], ['Hats', 'false', false]])
    expect(screen.getByRole('group', { name: 'Show one category' })).toBeTruthy()
    expect(await violations(document.body)).toEqual([])
    await user.click(screen.getByRole('menuitemradio', { name: 'Shoes' }))
    await waitFor(() => expect(menu()).toBeNull())
    expect(calls).toEqual(['menu open', 'true', 'menu select', 'shoes', 'menu close', 'false'])
    // The chip shows the value. The menu shows the check, also at the next open.
    const chip = screen.getByRole('button', { name: 'Category: Shoes' })
    expect(document.activeElement).toBe(chip)
    await user.click(chip)
    await screen.findByRole('menu')
    expect(values()).toEqual([['Bags', 'false', false], ['Shoes', 'true', true], ['Hats', 'false', false]])
    // The value that applies already: the menu closes, and the app gets no new value.
    calls.length = 0
    await user.click(screen.getByRole('menuitemradio', { name: 'Shoes' }))
    await waitFor(() => expect(menu()).toBeNull())
    expect(calls).toEqual(['menu select', 'menu close', 'false'])
  })

  it('menu/choice: the arrow keys and the typeahead go to a value and do not select it; a disabled value is not selected', async () => {
    const onChange = vi.fn()
    render(<Category onChange={onChange} />)
    const user = userEvent.setup()
    act(() => screen.getByRole('button').focus())
    await user.keyboard('{Enter}')
    await screen.findByRole('menu')
    const active = () => document.activeElement?.querySelector('[data-part="label"]')?.textContent
    await waitFor(() => expect(active()).toBe('Bags'))
    await user.keyboard('h')
    await waitFor(() => expect(active()).toBe('Hats'))
    await user.keyboard('{Enter}')
    await tick()
    expect(onChange).not.toHaveBeenCalled()
    await user.keyboard('{ArrowUp}')
    await waitFor(() => expect(active()).toBe('Shoes'))
    expect(onChange).not.toHaveBeenCalled()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(menu()).toBeNull())
    expect(onChange.mock.calls).toEqual([['shoes']])
  })

  it('menu/choice: an action with its own field `value` in the data of the app stays an action', async () => {
    const onSelect = vi.fn()
    const action = { label: 'Export', value: 'export', checked: true, onSelect }
    const view = render(<Menu label="More" items={[action]} destructive={{ ...action, label: 'Delete' }} container="menu" />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'More' }))
    await screen.findByRole('menu')
    expect(screen.getAllByRole('menuitem').map((e) => e.querySelector('[data-part="check"]'))).toEqual([null, null])
    await user.click(screen.getByRole('menuitem', { name: 'Export' }))
    expect(onSelect).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(menu()).toBeNull())
    view.rerender(<Menu label="More" items={[action]} container="action-sheet" />)
    await user.click(screen.getByRole('button', { name: 'More' }))
    expect(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Export' }).getAttribute('aria-pressed')).toBeNull()
  })

  it.each(['menu', 'action-sheet'] as const)('menu/choice: with onValueChange undefined, the items stay actions, with the container %s', async (container) => {
    const onSelect = vi.fn()
    const group: MenuGroup & { value?: string; onValueChange?: (value: string) => void } = { items: [{ label: 'Print', onSelect }, { label: 'Refund' }], onValueChange: undefined, value: undefined }
    render(<Menu label="Order 12" container={container} groups={[group]} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Order 12' }))
    const item = (await screen.findByText('Print')).closest('[role="menuitem"],button') as HTMLElement
    expect(item.hasAttribute('aria-pressed') || item.hasAttribute('aria-checked')).toBe(false)
    await user.click(item)
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('menu/choice: the action sheet has the same values; the pressed state tells the value that applies', async () => {
    const onChange = vi.fn()
    render(<Category container="action-sheet" onChange={onChange} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Category' }))
    const sheet = () => screen.findByRole('dialog', { name: 'Category' })
    await user.click(within(await sheet()).getByRole('button', { name: 'Bags' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(onChange.mock.calls).toEqual([['bags']])
    await user.click(screen.getByRole('button', { name: 'Category: Bags' }))
    const group = within(within(await sheet()).getByRole('group', { name: 'Show one category' }))
    expect(group.getAllByRole('button').map((e) => [e.getAttribute('aria-pressed'), e.querySelector('[data-part="check"]') !== null])).toEqual([
      ['true', true],
      ['false', false],
      ['false', false],
    ])
    // An action is not a value: it has no pressed state.
    expect(screen.getByRole('button', { name: 'Open all categories' }).getAttribute('aria-pressed')).toBeNull()
    expect(await violations(document.body)).toEqual([])
  })

  it('menu/no-direct-feedback: the menu starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<Product />)
    const user = userEvent.setup()
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }))
    feedback.expectNone()
  })

  it('menu/tv, menu/tv-focus, menu/car, menu/watch, menu/xr: device classes that this package does not target (review)', () => {
    expect(clause('menu/tv')?.classes).toEqual(['tv'])
    expect(clause('menu/tv-focus')?.classes).toEqual(['tv'])
    expect(clause('menu/car')?.classes).toEqual(['car'])
    expect(clause('menu/watch')?.classes).toEqual(['watch'])
    expect(clause('menu/watch')?.level).toBe('SHOULD')
    expect(clause('menu/xr')?.classes).toEqual(['xr'])
  })
})
