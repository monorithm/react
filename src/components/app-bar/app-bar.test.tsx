// The tests of the App bar. Each name starts with the id of a clause of ir/contracts/app-bar.json.
import fs from 'node:fs'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { Breadcrumb } from '@monorithm/react/components/breadcrumb'
import { IconButton } from '@monorithm/react/components/icon-button'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { IconSearch, IconSidebar } from '@monorithm/react/icons'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { AppBar } from '.'

const contract = loadContract('app-bar')
const sources = ['src/components/app-bar/app-bar.test.tsx', 'test/browser/app-bar.browser.test.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n')
const search = <IconButton label="Search" icon={<IconSearch />} />

describe('App bar', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('app-bar/role: the bar is the banner, and the title is the main heading; axe finds no violation', async () => {
    const { container, rerender } = render(<AppBar variant="primary" title="Orders" end={search} />)
    expect(screen.getByRole('banner').contains(screen.getByRole('heading', { level: 1, name: 'Orders' }))).toBe(true)
    expect(await violations(container)).toEqual([])
    rerender(<AppBar variant="detail" title="Order 1047" headingLevel={2} backLabel="Back to Orders" onBack={() => {}} />)
    expect(screen.getByRole('heading', { level: 2, name: 'Order 1047' })).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('app-bar/end: the control of the sidebar, the breadcrumb, then search', () => {
    const { container } = render(
      <AppBar start={<IconButton label="Toggle sidebar" icon={<IconSidebar />} />} brand="Studio" end={search}>
        <Breadcrumb items={[{ label: 'Sales', href: '#sales' }, { label: 'Overview' }]} />
      </AppBar>,
    )
    expect([...container.querySelectorAll('[data-part="row"] > *')].map((el) => (el as HTMLElement).dataset.part)).toEqual(['start', 'brand', 'content', 'end'])
    expect(screen.queryByRole('heading')).toBeNull()
  })

  it('app-bar/back: the name tells where Back goes, and a press calls onBack', async () => {
    const onBack = vi.fn()
    render(<AppBar variant="detail" title="Order 1047" backLabel="Back to Orders" onBack={onBack} />)
    await userEvent.click(screen.getByRole('button', { name: 'Back to Orders' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('app-bar/moment: only a button in the bar emits a moment', async () => {
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <AppBar variant="detail" title="Order 1047" backLabel="Back to Orders" onBack={() => {}} />
      </MomentProvider>,
    )
    await userEvent.click(screen.getByRole('heading'))
    expect(events).toEqual([])
    await userEvent.click(screen.getByRole('button'))
    expect(events).toEqual([{ moment: 'press', variant: undefined, source: 'icon-button' }])
  })

  it('app-bar/no-direct-feedback: a press on Back starts no vibration', async () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
    render(<AppBar variant="detail" title="Order 1047" backLabel="Back to Orders" onBack={() => {}} />)
    await userEvent.click(screen.getByRole('button'))
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('app-bar/safe-area: the top safe area of the device adds to the height', () => {
    render(<AppBar variant="primary" title="Orders" />)
    expect(screen.getByRole('banner').className).toContain('pt-[env(safe-area-inset-top)]')
  })
})
