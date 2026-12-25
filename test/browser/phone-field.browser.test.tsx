// @vitest-environment node
// The browser test of the Phone field: the real CSS in a real Chrome. Each test name starts with the id of a clause of the
// contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, style } from './harness'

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
    },
    `
import { PhoneField } from '@monorithm/react/components/phone-field'
const one = (props) => <><PhoneField label="Phone number" locale="en-DE" defaultValue="+4930123456" {...props} /><button type="button" className="after">After</button></>
const cells = {
  pointer: one(), touch: one(), rtl: one(), light: one(), reduced: one(), disabled: one({ disabled: true }), error: one({ error: 'Use a different number' }),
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
    await page.evaluate(() => {
      const seen: string[] = []
      Object.assign(window, { seen })
      new MutationObserver(() => {
        const list = document.querySelector('[data-part="list"]')
        if (list?.hasAttribute('data-starting-style')) seen.push([getComputedStyle(list).scale, getComputedStyle(list).translate].join(' '))
      }).observe(document.body, { subtree: true, childList: true, attributes: true })
    })
    await show(page, 'reduced')
    const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen)
    for (const value of seen) expect(value).toMatch(/^(1|none) (0px|none)( 0px)?$/)
  })

  it('phone-field/list: the list has the theme of the field', async () => {
    const page = await client.open()
    await show(page, 'light')
    expect(await style(page, LIST, 'background-color')).toBe('rgb(255, 255, 255)')
  })
})
