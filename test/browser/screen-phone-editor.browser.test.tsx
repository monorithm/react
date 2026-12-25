// @vitest-environment node
// The product form with the text editor in a real Chrome: the layout of a phone, the two themes, a narrow window, the
// right-to-left layout, and the full task by touch and with the keyboard only.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { box, style } from './harness'
import { axeViolations, horizontalOverflow, openScreen, overlaps, type ScreenClient, settled } from './screen'

let screen: ScreenClient
beforeAll(async () => {
  screen = await openScreen('phone-editor')
}, 60_000)
afterAll(async () => {
  await screen?.browser.close()
})

const EDITOR = '[data-part="screen"]'
const text = `${EDITOR} [data-part="text"]`
const description = (page: Page) => page.locator('input[name=description]').inputValue()
/** The name of the control with the focus. A button also has a hidden text for its loading state. */
const active = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? (document.activeElement as HTMLElement | null)?.innerText.trim())
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
const closed = (page: Page) => page.waitForSelector(EDITOR, { state: 'detached' })
/** A tap on the description. */
async function openEditor(page: Page) {
  await press(page, 'Edit Description')
  await page.waitForSelector(text)
  await settled(page)
}
/** The on-screen keyboard of the phone: 291 px of the window. */
const openKeyboard = (page: Page) =>
  page.evaluate(() => {
    Object.defineProperties(window.visualViewport, { height: { configurable: true, value: innerHeight - 291 }, offsetTop: { configurable: true, value: 0 } })
    window.visualViewport?.dispatchEvent(new Event('resize'))
  })

