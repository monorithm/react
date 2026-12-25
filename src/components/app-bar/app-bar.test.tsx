// The tests of the App bar. Each name starts with the id of a clause of ir/contracts/app-bar.json.
import fs from 'node:fs'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { cloneElement, createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { expectTrigger, triggerProps } from '@monorithm/react/test/trigger'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet'
import { Breadcrumb } from '@monorithm/react/components/breadcrumb'
import { IconButton } from '@monorithm/react/components/icon-button'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { IconSearch, IconSidebar } from '@monorithm/react/icons'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { AppBar, AppBarSwitcher } from '.'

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

  it('app-bar/switcher: one button tells the action and the current account, and it opens the accounts', async () => {
    const { container, rerender } = render(<AppBar variant="account" switcher={<AppBarSwitcher name="Sample shop" />} end={search} />)
    const button = screen.getByRole('button', { name: 'Switch account, current account Sample shop' })
    // Safari goes past a native button that has no tabindex.
    expect([button.getAttribute('type'), button.getAttribute('tabindex')]).toEqual(['button', '0'])
    // The name comes from the content. Thus a voice command can use the text that shows.
    expect([button.hasAttribute('aria-label'), screen.getByText('Sample shop', { exact: true }).getAttribute('aria-hidden')]).toEqual([false, 'true'])
    // The title is in the content of the screen.
    expect([screen.queryByRole('heading'), screen.queryByRole('img')]).toEqual([null, null])
    expect(await violations(container)).toEqual([])
    rerender(
      <AppBar
        variant="account"
        switcher={
          <BottomSheet title="Shops" trigger={<AppBarSwitcher name="Sample shop" switchLabel={(name) => `Switch shop, current shop ${name}`} />}>
            The shops
          </BottomSheet>
        }
      />,
    )
    const trigger = screen.getByRole('button', { name: 'Switch shop, current shop Sample shop' })
    await userEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('dialog', { name: 'Shops' })).toBeTruthy()
  })

  it('app-bar/switcher: each attribute and each handler of an overlay arrives at the button', () => {
    const props = triggerProps()
    render(<AppBarSwitcher name="Sample shop" {...props} />)
    expectTrigger(screen.getByRole('button'), props)
  })

  it('app-bar/no-direct-feedback: a press on Back or on the switcher starts no haptic and no sound', async () => {
    const feedback = watchFeedback()
    render(
      <>
        <AppBar variant="detail" title="Order 1047" backLabel="Back to Orders" onBack={() => {}} />
        <AppBarSwitcher name="Sample shop" />
      </>,
    )
    for (const button of screen.getAllByRole('button')) await userEvent.click(button)
    feedback.expectNone()
  })

  it('the id, the class, the description, and the other attributes are on the root of each variant', () => {
    const root = { id: 'one', className: 'order-1', 'aria-describedby': 'note', 'data-testid': 'root' }
    for (const bar of [
      <AppBar {...root} key="header" brand="Sample" />,
      <AppBar {...root} key="primary" variant="primary" title="Orders" />,
      <AppBar {...root} key="account" variant="account" switcher={<AppBarSwitcher name="Sample shop" />} />,
      <AppBar {...root} key="detail" variant="detail" title="Order 1047" headingLevel={2} backLabel="Back" onBack={() => {}} />,
    ]) {
      const ref = createRef<HTMLElement>()
      const { unmount } = render(cloneElement(bar, { ref }))
      const element = screen.getByTestId('root')
      expect([element === ref.current, element.tagName, element.id, element.classList.contains('order-1'), element.getAttribute('aria-describedby'), element.dataset.variant]).toEqual([true, 'HEADER', 'one', true, 'note', bar.key])
      // Only these attributes: a prop of a variant does not go to the document.
      expect(element.getAttributeNames().sort()).toEqual(['aria-describedby', 'class', 'data-mono', 'data-testid', 'data-variant', 'id'])
      unmount()
    }
  })

  it('app-bar/safe-area: the top safe area of the device adds to the height', () => {
    render(<AppBar variant="primary" title="Orders" />)
    expect(screen.getByRole('banner').className).toContain('pt-[env(safe-area-inset-top)]')
  })
})
