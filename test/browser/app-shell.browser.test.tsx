// @vitest-environment node
// The browser test of the App shell in a real Chrome: the container at each width, the bars during a scroll, the content,
// and the direction. Each test name starts with the id of a clause of ir/contracts/app-shell.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { AppBar } from '@monorithm/react/components/app-bar'
import { AppShell, type AppShellProps, AppShellToggle } from '@monorithm/react/components/app-shell'
import { scrollPadding } from '@monorithm/react/components/app-shell/app-shell.variants'
import { Breadcrumb } from '@monorithm/react/components/breadcrumb'
import { IconButton } from '@monorithm/react/components/icon-button'
import { IconBox, IconSearch } from '@monorithm/react/icons'
import { box, openPage, style } from './harness'

let browser: Browser
let page: Page
const icon = <IconBox />
const search = <IconButton label="Search" icon={<IconSearch />} />
const html = (props: Partial<AppShellProps> = {}) =>
  renderToStaticMarkup(
    <AppShell
      label="Main"
      current="overview"
      groups={[
        { label: 'Sell', destinations: ['overview', 'orders', 'products', 'payouts'].map((v) => ({ value: v, label: v, icon, href: `#${v}`, tabBar: v !== 'payouts' })) },
        { label: 'Page', destinations: [{ value: 'me', label: 'me', icon, href: '#me' }] },
      ]}
      header={
        <AppBar start={<AppShellToggle />} end={search}>
          <Breadcrumb items={[{ label: 'Sales', href: '#sales' }, { label: 'Overview' }]} />
        </AppBar>
      }
      phoneHeader={<AppBar variant="primary" title="Overview" end={search} />}
      {...props}
    >
      {Array.from({ length: 40 }, (_, i) => (
        <p key={i} style={{ height: 40, margin: 0 }}>
          <a href={`#row-${i}`}>Row {i}</a>
        </p>
      ))}
    </AppShell>,
  )

/** Puts a shell in the page at a width. The tests have no script, thus they set the scroll padding of the document. */
async function show(width: number, props?: Partial<AppShellProps>, dir = 'ltr') {
  await page.setViewportSize({ width, height: 700 })
  await page.evaluate(([body, d, top, bottom]) => {
    document.body.innerHTML = body!
    document.body.style.margin = '0'
    document.documentElement.dir = d!
    document.documentElement.style.setProperty('scroll-padding-top', top!)
    document.documentElement.style.setProperty('scroll-padding-bottom', bottom!)
    scrollTo(0, 0)
  }, [html(props), dir, scrollPadding.top, scrollPadding.bottom])
}
const visible = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('nav[data-mono]:not([data-mono="breadcrumb"])')].filter((el) => el.checkVisibility()).map((el) => el.dataset.mono))
const part = (name: string) => `[data-part="${name}"]`
const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

beforeAll(async () => {
  ;({ browser, page } = await openPage(''))
}, 60_000)
beforeEach(() => page.mouse.move(0, 0))
afterAll(async () => {
  await browser?.close()
})

