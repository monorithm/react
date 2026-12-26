// @vitest-environment node
// The browser test of the Combobox: the real CSS in a real Chrome. Each test name starts with the id of a clause of the
// contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { contrast } from './contrast'
import { AT_BLUR, atBlurCells, expectOnePress } from './error-at-blur'
import { box, entrance, style } from './harness'

let client: Client

const at = (left: number, top: number, attrs = 'data-density="pointer"') => `${attrs} style="position:absolute;width:300px;left:${left}px;top:${top}px"`

beforeAll(async () => {
  client = await openClient(
    {
      pointer: at(20, 20),
      touch: at(340, 20, 'data-density="touch"'),
      light: at(660, 20, 'data-density="pointer" data-theme="light"'),
      rtl: at(980, 20, 'data-density="pointer" dir="rtl"'),
      plain: at(20, 200),
      reduced: at(340, 200, 'data-density="pointer" data-motion="reduced"'),
      error: at(660, 200),
      disabled: at(980, 200),
      bottom: at(20, 640),
      sheet: at(340, 640),
      saves: at(660, 640),
      arabic: at(20, 400),
      latin: at(340, 400, 'data-density="pointer" dir="rtl"'),
      ...atBlurCells('combobox', at(20, 900)),
    },
    `
import { useState } from 'react'
import { Combobox } from '@monorithm/react/components/combobox'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet'
window.calls = []
const calls = (name) => ({ onFocus: () => window.calls.push(name + ' focus'), onBlur: () => window.calls.push(name + ' blur') })
const options = Array.from({ length: 12 }, (_, i) => ({ value: 'v' + i, label: 'Option ' + (i + 1), path: 'Group ' + (i % 3), locked: i === 1 ? 'Approval needed' : undefined, detail: '+' + i }))
const one = (props) => <><Combobox label="Category" options={options} placeholder="Search" container={undefined} {...props} /><button type="button" className="after">After</button></>
// An app that disables the field while it saves.
const Saves = () => { const [disabled, setDisabled] = useState(false); window.disable = setDisabled; return one({ disabled, defaultValue: 'v0' }) }
${AT_BLUR}
const cells = {
  ...atBlur('combobox', { of: Combobox, options }),
  arabic: one({ options: [{ value: 'a', label: '\\u0627\\u0644\\u0642\\u0627\\u0647\\u0631\\u0629', lang: 'ar' }], defaultValue: 'a' }),
  latin: one({ options: [{ value: 'a', label: 'Berlin', lang: 'de' }], defaultValue: 'a' }),
  saves: <Saves />,
  sheet: <BottomSheet title="Edit" layout="bottom" trigger={<button type="button" className="open">Edit</button>}>{one({ defaultValue: 'v0' })}</BottomSheet>,
  pointer: one(calls('pointer')), touch: one(calls('touch')), light: one(), rtl: one({ defaultValue: 'v0' }), reduced: one(), bottom: one(),
  plain: one({ options: options.map(({ value, label }) => ({ value, label })) }),
  error: one({ error: 'Select a category' }), disabled: one({ disabled: true, defaultValue: 'v2' }),
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const LIST = '[data-mono="combobox"] [data-part="list"]'
const field = (id: string) => `#${id} [data-part="box"]`
const settled = (page: Page, selector: string) =>
  page.waitForFunction((s) => {
    const element = document.querySelector(s)
    return element !== null && !element.hasAttribute('data-starting-style') && element.getAnimations().length === 0
  }, selector)
async function show(page: Page, id: string, text = '') {
  await page.click(`#${id} input`)
  if (text) await page.keyboard.type(text)
  await page.waitForSelector(LIST)
  await settled(page, LIST)
}
const DARK = { surface: 'rgb(20, 20, 20)', line: 'rgb(107, 107, 107)', raised: 'rgb(30, 30, 30)', selected: 'rgb(37, 37, 37)', ring: 'rgb(92, 163, 255)' }

describe.concurrent('Combobox in Chrome', () => {
  it('combobox/field: the height of the density, the surface fill, the line of 1 px, and the label 6 px above', async () => {
    const page = await client.open()
    expect((await box(page, field('pointer'))).height).toBe(32)
    expect((await box(page, field('touch'))).height).toBe(44)
    expect(await style(page, field('pointer'), 'background-color')).toBe(DARK.surface)
    expect(await style(page, field('pointer'), 'border-top-color')).toBe(DARK.line)
    expect(await style(page, field('light'), 'background-color')).toBe('rgb(255, 255, 255)')
    const label = await box(page, '#pointer [data-part="label"]')
    expect((await box(page, field('pointer'))).y - (label.y + label.height)).toBe(6)
  })

  it('combobox/list: 4 px below the box with its width, or above it with no space below', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    const b = await box(page, field('pointer'))
    let list = await box(page, LIST)
    expect(list.y - (b.y + b.height)).toBeCloseTo(4, 0)
    expect([list.x, list.width]).toEqual([b.x, b.width])
    expect(await style(page, LIST, 'background-color')).toBe(DARK.raised)
    // The width stays when the content changes.
    await page.keyboard.type('zzz')
    await page.waitForSelector('[data-part="empty"]')
    expect((await box(page, LIST)).width).toBe(b.width)
    await page.keyboard.press('Escape')
    await page.waitForSelector(LIST, { state: 'detached' })
    await show(page, 'bottom')
    list = await box(page, LIST)
    expect((await box(page, field('bottom'))).y - (list.y + list.height)).toBeCloseTo(4, 0)
  })

  it('combobox/list: eight options are in view, and the list is 400 px high or less', async () => {
    const page = await client.open()
    await show(page, 'plain')
    expect((await box(page, '[data-part="options"]')).height).toBe(8 * 36 + 8)
    await page.keyboard.press('Escape')
    await page.waitForSelector(LIST, { state: 'detached' })
    await show(page, 'touch')
    expect((await box(page, LIST)).height).toBeLessThanOrEqual(400)
  })

  it('combobox/density: the text is 14 or 16 px; an option is 36 px, or 44 px with a path; a button has the minimum target', async () => {
    const page = await client.open()
    expect(await style(page, '#pointer input', 'font-size')).toBe('14px')
    expect(await style(page, '#touch input', 'font-size')).toBe('16px')
    await show(page, 'plain')
    expect((await box(page, '[data-part="option"]')).height).toBe(36)
    await page.keyboard.press('Escape')
    await page.waitForSelector(LIST, { state: 'detached' })
    await show(page, 'touch')
    expect((await box(page, '[data-part="option"]')).height).toBeGreaterThanOrEqual(44)
    expect((await box(page, '#touch [data-part="open"]')).width).toBe(44)
    expect(await style(page, '#touch [data-part="open"]', 'height', '::after')).toBe('44px')
  })

  it('combobox/active-option: the selected fill and a line for the active option; bold for the match, in no other color', async () => {
    const page = await client.open()
    await show(page, 'pointer', 'option 1')
    const active = '[data-part="option"][data-highlighted]'
    expect(await style(page, active, 'background-color')).toBe(DARK.selected)
    expect(await style(page, active, 'box-shadow')).toContain('rgb(72, 72, 72)')
    expect(await style(page, '[data-part="match"]', 'font-weight')).toBe('600')
    expect(await style(page, '[data-part="match"]', 'color')).toBe('rgb(245, 245, 245)')
  })

  it('combobox/path: the caption size; the muted color, and the second text color on the active option; a contrast of 4.5 to 1 or more', async () => {
    const page = await client.open()
    for (const [id, muted, second] of [['light', 'rgb(107, 107, 107)', 'rgb(82, 82, 82)'], ['pointer', 'rgb(158, 158, 158)', 'rgb(176, 176, 176)']] as const) {
      await show(page, id, 'option 1')
      const path = (state: string) => Promise.all(['font-size', 'color'].map((prop) => style(page, `[data-part="option"]${state} [data-part="path"]`, prop)))
      expect([await path(':not([data-highlighted])'), await path('[data-highlighted]')]).toEqual([['12px', muted], ['12px', second]])
      for (const part of ['path', 'detail']) {
        expect(await contrast(page, `[data-part="option"][data-highlighted] [data-part="${part}"]`)).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(page, `[data-part="option"]:not([data-highlighted]) [data-part="${part}"]`)).toBeGreaterThanOrEqual(4.5)
      }
      await page.keyboard.press('Escape')
      await page.waitForSelector(LIST, { state: 'detached' })
    }
  })

  it('combobox/layer and combobox/field-focus: the list is above a bottom sheet; one focus and one blur for the field', async () => {
    const page = await client.open()
    await page.click('#sheet .open')
    await page.waitForSelector('[role="dialog"]')
    await settled(page, '[role="dialog"]')
    await page.click('[role="dialog"] input')
    await page.waitForSelector(LIST)
    await settled(page, LIST)
    const option = await box(page, '[data-part="option"]')
    const top = await page.evaluate(([x, y]) => document.elementFromPoint(x as number, y as number)?.closest('[data-part]')?.getAttribute('data-part'), [option.x + 20, option.y + 10])
    expect(['option', 'name']).toContain(top)
    // The sheet is modal. A press out of the list closes only the list: the sheet and the focus stay. The box of the field
    // stays available.
    await page.click('[role="dialog"] input')
    expect(await page.locator(LIST).count()).toBe(1)
    // While the list goes away, its area does not take a press: the next press arrives at the sheet.
    await page.locator('[data-part="backdrop"][style*="clip-path"]').evaluate((area) => {
      const closing = new Promise((resolve) => {
        new MutationObserver(() => area.hasAttribute('data-closed') && resolve(getComputedStyle(area).pointerEvents)).observe(area, { attributes: true })
      })
      Object.assign(window, { closing })
    })
    await page.mouse.click(5, 5)
    expect(await page.evaluate(() => (window as unknown as { closing: Promise<string> }).closing)).toBe('none')
    await page.waitForSelector(LIST, { state: 'detached' })
    expect([await page.locator('[role="dialog"]').count(), await page.evaluate(() => document.activeElement?.getAttribute('data-part'))]).toEqual([1, 'input'])
    // The user opens the list while the sheet still moves: the box stays available at its last place.
    const early = await client.open()
    await early.click('#sheet .open')
    await early.waitForSelector('[role="dialog"] input')
    await early.focus('[role="dialog"] input')
    await early.keyboard.press('ArrowDown')
    await early.waitForSelector(LIST)
    await settled(early, '[role="dialog"]')
    const above = () =>
      early.waitForFunction(() => {
        const input = document.querySelector('[role="dialog"] input')
        const { x, y, width, height } = input?.getBoundingClientRect() ?? new DOMRect()
        return input !== null && document.elementFromPoint(x + width / 2, y + height / 2) === input
      }, undefined, { timeout: 5000 })
    await above()
    // The size of the window changes, and the box moves.
    await early.setViewportSize({ width: 1000, height: 700 })
    await above()
    // Escape two times, with the second one in the fade of the list: the text goes away, and the sheet stays.
    await early.evaluate(() => {
      const press = () => document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      press()
      requestAnimationFrame(() => requestAnimationFrame(press))
    })
    await early.waitForSelector(LIST, { state: 'detached' })
    // On a computer with much work, the list can go away before the second key.
    await early.waitForFunction(() => document.querySelector<HTMLInputElement>('[role="dialog"] input')?.value === '', undefined, { timeout: 5000 })
    expect(await early.locator('[role="dialog"]').count()).toBe(1)
    // The full-screen search has its own input: the browser moves the focus three times, and the app gets one message.
    const phone = await client.open({ width: 390, height: 700, hasTouch: true })
    await phone.tap('#pointer [data-part="trigger"]')
    await phone.waitForFunction(() => document.activeElement?.getAttribute('data-part') === 'input')
    await phone.locator('[data-part="screen"] [data-part="option"]').nth(2).tap()
    await phone.waitForSelector('[data-part="screen"]', { state: 'detached' })
    await phone.waitForTimeout(100)
    const calls = () => phone.evaluate(() => (window as unknown as { calls: string[] }).calls)
    expect(await calls()).toEqual(['pointer focus'])
    await phone.tap('#touch [data-part="trigger"]')
    await phone.waitForTimeout(100)
    expect(await calls()).toEqual(['pointer focus', 'pointer blur', 'touch focus'])
  })

  it('combobox/keyboard: the focus shows on the box; Tab goes from the input to the next control', async () => {
    const page = await client.open()
    await show(page, 'pointer', 'op')
    await settled(page, field('pointer'))
    expect(await style(page, field('pointer'), 'border-top-color')).toBe(DARK.ring)
    expect(await style(page, field('pointer'), 'box-shadow')).toContain('0px 0px 0px 3px')
    expect(await style(page, '#pointer input', 'outline-style')).toBe('none')
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.className)).toBe('after')
    await page.waitForSelector(LIST, { state: 'detached' })
    expect(await page.inputValue('#pointer input')).toBe('')
  })

  it('combobox/direction: in right-to-left, the search icon is at the right, and the buttons and the check are at the left', async () => {
    const page = await client.open()
    await show(page, 'rtl')
    const b = await box(page, field('rtl'))
    const icon = await box(page, '#rtl [data-part="search-icon"] svg')
    expect(b.x + b.width - (icon.x + icon.width)).toBe(11)
    expect((await box(page, '#rtl [data-part="open"]')).x - b.x).toBe(5)
    const option = await box(page, '[data-part="option"][aria-selected="true"]')
    expect((await box(page, '[data-part="check"]')).x - option.x).toBe(10)
  })

  it('combobox/language: a name with a different direction starts at the start side of the field, and a query too', async () => {
    const page = await client.open()
    for (const [id, side, direction] of [['arabic', 'left', 'rtl'], ['latin', 'right', 'ltr']] as const) {
      const input = `#${id} input`
      expect([await style(page, input, 'direction'), await style(page, input, 'text-align')]).toEqual([direction, side])
      await page.fill(input, '')
      // A query has the direction of the page, thus it starts at the same side.
      expect([await style(page, input, 'direction'), await style(page, input, 'text-align')]).toEqual([direction === 'rtl' ? 'ltr' : 'rtl', 'start'])
    }
  })

  it('combobox/motion: it opens from scale 0.98 with a move and a fade; with reduced motion, it only fades', async () => {
    const page = await client.open()
    /** The first values of the transitions of the list: the scale, the move, and the opacity. */
    const start = async (id: string) => {
      const from = await entrance(page, LIST, () => page.click(`#${id} input`))
      await page.keyboard.press('Escape')
      await page.waitForSelector(LIST, { state: 'detached' })
      return [from.opacity, from.scale, from.translate]
    }
    expect(await start('pointer')).toEqual(['0', '0.98', '0px -4px'])
    expect(await start('reduced')).toEqual(['0', '1', '0px'])
    const system = await client.open({ reducedMotion: 'reduce' })
    await show(system, 'pointer')
    expect(await style(system, LIST, 'transition-duration')).toBe('0.15s')
    // The exit: the time of the transition from the first frame in which the list closes.
    await show(page, 'pointer')
    await page.locator(LIST).evaluate((list) => {
      const exit = new Promise((resolve) => {
        new MutationObserver(() => list.hasAttribute('data-ending-style') && resolve(getComputedStyle(list).transitionDuration)).observe(list, { attributes: true })
      })
      Object.assign(window, { exit })
    })
    await page.keyboard.press('Escape')
    expect(await page.evaluate(() => (window as unknown as { exit: Promise<string> }).exit)).toBe('0.1s')
  })

  it('combobox/screen: at a width of less than 768 px, the search fills the screen and the keyboard goes to its input', async () => {
    const page = await client.open({ width: 390, height: 700, hasTouch: true })
    await page.tap('#pointer [data-part="trigger"]')
    const SCREEN = '[data-part="screen"]'
    await page.waitForSelector(SCREEN)
    await settled(page, SCREEN)
    expect(await box(page, SCREEN)).toEqual({ x: 0, y: 0, width: 390, height: 700 })
    await page.waitForFunction(() => document.activeElement?.getAttribute('data-part') === 'input')
    expect(await style(page, `${SCREEN} input`, 'font-size')).toBe('16px')
    // The input is below the status bar, and the last option scrolls to a place above the home indicator.
    const cdp = await page.context().newCDPSession(page)
    const inputTop = (await box(page, `${SCREEN} input`)).y
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34 } })
    expect((await box(page, `${SCREEN} input`)).y).toBe(inputTop + 47)
    // The arrow keys move an option into view in the same way.
    await page.locator(`${SCREEN} [data-part="option"]`).last().evaluate((option) => option.scrollIntoView({ block: 'nearest' }))
    const last = await page.locator(`${SCREEN} [data-part="option"]`).last().boundingBox()
    expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(700 - 34)
    // The arrow keys also stop above the home indicator.
    await page.locator(`${SCREEN} [data-part="options"]`).evaluate((list) => list.scrollTo(0, 0))
    for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowDown')
    const active = await box(page, `${SCREEN} [data-part="option"]:last-child[data-highlighted]`)
    expect(active.y + active.height).toBeLessThanOrEqual(700 - 34)
    await page.locator(`${SCREEN} [data-part="option"]`).nth(2).tap()
    await page.waitForSelector(SCREEN, { state: 'detached' })
    expect(await page.textContent('#pointer [data-part="trigger"]')).toBe('Option 3')
  })

  it('combobox/disabled, combobox/disabled-focus, and combobox/error: the opacity and the fill, with the focus of the user; the danger border', async () => {
    const page = await client.open()
    expect(await style(page, field('disabled'), 'opacity')).toBe('0.4')
    expect(await style(page, field('disabled'), 'background-color')).toBe('rgb(24, 24, 24)')
    expect(await style(page, field('error'), 'border-top-color')).toBe('rgb(242, 85, 90)')
    // Chrome takes the focus from a native control that becomes disabled.
    const state = () => page.locator('#saves [data-part="input"]').evaluate((input) => [document.activeElement === input, (input as HTMLInputElement).value, input.matches(':disabled')])
    await page.click('#saves [data-part="input"]')
    await page.keyboard.press('Escape')
    await page.waitForSelector(LIST, { state: 'detached' })
    await page.evaluate(() => (window as unknown as { disable: (disabled: boolean) => void }).disable(true))
    await page.waitForSelector(`${field('saves')}[data-disabled]`)
    await page.keyboard.type('x')
    expect([await state(), await style(page, field('saves'), 'opacity')]).toEqual([[true, 'Option 1', false], '0.4'])
    await page.keyboard.press('Tab')
    expect(await state()).toEqual([false, 'Option 1', true])
  })

  // The date picker, the phone field, and the field with more than one value have the same box and the same error.
  it('combobox/error: an error that comes or goes away at the blur does not move a control during the press', async () => {
    await expectOnePress(client, 'combobox', 'input')
  })
})
