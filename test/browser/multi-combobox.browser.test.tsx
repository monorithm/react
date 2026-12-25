// @vitest-environment node
// The browser test of the Multi-combobox: the real CSS in a real Chrome. Each test name starts with the id of a clause of
// the contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, entrance, style } from './harness'

let client: Client

const at = (left: number, top: number, attrs = 'data-density="pointer"') => `${attrs} style="position:absolute;width:300px;left:${left}px;top:${top}px"`

beforeAll(async () => {
  client = await openClient(
    {
      empty: at(20, 20),
      pointer: at(340, 20),
      // Two chips, the input, and the button of the touch density need more than 300 px for one line.
      touch: 'data-density="touch" style="position:absolute;width:420px;left:20px;top:500px"',
      rtl: at(980, 20, 'data-density="pointer" dir="rtl"'),
      light: at(20, 300, 'data-density="pointer" data-theme="light"'),
      reduced: at(340, 300, 'data-density="pointer" data-motion="reduced"'),
      disabled: at(660, 300),
      error: at(980, 300),
      saves: at(660, 500),
    },
    `
import { useState } from 'react'
import { MultiCombobox } from '@monorithm/react/components/multi-combobox'
const options = ['North', 'East', 'South', 'West', 'A long name of a region of the country'].map((label) => ({ value: label, label }))
const one = (props) => <><MultiCombobox label="Regions" options={options} defaultValue={['North', 'East']} {...props} /><button type="button" className="after">After</button></>
// An app that disables the field while it saves.
const Saves = () => { const [disabled, setDisabled] = useState(false); window.disable = setDisabled; return one({ disabled }) }
const cells = {
  saves: <Saves />,
  empty: one({ defaultValue: [] }), pointer: one({ defaultValue: ['North', 'A long name of a region of the country', 'East', 'West'] }), touch: one(), rtl: one(), light: one(), reduced: one(),
  disabled: one({ disabled: true }), error: one({ error: 'Select a region' }),
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const LIST = '[data-mono="combobox"] [data-part="list"]'
const part = (id: string, name: string) => `#${id} [data-part="${name}"]`
async function show(page: Page, id: string) {
  await page.click(part(id, 'input'))
  await page.waitForFunction((s) => {
    const list = document.querySelector(s)
    return list !== null && !list.hasAttribute('data-starting-style') && list.getAnimations().length === 0
  }, LIST)
}

describe.concurrent('MultiCombobox in Chrome', () => {
  it('multi-combobox/field: with one line, the box is 32 px for pointer and 44 px for touch', async () => {
    const page = await client.open()
    for (const [id, height] of [['empty', 32], ['rtl', 32], ['light', 32], ['touch', 44]] as const) expect((await box(page, part(id, 'box'))).height).toBe(height)
    expect(await style(page, part('light', 'box'), 'background-color')).toBe('rgb(255, 255, 255)')
  })

  it('multi-combobox/chip: 24 px for pointer and 30 px for touch; the box grows, and no chip is wider than the box', async () => {
    const page = await client.open()
    const outer = await box(page, part('pointer', 'box'))
    expect(outer.height).toBeGreaterThan(60)
    expect((await box(page, part('pointer', 'chip'))).height).toBe(24)
    expect((await box(page, part('touch', 'chip'))).height).toBe(30)
    for (const chip of await page.locator(part('pointer', 'chip')).all()) {
      const b = await chip.boundingBox()
      expect((b?.x ?? 0) + (b?.width ?? 0)).toBeLessThanOrEqual(outer.x + outer.width)
    }
    expect(await style(page, part('pointer', 'chip'), 'background-color')).toBe('rgb(37, 37, 37)')
  })

  it('multi-combobox/chip: 4 px before the first chip, 8 px between two chips, and 4 px before the input, also in right-to-left', async () => {
    const page = await client.open()
    // A chip of a disabled field has no remove button. The number of the other values has the same look.
    for (const id of ['touch', 'rtl', 'disabled']) {
      const outer = await box(page, part(id, 'box'))
      const [first, second] = await Promise.all((await page.locator(part(id, 'chip')).all()).map((chip) => chip.boundingBox()))
      const input = await box(page, part(id, 'input'))
      if (!first || !second) throw new Error('No chips')
      const end = (b: { x: number; width: number }) => b.x + b.width
      // The line of the box is 1 px.
      const spaces = id === 'rtl' ? [end(outer) - 1 - end(first), first.x - end(second), second.x - end(input)] : [first.x - outer.x - 1, second.x - end(first), input.x - end(second)]
      expect(spaces.map((space) => Math.round(space))).toEqual([4, 8, 4])
    }
  })

  it('multi-combobox/remove: the target is 24 px for pointer and 44 px for touch, and it does not go over the next chip', async () => {
    const page = await client.open()
    expect(await style(page, part('pointer', 'remove'), 'height', '::after')).toBe('24px')
    expect(await style(page, part('touch', 'remove'), 'height', '::after')).toBe('44px')
    expect(await style(page, part('touch', 'remove'), 'inset-inline-end', '::after')).toBe('0px')
    await page.click(part('touch', 'remove'))
    expect(await page.locator(part('touch', 'chip')).allTextContents()).toEqual(['East'])
  })

  it('multi-combobox/checkbox: 16 px at the start side; the accent fill and a check when it is selected', async () => {
    const page = await client.open()
    await show(page, 'rtl')
    const on = '[data-part="option"][aria-selected="true"]'
    const off = '[data-part="option"][aria-selected="false"]'
    const mark = await box(page, `${on} [data-part="checkbox"]`)
    const row = await box(page, on)
    expect([mark.width, mark.height]).toEqual([16, 16])
    expect(row.x + row.width - (mark.x + mark.width)).toBe(10)
    expect(await style(page, `${on} [data-part="checkbox"]`, 'background-color')).toBe('rgb(92, 163, 255)')
    expect(await style(page, `${on} [data-part="checkbox"] svg`, 'visibility')).toBe('visible')
    expect(await style(page, `${off} [data-part="checkbox"]`, 'background-color')).toBe('rgb(20, 20, 20)')
    expect(await style(page, `${off} [data-part="checkbox"] svg`, 'visibility')).toBe('hidden')
  })

  it('multi-combobox/direction: in right-to-left, the first chip is at the right, and its remove button is at the left of the name', async () => {
    const page = await client.open()
    const [first, second] = await Promise.all([0, 1].map((i) => page.locator(part('rtl', 'chip')).nth(i).boundingBox()))
    expect(first?.x ?? 0).toBeGreaterThan(second?.x ?? 0)
    expect((await box(page, part('rtl', 'remove'))).x - (first?.x ?? 0)).toBe(2)
  })

  it('multi-combobox/keyboard: the focus shows on the box; the arrow moves the focus to a chip with the focus ring; Tab goes out', async () => {
    const page = await client.open()
    await show(page, 'light')
    await page.waitForFunction((s) => document.querySelector(s)?.getAnimations().length === 0, part('light', 'box'))
    expect(await style(page, part('light', 'box'), 'border-top-color')).toBe('rgb(31, 111, 224)')
    await page.keyboard.press('ArrowLeft')
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('East')
    expect(await style(page, '[data-part="chip"]:focus', 'outline-width')).toBe('2px')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.className)).toBe('after')
    await page.waitForSelector(LIST, { state: 'detached' })
  })

  it('multi-combobox/motion: with reduced motion, the list only fades', async () => {
    const page = await client.open()
    const from = await entrance(page, LIST, () => page.click(part('reduced', 'input')))
    expect([from.opacity, from.scale, from.translate]).toEqual(['0', '1', '0px'])
  })

  it('multi-combobox/screen: on a phone, a tap opens the search on the full screen', async () => {
    const page = await client.open({ width: 390, height: 700, hasTouch: true })
    await page.tap(part('empty', 'trigger'))
    await page.waitForSelector('[data-part="screen"]')
    expect(await box(page, '[data-part="screen"]')).toEqual({ x: 0, y: 0, width: 390, height: 700 })
    await page.locator('[data-part="option"]').nth(1).tap()
    await page.getByRole('button', { name: 'Done' }).tap()
    await page.waitForSelector('[data-part="screen"]', { state: 'detached' })
    expect(await page.locator(part('empty', 'chip')).allTextContents()).toEqual(['East'])
  })

  it('multi-combobox/layer: when a selection makes the box higher, a press on a remove button in the box still arrives', async () => {
    const page = await client.open()
    await show(page, 'empty')
    for (const name of ['North', 'A long name of a region of the country', 'East']) await page.getByRole('option', { name, exact: true }).click()
    const height = (await box(page, part('empty', 'box'))).height
    expect(height).toBeGreaterThan(32)
    const last = page.locator(part('empty', 'remove')).last()
    const target = await last.boundingBox()
    await page.mouse.click((target?.x ?? 0) + (target?.width ?? 0) / 2, (target?.y ?? 0) + (target?.height ?? 0) / 2)
    expect(await page.locator(part('empty', 'chip')).allTextContents()).toEqual(['North', 'A long name of a region of the country'])
    expect(await page.locator(LIST).count()).toBe(1)
  })

  it('multi-combobox/disabled and multi-combobox/error: the disabled opacity; the danger border', async () => {
    const page = await client.open()
    expect(await style(page, part('disabled', 'box'), 'opacity')).toBe('0.4')
    expect(await style(page, part('error', 'box'), 'border-top-color')).toBe('rgb(242, 85, 90)')
  })

  it('multi-combobox/disabled-focus: when the remove button with the focus goes away, the input gets the focus', async () => {
    const page = await client.open()
    const state = () => page.locator('#saves input').first().evaluate((input) => [document.activeElement === input, input.matches(':disabled')])
    await page.locator(part('saves', 'remove')).last().focus()
    await page.evaluate(() => (window as unknown as { disable: (disabled: boolean) => void }).disable(true))
    await page.waitForSelector(`${part('saves', 'box')}[data-disabled]`)
    await page.keyboard.press('Backspace')
    expect([await state(), await page.locator(part('saves', 'chip')).count()]).toEqual([[true, false], 2])
    await page.keyboard.press('Tab')
    expect(await state()).toEqual([false, true])
  })
})
