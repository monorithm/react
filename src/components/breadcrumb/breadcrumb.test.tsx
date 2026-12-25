// The tests of the Breadcrumb. Each name starts with the id of a clause of ir/contracts/breadcrumb.json.
import fs from 'node:fs'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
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

  it('breadcrumb/no-direct-feedback: a press starts no vibration', async () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
    render(<Breadcrumb items={items} />)
    await userEvent.click(screen.getByRole('link', { name: 'Orders' }))
    expect(vibrate).not.toHaveBeenCalled()
  })
})
