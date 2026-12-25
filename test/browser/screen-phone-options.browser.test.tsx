// @vitest-environment node
// The options screen in a real Chrome: the sheet with the size, the quantity, and the delivery on top of the page of a
// product, the two themes, a narrow window, a wide window, the right-to-left layout, and the full task with the keyboard only.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { box } from './harness'
import { axeViolations, focusIn, horizontalOverflow, openScreen, overlaps, type ScreenClient, settled } from './screen'

let screen: ScreenClient
beforeAll(async () => {
  screen = await openScreen('phone-options')
}, 60_000)
afterAll(async () => {
  await screen?.browser.close()
})

const sheet = '[data-mono="bottom-sheet"]'
const option = (page: Page, name: string) => page.getByRole('radio', { name, exact: true })
const buy = (page: Page) => page.getByRole('button', { name: /^Buy now/ })
/** The name of the element with the focus, as the user sees it. */
const active = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim())

/** Moves the focus with Tab to the first element that has this text in its name. */
async function tabTo(page: Page, name: string) {
  for (let i = 0; i < 20 && !(await active(page))?.includes(name); i += 1) await page.keyboard.press('Tab')
  expect(await active(page)).toContain(name)
}

describe('Screen phone options in Chrome', () => {
  it('phone options: the parts have a gap of 18 px, the controls are 44 px high, and the two buttons are at the bottom', async () => {
    const { page, errors } = await screen.open()
    await settled(page)
    const size = await box(page, '[data-mono="option-group"]')
    const quantity = await box(page, '[data-mono="stepper"]')
    const delivery = await box(page, '[data-mono="list-row"]')
    expect([size.x, size.width]).toEqual([16, 358])
    expect(quantity.y - (size.y + size.height)).toBe(18)
    expect(delivery.y - (quantity.y + quantity.height)).toBe(18)
    const small = await box(page, '[role="radio"]')
    const medium = await box(page, '[role="radio"] >> nth=1')
    expect([small.height, medium.x - (small.x + small.width)]).toEqual([44, 8])
    const control = await box(page, '[data-mono="stepper"] [data-part="control"]')
    expect([control.height, control.x + control.width]).toEqual([44, 374])
    const last = await page.getByRole('button', { name: 'Add to cart' }).boundingBox()
    const first = await buy(page).boundingBox()
    expect([first?.height, (last?.y ?? 0) - ((first?.y ?? 0) + (first?.height ?? 0))]).toEqual([52, 10])
    expect(errors).toEqual([])
  })

  it('phone options: axe finds nothing in the two themes, with the sheet, with the delivery sheet, and with the page', async () => {
    for (const theme of ['dark', 'light'] as const) {
      const { page, errors } = await screen.open({ theme })
      expect(await axeViolations(page)).toEqual([])
      await page.locator('[data-mono="list-row"]').click()
      await page.getByRole('radiogroup', { name: 'Select a delivery method' }).waitFor()
      expect(await axeViolations(page)).toEqual([])
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
      await page.locator(sheet).first().waitFor({ state: 'detached' })
      expect(await axeViolations(page)).toEqual([])
      expect(errors).toEqual([])
    }
  }, 30_000)

  it('phone options: at 320 px, also with a text of 200 %, nothing scrolls horizontally, and each option fits in the sheet', async () => {
    const { page } = await screen.open({ width: 320, height: 568 })
    expect(await horizontalOverflow(page)).toBe(0)
    const edges = await page.getByRole('radio').evaluateAll((all) => all.map((el) => el.getBoundingClientRect().right))
    expect(Math.max(...edges)).toBeLessThanOrEqual(304)
    // The content is higher than the sheet: at Full it scrolls, and the footer stays.
    await page.locator('[data-mono="list-row"]').scrollIntoViewIfNeeded()
    const row = await box(page, '[data-mono="list-row"]')
    expect(row.y + row.height).toBeLessThanOrEqual((await box(page, `${sheet} [data-part="footer"]`)).y)
    const large = await screen.open({ width: 320, height: 568, textSize: 2 })
    await settled(large.page)
    expect(await horizontalOverflow(large.page)).toBe(0)
    for (const part of ['[data-part="header"]', '[data-part="content"] > div', '[data-part="footer"]']) expect(await overlaps(large.page, `${sheet} ${part}`)).toEqual([])
  })

  it('phone options: in a right-to-left layout, no parts overlap, and the sheet mirrors', async () => {
    for (const width of [320, 390]) {
      const { page } = await screen.open({ dir: 'rtl', width })
      await settled(page)
      expect(await overlaps(page, `${sheet} [data-part="content"] > div`)).toEqual([])
      expect((await page.getByRole('button', { name: 'Close' }).boundingBox())?.x).toBeLessThan(width / 2)
      const first = await box(page, '[role="radio"]')
      expect(first.x + first.width).toBe(width - 16)
      expect((await box(page, '[data-mono="stepper"] [data-part="control"]')).x).toBe(16)
      // The time of a delivery keeps its sequence: the first character is at the left of the last one.
      await page.getByRole('button', { name: 'Delivery to your address' }).click()
      await focusIn(page, 'Delivery')
      const time = page.getByRole('dialog', { name: 'Delivery' }).getByText('1 to 2 days', { exact: true })
      const [one, last] = await time.evaluate((element) =>
        [0, 10].map((at) => {
          const range = document.createRange()
          range.setStart(element.firstChild as Text, at)
          range.setEnd(element.firstChild as Text, at + 1)
          return range.getBoundingClientRect().x
        }),
      )
      expect(one).toBeLessThan(last as number)
    }
  })

  it('phone options: with the keyboard only, the user selects a size, a quantity, and a delivery, and buys', async () => {
    const { page, errors } = await screen.open()
    await tabTo(page, 'Medium')
    await page.keyboard.press('ArrowLeft')
    expect(await option(page, 'Small').getAttribute('aria-checked')).toBe('true')
    await tabTo(page, 'Increase')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    await tabTo(page, 'Delivery to your address')
    await page.keyboard.press('Enter')
    await focusIn(page, 'Delivery')
    const onRadio = () => page.evaluate(() => document.activeElement?.getAttribute('role') === 'radio')
    for (let i = 0; i < 6 && !(await onRadio()); i += 1) await page.keyboard.press('Tab')
    expect(await onRadio()).toBe(true)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Escape')
    await page.getByRole('radiogroup', { name: 'Select a delivery method' }).waitFor({ state: 'detached' })
    // The focus is back on the row, and the row shows the new delivery. The first sheet stays open.
    expect(await active(page)).toContain('Pickup at the shop')
    await tabTo(page, 'Buy now')
    expect(await buy(page).textContent()).toContain('72.00')
    await page.keyboard.press('Enter')
    await page.getByText('Order sent', { exact: true }).waitFor()
    expect(await page.getByText('3 \u00d7 Cotton bag, Small', { exact: true }).count()).toBe(1)
    await page.locator(sheet).first().waitFor({ state: 'detached' })
    expect(await active(page)).toBe('Select the options')
    expect(errors).toEqual([])
  })

  it('phone options: the stock of a size limits the quantity, and a size with no stock cannot be selected', async () => {
    const { page } = await screen.open()
    const more = page.getByRole('button', { name: 'Increase Quantity' })
    for (let i = 0; i < 4; i += 1) await more.click()
    expect(await buy(page).textContent()).toContain('120.00')
    await option(page, 'Large').click()
    await page.getByText('Only 2 in stock').waitFor()
    expect(await buy(page).textContent()).toContain('48.00')
    expect(await more.getAttribute('aria-disabled')).toBe('true')
    await option(page, 'Extra large').click({ force: true })
    expect(await option(page, 'Large').getAttribute('aria-checked')).toBe('true')
    expect(await page.getByRole('radio', { name: 'Extra large' }).getAttribute('aria-disabled')).toBe('true')
  })

  it('phone options: in a wide window, the sheet is next to the page, and the page continues to operate', async () => {
    for (const width of [768, 1440]) {
      const { page, errors } = await screen.open({ width, height: 900, density: 'pointer' })
      await settled(page)
      const edge = (await box(page, sheet)).x
      expect(edge).toBe(width - 400)
      const ends = await page.locator('header button, main button, main img').evaluateAll((all) => all.map((el) => el.getBoundingClientRect().right))
      expect(Math.max(...ends)).toBeLessThan(edge)
      if (width < 1440) continue
      // An action of the page changes its own name, and the sheet stays open.
      for (const name of ['Follow the shop', 'Stop following the shop', 'Follow the shop', 'Add to your list', 'Remove from your list']) {
        await page.getByRole('button', { name: 'More actions' }).click()
        await page.getByRole('menuitem', { name, exact: true }).click()
        await page.getByRole('menuitem').first().waitFor({ state: 'detached' })
      }
      // The browser refuses the copy here, because the page has no secure address: the screen tells the true result.
      await page.getByRole('button', { name: 'Share' }).click()
      await page.getByText('The link was not copied', { exact: true }).waitFor()
      expect(await page.locator(sheet).count()).toBe(1)
      // Back goes to the page before the product. The entries of the two open sheets in the history do not stop it.
      await page.keyboard.press('Escape')
      await page.locator(sheet).waitFor({ state: 'detached' })
      await page.waitForFunction(() => history.state === null)
      await page.evaluate(() => history.pushState(null, '', '#product'))
      await page.getByRole('button', { name: 'Select the options' }).click()
      await page.getByRole('button', { name: 'Delivery to your address' }).click()
      await focusIn(page, 'Delivery')
      await page.getByRole('button', { name: 'Back to the shop' }).click()
      await page.waitForFunction(() => location.hash === '')
      expect(errors).toEqual([])
    }
  })

  it('phone options: after Add to cart, the page shows the result, and its button opens the sheet again with all the options', async () => {
    const { page } = await screen.open()
    await page.getByRole('button', { name: 'Add to cart' }).click()
    await page.getByText('Added to the cart', { exact: true }).waitFor()
    await page.locator(sheet).first().waitFor({ state: 'detached' })
    await page.getByRole('button', { name: 'Select the options' }).click()
    await focusIn(page, 'Cotton bag')
    await settled(page)
    expect(await page.locator(`${sheet} [data-part="content"]`).evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0)
    const row = await box(page, '[data-mono="list-row"]')
    expect(row.y + row.height).toBeLessThanOrEqual((await box(page, `${sheet} [data-part="footer"]`)).y)
  })
})
