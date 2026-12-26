// @vitest-environment node
// The browser test of the Navigation rail in a real Chrome, with the component live. It examines the sizes, the marks, the count,
// the press, the focus ring, the scroll, the direction, the themes, and the forced colors. Each test name starts with the id
// of a clause of ir/contracts/navigation-rail.json.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { misfits } from './fits'
import { box, style } from './harness'
import { expectOwnScroll, forceColors, styles } from './navigation'
import { withLargeText } from './text'

const sample = `
import { NavigationRail } from '@monorithm/react/components/navigation-rail'
import { IconBox } from '@monorithm/react/icons'

const icon = <IconBox />
const at = (count = 12, current = 'home') => (
  <>
    <NavigationRail
      label="Main"
      current={current}
      primary="create"
      destinations={[
        { value: 'home', label: 'Home', icon, href: '#a' },
        { value: 'create', label: 'Create', icon, href: '#b' },
        { value: 'orders', label: 'Orders', icon, href: '#c', count },
        { value: 'long', label: 'Notifications of the account', icon, href: '#d', dot: 'New items' },
        { value: 'off', label: 'Off', icon, disabled: true, disabledReason: 'Verify your account first' },
      ]}
    />
    <div className="content" style={{ flex: 1 }} />
  </>
)
const cells = { pointer: at(), touch: at(), rtl: at(), light: at(), dark: at(), reduced: at(), many: at(1200), 'many-rtl': at(1200), create: at(12, 'create'), news: at(12, 'long'), off: at(12, 'off'), orders: at(12, 'orders'), low: at() }
`
const attrs = (more: string, height = 480) => `${more} style="display:flex;height:${height}px;width:400px"`
let client: Client
let page: Page
beforeAll(async () => {
  client = await openClient(
    {
      pointer: attrs('data-density="pointer"'),
      touch: attrs('data-density="touch"'),
      rtl: attrs('data-density="touch" dir="rtl"'),
      light: attrs('data-theme="light"'),
      dark: attrs('data-theme="dark"'),
      reduced: attrs('data-motion="reduced"'),
      // Not at the end of the page: headless Chrome does not send a turn of the wheel to the lowest part of the window.
      low: attrs('', 150),
      many: attrs(''),
      'many-rtl': attrs('dir="rtl"'),
      // The current destination is the primary one, it has a dot or a count, or it is disabled.
      create: attrs(''),
      news: attrs(''),
      off: attrs(''),
      orders: attrs(''),
    },
    sample,
  )
  page = await client.open()
}, 60_000)
afterAll(async () => {
  await client?.browser.close()
})

const bar = (id: string) => `#${id} nav`
const item = (id: string, n: number) => `#${id} li:nth-child(${n}) a`
const inside = (id: string, n: number, name: string) => `${item(id, n)} [data-part="${name}"]`

