// @vitest-environment node
// The comments screen in a real Chrome: the sheet with the comments on top of a video, at Half and at Full, the drag, the
// two themes, a narrow window, the right-to-left layout, and the full task with the keyboard only.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { box } from './harness'
import { axeViolations, horizontalOverflow, openScreen, overlaps, type ScreenClient, settled } from './screen'

let screen: ScreenClient
beforeAll(async () => {
  screen = await openScreen('phone-comments')
}, 60_000)
afterAll(async () => {
  await screen?.browser.close()
})

const HALF = 422
const FULL = 16
const sheet = '[data-mono="bottom-sheet"]'
const list = (page: Page) => page.getByRole('dialog', { name: 'Comments' }).getByRole('listitem')
const input = (page: Page) => page.getByRole('textbox', { name: 'Add a comment' })
const like = (page: Page, name: string) => page.getByRole('button', { name: `Like the comment of ${name}` }).first()
const active = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim())
const top = async (page: Page) => (await box(page, sheet)).y
/** Waits until the top edge of the sheet is at this place. */
const topIs = (page: Page, y: number) =>
  page.waitForFunction(([selector, goal]) => Math.abs((document.querySelector(selector as string)?.getBoundingClientRect().y ?? -1) - (goal as number)) < 1, [sheet, y] as const)

/** A drag with the pointer from a place, in steps of 16 ms. It stays at the end for a moment, thus it is not a fling. */
async function drag(page: Page, x: number, from: number, to: number) {
  await page.mouse.move(x, from)
  await page.mouse.down()
  for (let i = 1; i <= 10; i += 1) {
    await page.mouse.move(x, from + ((to - from) * i) / 10)
    await page.waitForTimeout(16)
  }
  await page.waitForTimeout(150)
  await page.mouse.move(x, to)
  await page.mouse.up()
}

