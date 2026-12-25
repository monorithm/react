// The tests of the Breadcrumb. Each name starts with the id of a clause of ir/contracts/breadcrumb.json.
import fs from 'node:fs'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { IconStore } from '@monorithm/react/icons'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { Breadcrumb } from '.'

const contract = loadContract('breadcrumb')
const sources = ['src/components/breadcrumb/breadcrumb.test.tsx', 'test/browser/breadcrumb.browser.test.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n')
const items = [{ label: 'Sales', href: '#sales', icon: <IconStore /> }, { label: 'Orders', href: '#orders' }, { label: 'Order 1047' }]

describe('Breadcrumb', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('breadcrumb/role: a landmark with its name and a list of the levels, and axe finds no violation', async () => {
    const { container, rerender } = render(<Breadcrumb items={items} />)
    const nav = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(nav).getAllByRole('listitem')).toHaveLength(3)
    expect(await violations(container)).toEqual([])
    rerender(<Breadcrumb items={items} label="Fil d'Ariane" />)
    expect(screen.getByRole('navigation', { name: "Fil d'Ariane" })).toBeTruthy()
  })

  it('breadcrumb/current: the last item is the current page and not a link, also with an href', () => {
    render(<Breadcrumb items={[{ label: 'Sales', href: '#sales' }, { label: 'Overview', href: '#overview' }]} />)
    expect(screen.getAllByRole('link').map((el) => el.textContent)).toEqual(['Sales'])
    expect(screen.getByText('Overview').closest('[aria-current]')?.getAttribute('aria-current')).toBe('page')
  })

  it('breadcrumb/separator: a slash between two levels, not for assistive technology', () => {
    const { container } = render(<Breadcrumb items={items} />)
    const separators = [...container.querySelectorAll('[data-part="separator"]')]
    expect(separators.map((el) => [el.textContent, el.getAttribute('aria-hidden')])).toEqual([
      ['/', 'true'],
      ['/', 'true'],
    ])
  })

  it('breadcrumb/icon: assistive technology does not read the icon', () => {
    const { container } = render(<Breadcrumb items={items} />)
    expect(container.querySelector('[data-part="icon"]')?.getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByRole('link', { name: 'Sales' })).toBeTruthy()
  })

  it('breadcrumb/moment: a link emits press, and the current page emits none', async () => {
    const events: MomentEvent[] = []
    const onClick = vi.fn()
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Breadcrumb items={[{ label: 'Sales', render: <a href="#route" />, onClick }, { label: 'Overview' }]} />
      </MomentProvider>,
    )
    await userEvent.click(screen.getByText('Overview'))
    expect(events).toEqual([])
    const link = screen.getByRole('link', { name: 'Sales' })
    expect(link.getAttribute('href')).toBe('#route')
    await userEvent.click(link)
    expect(events).toEqual([{ moment: 'press', variant: undefined, source: 'breadcrumb' }])
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('breadcrumb/focus: a level with an action and no URL is a button, and the keyboard presses it', async () => {
    const onClick = vi.fn()
    const { container } = render(<Breadcrumb items={[{ label: 'Sales', onClick }, { label: 'Overview' }]} />)
    await userEvent.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Sales' }))
    await userEvent.keyboard('{Enter}')
    expect(onClick).toHaveBeenCalledTimes(1)
    expect((document.activeElement as HTMLButtonElement).type).toBe('button')
    // Safari goes past a native button that does not have this value.
    expect(document.activeElement?.getAttribute('tabindex')).toBe('0')
    expect(await violations(container)).toEqual([])
  })

  it('breadcrumb/no-direct-feedback: a press starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(<Breadcrumb items={items} />)
    await userEvent.click(screen.getByRole('link', { name: 'Orders' }))
    feedback.expectNone()
  })

  it('the id, the class, the description, and the other attributes are on the root', () => {
    const ref = createRef<HTMLElement>()
    render(<Breadcrumb items={items} ref={ref} id="one" className="order-1" aria-describedby="note" data-testid="root" />)
    const root = screen.getByTestId('root')
    expect([root === ref.current, root.id, root.classList.contains('order-1'), root.getAttribute('aria-describedby'), root.dataset.mono]).toEqual([true, 'one', true, 'note', 'breadcrumb'])
  })

  it('breadcrumb/focus: the level with the focus becomes the page, and the page then has the focus', () => {
    const { rerender } = render(<Breadcrumb items={items} />)
    screen.getByRole('link', { name: 'Orders' }).focus()
    rerender(<Breadcrumb items={items.slice(0, 2)} />)
    expect(document.activeElement?.getAttribute('aria-current')).toBe('page')
    expect(document.activeElement?.textContent).toBe('Orders')
    // The page is not a stop of the Tab key.
    expect((document.activeElement as HTMLElement).tabIndex).toBe(-1)
  })
})
