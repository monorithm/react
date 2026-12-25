// @vitest-environment node
// The browser test of the Combobox: the real CSS in a real Chrome. Each test name starts with the id of a clause of the
// contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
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
    },
    `
import { Combobox } from '@monorithm/react/components/combobox'
const options = Array.from({ length: 12 }, (_, i) => ({ value: 'v' + i, label: 'Option ' + (i + 1), path: 'Group ' + (i % 3), locked: i === 1 ? 'Approval needed' : undefined }))
const one = (props) => <><Combobox label="Category" options={options} placeholder="Search" container={undefined} {...props} /><button type="button" className="after">After</button></>
const cells = {
  pointer: one(), touch: one(), light: one(), rtl: one({ defaultValue: 'v0' }), reduced: one(), bottom: one(),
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
    await page.locator(`${SCREEN} [data-part="option"]`).nth(2).tap()
    await page.waitForSelector(SCREEN, { state: 'detached' })
    expect(await page.textContent('#pointer [data-part="trigger"]')).toBe('Option 3')
  })

  it('combobox/disabled and combobox/error: the disabled opacity and fill; the danger border', async () => {
    const page = await client.open()
    expect(await style(page, field('disabled'), 'opacity')).toBe('0.4')
    expect(await style(page, field('disabled'), 'background-color')).toBe('rgb(24, 24, 24)')
    expect(await style(page, field('error'), 'border-top-color')).toBe('rgb(242, 85, 90)')
  })
})
