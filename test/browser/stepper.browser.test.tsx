// @vitest-environment node
// The browser test of the Stepper: the real CSS and the real focus in a real Chrome. It measures the clauses that jsdom
// cannot compute. Each test name starts with the id of a clause of ir/contracts/stepper.json.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { AT_BLUR, atBlurCells, expectOnePress } from './error-at-blur'
import { box, style } from './harness'

let client: Client

const at = (left: number, top: number, attrs = 'data-density="pointer"') => `${attrs} style="position:absolute;left:${left}px;top:${top}px;width:320px"`

beforeAll(async () => {
  client = await openClient(
    {
      pointer: at(40, 20),
      touch: at(40, 100, 'data-density="touch"'),
      light: at(40, 200, 'data-density="pointer" data-theme="light"'),
      error: at(40, 280),
      lighterror: at(40, 360, 'data-density="pointer" data-theme="light"'),
      off: at(40, 440),
      rtl: at(440, 20, 'data-density="pointer" dir="rtl"'),
      reduced: at(440, 100, 'data-density="pointer" data-motion="reduced"'),
      narrow: at(440, 200, 'data-density="touch"'),
      limit: at(440, 440),
      form: at(840, 20),
      nights: at(840, 100),
      nightstouch: at(840, 180, 'data-density="touch"'),
      hours: at(840, 280),
      ...atBlurCells('stepper', at(840, 360)),
    },
    `
import { useState } from 'react'
import { Stepper } from '@monorithm/react/components/stepper/stepper'
${AT_BLUR}
const one = (props) => <Stepper label="Quantity" min={1} max={9} locale="en" defaultValue={3} {...props} />
const nights = (n) => (n === 1 ? '1 night' : n + ' nights')
const cells = {
  pointer: one({ id: 'quantity', help: 'Up to 9.' }), touch: one(), light: one(), reduced: one(),
  error: one({ error: 'Only 2 are left.' }), lighterror: one({ error: 'Only 2 are left.' }),
  off: one({ disabled: true, disabledReason: 'Select a size first.' }),
  rtl: one({ min: -20, defaultValue: -12, format: (n) => n + ' x 24' }),
  narrow: <div style={{ width: 200 }}>{one({ label: 'The number of guests who sleep in the house', format: (n) => n + ' guests' })}</div>,
  limit: one({ defaultValue: 8 }),
  nights: one({ label: 'Nights', max: 14, defaultValue: 11, format: nights }),
  nightstouch: one({ label: 'Nights', max: 14, defaultValue: 11, format: nights }),
  hours: one({ label: 'Hours', min: 0, max: 10, step: 0.5, defaultValue: 10 }),
  form: <form><a href="#quantity">Go</a>{one({ name: 'quantity' })}<button type="reset">Reset</button></form>,
  ...atBlur('stepper', { of: Stepper, defaultValue: 3 }),
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const control = (id: string) => `#${id} [role="group"]`
const button = (id: string, i: 0 | 1) => `#${id} [data-mono="icon-button"] >> nth=${i}`
const part = (id: string, name: string) => `#${id} [data-part="${name}"]`
const number = (page: Page, id: string) => page.locator(part(id, 'value')).textContent()
const hasFocus = (page: Page, selector: string) => page.locator(selector).evaluate((el) => el === document.activeElement)
/** Waits for the end of the transitions of one cell. */
const still = (page: Page, id: string) =>
  page.waitForFunction((s) => document.querySelector(s)?.getAnimations({ subtree: true }).length === 0, `#${id}`)

describe('Stepper in Chrome', () => {
  it('stepper/target: a button is a square of 32 px for pointer and 44 px for touch, and the control has the same height', async () => {
    const page = await client.open()
    for (const [id, size] of [['pointer', 32], ['touch', 44]] as const) {
      const all = await box(page, control(id))
      const first = await box(page, button(id, 0))
      const last = await box(page, button(id, 1))
      expect([all.height, first.width, first.height, last.width, last.height]).toEqual([size, size, size, size, size])
      expect([first.x, last.x + last.width]).toEqual([all.x, all.x + all.width])
    }
    expect(await style(page, control('touch'), 'touch-action')).toBe('manipulation')
    // Safari has only the property with its prefix.
    expect([await style(page, part('touch', 'value'), 'user-select'), await style(page, part('touch', 'value'), '-webkit-user-select')]).toContain('none')
  })

  it('stepper/value: 14 px or 16 px, the strong weight, tabular figures, and 36 px; the buttons do not move at a step', async () => {
    const page = await client.open()
    for (const [id, size] of [['pointer', '14px'], ['touch', '16px']] as const) {
      expect(await style(page, part(id, 'value'), 'font-size')).toBe(size)
      expect(await style(page, part(id, 'value'), 'font-weight')).toBe('500')
      expect(await style(page, part(id, 'value'), 'font-variant-numeric')).toBe('tabular-nums')
      const before = await box(page, button(id, 0))
      const value = await box(page, part(id, 'value'))
      const text = await box(page, `${part(id, 'value')} bdi`)
      expect(value.width).toBe(36)
      expect(Math.abs(text.x + text.width / 2 - (value.x + value.width / 2))).toBeLessThanOrEqual(0.5)
      await page.click(button(id, 1))
      expect(await number(page, id)).toBe('4')
      expect((await box(page, button(id, 0))).x).toBe(before.x)
    }
    // With a format or a fraction, quick presses at one point stay on the decrease button down to the minimum.
    for (const [id, presses, last] of [['nights', 10, '1 night'], ['nightstouch', 10, '1 night'], ['hours', 20, '0']] as const) {
      const before = await box(page, button(id, 0))
      const widths = new Set<number>()
      for (let i = 0; i < presses; i++) {
        // A point 2 px from the start edge: a move of the button of 2 px loses the press.
        await page.mouse.click(before.x + 2, before.y + before.height / 2)
        widths.add((await box(page, part(id, 'value'))).width)
      }
      expect([await number(page, id), widths.size, (await box(page, button(id, 0))).x]).toEqual([last, 1, before.x])
    }
  })

  it('stepper/look: the line of 1 px is above the hover fill, in the color of each theme, with the radius of the density', async () => {
    const page = await client.open()
    const line = async (id: string) => [await style(page, control(id), 'border-top-width', '::after'), await style(page, control(id), 'border-top-color', '::after')]
    expect(await line('pointer')).toEqual(['1px', await token(page, 'pointer', '--mono-color-role-line')])
    expect(await line('light')).toEqual(['1px', await token(page, 'light', '--mono-color-role-line')])
    expect((await line('pointer'))[1]).not.toBe((await line('light'))[1])
    for (const id of ['pointer', 'touch']) {
      expect(await style(page, control(id), 'border-top-left-radius', '::after')).toBe(await style(page, button(id, 0), 'border-top-left-radius'))
    }
    await page.hover(button('pointer', 1))
    await still(page, 'pointer')
    // The button selects its own hover fill (button/hover).
    const fill = await style(page, button('pointer', 1), 'background-color')
    expect(fill).toMatch(/^rgb\(/)
    // The top edge of the button with the hover fill shows the line, not the fill.
    const hovered = await box(page, button('pointer', 1))
    expect(await pixel(page, hovered.x + hovered.width / 2, hovered.y)).toBe(await token(page, 'pointer', '--mono-color-role-line'))
    expect(await pixel(page, hovered.x + hovered.width / 2, hovered.y + 2)).toBe(fill)
    // The line covers the full control, and the pointer goes through it to the button.
    const all = await box(page, control('pointer'))
    expect([await style(page, control('pointer'), 'width', '::after'), await style(page, control('pointer'), 'height', '::after')]).toEqual([`${all.width}px`, '32px'])
    expect(await style(page, control('pointer'), 'pointer-events', '::after')).toBe('none')
  })

  it('stepper/value and stepper/name: the number has the strong text color and the label the second text color in each theme', async () => {
    const page = await client.open()
    for (const id of ['pointer', 'light']) {
      expect(await style(page, part(id, 'value'), 'color')).toBe(await token(page, id, '--mono-color-role-fg-strong'))
      expect(await style(page, part(id, 'label'), 'color')).toBe(await token(page, id, '--mono-color-role-fg-2'))
    }
  })

  it('stepper/focus: a key shows the ring of 2 px on the button, 2 px from it; a pointer press shows no ring', async () => {
    const page = await client.open()
    await page.click(button('pointer', 1))
    expect(await style(page, button('pointer', 1), 'outline-style')).toBe('none')
    await page.keyboard.press('Shift+Tab')
    const first = button('pointer', 0)
    expect(await hasFocus(page, first)).toBe(true)
    expect(await Promise.all(['outline-style', 'outline-width', 'outline-offset', 'outline-color'].map((p) => style(page, first, p)))).toEqual([
      'solid', '2px', '2px', await token(page, 'pointer', '--mono-color-role-ring'),
    ])
    // The ring ends 4 px from the button. It does not cover the text of the number, also when the text is wide.
    for (const id of ['pointer', 'touch', 'nights', 'nightstouch', 'narrow']) {
      const [start, text, end] = await Promise.all([button(id, 0), `${part(id, 'value')} bdi`, button(id, 1)].map((s) => box(page, s)))
      if (!start || !text || !end) throw new Error('No box')
      expect(text.x - (start.x + start.width)).toBeGreaterThanOrEqual(4)
      expect(end.x - (text.x + text.width)).toBeGreaterThanOrEqual(4)
    }
  })

  it('stepper/keyboard: after a press with Enter that arrives at the limit, the focus stays on the button', async () => {
    const page = await client.open()
    await page.focus(button('limit', 1))
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    expect([await number(page, 'limit'), await hasFocus(page, button('limit', 1))]).toEqual(['9', true])
    await still(page, 'limit')
    // stepper/limits: only the button of that direction has the disabled opacity.
    expect([await style(page, button('limit', 1), 'opacity'), await style(page, button('limit', 0), 'opacity')]).toEqual(['0.4', '1'])
  })

  it('stepper/keyboard: a link to the id and focus() go to the first button; a press on the number does not move the focus', async () => {
    const page = await client.open()
    await page.focus('#form a')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.activeElement?.closest('#pointer') !== null)
    expect(await hasFocus(page, button('pointer', 0))).toBe(true)
    await page.locator(control('touch')).evaluate((el) => (el as HTMLElement).focus())
    expect(await hasFocus(page, button('touch', 0))).toBe(true)
    await page.focus(button('touch', 1))
    await page.click(part('touch', 'value'))
    expect(await hasFocus(page, button('touch', 1))).toBe(true)
  })

  it('stepper/direction: in right-to-left, the label and the decrease button are at the right, and the digits keep their sequence', async () => {
    const page = await client.open()
    const [label, first, value, last] = await Promise.all([part('rtl', 'label'), button('rtl', 0), part('rtl', 'value'), button('rtl', 1)].map((s) => box(page, s)))
    if (!label || !first || !value || !last) throw new Error('No box')
    expect(label.x).toBeGreaterThan(first.x)
    expect(label.x + label.width).toBe(440 + 320)
    expect(first.x).toBeGreaterThan(value.x)
    expect(value.x).toBeGreaterThan(last.x)
    expect(await page.locator(`${part('rtl', 'value')} bdi`).evaluate((el) => {
      const node = el.firstChild as Text
      const left = (i: number) => {
        const range = document.createRange()
        range.setStart(node, i)
        range.setEnd(node, i + 1)
        return range.getBoundingClientRect().left
      }
      return [node.data, left(0) < left(1), left(1) < left(node.length - 1)]
    })).toEqual(['-12 x 24', true, true])
  })

  it('stepper/motion: a button has the press scale; with reduced motion it has no scale, and the number has no motion', async () => {
    const page = await client.open()
    const scale = async (id: string) => {
      await page.hover(button(id, 1))
      await page.mouse.down()
      await still(page, id)
      const pressed = await style(page, button(id, 1), 'scale')
      await page.mouse.up()
      return pressed
    }
    expect(await scale('pointer')).toBe(await token(page, 'pointer', '--mono-scale-press-icon', 'scale'))
    expect(await scale('reduced')).toBe('1')
    expect(await style(page, part('pointer', 'value'), 'transition-duration')).toBe('0s')
    const calm = await client.open({ reducedMotion: 'reduce' })
    await calm.hover(button('pointer', 1))
    await calm.mouse.down()
    await still(calm, 'pointer')
    expect(await style(calm, button('pointer', 1), 'scale')).toBe('1')
  })

  it('stepper/error: the danger line, and the icon of 14 px 6 px before the text, 6 px below the row, in each theme', async () => {
    const page = await client.open()
    for (const id of ['error', 'lighterror']) {
      expect(await style(page, control(id), 'border-top-color', '::after')).toBe(await token(page, id, '--mono-color-role-danger'))
      expect(await style(page, part(id, 'error'), 'color')).toBe(await token(page, id, '--mono-color-role-danger-text'))
    }
    const icon = await box(page, `${part('error', 'error-icon')} svg`)
    const text = await box(page, `${part('error', 'error')} > span:last-child`)
    const row = await box(page, control('error'))
    expect([icon.width, icon.height, text.x - (icon.x + icon.width), text.y - (row.y + row.height)]).toEqual([14, 14, 6, 6])
  })

  it('stepper/error: an error that comes or goes away at the blur does not move a control during the press', async () => {
    await expectOnePress(client, 'stepper', 'button >> nth=0')
  })

  it('stepper/disabled: the buttons, the number, and the line have the disabled opacity one time', async () => {
    const page = await client.open()
    const opacity = (selector: string, pseudo?: string) => style(page, selector, 'opacity', pseudo)
    expect([
      await opacity(button('off', 0)), await opacity(part('off', 'value')), await opacity(button('off', 1)), await opacity(control('off'), '::after'),
    ]).toEqual(['0.4', '0.4', '0.4', '0.4'])
    expect([await opacity(control('off')), await opacity('#off [data-mono="stepper"]'), await opacity(part('off', 'help'))]).toEqual(['1', '1', '1'])
  })

  it('stepper/look and stepper/form: a long label goes to a second line; a reset brings the first number back', async () => {
    const page = await client.open()
    const label = await box(page, part('narrow', 'label'))
    const all = await box(page, control('narrow'))
    const value = await box(page, part('narrow', 'value'))
    expect(label.height).toBeGreaterThan(all.height)
    expect(all.x - (label.x + label.width)).toBeGreaterThanOrEqual(12)
    expect(all.width).toBe(44 + value.width + 44)
    expect(all.x + all.width).toBe(440 + 200)
    await page.click(button('form', 1))
    const sent = () => page.locator('#form form').evaluate((el) => new FormData(el as HTMLFormElement).get('quantity'))
    expect(await sent()).toBe('4')
    await page.click('#form [type="reset"]')
    await page.waitForFunction(() => document.querySelector('#form [data-part="value"]')?.textContent === '3')
    expect(await sent()).toBe('3')
  })
})

/** The color of one pixel of the page, as the text of a computed color. */
async function pixel(page: Page, x: number, y: number): Promise<string> {
  const image = await page.screenshot({ clip: { x: Math.floor(x), y: Math.floor(y), width: 1, height: 1 } })
  return page.evaluate(async (data) => {
    const picture = new Image()
    picture.src = `data:image/png;base64,${data}`
    await picture.decode()
    const context = document.createElement('canvas').getContext('2d')
    if (!context) throw new Error('No 2D context')
    context.drawImage(picture, 0, 0)
    return `rgb(${[...context.getImageData(0, 0, 1, 1).data].slice(0, 3).join(', ')})`
  }, image.toString('base64'))
}

/** The computed value of a token in a cell. */
function token(page: Page, id: string, name: string, property = 'color'): Promise<string> {
  return page.locator(`#${id}`).evaluate((el, [n, p]) => {
    const probe = document.createElement('div')
    probe.style.setProperty(p, `var(${n})`)
    el.append(probe)
    const value = getComputedStyle(probe).getPropertyValue(p)
    probe.remove()
    return value
  }, [name, property] as const)
}
