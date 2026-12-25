// @vitest-environment node
// The browser test of the Phone field: the real CSS in a real Chrome. Each test name starts with the id of a clause of the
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
      rtl: at(660, 20, 'data-density="pointer" dir="rtl"'),
      light: at(980, 20, 'data-density="pointer" data-theme="light"'),
      reduced: at(20, 200, 'data-density="pointer" data-motion="reduced"'),
      disabled: at(340, 200),
      error: at(660, 200),
      press: at(980, 200),
      saves: at(20, 380),
      arabic: at(340, 380, 'data-density="pointer" dir="rtl"'),
    },
    `
import { useState } from 'react'
import { PhoneField } from '@monorithm/react/components/phone-field'
const pressed = (event) => { event.currentTarget.dataset.pressed = '' }
const one = (props) => <><PhoneField label="Phone number" locale="en-DE" defaultValue="+4930123456" {...props} /><button type="button" className="after" onClick={pressed}>After</button></>
// An app that disables the field while it saves.
const Saves = () => { const [disabled, setDisabled] = useState(false); window.disable = setDisabled; return one({ disabled }) }
const cells = {
  saves: <Saves />,
  pointer: one(), touch: one(), rtl: one(), light: one(), reduced: one(), disabled: one({ disabled: true }), error: one({ error: 'Use a different number' }),
  press: one({ defaultValue: '+4930', help: '' }),
  arabic: one({ messages: { example: (_, example) => '\\u0645\\u062b\\u0627\\u0644: ' + example } }),
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const LIST = '[data-part="list"][data-mono="phone-field"]'
const part = (id: string, name: string) => `#${id} [data-part="${name}"]`
async function show(page: Page, id: string, list = LIST) {
  await page.click(part(id, 'country'))
  await page.waitForFunction((s) => {
    const element = document.querySelector(s)
    return element !== null && !element.hasAttribute('data-starting-style') && element.getAnimations().length === 0
  }, list)
}

