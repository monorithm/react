// @vitest-environment node
// The sign-in screen in a real Chrome: the layout of a phone, the two themes, a narrow window, the right-to-left layout,
// and the full task with the keyboard only. The phone number is of a range that the operators keep for samples.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { box } from './harness'
import { axeViolations, horizontalOverflow, openScreen, type OpenScreen, overlaps, type ScreenClient } from './screen'

let screen: ScreenClient
beforeAll(async () => {
  screen = await openScreen('phone-sign-in')
}, 60_000)
afterAll(async () => {
  await screen?.browser.close()
})

const NUMBER = '6 39 98 12 34'
const phone = 'input[type=tel]'
const boxes = '[data-mono="code-entry"] [data-part="box"]'
const heading = (page: Page) => page.locator('h1').textContent()
const active = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent)

/** Opens the country list. The search input has the focus. */
async function openCountries(page: Page) {
  await page.locator('[data-part="country"]').click()
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Search for a country or a code')
}

/** Goes to the step of the code. */
async function toCode({ page }: OpenScreen) {
  await page.fill(phone, NUMBER)
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.waitForSelector(boxes)
}

describe('Screen phone sign-in in Chrome', () => {
  it('phone sign-in: the bar is at the top, the actions are at the bottom, and the margins are 20 px', async () => {
    const { page, errors } = await screen.open()
    const bar = await box(page, 'header')
    const field = await box(page, '[data-mono="phone-field"]')
    const send = await box(page, 'button[type=submit]')
    expect([bar.y, bar.height]).toEqual([0, 52])
    expect([field.x, field.width]).toEqual([20, 350])
    expect([send.x, send.width, send.height]).toEqual([20, 350, 52])
    const legal = await box(page, 'form p:last-child >> nth=-1')
    expect(legal.y - (send.y + send.height)).toBe(14)
    expect(legal.y + legal.height).toBe(844 - 16)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(844)
    expect(errors).toEqual([])
  })

  it('phone sign-in: axe finds nothing in the two themes, also with the country list open and with the error of a code', async () => {
    for (const theme of ['dark', 'light'] as const) {
      const open = await screen.open({ theme })
      const { page } = open
      expect(await axeViolations(page)).toEqual([])
      await openCountries(page)
      expect(await axeViolations(page)).toEqual([])
      await page.keyboard.press('Escape')
      await toCode(open)
      await page.keyboard.type('111111')
      await page.getByText('The code is not correct').waitFor()
      expect(await axeViolations(page)).toEqual([])
      expect(open.errors).toEqual([])
    }
  }, 30_000)

  it('phone sign-in: at 320 px, with a text of 200 %, and in a right-to-left layout, all fits, no parts overlap, and the bar mirrors', async () => {
    const narrow = await screen.open({ width: 320, height: 568 })
    expect(await horizontalOverflow(narrow.page)).toBe(0)
    await toCode(narrow)
    expect(await horizontalOverflow(narrow.page)).toBe(0)
    // The boxes keep the target of 44 px.
    expect((await box(narrow.page, boxes)).width).toBeGreaterThanOrEqual(44)
    const large = await screen.open({ width: 320, height: 568, textSize: 2 })
    expect([await horizontalOverflow(large.page), await overlaps(large.page, 'body')]).toEqual([0, []])
    await toCode(large)
    expect([await horizontalOverflow(large.page), await overlaps(large.page, 'body')]).toEqual([0, []])
    for (const width of [320, 390]) {
      const open = await screen.open({ dir: 'rtl', width })
      const { page } = open
      expect(await overlaps(page, 'body')).toEqual([])
      expect(await horizontalOverflow(page)).toBe(0)
      const close = await box(page, 'header button')
      expect(close.x + close.width).toBe(width - 6)
      const country = await box(page, '[data-part="country"]')
      expect(country.x).toBeGreaterThan((await box(page, phone)).x)
      await toCode(open)
      expect(await overlaps(page, 'body')).toEqual([])
      expect(await horizontalOverflow(page)).toBe(0)
    }
  })

  it('phone sign-in: with the keyboard only, the user corrects a wrong code and signs in', async () => {
    const { page, errors } = await screen.open()
    const until = async (name: string) => {
      for (let i = 0; i < 12 && (await active(page)) !== name; i += 1) await page.keyboard.press('Tab')
      expect(await active(page)).toBe(name)
    }
    await until('Country of the phone number: France, +33. Change the country.')
    await page.keyboard.press('Tab')
    await page.keyboard.type(NUMBER)
    await page.keyboard.press('Enter')
    await page.waitForSelector(boxes)
    expect(await active(page)).toBe('Digit 1 of 6')
    await page.keyboard.type('111111')
    await page.getByText('The code is not correct. Type the code again, or get a new code.').waitFor()
    for (let i = 0; i < 6; i += 1) await page.keyboard.press('Backspace')
    for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowLeft')
    expect(await active(page)).toBe('Digit 1 of 6')
    await page.keyboard.type('123456')
    await page.getByText('You are signed in with +33 6 39 98 12 34.').waitFor()
    // The page changed: the focus is on its action, not on the body. Assistive technology reads the result.
    expect(await active(page)).toBe('Sign in again')
    await page.locator('[aria-live="polite"]', { hasText: 'You are signed in' }).first().waitFor({ state: 'attached' })
    expect(errors).toEqual([])
  })

  it('phone sign-in: with no number or with a short number, Send shows the error, and no code goes out', async () => {
    const { page, errors } = await screen.open()
    await page.clock.install()
    const none = page.getByText('Enter your phone number.', { exact: true })
    await page.getByRole('button', { name: 'Send code' }).click()
    await none.waitFor()
    // The focus is in the input: the user can type immediately.
    expect(await page.evaluate(() => document.activeElement?.getAttribute('type'))).toBe('tel')
    await page.keyboard.type('6 39')
    await page.keyboard.press('Enter')
    await page.getByText('Enter 9 digits after +33.').waitFor()
    expect(await none.count()).toBe(0)
    await page.clock.runFor(500)
    expect(await heading(page)).toBe('Sign in or create an account')
    await page.keyboard.type('98 12 34')
    expect(await page.getAttribute(phone, 'aria-invalid')).toBeNull()
    // The user starts again. The error of the last Send does not come back while the user types.
    await page.fill(phone, '')
    expect([await page.getAttribute(phone, 'aria-invalid'), await none.count()]).toEqual([null, 0])
    expect(errors).toEqual([])
  })

  it('phone sign-in: a selection in the country list changes the code and keeps the number', async () => {
    const { page } = await screen.open()
    await page.fill(phone, NUMBER)
    await openCountries(page)
    await page.keyboard.type('belg')
    await page.getByRole('option', { name: 'Belgium' }).waitFor()
    await page.keyboard.press('Enter')
    await page.getByRole('listbox').waitFor({ state: 'detached' })
    expect(await page.locator('[data-part="country"]').textContent()).toBe('BE +32')
    expect((await page.inputValue(phone)).replaceAll(' ', '')).toBe(NUMBER.replaceAll(' ', ''))
    expect(await page.evaluate(() => document.activeElement?.getAttribute('type'))).toBe('tel')
  })

  it('phone sign-in: at the end of the time the user gets a new code, also after the phone stopped the timers of the page', async () => {
    const { page, errors } = await screen.open()
    await page.clock.install()
    const again = page.getByRole('button', { name: 'Send a new code' })
    const wrong = page.getByText('The code is not correct')
    await page.fill(phone, NUMBER)
    await page.getByRole('button', { name: 'Send code' }).click()
    await page.clock.runFor(500)
    await page.keyboard.type('111111')
    await page.clock.runFor(2_000)
    expect([await wrong.count(), await again.count()]).toEqual([1, 0])
    expect(await page.getByText('Send a new code in 0:28').count()).toBe(1)
    // The clock moves 60 s, and each timer operates one time only.
    await page.clock.fastForward(60_000)
    await again.click()
    await page.getByText('You have a new code (SMS 2)').waitFor()
    expect([await active(page), await wrong.count()]).toEqual(['Digit 1 of 6', 0])
    expect(await page.locator(boxes).evaluateAll((all) => all.map((el) => (el as HTMLInputElement).value).join(''))).toBe('')
    expect(await page.getByText('Send a new code in 0:30').count()).toBe(1)
    // A new SMS comes during the request for an old code. The answer for the old code changes nothing, and the new code
    // gets its own answer.
    await page.clock.fastForward(60_000)
    await page.keyboard.type('123456')
    await again.click()
    await page.getByText('You have a new code (SMS 3)').waitFor()
    await page.clock.runFor(300)
    await page.keyboard.type('123456')
    await page.clock.runFor(200)
    expect([await heading(page), await wrong.count()]).toEqual(['Enter the code', 0])
    await page.clock.runFor(300)
    await page.getByText('You are signed in with +33 6 39 98 12 34.').waitFor()
    expect(errors).toEqual([])
  })

  it('phone sign-in: an answer that comes after the user left the step does not move the screen', async () => {
    const { page, errors } = await screen.open()
    await page.clock.install()
    const send = page.getByRole('button', { name: 'Send code' })
    await page.fill(phone, NUMBER)
    await send.click()
    await page.getByRole('button', { name: 'Close and go back to the product' }).click()
    await page.clock.runFor(500)
    expect(await heading(page)).toBe('Cotton bag')
    // The code goes to the number of the press, also when the user changes the input during the request.
    await page.getByRole('button', { name: 'Sign in' }).click()
    await send.click()
    await page.press(phone, 'Backspace')
    await page.clock.runFor(500)
    await page.getByText('The code is in the SMS to +33 6 39 98 12 34.').waitFor()
    await page.keyboard.type('123456')
    await page.getByRole('button', { name: 'Back to the phone number' }).click()
    await page.clock.runFor(500)
    expect(await heading(page)).toBe('Sign in or create an account')
    expect((await page.inputValue(phone)).replaceAll(' ', '')).toBe(NUMBER.replaceAll(' ', ''))
    // The account stays when the user starts a new sign-in and closes it.
    await page.keyboard.press('Enter')
    await page.clock.runFor(500)
    await page.keyboard.type('123456')
    await page.clock.runFor(500)
    await page.getByRole('button', { name: 'Sign in again' }).click()
    await page.getByRole('button', { name: 'Close and go back to the product' }).click()
    expect(await page.getByText('You are signed in with +33 6 39 98 12 34.').count()).toBe(1)
    expect(errors).toEqual([])
  })
})