describe('Navigation rail in Chrome', () => {
  // The first test: the first link of the page gets the focus.
  it('navigation-rail/keyboard: the focus ring shows on the destination, inside the edges of the rail, also when it is disabled', async () => {
    const [b, a] = [await box(page, bar('pointer')), await box(page, item('pointer', 1))]
    expect(a.x - b.x).toBeGreaterThanOrEqual(4)
    expect(b.x + b.width - 1 - (a.x + a.width)).toBeGreaterThanOrEqual(4)
    for (const n of [1, 2, 3, 4, 5]) {
      await page.keyboard.press('Tab')
      const link = item('pointer', n)
      expect([n, ...(await styles(page, [link, 'outline-width'], [link, 'outline-color'], [link, 'opacity']))]).toEqual([n, '2px', 'rgb(92, 163, 255)', '1'])
    }
    // navigation-rail/disabled: the content has the disabled opacity, not the ring.
    expect(await styles(page, [inside('pointer', 5, 'mark'), 'opacity'], [inside('pointer', 5, 'label'), 'opacity'])).toEqual(['0.4', '0.4'])
  })

  it('navigation-rail/bar: 72 px in each density, on the background fill, with a line of 1 px at the end side', async () => {
    for (const id of ['pointer', 'touch']) expect((await box(page, bar(id))).width).toBe(72)
    expect(await style(page, bar('light'), 'background-color')).toBe('rgb(250, 250, 250)')
    expect([await style(page, bar('dark'), 'border-right-width'), await style(page, bar('dark'), 'border-right-color')]).toEqual(['1px', 'rgb(37, 37, 37)'])
  })

  it('navigation-rail/label: the label is below the icon, in 11 px, and a long label wraps', async () => {
    const mark = await box(page, inside('touch', 1, 'mark'))
    const label = await box(page, inside('touch', 1, 'label'))
    expect(label.y).toBe(mark.y + mark.height + 4)
    expect(await style(page, inside('touch', 1, 'label'), 'font-size')).toBe('11px')
    expect((await box(page, inside('touch', 4, 'label'))).height).toBeGreaterThan(label.height)
    expect((await box(page, inside('touch', 4, 'label'))).width).toBeLessThanOrEqual(60)
    expect(await page.locator(bar('touch')).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  })

  it('navigation-rail/text-size: with a text of 200 %, the label and the count stop at 130 %, and the full label shows', async () => {
    await withLargeText(page, async () => {
      expect(await styles(page, [inside('touch', 1, 'label'), 'font-size'], [inside('touch', 1, 'label'), 'line-height'], [`${item('touch', 3)} [data-mono="badge"]`, 'font-size'])).toEqual(['14.3px', '19.5px', '14.3px'])
      expect((await box(page, bar('touch'))).width).toBe(72)
      expect(await misfits(page, bar('touch'))).toEqual([])
      expect(await page.locator('#touch').getByRole('link', { name: 'Notifications of the account, New items' }).count()).toBe(1)
    })
  })

  it('navigation-rail/current: the selected fill in a shape of 44 by 28 px, and the strong weight', async () => {
    const mark = await box(page, inside('dark', 1, 'mark'))
    expect([mark.width, mark.height, await style(page, inside('dark', 1, 'mark'), 'border-top-left-radius')]).toEqual([44, 28, '999px'])
    expect(await style(page, inside('dark', 1, 'mark'), 'background-color')).toBe('rgb(37, 37, 37)')
    expect(await style(page, inside('light', 1, 'mark'), 'background-color')).toBe('rgb(235, 235, 235)')
    expect(await style(page, item('light', 1), 'color')).toBe('rgb(10, 10, 10)')
    expect([await style(page, `${inside('dark', 1, 'label')} > :first-child`, 'font-weight'), await style(page, `${inside('dark', 3, 'label')} > :first-child`, 'font-weight')]).toEqual(['500', '400'])
    // A disabled destination can be the current page. Its content has the disabled opacity.
    const [off, own] = [inside('off', 5, 'mark'), item('off', 5)]
    expect(await styles(page, [off, 'background-color'], [off, 'opacity'], [own, 'color'])).toEqual(['rgb(37, 37, 37)', '0.4', 'rgb(245, 245, 245)'])
  })

  it('navigation-rail/primary: the primary fill in the same shape; each icon has 24 px and the color of its label', async () => {
    expect((await box(page, inside('pointer', 1, 'icon'))).width).toBe(24)
    expect(await style(page, inside('dark', 3, 'icon'), 'color')).toBe(await style(page, inside('dark', 3, 'label'), 'color'))
    expect(await style(page, inside('dark', 2, 'mark'), 'background-color')).toBe('rgb(245, 245, 245)')
    expect(await style(page, inside('dark', 2, 'icon'), 'color')).toBe('rgb(20, 20, 20)')
    expect((await box(page, inside('dark', 2, 'mark'))).width).toBe(44)
    // It keeps the primary fill when it is the current one. Its label then shows the state.
    const [mark, label] = [inside('create', 2, 'mark'), `${inside('create', 2, 'label')} > :first-child`]
    expect(await styles(page, [mark, 'background-color'], [label, 'color'], [label, 'font-weight'])).toEqual(['rgb(245, 245, 245)', 'rgb(245, 245, 245)', '500'])
  })

  it('navigation-rail/target: 60 px wide and 44 px high or more in each density', async () => {
    for (const id of ['pointer', 'touch']) {
      const a = await box(page, item(id, 1))
      expect(a.width).toBe(60)
      expect(a.height).toBeGreaterThanOrEqual(44)
    }
  })

  it('navigation-rail/count: at the top of the icon on the end side, with a ring of 2 px, and a long count is not cut', async () => {
    const mark = await box(page, inside('dark', 3, 'mark'))
    const count = await box(page, inside('dark', 3, 'count'))
    expect(count.x - (mark.x + mark.width / 2)).toBe(6)
    // The same place as in the tab bar: the top edge of the icon.
    expect(count.y).toBe((await box(page, inside('dark', 3, 'icon'))).y)
    expect((await box(page, inside('dark', 4, 'dot'))).y).toBe((await box(page, inside('dark', 4, 'icon'))).y)
    expect(await style(page, inside('dark', 3, 'count'), 'box-shadow')).toContain('rgb(24, 24, 24) 0px 0px 0px 2px')
    expect((await box(page, inside('dark', 4, 'dot'))).width).toBe(8)
    for (const id of ['many', 'many-rtl']) {
      const long = await page.locator(bar(id)).evaluate((el) => {
        const badge = el.querySelector('[data-part="count"]') as HTMLElement
        const [area, own] = [el.getBoundingClientRect(), badge.getBoundingClientRect()]
        // The space to the line of 1 px of the rail. The rail is at the start side.
        const space = getComputedStyle(el).direction === 'rtl' ? own.left - area.left - 1 : area.right - 1 - own.right
        return [badge.textContent, space, el.scrollWidth - el.clientWidth]
      })
      expect([id, ...long]).toEqual([id, '99+', 2, 0])
    }
  })

  it('navigation-rail/scroll: a list higher than the window scrolls with no scroll bar, and the page does not scroll', async () => {
    await expectOwnScroll(client, bar('low'), bar('pointer'))
    expect(await style(page, bar('low'), 'scrollbar-width')).toBe('none')
  })

  it('navigation-rail/forced-colors: system colors show the current destination, the dot, and the focus ring', async () => {
    const own = await client.open()
    const system = await forceColors(own)
    /** Each color changes in 150 ms. */
    const shows = (...pairs: Parameters<typeof styles>[1][]) => expect.poll(() => styles(own, ...pairs), { timeout: 10_000 })
    await shows([inside('dark', 1, 'mark'), 'background-color'], [inside('dark', 1, 'icon'), 'color'], [inside('dark', 4, 'dot'), 'background-color']).toEqual([system.Highlight, system.HighlightText, system.LinkText])
    // The primary destination is the current one, or the current one has a dot or a count.
    await shows([inside('create', 2, 'mark'), 'background-color'], [inside('create', 2, 'icon'), 'color']).toEqual([system.Highlight, system.HighlightText])
    const [dot, count] = [inside('news', 4, 'dot'), inside('orders', 3, 'count')]
    await shows([dot, 'background-color'], [count, 'background-color'], [count, 'color']).toEqual([system.HighlightText, system.HighlightText, system.Highlight])
    // Their ring has the color of the mark.
    for (const sign of [dot, count]) expect(await style(own, sign, 'box-shadow')).toContain(system.Highlight)
    expect(await style(own, inside('dark', 2, 'mark'), 'background-color')).not.toBe(system.Highlight)
    expect(await style(own, inside('dark', 3, 'mark'), 'background-color')).not.toBe(system.Highlight)
    await own.locator(item('dark', 2)).focus()
    await own.keyboard.press('Shift+Tab')
    expect(await style(own, item('dark', 1), 'outline-style')).toBe('solid')
    // The browser gives a system color to the ring. It is not the ring color of the theme.
    expect(await style(own, item('dark', 1), 'outline-color')).not.toBe('rgb(92, 163, 255)')
  })

  it('navigation-rail/hover: the mark has the hover fill in 150 ms, and the current and the primary destination keep their fill', async () => {
    await page.locator(item('dark', 3)).hover()
    await page.waitForTimeout(200)
    expect(await style(page, inside('dark', 3, 'mark'), 'background-color')).toBe('rgb(30, 30, 30)')
    expect(await styles(page, [item('dark', 3), 'color'], [inside('dark', 3, 'mark'), 'transition-duration'])).toEqual(['rgb(245, 245, 245)', '0.15s'])
    for (const [n, fill] of [[1, 'rgb(37, 37, 37)'], [2, 'rgb(245, 245, 245)']] as const) {
      await page.locator(item('dark', n)).hover()
      await page.waitForTimeout(200)
      expect([n, await style(page, inside('dark', n, 'mark'), 'background-color')]).toEqual([n, fill])
    }
  })

  it('navigation-rail/press: the scale goes to 0.97 in 100 ms, and reduced motion has no scale', async () => {
    const system = await client.open({ reducedMotion: 'reduce' })
    for (const [page, id, scale] of [[await client.open(), 'dark', '0.97'], [system, 'dark', '1'], [await client.open(), 'reduced', '1']] as const) {
      await page.locator(item(id, 3)).hover()
      await page.mouse.down()
      await page.waitForTimeout(200)
      // The color, then the scale.
      expect(await styles(page, [item(id, 3), 'scale'], [item(id, 3), 'transition-duration'])).toEqual([scale, '0.15s, 0.1s'])
      await page.mouse.move(0, 0)
      await page.mouse.up()
    }
  })

  it('navigation-rail/direction: in right-to-left, the rail is at the right and the count is at the top left', async () => {
    expect((await box(page, bar('rtl'))).x).toBeGreaterThan((await box(page, '#rtl .content')).x)
    const mark = await box(page, inside('rtl', 3, 'mark'))
    const count = await box(page, inside('rtl', 3, 'count'))
    expect(count.x + count.width).toBe(mark.x + mark.width / 2 - 6)
  })
})