describe('Screen phone comments in Chrome', () => {
  it('phone comments: the sheet opens at Half on top of the video, and the parts have the sizes of the design', async () => {
    const { page, errors } = await screen.open()
    await settled(page)
    expect(await top(page)).toBe(HALF)
    expect((await box(page, `${sheet} [data-mono="avatar"]`)).width).toBe(40)
    const heart = await box(page, `${sheet} li button[aria-pressed] svg`)
    const number = await box(page, `${sheet} li button[aria-pressed] svg + *`)
    const control = await box(page, `${sheet} li button[aria-pressed]`)
    expect([control.height, number.y >= heart.y + heart.height]).toEqual([44, true])
    // The heart is below the close button: the two centers have the same distance from the edge, plus or minus 2 px.
    const close = await box(page, `${sheet} [data-part="header"] button`)
    expect(Math.abs(heart.x + heart.width / 2 - (close.x + close.width / 2))).toBeLessThanOrEqual(2)
    const field = await box(page, `${sheet} form [data-part="input"]`)
    const send = await box(page, `${sheet} form button`)
    expect([field.height, send.height, field.y, send.x + send.width]).toEqual([44, 44, send.y, 374])
    expect(errors).toEqual([])
  })

  it('phone comments: axe finds nothing in the two themes, with the comments, with the other actions, and with the feed', async () => {
    for (const theme of ['dark', 'light'] as const) {
      const { page, errors } = await screen.open({ theme })
      await input(page).fill('A comment')
      expect(await axeViolations(page)).toEqual([])
      await page.keyboard.press('Escape')
      await page.locator(sheet).waitFor({ state: 'detached' })
      expect(await axeViolations(page)).toEqual([])
      await page.getByRole('button', { name: 'More actions' }).first().click()
      await page.getByRole('dialog', { name: 'More actions' }).waitFor()
      expect(await axeViolations(page)).toEqual([])
      expect(errors).toEqual([])
    }
  }, 30_000)

  it('phone comments: at 320 px, nothing scrolls horizontally, and each part is in the window', async () => {
    const { page } = await screen.open({ width: 320, height: 568 })
    await settled(page)
    expect(await horizontalOverflow(page)).toBe(0)
    const edges = await page.locator(`${sheet} button, ${sheet} input, ${sheet} li *`).evaluateAll((all) => all.map((el) => el.getBoundingClientRect().right))
    expect(Math.max(...edges)).toBeLessThanOrEqual(320)
  })

  it('phone comments: in a right-to-left layout, no parts overlap, the sheet mirrors, and a comment keeps its direction', async () => {
    for (const width of [320, 390]) {
      const { page } = await screen.open({ dir: 'rtl', width })
      await page.getByRole('button', { name: 'Resize the sheet' }).press('Enter')
      await topIs(page, FULL)
      expect(await overlaps(page, `${sheet} [data-part="content"] ul`)).toEqual([])
      const avatar = await box(page, `${sheet} [data-mono="avatar"]`)
      expect(avatar.x + avatar.width).toBe(width - 16)
      expect((await box(page, `${sheet} li button[aria-pressed]`)).x).toBeLessThan(width / 4)
      expect(await page.getByText('Can I pay at the shop?').evaluate((el) => getComputedStyle(el).direction)).toBe('ltr')
    }
  })

  it('phone comments: a drag moves the sheet from Half to Full and back, and a drag past the close line closes it', async () => {
    const { page, errors } = await screen.open({ reducedMotion: 'no-preference' })
    await settled(page)
    // The drag starts on a control. It moves the sheet, and it does not press the control.
    const heart = await like(page, 'Alex Kim').boundingBox()
    const at = { x: (heart?.x ?? 0) + 20, y: (heart?.y ?? 0) + 20 }
    await drag(page, at.x, at.y, at.y - 300)
    await topIs(page, FULL)
    expect(await like(page, 'Alex Kim').getAttribute('aria-pressed')).toBe('false')
    // At Full, the same drag scrolls the comments.
    await drag(page, 200, 600, 400)
    const scrolled = () => page.locator(`${sheet} [data-part="content"]`).evaluate((el) => el.scrollTop)
    expect(await scrolled()).toBeGreaterThan(150)
    expect(await top(page)).toBe(FULL)
    // The header moves the sheet at each place of the list.
    await drag(page, 120, FULL + 40, FULL + 360)
    await topIs(page, HALF)
    await drag(page, 120, HALF + 40, HALF + 260)
    await page.locator(sheet).waitFor({ state: 'detached' })
    expect(errors).toEqual([])
  }, 20_000)

  it('phone comments: with the keyboard only, the user opens the comments, answers one, and closes the sheet', async () => {
    const { page, errors } = await screen.open()
    await page.keyboard.press('Escape')
    await page.locator(sheet).waitFor({ state: 'detached' })
    expect(await active(page)).toBe('Comments, 14')
    await page.keyboard.press('Enter')
    await page.locator(sheet).waitFor()
    for (let i = 0; i < 10 && (await active(page)) !== 'Reply to Alex Kim'; i += 1) await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    // The focus is in the input, after the name. The sheet is at Full.
    await topIs(page, FULL)
    expect(await input(page).inputValue()).toBe('@Alex Kim ')
    await page.keyboard.type('Yes, it is.')
    await page.keyboard.press('Enter')
    await page.getByRole('status').getByText('Comment added. 15 comments.').waitFor()
    expect(await list(page).first().textContent()).toContain('@Alex Kim Yes, it is.')
    expect([await input(page).inputValue(), await input(page).evaluate((el) => el === document.activeElement)]).toEqual(['', true])
    // An empty comment does not go to the list.
    await page.keyboard.press('Enter')
    expect(await list(page).count()).toBe(9)
    await page.keyboard.press('Escape')
    await page.locator(sheet).waitFor({ state: 'detached' })
    expect(await active(page)).toBe('Comments, 15')
    expect(errors).toEqual([])
  })

  it('phone comments: a like changes the number, and the last page of comments moves the focus to its first comment', async () => {
    const { page } = await screen.open()
    await like(page, 'Sam Rivera').press('Enter')
    expect(await like(page, 'Sam Rivera').getAttribute('aria-label')).toBe('Like the comment of Sam Rivera, 19 likes')
    expect(await like(page, 'Sam Rivera').getAttribute('aria-pressed')).toBe('true')
    await like(page, 'Sam Rivera').press('Enter')
    expect(await like(page, 'Sam Rivera').textContent()).toBe('18')
    await page.getByRole('button', { name: 'Show more comments' }).press('Enter')
    expect(await list(page).count()).toBe(14)
    expect(await page.getByRole('button', { name: 'Show more comments' }).count()).toBe(0)
    expect(await active(page)).toBe('Reply to Lee Costa')
  })
})