describe.concurrent('PhoneField in Chrome', () => {
  it('phone-field/density: 32 px and 14 px for pointer, 44 px and 16 px for touch', async () => {
    const page = await client.open()
    for (const [id, height, size] of [['pointer', 32, '14px'], ['touch', 44, '16px']] as const) {
      expect((await box(page, part(id, 'box'))).height).toBe(height)
      expect(await style(page, part(id, 'input'), 'font-size')).toBe(size)
      expect(await style(page, part(id, 'country'), 'font-size')).toBe(size)
    }
  })

  it('phone-field/country-button: the full height of the box, with a line of 1 px at its end side', async () => {
    const page = await client.open()
    expect((await box(page, part('pointer', 'country'))).height).toBe(30)
    expect((await box(page, part('touch', 'country'))).height).toBe(42)
    expect(await style(page, part('pointer', 'country'), 'border-right-width')).toBe('1px')
    expect(await style(page, part('rtl', 'country'), 'border-left-width')).toBe('1px')
    expect(await style(page, part('rtl', 'country'), 'border-right-width')).toBe('0px')
  })

  it('phone-field/country-button: the keyboard focus shows a ring in the button, and the box has the focus border', async () => {
    const page = await client.open()
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-part'))).toBe('country')
    expect(await style(page, part('pointer', 'country'), 'outline-style')).toBe('solid')
    expect(await style(page, part('pointer', 'country'), 'outline-width')).toBe('2px')
    expect(await style(page, part('pointer', 'country'), 'outline-offset')).toBe('-2px')
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-part'))).toBe('input')
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.className)).toBe('after')
  })

  it('phone-field/direction: the button is at the right in a right-to-left layout, and the number keeps its sequence', async () => {
    const page = await client.open()
    const [button, input] = [await box(page, part('rtl', 'country')), await box(page, part('rtl', 'input'))]
    expect(button.x).toBeGreaterThanOrEqual(input.x + input.width - 1)
    expect(await style(page, part('rtl', 'input'), 'direction')).toBe('ltr')
    expect(await style(page, part('rtl', 'input'), 'text-align')).toBe('right')
    expect(await style(page, part('rtl', 'country bdi'.split(' ')[0] as string), 'direction')).toBe('rtl')
    expect(await page.locator(`${part('rtl', 'country')} bdi`).evaluate((e) => getComputedStyle(e).direction)).toBe('ltr')
    // The groups of the example go from left to right, also after a right-to-left word.
    const places = await page.locator(part('arabic', 'help')).evaluate((help) => {
      const text = document.createTreeWalker(help, NodeFilter.SHOW_TEXT).nextNode() as Text
      return [...text.data.matchAll(/\d+/g)].map((group) => {
        const range = document.createRange()
        range.setStart(text, group.index)
        range.setEnd(text, group.index + group[0].length)
        return range.getBoundingClientRect().x
      })
    })
    expect(places.length).toBeGreaterThan(1)
    expect(places).toEqual(places.toSorted((a, b) => a - b))
    await show(page, 'rtl')
    const list = await box(page, LIST)
    expect(Math.abs(list.x + list.width - (button.x + button.width))).toBeLessThanOrEqual(1)
  })

  it('phone-field/screen: a popover of 320 px, 4 px from the box, with the focus in the search', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    const [list, outer] = [await box(page, LIST), await box(page, part('pointer', 'box'))]
    expect(list.width).toBe(320)
    expect(list.y - (outer.y + outer.height)).toBeGreaterThanOrEqual(3)
    expect(list.y - (outer.y + outer.height)).toBeLessThanOrEqual(5)
    expect(list.y + list.height).toBeLessThanOrEqual(720)
    await page.keyboard.type('switz')
    await page.keyboard.press('Enter')
    await page.waitForSelector(LIST, { state: 'detached' })
    expect(await page.textContent(part('pointer', 'country'))).toBe('CH +41')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-part'))).toBe('input')
  })

  it('phone-field/screen: a tap on a phone opens a full-screen search', async () => {
    const page = await client.open({ width: 390, height: 780, hasTouch: true })
    await show(page, 'pointer', '[data-part="screen"]')
    const full = await box(page, '[data-part="screen"]')
    expect([full.x, full.y, full.width, full.height]).toEqual([0, 0, 390, 780])
    await page.waitForFunction(() => document.activeElement?.matches('[data-part="screen"] input'))
    await page.keyboard.type('+41')
    await page.locator('[data-part="option"]').first().tap()
    await page.waitForSelector('[data-part="screen"]', { state: 'detached' })
    expect(await page.textContent(part('pointer', 'country'))).toBe('CH +41')
  })

  it('phone-field/error-text, phone-field/disabled: the danger border, and the disabled opacity', async () => {
    const page = await client.open()
    expect(await style(page, part('error', 'box'), 'border-top-color')).not.toBe(await style(page, part('pointer', 'box'), 'border-top-color'))
    expect(Number(await style(page, part('disabled', 'box'), 'opacity'))).toBeLessThan(1)
    await page.click(part('disabled', 'country'), { force: true })
    expect(await page.locator(LIST).count()).toBe(0)
  })

  it('phone-field/motion: with reduced motion, the list only fades', async () => {
    const page = await client.open()
    const start = async (id: string) => {
      const from = await entrance(page, LIST, () => page.click(part(id, 'country')))
      await page.keyboard.press('Escape')
      await page.waitForSelector(LIST, { state: 'detached' })
      return [from.opacity, from.scale, from.translate]
    }
    expect(await start('pointer')).toEqual(['0', '0.98', '0px -4px'])
    expect(await start('reduced')).toEqual(['0', '1', '0px'])
  })

  it('phone-field/field-focus: with the list open, a press on a different control closes the list, and the focus stays there', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    await page.click('#light .after')
    await page.waitForSelector(LIST, { state: 'detached' })
    await page.waitForTimeout(100)
    expect(await page.evaluate(() => document.activeElement?.closest('[id]')?.id)).toBe('light')
  })

  it('phone-field/error-timing: the error shows after the press, thus it does not take the click away', async () => {
    const page = await client.open()
    await page.click(part('press', 'input'))
    const next = await box(page, '#press .after')
    await page.mouse.move(next.x + 10, next.y + 2)
    await page.mouse.down()
    await page.waitForTimeout(100)
    expect(await page.locator(part('press', 'error')).count()).toBe(0)
    await page.mouse.up()
    expect(await page.getAttribute('#press .after', 'data-pressed')).toBe('')
    await page.waitForSelector(part('press', 'error'))
    expect((await box(page, '#press .after')).y).toBeGreaterThan(next.y)
  })

  it('phone-field/disabled-focus: the input and the button keep the focus when the field becomes disabled', async () => {
    const page = await client.open()
    const disable = (disabled: boolean) => page.evaluate((off) => (window as unknown as { disable: (disabled: boolean) => void }).disable(off), disabled)
    for (const name of ['input', 'country']) {
      const state = () => page.locator(part('saves', name)).evaluate((control) => [document.activeElement === control, control.matches(':disabled')])
      await page.locator(part('saves', name)).focus()
      await disable(true)
      await page.waitForSelector(`${part('saves', 'box')}[data-disabled]`)
      await page.keyboard.type('1')
      expect([await state(), await page.inputValue(part('saves', 'input'))]).toEqual([[true, false], '30 123456'])
      await page.locator('#saves .after').focus()
      expect(await state()).toEqual([false, true])
      await disable(false)
      await page.waitForSelector(`${part('saves', 'box')}:not([data-disabled])`)
    }
  })

  it('phone-field/list: the list has the theme of the field', async () => {
    const page = await client.open()
    await show(page, 'light')
    expect(await style(page, LIST, 'background-color')).toBe('rgb(255, 255, 255)')
  })
})
