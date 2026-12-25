// @vitest-environment node
// The browser test of the Option group: the real CSS and the real React in a real Chrome. It measures the clauses that
// jsdom cannot compute. Each test name starts with the id of a clause of the contract option-group.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, style } from './harness'

let client: Client

const at = (left: number, top: number, attrs = 'data-density="pointer"', width = 500) =>
  `${attrs} style="position:absolute;left:${left}px;top:${top}px;width:${width}px"`

beforeAll(async () => {
  client = await openClient(
    {
      pointer: at(20, 20),
      touch: at(20, 120, 'data-density="touch"'),
      light: at(20, 240, 'data-density="pointer" data-theme="light"'),
      error: at(20, 340),
      off: at(20, 440),
      form: at(20, 540),
      rtl: at(640, 20, 'data-density="pointer" dir="rtl"'),
      narrow: at(640, 120, 'data-density="touch"', 200),
      reduced: at(640, 440, 'data-density="pointer" data-motion="reduced"'),
      late: at(640, 540),
      long: at(20, 660, 'data-density="touch"', 280),
      weights: at(640, 660),
      last: at(20, 860),
      first: at(640, 860),
      gone: at(20, 960),
    },
    `
import { useState } from 'react'
import { OptionGroup } from '@monorithm/react/components/option-group'
const sizes = [
  { value: 's', label: 'S' },
  { value: 'm', label: 'Medium' },
  { value: 'l', label: 'Large' },
  { value: 'xl', label: 'Extra large', disabled: true, disabledReason: 'Not in stock' },
]
const one = (props) => <OptionGroup label="Size" options={sizes} defaultValue="m" help="Extra large is not in stock." {...props} />
const words = [{ value: 'room', label: 'Two single beds and one sofa bed in the living room' }, { value: '1', label: '1' }]
// With the fonts of some systems, the strong weight of these texts is narrower than the regular weight.
const han = ['\\u5927', '\\u4e2d\\u53f7', '\\u7279\\u5927\\u53f7', '\\u5c0f\\u3055\\u3044'].map((label) => ({ value: label, label }))
function Gone() {
  const [options, setOptions] = useState(sizes)
  window.keep = (values) => setOptions(sizes.filter((o) => values.includes(o.value)))
  return one({ options, defaultValue: undefined })
}
const cells = {
  long: one({ options: words, defaultValue: undefined }), weights: one({ options: han, defaultValue: undefined }), gone: <Gone />,
  last: one({ defaultValue: 'xl' }), first: one({ defaultValue: 'xl', options: [...sizes].reverse() }),
  pointer: one(), touch: one(), light: one(), rtl: one(), narrow: one(), reduced: one(),
  error: one({ error: 'Select a different size.' }),
  off: one({ disabled: true, disabledReason: 'Select a color first.' }),
  form: <form>{one({ name: 'size', defaultValue: undefined, required: true })}<button type="submit">Send</button><button type="reset">Reset</button></form>,
  late: <><a href="#late-size">Go to the size</a>{one({ id: 'late-size', defaultValue: undefined, options: [...sizes].reverse() })}<button type="button">After</button></>,
}
document.addEventListener('submit', (e) => { e.preventDefault(); window.sent = [...new FormData(e.target)].join() })
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const option = (id: string, name: string) => `#${id} [role="radio"]:has(:text-is("${name}"))`
const group = (id: string) => `#${id} [role="radiogroup"]`
const css = (page: Page, selector: string, ...props: string[]) => Promise.all(props.map((p) => style(page, selector, p)))
const focused = (page: Page) => page.evaluate(() => document.activeElement?.querySelector('[data-part="text"] > span')?.textContent ?? document.activeElement?.textContent)
const checked = (page: Page, id: string) =>
  page.locator(`#${id} [role="radio"][aria-checked="true"]`).evaluateAll((all) => all.map((el) => el.querySelector('[data-part="text"] > span')?.textContent))
/** Waits for the end of the change of color. */
const still = (page: Page, id: string) =>
  page.waitForFunction((s) => document.querySelector(s)?.getAnimations({ subtree: true }).length === 0, `#${id}`)

// Each test has its own page. Thus the tests run at the same time.
describe.concurrent('Option group in Chrome', () => {
  it('option-group/target: 32 px for pointer, 44 px for touch on each axis, and the text of the density', async () => {
    const page = await client.open()
    expect((await box(page, option('pointer', 'S'))).height).toBe(32)
    const touch = await box(page, option('touch', 'S'))
    expect(touch.height).toBe(44)
    // The text 1 with its padding is narrower than the minimum. Thus the width comes from the minimum.
    expect((await box(page, option('long', '1'))).width).toBe(44)
    expect([await style(page, option('pointer', 'S'), 'font-size'), await style(page, option('touch', 'S'), 'font-size')]).toEqual(['14px', '16px'])
    expect(await css(page, option('pointer', 'S'), 'padding-left', 'padding-right', 'border-top-width')).toEqual(['16px', '16px', '1px'])
    // A press at the edge of the box selects the option: the full box is the target.
    await page.mouse.click(touch.x + 3, touch.y + touch.height / 2)
    expect(await checked(page, 'touch')).toEqual(['S'])
  })

  it('option-group/wrap: the options go to the next line, with 8 px on each axis; the label and the help are 10 px away', async () => {
    const page = await client.open()
    const boxes = await page.locator('#narrow [role="radio"]').evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON() as DOMRect))
    const [s, m, l] = boxes as [DOMRect, DOMRect, DOMRect]
    expect(m.y).toBe(s.y)
    expect(m.x - (s.x + s.width)).toBeCloseTo(8, 1)
    expect(l.y - (s.y + s.height)).toBeCloseTo(8, 1)
    expect(new Set(boxes.map((b) => b.height))).toEqual(new Set([44]))
    const [label, options, help] = [await box(page, '#narrow [data-part="label"]'), await box(page, group('narrow')), await box(page, '#narrow [data-part="help"]')]
    expect(options.y - (label.y + label.height)).toBeCloseTo(10, 1)
    expect(help.y - (options.y + options.height)).toBeCloseTo(10, 1)
    // A text that is too long for the line stays in its box, on one line.
    const [cell, long] = [await box(page, '#long'), await box(page, '#long [role="radio"]')]
    expect([long.x, long.width, long.height]).toEqual([cell.x, cell.width, 44])
    // The text starts and ends at the padding of the box, and an ellipsis shows that it continues.
    const text = '#long [data-part="text"] > span'
    const shown = await box(page, text)
    expect(shown.x - long.x).toBeCloseTo(17, 1)
    expect(long.x + long.width - (shown.x + shown.width)).toBeCloseTo(17, 1)
    expect(await css(page, text, 'text-overflow', 'overflow-x')).toEqual(['ellipsis', 'clip'])
    expect(await page.locator(group('long')).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  })

  it('option-group/selected-sign: the colors of the two themes; the change of weight does not change the width', async () => {
    const page = await client.open()
    // The value of a role in the theme of the cell, as the browser computes it.
    const role = (id: string, name: string) =>
      page.locator(`#${id}`).evaluate((el, n) => {
        const probe = el.appendChild(document.createElement('i'))
        probe.style.color = `var(--mono-color-role-${n})`
        const color = getComputedStyle(probe).color
        probe.remove()
        return color
      }, name)
    for (const id of ['pointer', 'light']) {
      expect(await css(page, option(id, 'Medium'), 'border-top-color', 'background-color', 'color', 'font-weight')).toEqual([
        await role(id, 'accent'), await role(id, 'accent-soft'), await role(id, 'fg-strong'), '500',
      ])
      expect(await css(page, option(id, 'S'), 'border-top-color', 'background-color', 'color', 'font-weight')).toEqual([
        await role(id, 'line'), 'rgba(0, 0, 0, 0)', await role(id, 'fg'), '400',
      ])
    }
    expect(await role('pointer', 'accent-soft')).not.toBe(await role('light', 'accent-soft'))
    const widths = (id: string) => page.locator(`#${id} [role="radio"]`).evaluateAll((all) => all.map((el) => el.getBoundingClientRect().width))
    const before = await widths('pointer')
    await page.click(option('pointer', 'Large'))
    expect(await style(page, option('pointer', 'Large'), 'font-weight')).toBe('500')
    expect(await widths('pointer')).toEqual(before)
    // Also when the strong weight is narrower than the regular weight.
    const start = await widths('weights')
    for (const one of await page.locator('#weights [role="radio"]').all()) {
      await one.click()
      expect(await widths('weights')).toEqual(start)
    }
  })

  it('option-group/selected-sign: in forced colors, the border of the selected option is different', async () => {
    const page = await client.open()
    await page.emulateMedia({ forcedColors: 'active' })
    await still(page, 'pointer')
    const highlight = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('i'))
      probe.style.color = 'Highlight'
      return getComputedStyle(probe).color
    })
    expect(await style(page, option('pointer', 'Medium'), 'border-top-color')).toBe(highlight)
    expect(await style(page, option('error', 'Medium'), 'border-top-color')).toBe(highlight)
    expect(await style(page, option('pointer', 'S'), 'border-top-color')).not.toBe(highlight)
  })

  it('option-group/unavailable: a dashed border, a line through the text, and no opacity; hover changes only an available option', async () => {
    const page = await client.open()
    const off = option('pointer', 'Extra large')
    expect(await css(page, off, 'border-top-style', 'opacity', 'cursor')).toEqual(['dashed', '1', 'not-allowed'])
    expect(await style(page, `${off} [data-part="text"] > span`, 'text-decoration-line')).toBe('line-through')
    const line = await style(page, option('pointer', 'S'), 'border-top-color')
    const hover = async (selector: string) => {
      const before = await style(page, selector, 'border-top-color')
      await page.hover(selector, { force: true })
      await page.waitForTimeout(30)
      await still(page, selector.slice(1).split(' ')[0] as string)
      return (await style(page, selector, 'border-top-color')) !== before
    }
    expect(await hover(option('pointer', 'S'))).toBe(true)
    expect([await hover(off), await hover(option('pointer', 'Medium')), await hover(option('error', 'S')), await hover(option('off', 'S'))]).toEqual([false, false, false, false])
    expect(await style(page, off, 'border-top-color')).toBe(line)
  })

  it('option-group/keyboard: Tab goes to the first available option, and one time to the group; a reset moves the stop', async () => {
    const page = await client.open()
    await page.focus('#late a')
    await page.keyboard.press('Tab')
    expect([await focused(page), await checked(page, 'late')]).toEqual(['Large', []])
    await page.keyboard.press('Tab')
    expect(await focused(page)).toBe('After')
    await page.click(option('form', 'Large'))
    await page.click('#form button[type="reset"]')
    await page.waitForFunction(() => !document.querySelector('#form [aria-checked="true"]'))
    await page.locator(group('form')).evaluate((el) => (el as HTMLElement).focus())
    expect([await focused(page), await checked(page, 'form')]).toEqual(['S', []])
    // A link to the id moves the focus to the first available option, and selects nothing.
    await page.focus('#late a')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'radio')
    expect([await focused(page), await checked(page, 'late')]).toEqual(['Large', []])
  })

  it('option-group/keyboard: from an option that is not available, or that goes away, the focus goes to the nearest one', async () => {
    const page = await client.open()
    for (const [id, key, name] of [
      ['last', 'ArrowRight', 'S'], ['last', 'ArrowDown', 'S'], ['last', 'ArrowLeft', 'Large'], ['last', 'ArrowUp', 'Large'],
      ['first', 'ArrowRight', 'Large'], ['first', 'ArrowDown', 'Large'], ['first', 'ArrowLeft', 'S'], ['first', 'ArrowUp', 'S'],
    ] as const) {
      const own = await client.open()
      await own.locator(option(id, 'Extra large')).evaluate((el) => (el as HTMLElement).focus())
      await own.keyboard.press(key)
      await own.waitForFunction((s) => !document.querySelector(s)?.matches('[aria-checked="true"]'), `#${id} [aria-disabled="true"]`, { timeout: 2000 })
      expect([id, key, await focused(own), await checked(own, id)]).toEqual([id, key, name, [name]])
      await own.close()
    }
    // The next key continues from the new option.
    await page.locator(option('last', 'Extra large')).evaluate((el) => (el as HTMLElement).focus())
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    expect([await focused(page), await checked(page, 'last')]).toEqual(['Medium', ['Medium']])
    // When the option with the focus goes away, the focus goes to the nearest available option.
    const keep = async (...values: string[]) => {
      await page.evaluate((v) => (window as unknown as { keep: (values: string[]) => void }).keep(v), values)
      await page.waitForFunction((count) => document.querySelectorAll('#gone [role="radio"]').length === count, values.length)
    }
    await page.click(option('gone', 'Medium'))
    await keep('s', 'l', 'xl')
    expect(await focused(page)).toBe('Large')
    // The next option is not available: the focus goes to the previous one.
    await keep('s', 'xl')
    expect(await focused(page)).toBe('S')
    await keep()
    expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).toBe('radiogroup')
  })

  it('option-group/focus: a key shows the ring, 2 px and 2 px from the box; a press shows no ring and no focus in the free space', async () => {
    const page = await client.open()
    await page.locator(option('pointer', 'Medium')).evaluate((el) => (el as HTMLElement).focus())
    await page.keyboard.press('ArrowRight')
    expect(await focused(page)).toBe('Large')
    expect(await css(page, option('pointer', 'Large'), 'outline-style', 'outline-width', 'outline-offset', 'outline-color')).toEqual(['solid', '2px', '2px', 'rgb(92, 163, 255)'])
    const [s, m] = [await box(page, option('touch', 'S')), await box(page, option('touch', 'Medium'))]
    await page.mouse.click((s.x + s.width + m.x) / 2, s.y + 20)
    expect([await focused(page), await checked(page, 'touch')]).toEqual(['Large', ['Medium']])
    await page.click(option('touch', 'S'))
    expect(await focused(page)).toBe('S')
    expect(await style(page, option('touch', 'S'), 'outline-style')).toBe('none')
  })

  it('option-group/direction: in right-to-left, the first option is at the right, and the left arrow key goes to the left', async () => {
    const page = await client.open()
    const [cell, s, m] = [await box(page, '#rtl'), await box(page, option('rtl', 'S')), await box(page, option('rtl', 'Medium'))]
    expect(s.x + s.width).toBeCloseTo(cell.x + cell.width, 1)
    expect(s.x - (m.x + m.width)).toBeCloseTo(8, 1)
    await page.locator(option('rtl', 'Medium')).evaluate((el) => (el as HTMLElement).focus())
    await page.keyboard.press('ArrowLeft')
    expect(await checked(page, 'rtl')).toEqual(['Large'])
  })

  it('option-group/motion: the border and the fill change in 150 ms with the standard easing; reduced motion keeps the change of color', async () => {
    const page = await client.open()
    const system = await client.open({ reducedMotion: 'reduce' })
    const standard = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('i'))
      probe.style.transitionTimingFunction = 'var(--mono-easing-standard)'
      return getComputedStyle(probe).transitionTimingFunction
    })
    // The initial value of the browser is ease: a different value proves that the token is there.
    expect(standard).toMatch(/^cubic-bezier/)
    for (const [p, id] of [[page, 'pointer'], [page, 'reduced'], [system, 'pointer']] as const) {
      expect(await style(p, option(id, 'S'), 'transition-timing-function')).toBe(standard)
      expect(await css(p, option(id, 'S'), 'transition-property', 'transition-duration')).toEqual(['border-color, background-color', '0.15s'])
      expect(await css(p, option(id, 'S'), 'transform', 'scale')).toEqual(['none', 'none'])
    }
  })

  it('option-group/error and option-group/disabled: the danger border, the icon of 14 px, and the opacity one time', async () => {
    const page = await client.open()
    const danger = await style(page, option('error', 'S'), 'border-top-color')
    expect(await style(page, option('error', 'Medium'), 'border-top-color')).toBe(danger)
    expect(await style(page, option('error', 'Extra large'), 'border-top-color')).toBe(await style(page, option('pointer', 'S'), 'border-top-color'))
    const [icon, text] = [await box(page, '#error [data-part="error-icon"] svg'), await box(page, '#error [data-part="error"] > span:last-child')]
    expect([icon.width, icon.height]).toEqual([14, 14])
    expect(text.x - (icon.x + icon.width)).toBeCloseTo(6, 1)
    const opacity = await style(page, group('off'), 'opacity')
    expect(opacity).toBe('0.4')
    expect([await style(page, option('off', 'S'), 'opacity'), await style(page, option('off', 'S'), 'border-top-style')]).toEqual(['1', 'solid'])
    expect(await style(page, '#off [data-part="help"]', 'opacity')).toBe('1')
  })

  it('option-group/form: the browser does not stop the form; the form sends the selection, and a reset clears it', async () => {
    const page = await client.open()
    const send = async () => {
      await page.click('#form button[type="submit"]')
      return page.evaluate(() => (window as unknown as { sent?: string }).sent)
    }
    expect(await send()).toBe('')
    await page.click(option('form', 'Large'))
    expect(await send()).toBe('size,l')
    await page.click('#form button[type="reset"]')
    await page.waitForFunction(() => !document.querySelector('#form [aria-checked="true"]'))
    expect(await send()).toBe('')
    // The same option again: the native input and the group agree after the reset.
    await page.click(option('form', 'Large'))
    expect(await send()).toBe('size,l')
  })
})