describe('Screen phone editor in Chrome', () => {
  it('phone editor: the bar is at the top, the text has margins of 20 px, and the formats are above the keyboard', async () => {
    const { page, errors } = await screen.open()
    const save = await box(page, 'button[type=submit]')
    expect([save.x, save.width, save.height, save.y + save.height]).toEqual([16, 358, 52, 844 - 16])
    // The fields have the width of the action.
    for (const field of ['input[name=title]', '[data-mono="rich-text-editor"]']) {
      const { left, width } = await page.locator(field).evaluate((e) => (e.closest('[data-mono="text-field"], [data-mono="rich-text-editor"]') ?? e).getBoundingClientRect().toJSON())
      expect([field, left, width]).toEqual([field, 16, 358])
    }
    await openEditor(page)
    await openKeyboard(page)
    await page.waitForFunction((s) => document.querySelector(s)?.getBoundingClientRect().height === 844 - 291, EDITOR)
    const [bar, first, formats] = [await box(page, `${EDITOR} [data-part="header"]`), await box(page, `${text} p`), await box(page, `${EDITOR} [data-part="toolbar"]`)]
    expect([bar.y, bar.height]).toEqual([0, 52])
    expect([first.x, first.y, first.width]).toEqual([20, 68, 350])
    expect([formats.y, formats.height]).toEqual([501, 52])
    const buttons = await Promise.all(['bold', 'italic', 'bullets', 'codeBlock'].map((name) => box(page, `${EDITOR} [data-format="${name}"]`)))
    expect(buttons.map((b) => [b.x, b.width, b.height])).toEqual([[6, 44, 44], [52, 44, 44], [201, 44, 44], [339, 44, 44]])
    expect([await style(page, `${text} p`, 'font-size'), await style(page, `${text} p`, 'line-height')]).toEqual(['16px', '24px'])
    expect(errors).toEqual([])
  })

  it('phone editor: axe finds nothing in the two themes, also with the editor open, with an error, and with the question', async () => {
    await Promise.all(
      (['dark', 'light'] as const).map(async (theme) => {
        const { page, errors } = await screen.open({ theme })
        expect(await axeViolations(page)).toEqual([])
        await openEditor(page)
        expect(await axeViolations(page)).toEqual([])
        await press(page, 'Cancel')
        await closed(page)
        await page.fill('input[name=title]', '')
        await press(page, 'Save product')
        await page.getByText('Correct 1 field to continue').waitFor()
        expect(await axeViolations(page)).toEqual([])
        await press(page, 'Back to the product')
        await page.getByRole('alertdialog').waitFor()
        expect(await axeViolations(page)).toEqual([])
        await press(page, 'Discard changes')
        await page.getByRole('heading', { name: 'Cotton bag' }).waitFor()
        expect(await axeViolations(page)).toEqual([])
        expect(errors).toEqual([])
      }),
    )
  }, 30_000)

  it('phone editor: no step scrolls horizontally at 320 px, and in a right-to-left layout no parts overlap', async () => {
    await Promise.all(
      ([['ltr', 320], ['rtl', 320], ['rtl', 390]] as const).map(async ([dir, width]) => {
        // In this height, the bar with the action does not cover the fields.
        const { page } = await screen.open({ dir, width, height: 1000 })
        const examine = async (root: string) => {
          // The button that opens the editor is above the text of its field: the text is its target.
          const pairs = (await overlaps(page, root)).filter((pair) => !pair.includes('Edit Description'))
          expect([dir, width, await horizontalOverflow(page), pairs]).toEqual([dir, width, 0, []])
        }
        await examine('main')
        await openEditor(page)
        await examine(`${EDITOR} [data-part="header"]`)
        await examine(text)
        await press(page, 'Cancel')
        await closed(page)
        await press(page, 'Back to the product')
        await examine('body')
      }),
    )
  }, 30_000)

  it('phone editor: by touch, a format and a new text go to the product, and Cancel keeps the text of before', async () => {
    const { page, errors } = await screen.open()
    const before = await description(page)
    await openEditor(page)
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-part'))).toBe('text')
    await page.keyboard.type(' Not saved.')
    await page.touchscreen.tap(30, 26)
    await closed(page)
    expect(await description(page)).toBe(before)
    await openEditor(page)
    await page.keyboard.press('Enter')
    const bold = await box(page, `${EDITOR} [data-format="bold"]`)
    await page.touchscreen.tap(bold.x + 22, bold.y + 22)
    await page.keyboard.type('New')
    await page.touchscreen.tap(bold.x + 22, bold.y + 22)
    await page.keyboard.type(' in blue')
    await press(page, 'Done')
    await closed(page)
    expect(await description(page)).toBe(`${before}\n\n**New** in blue`)
    expect(await active(page)).toBe('Edit Description')
    await press(page, 'Save product')
    await page.getByRole('heading', { name: 'Cotton bag' }).waitFor()
    expect(await page.locator('[data-mono="prose"] strong').allTextContents()).toEqual(['recycled cotton', 'New'])
    await page.getByText('Product saved', { exact: true }).waitFor()
    expect(errors).toEqual([])
  })

  it('phone editor: with the keyboard only, the user changes the description and saves the product', async () => {
    const { page, errors } = await screen.open()
    const until = async (name: string) => {
      for (let i = 0; i < 12 && (await active(page)) !== name; i += 1) await page.keyboard.press('Tab')
      expect(await active(page)).toBe(name)
    }
    await until('Edit Description')
    await page.keyboard.press('Enter')
    await page.waitForSelector(text)
    await page.keyboard.press('Enter')
    await page.keyboard.type('- One pocket')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Two straps')
    // Tab in a list changes the level of the item. Escape goes to the formats, because the draft has a change.
    await page.keyboard.press('Escape')
    expect(await active(page)).toBe('Bold')
    await until('Done')
    await page.keyboard.press('Enter')
    await closed(page)
    expect((await description(page)).split('\n\n').at(-1)).toBe('- One pocket\n- Two straps')
    expect(await active(page)).toBe('Edit Description')
    await until('Save product')
    await page.keyboard.press('Enter')
    await page.getByRole('heading', { name: 'Cotton bag' }).waitFor()
    expect(await page.locator('[data-mono="prose"] li').last().textContent()).toBe('Two straps')
    expect(await active(page)).toBe('Edit product')
    expect(errors).toEqual([])
  })

  it('phone editor: a product with no title shows the error, and its line in the summary goes to the field', async () => {
    const { page } = await screen.open()
    await page.fill('input[name=title]', ' ')
    await press(page, 'Save product')
    await page.getByText('Correct 1 field to continue').waitFor()
    await page.locator('[data-part="summary"] button').click()
    expect(await page.evaluate(() => document.activeElement?.getAttribute('name'))).toBe('title')
    await page.keyboard.type('Blue bag')
    await page.keyboard.press('Enter')
    await page.getByRole('heading', { name: 'Blue bag' }).waitFor()
  })

  it('phone editor: Back asks only when the form has a change', async () => {
    const { page } = await screen.open()
    await press(page, 'Back to the product')
    await page.getByRole('heading', { name: 'Cotton bag' }).waitFor()
    await press(page, 'Edit product')
    await openEditor(page)
    await page.keyboard.type(' More')
    await press(page, 'Done')
    await closed(page)
    await press(page, 'Back to the product')
    await page.getByRole('alertdialog').waitFor()
    await press(page, 'Continue to edit')
    await page.getByRole('alertdialog').waitFor({ state: 'detached' })
    expect((await description(page)).endsWith(' More')).toBe(true)
    await press(page, 'Back to the product')
    await press(page, 'Discard changes')
    await page.getByRole('heading', { name: 'Cotton bag' }).waitFor()
    expect(await page.locator('[data-mono="prose"]').textContent()).not.toContain('More')
  })
})
