// @vitest-environment node
// The dashboard of a phone shop in a real Chrome: the layout, the two themes, a narrow window, and the right-to-left layout.
// It also does each task: read an order and send it, change the shop and the period, read the notifications, and go to a page.
import type { Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { misfits } from './fits'
import { box } from './harness'
import { axeViolations, horizontalOverflow, openScreen, overlaps, pageChange, settled, type ScreenClient } from './screen'
import { dividedWords, withLargeText } from './text'

let screen: ScreenClient
beforeAll(async () => {
  screen = await openScreen('phone-dashboard')
}, 60_000)
afterAll(async () => {
  await screen?.browser.close()
})

const switcher = (page: Page) => page.getByRole('button', { name: /^Switch shop/ })
const row = (page: Page, name: string) => page.getByRole('link', { name: new RegExp(`^${name}`) })
const heading = async (page: Page) => {
  await pageChange(page)
  return page.locator('h1').textContent()
}
const hasFocus = (part: Locator) => part.evaluate((el) => el === document.activeElement)
/** The texts of the four cards: the label, the value, then the change. */
const figures = (page: Page) => page.locator('[data-part="stat"]').evaluateAll((all) => all.map((el) => [...el.children].map((part) => part.textContent).join(' | ')))
/** Presses Tab until the control has the focus. */
async function tabTo(page: Page, control: Locator) {
  for (let i = 0; i < 30 && !(await hasFocus(control)); i++) await page.keyboard.press('Tab')
  expect(await hasFocus(control)).toBe(true)
}

describe('Screen phone dashboard in Chrome', () => {
  it('phone dashboard: the margins are 16 px, the cards are in two columns, and the rows go to the two edges', async () => {
    const { page, errors } = await screen.open()
    const bar = await box(page, 'header')
    expect([bar.y, bar.height, (await box(page, 'header button')).x]).toEqual([0, 52, 16])
    expect(await heading(page)).toBe('Overview')
    const [title, period] = [await box(page, 'h1'), await box(page, '[data-mono="segmented-control"]')]
    expect([title.x, title.y, title.height]).toEqual([16, 56, 34])
    expect([period.x, period.width, period.y - (title.y + title.height)]).toEqual([16, 358, 16])
    const cards = await Promise.all([0, 1, 2].map((i) => box(page, `[data-mono="card"] >> nth=${i}`)))
    expect(cards.map((c) => [c.x, c.width])).toEqual([[16, 173], [201, 173], [16, 173]])
    expect([cards[0]!.y - (period.y + period.height), cards[2]!.y - (cards[0]!.y + cards[0]!.height)]).toEqual([16, 12])
    const rows = await Promise.all([0, 1, 2].map((i) => box(page, `main li a >> nth=${i}`)))
    expect(rows.map((r) => [r.x, r.width, r.height])).toEqual([[0, 390, 72], [0, 390, 72], [0, 390, 72]])
    expect(rows[1]!.y - rows[0]!.y).toBe(72)
    const tabs = await box(page, '[data-mono="tab-bar"]')
    expect([tabs.y + tabs.height, tabs.width]).toEqual([844, 390])
    expect(errors).toEqual([])
  })

  it('phone dashboard: axe finds nothing in the two themes, also with the shops, the notifications, and an order open', async () => {
    await Promise.all(
      (['dark', 'light'] as const).map(async (theme) => {
        const { page, errors } = await screen.open({ theme })
        expect(await axeViolations(page)).toEqual([])
        await switcher(page).click()
        await page.getByRole('dialog', { name: 'Switch shop' }).waitFor()
        expect(await axeViolations(page)).toEqual([])
        await page.keyboard.press('Escape')
        await page.getByRole('dialog').waitFor({ state: 'detached' })
        await page.getByRole('button', { name: 'Notifications, 3 unread' }).click()
        await page.getByRole('dialog', { name: 'Notifications' }).waitFor()
        expect(await axeViolations(page)).toEqual([])
        await page.keyboard.press('Escape')
        await page.getByRole('dialog').waitFor({ state: 'detached' })
        await row(page, 'Robin Lee').click()
        expect(await heading(page)).toBe('Order #1041')
        expect(await axeViolations(page)).toEqual([])
        expect(errors).toEqual([])
      }),
    )
  }, 40_000)

  it('phone dashboard: no page scrolls horizontally at 320 px', async () => {
    const { page } = await screen.open({ width: 320, height: 568 })
    expect([await horizontalOverflow(page), await overlaps(page)]).toEqual([0, []])
    await page.getByRole('link', { name: 'View all' }).click()
    expect([await heading(page), await horizontalOverflow(page), await overlaps(page)]).toEqual(['Orders', 0, []])
    await row(page, 'Jo Martin').click()
    expect([await heading(page), await horizontalOverflow(page), await overlaps(page)]).toEqual(['Order #1039', 0, []])
  })

  it('phone dashboard: with a text of 200 %, the four figures are in one column, and no text is cut', async () => {
    const { page } = await screen.open()
    await withLargeText(page, async () => {
      const cards = await page.locator('[data-mono="card"]').evaluateAll((all) => all.map((el) => el.getBoundingClientRect().x))
      expect(cards).toEqual([16, 16, 16, 16])
      expect([await horizontalOverflow(page), await misfits(page), await dividedWords(page, 'main [data-part]')]).toEqual([0, [], []])
      await row(page, 'Robin Lee').click()
      expect([await heading(page), await horizontalOverflow(page), await misfits(page)]).toEqual(['Order #1041', 0, []])
    })
  })

  it('phone dashboard: in a right-to-left layout, no parts overlap, and a sign stays before its number', async () => {
    const { page } = await screen.open({ dir: 'rtl' })
    expect([await horizontalOverflow(page), await overlaps(page)]).toEqual([0, []])
    const shop = await box(page, 'header button >> nth=0')
    expect(shop.x + shop.width).toBe(390 - 16)
    // The sign is at the left of the digits, as in a left-to-right text.
    const places = await page.getByText('+12%').evaluate((el) => {
      const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()!
      return [0, 1].map((at) => {
        const range = document.createRange()
        range.setStart(text, at)
        range.setEnd(text, at + 1)
        return range.getBoundingClientRect().x
      })
    })
    expect(places[0]).toBeLessThan(places[1]!)
    await row(page, 'Sam Rivera').click()
    await pageChange(page)
    const back = await box(page, 'header button')
    expect(back.x + back.width).toBe(390 - 4)
    expect([await horizontalOverflow(page), await overlaps(page)]).toEqual([0, []])
  })

  it('phone dashboard: with the keyboard only, the user opens an order, sends it, and goes back to its row', async () => {
    const { page, errors } = await screen.open()
    const order = row(page, 'Alex Kim')
    const back = page.getByRole('button', { name: 'Back to Overview' })
    const send = page.getByRole('button', { name: 'Mark as sent' })
    await tabTo(page, order)
    await page.keyboard.press('Enter')
    expect([await heading(page), await hasFocus(back)]).toEqual(['Order #1043', true])
    // A detail screen has no tab bar.
    expect(await page.locator('[data-mono="tab-bar"]').count()).toBe(0)
    await tabTo(page, send)
    await page.keyboard.press('Enter')
    expect(await page.locator('main [data-mono="badge"]').textContent()).toBe('Sent')
    // The button stays in the focus order, and it tells the cause.
    expect([await hasFocus(send), await send.getAttribute('aria-disabled')]).toEqual([true, 'true'])
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Enter')
    expect([await heading(page), await hasFocus(order)]).toEqual(['Overview', true])
    expect(await order.textContent()).toContain('Sent')
    expect(errors).toEqual([])
  })

  it('phone dashboard: the switcher and the period change the four figures', async () => {
    const { page } = await screen.open()
    expect((await figures(page))[0]).toBe('Sales | \u20ac18,420 | +12% in 30 days')
    await page.getByRole('radio', { name: '7d' }).click()
    expect((await figures(page))[0]).toBe('Sales | \u20ac4,310 | +4% in 7 days')
    await switcher(page).click()
    await page.getByRole('dialog').getByRole('button', { name: /^Second shop/ }).click()
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    expect(await figures(page)).toEqual([
      'Sales | \u20ac1,180 | \u22126% in 7 days',
      'Orders | 9 | \u22121 in 7 days',
      'Average order | \u20ac131 | +2% in 7 days',
      'Next payout | \u20ac910 | On 30 Oct',
    ])
    // The sheet closes, and the switcher has the new name and the focus.
    expect(await hasFocus(page.getByRole('button', { name: 'Switch shop, current shop Second shop' }))).toBe(true)
  })

  it('phone dashboard: the tab bar changes the page, and the notifications lose their count when the user reads them', async () => {
    const { page, errors } = await screen.open()
    const tabs = page.locator('[data-mono="tab-bar"]')
    await tabs.getByRole('link', { name: /^Orders/ }).click()
    expect([await heading(page), await tabs.locator('[aria-current="page"]').textContent()]).toEqual(['Orders', expect.stringContaining('Orders')])
    expect(await page.locator('main li').count()).toBe(5)
    await tabs.getByRole('link', { name: 'Create' }).click()
    // The control goes away with its page. The next page gets the focus, and it opens at its top.
    const opened = async () => [await heading(page), await page.evaluate(() => scrollY), await hasFocus(page.locator('main'))]
    await page.getByRole('button', { name: 'Go to My page' }).press('Enter')
    expect(await opened()).toEqual(['Overview', 0, true])
    // In a low window, the list of the orders is higher than the window, thus it can keep an old scroll position.
    await page.setViewportSize({ width: 390, height: 400 })
    await page.evaluate(() => scrollTo(0, 200))
    await page.getByRole('link', { name: 'View all' }).press('Enter')
    expect(await opened()).toEqual(['Orders', 0, true])
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeGreaterThan(50)
    await page.setViewportSize({ width: 390, height: 844 })
    await tabs.getByRole('link', { name: 'My page' }).click()
    await page.getByRole('button', { name: 'Notifications, 3 unread' }).click()
    await page.getByRole('button', { name: 'Mark all as read' }).click()
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Notifications', exact: true }).waitFor()
    await settled(page)
    expect(errors).toEqual([])
  })
})