describe('App shell in Chrome', () => {
  it('app-shell/layouts: the sidebar from 1024 px, the rail from 768 px, and the tab bar below it', async () => {
    const expected = { 1280: 'sidebar', 1024: 'sidebar', 1023: 'navigation-rail', 768: 'navigation-rail', 767: 'tab-bar', 320: 'tab-bar' }
    for (const [width, id] of Object.entries(expected)) {
      await show(Number(width))
      expect([width, await visible()]).toEqual([width, [id]])
    }
  })

  it('app-shell/role: each width has one banner and one main region', async () => {
    for (const width of [1280, 900, 360]) {
      await show(width)
      expect(await page.getByRole('banner').count()).toBe(1)
      expect(await page.getByRole('main').count()).toBe(1)
      expect(await page.getByRole('navigation', { name: 'Main' }).count()).toBe(1)
    }
  })

  it('app-shell/collapse: from 1024 px, the rail replaces the sidebar; below it, no toggle and no line shows', async () => {
    await show(1280, { collapsed: true })
    expect(await visible()).toEqual(['navigation-rail'])
    expect(await page.getByRole('button', { name: 'Sidebar' }).getAttribute('aria-expanded')).toBe('false')
    await show(1023)
    expect(await page.getByRole('button', { name: 'Sidebar' }).count()).toBe(0)
    expect(await page.locator(`${part('start')} ${part('separator')}`).isVisible()).toBe(false)
  })

  it('app-shell/detail: below 768 px, no tab bar; in a wider window, the rail stays', async () => {
    await show(360, { detail: true })
    expect(await visible()).toEqual([])
    await show(900, { detail: true })
    expect(await visible()).toEqual(['navigation-rail'])
  })

  it('app-shell/keep: a change of the width keeps the scroll position and the current destination', async () => {
    await show(1280)
    await page.evaluate(() => scrollTo(0, 300))
    for (const width of [900, 700]) {
      await page.setViewportSize({ width, height: 700 })
      expect(await page.evaluate(() => scrollY)).toBe(300)
      expect(await page.locator('[aria-current="page"][href="#overview"]:visible').count()).toBe(1)
    }
  })

  it('app-shell/sticky: during a scroll, the bars stay at the edges of the window', async () => {
    await show(1280)
    await page.evaluate(() => scrollTo(0, 400))
    expect((await box(page, part('header'))).y).toBe(0)
    const side = await box(page, part('sidebar'))
    expect([side.y, side.height]).toEqual([56, 644])
    await show(360)
    await page.evaluate(() => scrollTo(0, 400))
    expect((await box(page, part('phone-header'))).y).toBe(0)
    const tabs = await box(page, part('tab-bar'))
    expect(tabs.y + tabs.height).toBe(700)
  })

  it('app-shell/focus-hidden: the bars do not cover the element that gets the focus', async () => {
    await show(360)
    const bottom = (await box(page, part('tab-bar'))).y
    await page.locator('a[href="#row-2"]').focus()
    for (let i = 0; i < 25; i++) await page.keyboard.press('Tab')
    let row = await page.evaluate(() => document.activeElement!.getBoundingClientRect().toJSON())
    expect(row.bottom).toBeLessThanOrEqual(bottom)
    for (let i = 0; i < 20; i++) await page.keyboard.press('Shift+Tab')
    row = await page.evaluate(() => document.activeElement!.getBoundingClientRect().toJSON())
    expect(row.top).toBeGreaterThanOrEqual(52)
  })

  it('app-shell/skip: the link shows only when it has the focus, above the app bar', async () => {
    await show(1280)
    expect((await box(page, part('skip'))).width).toBe(1)
    await page.locator(part('skip')).focus()
    const link = await box(page, part('skip'))
    expect([link.x, link.y]).toEqual([8, 8])
    expect(link.width).toBeGreaterThan(80)
    expect(await page.evaluate(() => document.elementFromPoint(20, 20)?.getAttribute('data-part'))).toBe('skip')
  })

  it('app-shell/content: 1200 px or less at the center, with the page margin; the full width has no margin', async () => {
    await show(1800)
    const row = await box(page, `${part('content')} p`)
    expect([row.x, row.width]).toEqual([240 + (1560 - 1200) / 2 + 40, 1120])
    await show(360)
    expect((await box(page, `${part('content')} p`)).x).toBe(16)
    await show(360, { width: 'full' })
    expect((await box(page, `${part('content')} p`)).x).toBe(0)
  })

  it('app-shell/narrow: at 320 px and at each breakpoint, the screen does not scroll sideways', async () => {
    for (const width of [320, 767, 768, 1024]) {
      await show(width)
      expect([width, await sideways()]).toEqual([width, 0])
    }
  })

  it('app-shell/direction: in right-to-left, the navigation is at the right', async () => {
    await show(1280, undefined, 'rtl')
    expect((await box(page, part('sidebar'))).x).toBe(1280 - 240)
    await show(900, undefined, 'rtl')
    expect((await box(page, part('rail'))).x).toBe(900 - 72)
    expect(await sideways()).toBe(0)
  })

  it('app-shell/safe-area: the four edges of the device add to the space of the shell', async () => {
    await show(360, { detail: true })
    const classes = await page.evaluate(() => [document.querySelector('[data-mono="app-shell"]')!.className, document.querySelector('main')!.className].join(' '))
    for (const edge of ['left', 'right', 'top', 'bottom']) expect(classes).toContain(`env(safe-area-inset-${edge})`)
  })
})
