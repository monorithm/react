// @vitest-environment node
// The browser test of the Date range picker: the real CSS in a real Chrome. Each test name starts with the id of a clause
// of the contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, entrance, style } from './harness'

let client: Client

const at = (top: number, attrs = 'data-density="pointer"') => `${attrs} style="position:absolute;width:300px;left:20px;top:${top}px"`

beforeAll(async () => {
  client = await openClient(
    {
      pointer: at(20),
      touch: at(100, 'data-density="touch"'),
      light: at(180, 'data-density="pointer" data-theme="light"'),
      reduced: at(260, 'data-density="pointer" data-motion="reduced"'),
      rtl: `data-density="pointer" dir="rtl" style="position:absolute;width:300px;right:20px;top:340px"`,
      english: `data-density="pointer" dir="rtl" style="position:absolute;width:300px;right:20px;top:420px"`,
      sheet: 'data-density="pointer" style="position:absolute;left:600px;top:20px"',
      month: at(500, 'data-density="touch"'),
      saves: at(600),
    },
    `
import { useState } from 'react'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet'
import { DateRangePicker } from '@monorithm/react/components/date-range-picker'
const one = (props) => <DateRangePicker label="Period" locale="en-GB" today="2026-10-28" defaultValue={{ start: '2026-10-06', end: '2026-10-15' }} {...props} />
// An app that disables the field while it saves.
const Saves = () => { const [disabled, setDisabled] = useState(false); window.disable = setDisabled; return one({ disabled }) }
const cells = { saves: <Saves />, month: one({ defaultValue: { start: '2026-10-01', end: '2026-10-28' } }), pointer: one(), touch: one(), light: one(), reduced: one(), rtl: one({ locale: 'ar-EG' }), english: one(),
  sheet: <BottomSheet title="Filters" layout="bottom" trigger={<button type="button">Filters</button>}><div id="field" style={{ minHeight: 400 }}>{one({ container: 'popover' })}</div></BottomSheet>,
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const POPUP = '[data-part="popup"]'
const trigger = (id: string) => `#${id} [data-part="trigger"]`
const day = (iso: string) => `[data-day="${iso}"]`
const settled = (page: Page, selector: string) =>
  page.waitForFunction((s) => {
    const element = document.querySelector(s)
    return element !== null && !element.hasAttribute('data-starting-style') && element.getAnimations().length === 0
  }, selector)
async function show(page: Page, id: string, surface = POPUP) {
  await page.click(trigger(id))
  await page.waitForSelector(day('2026-10-15'))
  await settled(page, surface)
}
const titles = (page: Page) => page.locator('[data-mono="date-picker"] [data-part="title"]').allTextContents()
const focused = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('data-day') ?? document.activeElement?.textContent)
/** The edges of the band in a cell, from the left edge of the cell, in px. */
const band = (page: Page, iso: string) =>
  page.locator(day(iso)).evaluate((element) => {
    const cell = element.parentElement as HTMLElement
    const css = getComputedStyle(cell, '::before')
    const [left, width] = [Number.parseFloat(css.left), Number.parseFloat(css.width)]
    return [left, left + width, cell.getBoundingClientRect().width]
  })
const RING = 'rgb(92, 163, 255)'

describe.concurrent('Date range picker in Chrome', () => {
  it('date-range-picker/field: the look of a text field, and the soft ring at the focus', async () => {
    const page = await client.open()
    expect([(await box(page, trigger('pointer'))).height, (await box(page, trigger('touch'))).height]).toEqual([32, 44])
    expect(await style(page, trigger('pointer'), 'background-color')).toBe('rgb(20, 20, 20)')
    expect(await style(page, trigger('light'), 'background-color')).toBe('rgb(255, 255, 255)')
    expect(await style(page, trigger('pointer'), 'border-top-color')).toBe('rgb(107, 107, 107)')
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.closest('[id]')?.getAttribute('data-part'))).toBe('trigger')
    await page.locator(trigger('pointer')).focus()
    await settled(page, trigger('pointer'))
    expect(await style(page, trigger('pointer'), 'border-top-color')).toBe(RING)
    expect(await style(page, trigger('pointer'), 'box-shadow')).toContain('0px 0px 0px 3px')
  })

  it('date-range-picker/months: two months from 1024 px and one month from 768 px, with the presets at the start side', async () => {
    const page = await client.open({ width: 1024 })
    await show(page, 'pointer')
    expect(await titles(page)).toEqual(['September 2026', 'October 2026'])
    const [presets, calendar] = [await box(page, '[data-part="presets"]'), await box(page, '[data-part="calendar"]')]
    expect([presets.width, calendar.x - (presets.x + presets.width)]).toEqual([160, 0])
    // Two months of 266 px, a gap of 20 px, and a padding of 14 px at each side.
    expect(calendar.width).toBe(266 * 2 + 20 + 14 * 2)
    const small = await client.open({ width: 1023 })
    await show(small, 'pointer')
    expect(await titles(small)).toEqual(['October 2026'])
    const tablet = await client.open({ width: 768 })
    await show(tablet, 'touch')
    const popup = await box(tablet, POPUP)
    expect([await tablet.locator('[role="grid"]').count(), popup.x >= 0, popup.x + popup.width <= 768]).toEqual([1, true, true])
  })

  it('date-range-picker/density: a preset is 32 px or 44 px high, and a day is 36 px or 44 px', async () => {
    const page = await client.open()
    const heights = async () => [(await box(page, '[data-part="preset"]')).height, (await box(page, day('2026-10-14'))).height, (await box(page, '[data-part="footer"] [data-variant="primary"]')).height]
    await show(page, 'pointer')
    expect(await heights()).toEqual([32, 36, 32])
    await page.keyboard.press('Escape')
    await page.waitForSelector(POPUP, { state: 'detached' })
    await show(page, 'touch')
    expect(await heights()).toEqual([44, 44, 44])
  })

  it('date-range-picker/band: the accent fill for the two days, and a band from the center of the first to the center of the last', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    expect(await style(page, day('2026-10-06'), 'background-color')).toBe(RING)
    expect(await style(page, day('2026-10-15'), 'background-color')).toBe(RING)
    expect([await band(page, '2026-10-06'), await band(page, '2026-10-08'), await band(page, '2026-10-15')]).toEqual([[19, 38, 38], [0, 38, 38], [0, 19, 38]])
    const color = await page.locator(day('2026-10-08')).evaluate((element) => getComputedStyle(element.parentElement as Element, '::before').backgroundColor)
    expect(color).not.toBe('rgba(0, 0, 0, 0)')
    expect(await page.locator(day('2026-10-16')).evaluate((element) => getComputedStyle(element.parentElement as Element, '::before').content)).toBe('none')
  })

  it('date-range-picker/direction: in right-to-left, the presets are at the right, and the band starts at the right', async () => {
    const page = await client.open()
    await show(page, 'rtl')
    const [popup, presets] = [await box(page, POPUP), await box(page, '[data-part="presets"]')]
    expect(popup.x + popup.width - (presets.x + presets.width)).toBe(0)
    // The first month is at the right of the second month.
    expect((await box(page, day('2026-09-15'))).x).toBeGreaterThan((await box(page, day('2026-10-15'))).x)
    expect([await band(page, '2026-10-06'), await band(page, '2026-10-15')]).toEqual([[0, 19, 38], [19, 38, 38]])
    // A range in English keeps its sequence in a right-to-left page.
    const places = await page.locator('#english [data-part="value"] bdi').evaluate((element) => {
      const text = element.firstChild as Text
      const x = (word: string) => {
        const range = document.createRange()
        range.setStart(text, text.data.indexOf(word))
        range.setEnd(text, text.data.indexOf(word) + word.length)
        return range.getBoundingClientRect().x
      }
      return [x('6'), x('15'), x('Oct'), x('2026')]
    })
    expect(places).toEqual([...places].sort((a, b) => a - b))
    await page.keyboard.press('Escape')
    await page.waitForSelector(POPUP, { state: 'detached' })
    await show(page, 'english')
    const words = await page.locator('[data-part="days"]').evaluate((element) => {
      const text = element.firstChild as Text
      return ['10', 'days'].map((word) => {
        const range = document.createRange()
        range.setStart(text, text.data.indexOf(word))
        range.setEnd(text, text.data.indexOf(word) + word.length)
        return range.getBoundingClientRect().x
      })
    })
    expect(words[0]).toBeLessThan(words[1] as number)
  })

  it('date-range-picker/summary: the text of the footer does not change the width of the popup', async () => {
    const page = await client.open({ width: 900 })
    await show(page, 'pointer')
    const widths = new Set([(await box(page, POPUP)).width])
    await page.click(day('2026-10-20'))
    widths.add((await box(page, POPUP)).width)
    await page.click('text=Clear')
    widths.add((await box(page, POPUP)).width)
    expect([...widths]).toEqual([160 + 266 + 14 * 2])
  })

  it('date-range-picker/apply, date-range-picker/disabled-focus: Tab goes from the presets to the calendar and to Apply; the focus goes back, and it stays', async () => {
    const page = await client.open()
    await page.locator(trigger('pointer')).focus()
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-day'))
    expect(await focused(page)).toBe('2026-10-06')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')
    expect(await focused(page)).toBe('')
    await page.keyboard.press('Shift+Tab')
    expect(await focused(page)).toBe('Custom')
    await page.locator(day('2026-10-06')).focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab')
    expect(await focused(page)).toBe('Clear')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await page.waitForSelector(POPUP, { state: 'detached' })
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-part'))).toBe('trigger')
    expect((await page.textContent(trigger('pointer')))?.replace(/\s*\u2013\s*/, '-')).toBe('6-7 Oct 2026')
    // Chrome takes the focus from a native control that becomes disabled.
    const state = () => page.locator(trigger('saves')).evaluate((button) => [document.activeElement === button, button.matches(':disabled')])
    await page.locator(trigger('saves')).focus()
    await page.evaluate(() => (window as unknown as { disable: (disabled: boolean) => void }).disable(true))
    await page.waitForSelector(`${trigger('saves')}[data-disabled]`)
    expect(await state()).toEqual([true, false])
    await page.keyboard.press('Tab')
    expect(await state()).toEqual([false, true])
  })

  it('date-range-picker/apply: in a low window, the calendar scrolls, and Apply stays in view', async () => {
    for (const [width, height, id] of [[1024, 400, 'pointer'], [844, 390, 'touch']] as const) {
      const page = await client.open({ width, height })
      await show(page, id)
      const [popup, apply] = [await box(page, POPUP), await box(page, '[data-part="footer"] [data-variant="primary"]')]
      expect([popup.y >= 0, popup.y + popup.height <= height, apply.y + apply.height <= popup.y + popup.height]).toEqual([true, true, true])
      expect(await page.locator('[data-part="calendar"]').evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true)
      // The day with the focus is above the footer, not below it.
      await page.locator(day('2026-10-06')).focus()
      await page.keyboard.press('End')
      for (let i = 0; i < 3; i += 1) await page.keyboard.press('ArrowDown')
      expect(await focused(page)).toBe('2026-11-01')
      const [focus, footer] = [await box(page, day('2026-11-01')), await box(page, '[data-part="footer"]')]
      expect(focus.y + focus.height).toBeLessThanOrEqual(footer.y)
    }
  })

  it('date-range-picker/motion: with reduced motion, the picker only fades', async () => {
    const page = await client.open()
    const start = async (id: string) => {
      const from = await entrance(page, POPUP, () => page.click(trigger(id)))
      await settled(page, POPUP)
      await page.keyboard.press('Escape')
      await page.waitForSelector(POPUP, { state: 'detached' })
      return [from.opacity, from.scale]
    }
    expect(await start('pointer')).toEqual(['0', '0.98'])
    expect(await start('reduced')).toEqual(['0', '1'])
  })

  it('date-range-picker/layer: in a bottom sheet, the picker is above the sheet, and a press out of the picker closes only the picker', async () => {
    const page = await client.open()
    const sheet = '[data-mono="bottom-sheet"]'
    await page.click('#sheet button')
    await page.waitForSelector('#field')
    await settled(page, sheet)
    await show(page, 'field')
    const b = await box(page, day('2026-10-15'))
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x as number, y as number)?.getAttribute('data-day'), [b.x + 5, b.y + 5])).toBe('2026-10-15')
    await page.mouse.click(5, 5)
    await page.waitForSelector(POPUP, { state: 'detached' })
    expect([await page.locator(sheet).count(), await page.evaluate(() => document.activeElement?.getAttribute('data-part'))]).toEqual([1, 'trigger'])
    // The box of the field is not below the area: a second press on the trigger also closes the picker.
    await show(page, 'field')
    await page.click(trigger('field'))
    await page.waitForSelector(POPUP, { state: 'detached' })
    await page.mouse.click(5, 5)
    await page.waitForSelector(sheet, { state: 'detached' })
    // Also when the user opens the picker while the sheet still moves.
    await page.click('#sheet button')
    await page.waitForSelector(trigger('field'))
    await page.focus(trigger('field'))
    await page.keyboard.press('Enter')
    await page.waitForSelector(POPUP)
    await settled(page, sheet)
    await page.waitForFunction((selector) => {
      const field = document.querySelector(selector)
      const { x, y, width, height } = field?.getBoundingClientRect() ?? new DOMRect()
      return field !== null && field.contains(document.elementFromPoint(x + width / 2, y + height / 2))
    }, trigger('field'), { timeout: 5000 })
  })

  it('date-range-picker/sheet, date-range-picker/presets: on a phone, the selected preset, the full month, and Apply are in view', async () => {
    const page = await client.open({ width: 390, height: 664, hasTouch: true })
    await page.tap(trigger('touch'))
    const sheet = '[data-mono="bottom-sheet"]'
    await page.waitForSelector(day('2026-10-15'))
    await settled(page, sheet)
    expect(await page.locator('[role="grid"]').count()).toBe(1)
    const apply = await box(page, `${sheet} [data-variant="primary"]`)
    const clear = await box(page, `${sheet} [data-variant="ghost"] >> text=Clear`)
    expect(apply.y + apply.height).toBeLessThanOrEqual(664)
    // The summary and the last week are above Apply. The chips are in one row.
    expect(clear.y + clear.height).toBeLessThanOrEqual(apply.y)
    const chips = await page.locator('[data-mono="chip"]').evaluateAll((list) => list.map((chip) => Math.round(chip.getBoundingClientRect().y)))
    expect([chips.length, new Set(chips).size]).toEqual([7, 1])
    expect((await box(page, day('2026-10-14'))).height).toBe(44)
    // The content does not make the page or the sheet wider.
    expect(await page.locator(`${sheet} [data-part="content"]`).evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0)
    // date-range-picker/presets: the selected preset is in view, also in a narrow window.
    await page.keyboard.press('Escape')
    await page.waitForSelector(sheet, { state: 'detached' })
    await page.setViewportSize({ width: 320, height: 664 })
    const selected = () =>
      page.locator('[data-part="presets"]').evaluate((group) => {
        const chip = group.querySelector('[aria-pressed="true"]') as HTMLElement
        const [view, place] = [group.getBoundingClientRect(), chip.getBoundingClientRect()]
        return [chip.textContent, place.left >= view.left && place.right <= view.right, group.scrollLeft !== 0]
      })
    for (const dir of ['ltr', 'rtl']) {
      await page.evaluate((value) => document.getElementById('month')?.setAttribute('dir', value), dir)
      await page.tap(trigger('month'))
      await page.waitForSelector(day('2026-10-15'))
      expect(await selected()).toEqual(['This month', true, true])
      // A press on a day selects Custom, the last preset.
      await settled(page, sheet)
      await page.tap(day('2026-10-14'))
      expect(await selected()).toEqual(['Custom', true, true])
      await page.keyboard.press('Escape')
      await page.waitForSelector(sheet, { state: 'detached' })
    }
  })

  it('date-range-picker/sheet: a horizontal swipe changes the month, and a vertical drag and a tap do not', async () => {
    const page = await client.open({ width: 390, height: 664, hasTouch: true })
    const cdp = await page.context().newCDPSession(page)
    const swipe = async (x: number, y: number) => {
      const from = { x: 195, y: 330 }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] })
      for (let i = 1; i <= 5; i += 1) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (x * i) / 5, y: from.y + (y * i) / 5 }] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await settled(page, '[data-mono="bottom-sheet"]')
      return titles(page)
    }
    await page.tap(trigger('touch'))
    await page.waitForSelector(day('2026-10-15'))
    await settled(page, '[data-mono="bottom-sheet"]')
    expect(await swipe(-120, 10)).toEqual(['November 2026'])
    expect(await swipe(120, -10)).toEqual(['October 2026'])
    expect(await swipe(-30, 0)).toEqual(['October 2026'])
    expect(await swipe(-20, -60)).toEqual(['October 2026'])
    // A swipe does not press a day.
    expect(await page.textContent('[data-part="days"]')).toBe('10 days')
    await page.keyboard.press('Escape')
    await page.waitForSelector('[data-mono="bottom-sheet"]', { state: 'detached' })
    await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'))
    // The direction of the locale: English, left to right.
    await page.tap(trigger('touch'))
    await page.waitForSelector(day('2026-10-15'))
    await settled(page, '[data-mono="bottom-sheet"]')
    expect(await swipe(-120, 0)).toEqual(['November 2026'])
  })
})
