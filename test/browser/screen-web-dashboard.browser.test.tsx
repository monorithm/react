// @vitest-environment node
// The dashboard of a shop on the web in a real Chrome: the layout, the two themes, a narrow window, and the right-to-left layout.
// It also does each task: open an order or a page, do the next step, undo it, change the period, and sort the orders.
import type { Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { misfits } from './fits'
import { box } from './harness'
import { axeViolations, horizontalOverflow, openScreen, overlaps, pageChange, type ScreenClient, type ScreenOptions } from './screen'
import { withLargeText } from './text'

let screen: ScreenClient
beforeAll(async () => {
  screen = await openScreen('web-dashboard')
}, 60_000)
afterAll(async () => {
  await screen?.browser.close()
})

const open = (options: ScreenOptions = {}) => screen.open({ width: 1440, height: 900, density: 'pointer', ...options })
const phone = { width: 320, height: 640, density: 'touch' } as const
const heading = async (page: Page) => {
  await pageChange(page)
  return page.locator('h1').textContent()
}
const hasFocus = (part: Locator) => part.evaluate((el) => el === document.activeElement)
/** Presses Tab until the control has the focus. */
async function tabTo(page: Page, control: Locator) {
  for (let i = 0; i < 60 && !(await hasFocus(control)); i++) await page.keyboard.press('Tab')
  expect(await hasFocus(control)).toBe(true)
}
const row = (page: Page, name: string) => page.locator('tbody tr', { hasText: name })
/** The status of an order in the table. */
const status = (page: Page, name: string) => row(page, name).locator('[data-mono="badge"]').textContent()
/** The texts of the four cards: the label, the value, then the change. */
const figures = (page: Page) => page.locator('[data-part="stat"]').evaluateAll((all) => all.map((el) => [...el.children].map((part) => part.textContent).join(' | ')))
/**
 * The violations of axe on the screen, but not these two:
 * - The account button shows initials, and its name is "Account" (avatar/button-role). The initials are a sign and not a
 *   label: a user does not say them to press the button.
 * - The items of an open menu are in no landmark. The rule `region` of axe knows only a dialog as an overlay.
 */
const violations = async (page: Page) =>
  (await axeViolations(page)).filter((v) => {
    const [rule = '', nodes = ''] = v.split(/: (.*)/s)
    const known = { 'label-content-name-mismatch': /data-mono="avatar"/, region: /^<div data-side=/ }[rule]
    return !known || nodes.split(' | ').some((html) => !known.test(html))
  })
/** The parts that overlap. Two points of a chart do not count: only their targets overlap, not their marks. */
const covered = async (page: Page) => (await overlaps(page)).filter((pair) => !/^Sales, .* \/ Sales, /.test(pair))

describe('Screen web dashboard in Chrome', () => {
  it('web dashboard: the sidebar, the head of the page, four cards in a row, the chart and the card of the categories in a row, then the table', async () => {
    const { page, errors } = await open()
    expect((await box(page, '[data-mono="sidebar"]')).width).toBe(240)
    const title = await box(page, 'h1')
    expect([title.x, title.y]).toEqual([280, 84])
    const head = await box(page, '[data-part="page-head"]')
    expect([head.x, head.width, head.height]).toEqual([280, 1120, 78])
    const cards = await Promise.all([0, 1, 2, 3].map((i) => box(page, `[data-mono="card"] >> nth=${i}`)))
    expect(cards.map((c) => [c.x, c.y, c.width])).toEqual([280, 564, 848, 1132].map((x) => [x, head.y + head.height + 16, 268]))
    const [total, parts] = [await box(page, '[data-mono="chart"] >> nth=0'), await box(page, '[data-mono="card"] >> nth=4')]
    expect([total.x, parts.y, parts.x - (total.x + total.width), parts.x + parts.width]).toEqual([280, total.y, 16, 1400])
    expect(total.width / parts.width).toBeGreaterThan(1.6)
    expect(parts.height).toBe(total.height)
    const table = await box(page, '[data-mono="data-table"]')
    expect([table.x, table.width, table.y - (total.y + total.height)]).toEqual([280, 1120, 16])
    expect(errors).toEqual([])
  })

  it('web dashboard: axe finds nothing in the two themes, also with an order, the commands, and the account menu open', async () => {
    await Promise.all(
      (['dark', 'light'] as const).map(async (theme) => {
        const { page, errors } = await open({ theme })
        expect(await violations(page)).toEqual([])
        await page.getByRole('link', { name: '#1043' }).click()
        await page.getByRole('dialog', { name: 'Order #1043' }).waitFor()
        expect(await violations(page)).toEqual([])
        await page.keyboard.press('Escape')
        await page.getByRole('dialog').waitFor({ state: 'detached' })
        await page.getByRole('button', { name: 'Search' }).click()
        await page.getByRole('option', { name: /Export/ }).waitFor()
        expect(await violations(page)).toEqual([])
        await page.keyboard.press('Escape')
        await page.getByRole('dialog').waitFor({ state: 'detached' })
        await page.getByRole('button', { name: /^Account/ }).click()
        await page.getByRole('menuitem', { name: 'Settings' }).waitFor()
        expect(await violations(page)).toEqual([])
        expect(errors).toEqual([])
      }),
    )
  }, 60_000)

  it('web dashboard: no page scrolls horizontally at 320 px or with a text of 200 %, and the rows open the order in a sheet', async () => {
    const { page } = await open(phone)
    expect([await horizontalOverflow(page), await covered(page)]).toEqual([0, []])
    await withLargeText(page, async () => {
      for (const width of [1280, 768, 390]) {
        await page.setViewportSize({ width, height: 800 })
        // In a narrow header, a name of the breadcrumb ends with an ellipsis (breadcrumb/long).
        const cut = (await misfits(page)).filter((text) => width > 390 || !text.includes('breadcrumb/label'))
        expect([width, await horizontalOverflow(page), cut]).toEqual([width, 0, []])
      }
    })
    await page.setViewportSize({ width: 320, height: 640 })
    await page.getByRole('link', { name: '#1048' }).click()
    await page.getByRole('dialog', { name: 'Order #1048' }).getByRole('button', { name: 'Start processing' }).click()
    await page.getByRole('dialog', { name: 'Order #1048' }).getByText('In processing').waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('dialog', { name: 'Order #1048' }).waitFor({ state: 'detached' })
    await page.locator('[data-mono="tab-bar"]').getByRole('link', { name: /^Orders/ }).click()
    expect([await heading(page), await horizontalOverflow(page), await covered(page)]).toEqual(['Orders', 0, []])
  })

  it('web dashboard: in a right-to-left layout, no parts overlap, and the sidebar is at the right', async () => {
    const { page } = await open({ dir: 'rtl' })
    expect([await horizontalOverflow(page), await covered(page)]).toEqual([0, []])
    const [side, title] = [await box(page, '[data-mono="sidebar"]'), await box(page, 'h1')]
    expect([side.x + side.width, title.x + title.width]).toEqual([1440, 1160])
  })

  it('web dashboard: with the keyboard only, the user does the next step of an order, and a different page opens at its top', async () => {
    const { page, errors } = await open({ width: 1280, height: 720 })
    const link = page.getByRole('link', { name: '#1048' })
    await tabTo(page, link)
    await page.keyboard.press('Enter')
    const sheet = page.getByRole('dialog', { name: 'Order #1048' })
    await sheet.waitFor()
    await tabTo(page, sheet.getByRole('button', { name: 'Start processing' }))
    await page.keyboard.press('Enter')
    // The button has the next action now, and it keeps the focus.
    expect(await hasFocus(sheet.getByRole('button', { name: 'Mark as sent' }))).toBe(true)
    await page.keyboard.press('Escape')
    await sheet.waitFor({ state: 'detached' })
    expect([await status(page, '#1048'), await hasFocus(link)]).toEqual(['In processing', true])
    // After the last step, the button stays and keeps the focus. Its description tells the cause.
    await tabTo(page, page.getByRole('link', { name: '#1043' }))
    await page.keyboard.press('Enter')
    const last = page.getByRole('dialog', { name: 'Order #1043' }).getByRole('button', { name: 'Mark as collected' })
    await tabTo(page, last)
    await page.keyboard.press('Enter')
    expect([await last.getAttribute('aria-disabled'), await hasFocus(last)]).toEqual(['true', true])
    await page.keyboard.press('Escape')
    // A link of the content goes away with its page. The content of the next page then has the focus.
    const opened = async () => [await heading(page), await page.evaluate(() => scrollY), await hasFocus(page.locator('main'))]
    const viewAll = page.getByRole('link', { name: 'View all' })
    while (!(await hasFocus(viewAll))) await page.keyboard.press('Shift+Tab')
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(200)
    await page.keyboard.press('Enter')
    expect(await opened()).toEqual(['Orders', 0, true])
    await page.keyboard.press('Tab')
    expect(await hasFocus(page.getByRole('button', { name: 'Export' }))).toBe(true)
    // A destination of the sidebar keeps the focus. The page of the next control goes away.
    await page.locator('[data-mono="sidebar"]').getByRole('link', { name: 'Products' }).press('Enter')
    expect(await hasFocus(page.locator('[data-mono="sidebar"]').getByRole('link', { name: 'Products' }))).toBe(true)
    await tabTo(page, page.getByRole('button', { name: 'Go to Overview' }))
    await page.keyboard.press('Enter')
    expect(await opened()).toEqual(['Overview', 0, true])
    expect(errors).toEqual([])
  })

  it('web dashboard: a step in the table changes the status, and Undo puts it back', async () => {
    const { page, errors } = await open()
    const action = row(page, '#1043').getByRole('button')
    await action.click()
    expect([await status(page, '#1043'), await action.textContent(), await hasFocus(action)]).toEqual(['Collected', 'View order', true])
    await page.getByRole('button', { name: 'Undo' }).click()
    expect([await status(page, '#1043'), await action.textContent()]).toEqual(['Ready for pickup', 'Mark as collected'])
    expect(errors).toEqual([])
  })

  it('web dashboard: the period changes the figures, the chart, and the parts', async () => {
    const { page, errors } = await open()
    expect((await figures(page))[0]).toBe('Total sales | \u20ac18,420 | +12% compared to the 30 days before')
    await page.getByRole('radio', { name: '7d' }).click()
    expect(await figures(page)).toEqual([
      'Total sales | \u20ac4,310 | +4% compared to the 7 days before',
      'Orders | 20 | +2 compared to the 7 days before',
      'Average order | \u20ac216 | +1% compared to the 7 days before',
      'Next payout | \u20ac3,240 | 30 Oct after the hold period',
    ])
    const summary = page.locator('[data-mono="chart"] [data-part="summary"]')
    expect(await summary.allTextContents()).toEqual([
      '\u20ac4,310 until 23 October. The projection for 25 October is \u20ac5,650. The goal is \u20ac6,000.',
    ])
    expect(await page.getByRole('group', { name: 'Sales by category' }).getByRole('listitem').allTextContents()).toEqual([
      'Clothes \u20ac1,810 42%', 'Beauty \u20ac1,120 26%', 'Home \u20ac730 17%', 'Other (5) \u20ac650 15%',
    ])
    await page.getByRole('button', { name: 'Table' }).click()
    expect(await page.locator('[data-mono="chart"] tbody tr').first().textContent()).toContain('\u20ac520')
    expect(errors).toEqual([])
  })

  it('web dashboard: the commands open a page, and there the user finds, filters, and sorts the orders', async () => {
    const { page, errors } = await open()
    await page.keyboard.press('Control+K')
    await page.getByRole('option', { name: 'Overview' }).waitFor()
    await page.keyboard.type('orders')
    await page.keyboard.press('Enter')
    await page.getByRole('heading', { level: 1, name: 'Orders' }).waitFor()
    const numbers = () => page.locator('tbody tr a').allTextContents()
    expect(await numbers()).toHaveLength(12)
    await page.getByRole('button', { name: /^Delivery problem/ }).click()
    expect(await numbers()).toEqual(['#1041', '#1022'])
    await page.getByRole('button', { name: 'Total' }).click()
    await page.getByRole('button', { name: 'Total' }).click()
    expect((await numbers()).toSorted()).toEqual(['#1022', '#1041'])
    await page.getByRole('searchbox').fill('Robin')
    expect(await numbers()).toEqual(['#1041'])
    expect(errors).toEqual([])
  })
})
