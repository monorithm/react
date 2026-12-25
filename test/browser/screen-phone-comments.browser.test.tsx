// @vitest-environment node
// The comments screen in a real Chrome: the sheet with the comments on top of a video, at Half and at Full, the drag, the
// two themes, a narrow window, a wide window, the right-to-left layout, and the full task with the keyboard only.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { box } from './harness'
import { axeViolations, focusIn, horizontalOverflow, openScreen, overlaps, type ScreenClient, settled } from './screen'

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
const composer = `${sheet} [data-mono="composer"]`
const list = (page: Page) => page.getByRole('dialog', { name: 'Comments' }).getByRole('listitem')
const input = (page: Page) => page.getByRole('textbox', { name: 'Add a comment' })
const send = (page: Page) => page.getByRole('button', { name: 'Send the comment' })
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
    const [field, button] = [await box(page, `${composer} [data-part="field"]`), await box(page, `${composer} button`)]
    expect([field.x, field.height, button.height, field.y, button.x - (field.x + field.width), button.x + button.width]).toEqual([16, 44, 44, button.y, 8, 374])
    // With no comment, the button Send tells why it is disabled.
    const cause = await send(page).evaluate((el) => document.getElementById(el.getAttribute('aria-describedby') ?? '')?.textContent)
    expect(cause).toBe('Write a comment first')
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

  it('phone comments: at 320 px, with a text of 200 %, and in a right-to-left layout, all fits, no parts overlap, and a comment keeps its direction', async () => {
    const narrow = await screen.open({ width: 320, height: 568 })
    await settled(narrow.page)
    expect(await horizontalOverflow(narrow.page)).toBe(0)
    const edges = await narrow.page.locator(`${sheet} button, ${sheet} textarea, ${sheet} li *`).evaluateAll((all) => all.map((el) => el.getBoundingClientRect().right))
    expect(Math.max(...edges)).toBeLessThanOrEqual(320)
    // With a large text, a name goes to a second line, and nothing cuts it.
    const { page: large } = await screen.open({ width: 320, height: 568, textSize: 2 })
    await settled(large)
    expect([await horizontalOverflow(large), await overlaps(large, `${sheet} [data-part="content"] ul`)]).toEqual([0, []])
    const cut = await large.locator(`${sheet} li [data-mono="text"]`).evaluateAll((all) => all.filter((el) => el.scrollHeight > el.clientHeight + 1).map((el) => el.textContent))
    expect(cut).toEqual([])
    for (const width of [320, 390]) {
      const { page } = await screen.open({ dir: 'rtl', width })
      await page.getByRole('button', { name: 'Resize the sheet' }).press('Enter')
      await topIs(page, FULL)
      expect(await horizontalOverflow(page)).toBe(0)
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
    await focusIn(page, 'Comments')
    for (let i = 0; i < 10 && (await active(page)) !== 'Reply to Alex Kim'; i += 1) await page.keyboard.press('Tab')
    expect(await active(page)).toBe('Reply to Alex Kim')
    await page.keyboard.press('Enter')
    // The focus is in the input, after the name. The sheet is at Full.
    await topIs(page, FULL)
    expect(await input(page).inputValue()).toBe('@Alex Kim ')
    await page.keyboard.type('Yes, it is.')
    // A reply to a different person replaces the name, and the text stays.
    await page.getByRole('button', { name: 'Reply to Sam Rivera' }).first().press('Enter')
    expect(await input(page).inputValue()).toBe('@Sam Rivera Yes, it is.')
    // On a touch screen, Enter makes a new line. The user goes to the button.
    await page.keyboard.press('Tab')
    expect(await active(page)).toBe('Send the comment')
    await page.keyboard.press('Enter')
    await page.getByRole('status').getByText('Comment added. 15 comments.').waitFor()
    expect(await list(page).first().textContent()).toContain('@Sam Rivera Yes, it is.')
    expect([await input(page).inputValue(), await input(page).evaluate((el) => el === document.activeElement)]).toEqual(['', true])
    // An empty comment does not go to the list.
    await page.keyboard.press('Control+Enter')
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

  it('phone comments: a different page of the app keeps the comments, the likes, and the draft of the feed', async () => {
    const { page, errors } = await screen.open()
    await input(page).fill('A comment')
    await send(page).click()
    await input(page).fill('A draft')
    await page.keyboard.press('Escape')
    await page.locator(sheet).waitFor({ state: 'detached' })
    await page.getByRole('button', { name: 'Save, 1,204 saves' }).click()
    await page.getByRole('link', { name: 'Orders' }).click()
    await page.getByRole('heading', { level: 1, name: 'Orders' }).waitFor()
    expect(await page.getByRole('feed').count()).toBe(0)
    await page.getByRole('link', { name: 'Discover' }).click()
    await page.getByRole('button', { name: 'Save, 1,205 saves' }).waitFor()
    await page.getByRole('button', { name: 'Comments, 15' }).click()
    await page.locator(sheet).waitFor()
    expect(await input(page).inputValue()).toBe('A draft')
    // The user cannot answer the own comment. The status is not about the last time.
    const own = list(page).first()
    expect([await own.locator('p').last().textContent(), await own.getByRole('button').count()]).toEqual(['A comment', 1])
    expect(await own.getByRole('button').getAttribute('aria-label')).toBe('Like your comment, 0 likes')
    expect((await page.locator(`${sheet} [role=status]`).allTextContents()).join('')).toBe('')
    expect(errors).toEqual([])
  })

  it('phone comments: in a wide window, the sheet is next to the feed, and a comment goes to the video in view', async () => {
    // In the narrowest window with a side sheet, the button of the product fits in the video. It puts the product in the cart.
    const small = await screen.open({ width: 768, height: 1024 })
    await settled(small.page)
    const video = await box(small.page, '[role=feed] article [data-part="picture"]')
    const add = small.page.getByRole('button', { name: 'Add to cart: Cotton bag' })
    const button = await add.boundingBox()
    expect((button?.x ?? 0) + (button?.width ?? 0)).toBeLessThan(video.x + video.width)
    await add.click()
    await small.page.getByText('Cotton bag added to the cart', { exact: true }).first().waitFor()
    const { page, errors } = await screen.open({ width: 1024, height: 768, density: 'pointer' })
    await settled(page)
    const edge = (await box(page, sheet)).x
    const ends = await page.locator('[role=feed] article >> nth=0').locator('button').evaluateAll((all) => all.map((el) => el.getBoundingClientRect().right))
    expect([edge, Math.max(...ends) <= edge]).toEqual([624, true])
    // The feed operates next to the sheet. The next video closes the comments of the last one, and the feed has the focus.
    await input(page).fill('A draft')
    await page.mouse.move(400, 300)
    await page.mouse.wheel(0, 700)
    await page.locator(sheet).waitFor({ state: 'detached' })
    expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).toBe('feed')
    await page.getByRole('button', { name: 'Comments, 0' }).click()
    await focusIn(page, 'Comments')
    await page.getByRole('heading', { level: 3, name: 'No comments' }).waitFor()
    expect(await input(page).inputValue()).toBe('')
    await input(page).fill('The first comment')
    await page.keyboard.press('Enter')
    await page.getByRole('status').getByText('Comment added. 1 comment.').waitFor()
    expect([await list(page).count(), await page.getByText('No comments').count()]).toEqual([1, 0])
    // A different page hides the feed and its sheet. At the return, the sheet is there at once, with the draft of the user.
    await input(page).fill('A second draft')
    await page.getByRole('link', { name: 'Orders' }).click()
    await page.locator(sheet).waitFor({ state: 'hidden' })
    await page.getByRole('link', { name: 'Discover' }).click()
    await focusIn(page, 'Comments')
    expect([(await box(page, sheet)).x, await input(page).inputValue()]).toEqual([edge, 'A second draft'])
    expect(await page.getByRole('button', { name: /^Comments, / }).evaluateAll((all) => all.map((el) => el.getAttribute('aria-label')))).toEqual(['Comments, 14', 'Comments, 1'])
    // A different sheet of the video replaces the comments. An action changes its own name.
    await page.getByRole('button', { name: 'More actions' }).last().click()
    const more = page.getByRole('dialog', { name: 'More actions' })
    const row = more.getByRole('button', { name: 'Follow the shop' })
    await row.focus()
    // While the sheet closes, the focus stays on the row, also with its new name. Then it goes back to the button.
    await page.evaluate(() => {
      const places = new Set<string>()
      Object.assign(window, { places })
      const look = () => {
        places.add(document.activeElement?.tagName ?? '')
        requestAnimationFrame(look)
      }
      look()
    })
    await page.keyboard.press('Enter')
    await Promise.all([more, page.getByRole('dialog', { name: 'Comments' })].map((dialog) => dialog.waitFor({ state: 'detached' })))
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'More actions')
    expect(await page.evaluate(() => [...(window as unknown as { places: Set<string> }).places])).toEqual(['BUTTON'])
    await page.getByRole('button', { name: 'More actions' }).last().click()
    await more.getByRole('button', { name: 'Stop following the shop' }).waitFor()
    await more.getByRole('button', { name: 'Get an alert for each new video' }).click()
    await more.waitFor({ state: 'detached' })
    await page.getByRole('button', { name: 'More actions' }).last().click()
    await more.getByRole('button', { name: 'Stop the alerts for new videos' }).waitFor()
    await page.keyboard.press('Escape')
    await more.waitFor({ state: 'detached' })
    // The actions of the second video are about its own product. The browser refuses the copy here, because the page has no
    // secure address: the screen tells the true result.
    await page.getByRole('button', { name: 'Add to cart: Wool bag' }).click()
    await page.getByText('Wool bag added to the cart', { exact: true }).first().waitFor()
    await page.getByRole('button', { name: 'Share' }).last().click()
    await page.getByText('The link was not copied', { exact: true }).first().waitFor()
    expect(errors).toEqual([])
  }, 60_000)
})
