// @vitest-environment node
// The browser test of the Select: the real CSS in a real Chrome. It measures the clauses of the trigger and the field
// that jsdom cannot compute: the sizes of the densities, the colors of the themes and the states, the gaps, the focus,
// the hover, the direction, and the motion. Base UI renders no list in static markup: the jsdom test examines the list.
// Each test name starts with the id of a clause of ir/contracts/select.json.
import type { Browser, Page } from 'playwright-core'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Select } from '@monorithm/react/components/select/select'
import { type Client, openClient } from './bundle'
import { contrast } from './contrast'
import { AT_BLUR, atBlurCells, expectOnePress } from './error-at-blur'
import { box, cell, openPage, style } from './harness'

let browser: Browser
let page: Page

const options = [
  { value: 'clothes', label: 'Clothes' },
  { value: 'home', label: 'Home' },
]
const CAIRO = '\u0627\u0644\u0642\u0627\u0647\u0631\u0629'
const html = (node: ReactNode) => renderToStaticMarkup(<>{node}</>)
const sizes = (
  <>
    <Select className="s-sm" label="Small" options={options} size="sm" />
    <Select className="s-md" label="Medium" options={options} />
    <Select className="s-lg" label="Large" options={options} size="lg" />
  </>
)
const states = (
  <>
    <Select className="placeholder" label="Category" options={options} placeholder="Choose a category" optional help="Buyers filter by it" />
    <Select className="value" label="Value" options={options} defaultValue="home" />
    <Select className="error" label="Error" options={options} error="Choose a category for the listing" />
    <Select className="disabled" label="Disabled" options={options} defaultValue="home" disabled disabledReason="Add a shop first" />
  </>
)

beforeAll(async () => {
  const body = [
    // The first cell has the first focusable element: the focus test presses Tab one time.
    cell('focus', 'data-density="pointer"', html(<Select label="First" options={options} />)),
    ...(['pointer', 'touch'] as const).map((d) => cell(`sizes-${d}`, `data-density="${d}"`, html(sizes))),
    cell('states', 'data-density="pointer"', html(states)),
    cell('light', 'data-density="pointer" data-theme="light"', html(states)),
    cell('rtl', 'data-density="pointer" dir="rtl"', html(<Select label="Right to left" options={options} defaultValue="home" />)),
    cell(
      'language',
      'data-density="pointer" lang="en"',
      html(
        <>
          <Select className="own" label="City" options={[{ value: 'cairo', label: CAIRO, lang: 'ar' }]} defaultValue="cairo" />
          <Select className="native" native label="City" options={[{ value: 'cairo', label: CAIRO, lang: 'ar' }]} defaultValue="cairo" />
          <p lang="ar">{CAIRO}</p>
        </>,
      ),
    ),
    cell(
      'language-rtl',
      'data-density="pointer" dir="rtl" lang="ar"',
      html(
        <>
          <Select className="own" label="City" options={[{ value: 'berlin', label: 'Berlin', lang: 'de' }]} defaultValue="berlin" />
          <Select className="native" native label="City" options={[{ value: 'berlin', label: 'Berlin', lang: 'de' }]} defaultValue="berlin" />
        </>,
      ),
    ),
    cell(
      'native',
      'data-density="touch"',
      html(
        <>
          <Select className="list" label="List" options={options} defaultValue="home" help="Buyers filter by it" />
          <Select className="native" native label="Native" options={options} defaultValue="home" help="Buyers filter by it" />
        </>,
      ),
    ),
  ].join('')
  ;({ browser, page } = await openPage(body))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
}, 60_000)

afterAll(async () => {
  await browser?.close()
})

const at = (cellId: string, field: string, part: string) => `#${cellId} .${field} [data-part="${part}"]`
const trigger = (cellId: string, field: string) => at(cellId, field, 'trigger')
const DARK = {
  surface: 'rgb(20, 20, 20)',
  line: 'rgb(107, 107, 107)',
  muted: 'rgb(158, 158, 158)',
  ring: 'rgb(92, 163, 255)',
  danger: 'rgb(242, 85, 90)',
}

describe('Select in Chrome', () => {
  it('select/size: pointer small 28, medium 32, large 40 px; touch small 36, medium 44, large 52 px', async () => {
    const heights = async (d: string) =>
      Promise.all(['s-sm', 's-md', 's-lg'].map(async (s) => (await box(page, trigger(`sizes-${d}`, s))).height))
    expect(await heights('pointer')).toEqual([28, 32, 40])
    expect(await heights('touch')).toEqual([36, 44, 52])
  })

  it('select/density: the text is 14 or 16 px, the chevron 16 or 20 px, and the radius 8 or 10 px', async () => {
    for (const [d, text, icon, radius] of [
      ['pointer', '14px', 16, '8px'],
      ['touch', '16px', 20, '10px'],
    ] as const) {
      expect(await style(page, at(`sizes-${d}`, 's-md', 'value'), 'font-size')).toBe(text)
      const chevron = await box(page, at(`sizes-${d}`, 's-md', 'chevron'))
      expect([chevron.width, chevron.height]).toEqual([icon, icon])
      expect(await style(page, trigger(`sizes-${d}`, 's-md'), 'border-top-left-radius')).toBe(radius)
    }
  })

  it('select/trigger: the surface fill, a border of 1 px in the field line; the value at the start, the chevron at the end', async () => {
    const t = trigger('states', 'value')
    expect(await style(page, t, 'background-color')).toBe(DARK.surface)
    expect(await style(page, t, 'border-top-color')).toBe(DARK.line)
    expect(await style(page, t, 'border-top-width')).toBe('1px')
    expect(await style(page, trigger('light', 'value'), 'background-color')).toBe('rgb(255, 255, 255)')
    expect(await style(page, trigger('light', 'value'), 'border-top-color')).toBe('rgb(138, 138, 138)')
    const b = await box(page, t)
    const value = await box(page, at('states', 'value', 'value'))
    const chevron = await box(page, at('states', 'value', 'chevron'))
    // The border and the padding of 12 px at the start; the border and the chevron inset of 12 px at the end.
    expect(value.x - b.x).toBe(11)
    expect(b.x + b.width - (chevron.x + chevron.width)).toBe(11)
    expect(chevron.x - (value.x + value.width)).toBe(6)
    expect(await style(page, at('states', 'value', 'value'), 'color')).toBe('rgb(224, 224, 224)')
    expect(await style(page, at('states', 'placeholder', 'value'), 'color')).toBe(DARK.muted)
    expect(await style(page, at('states', 'value', 'chevron'), 'color')).toBe(DARK.muted)
  })

  it('select/name: the label is 6 px above the trigger: small, strong, in the second text color; then the word optional', async () => {
    const label = await box(page, at('states', 'placeholder', 'label'))
    const t = await box(page, trigger('states', 'placeholder'))
    expect(t.y - (label.y + label.height)).toBe(6)
    const name = `${at('states', 'placeholder', 'label')} span:first-child`
    expect(await style(page, name, 'font-size')).toBe('13px')
    expect(await style(page, name, 'font-weight')).toBe('500')
    expect(await style(page, name, 'color')).toBe('rgb(176, 176, 176)')
    expect(await style(page, at('states', 'placeholder', 'optional'), 'font-weight')).toBe('400')
    expect(await style(page, at('states', 'placeholder', 'optional'), 'color')).toBe(DARK.muted)
  })

  it('select/help: the help text is one line, 6 px below the trigger, small, in the muted text color', async () => {
    const t = await box(page, trigger('states', 'placeholder'))
    const help = await box(page, at('states', 'placeholder', 'help'))
    expect(help.y - (t.y + t.height)).toBe(6)
    expect(help.height).toBeLessThan(2 * 13)
    expect(await style(page, at('states', 'placeholder', 'help'), 'font-size')).toBe('13px')
    expect(await style(page, at('states', 'placeholder', 'help'), 'color')).toBe(DARK.muted)
  })

  it('select/target: the target is the full trigger; a small trigger in the touch density extends it to 44 px', async () => {
    expect(await style(page, trigger('sizes-touch', 's-sm'), 'height', '::after')).toBe('44px')
    expect(await style(page, trigger('sizes-touch', 's-sm'), 'width', '::after')).toBe(`${(await box(page, trigger('sizes-touch', 's-sm'))).width}px`)
    expect(await style(page, trigger('sizes-pointer', 's-sm'), 'height', '::after')).toBe('28px')
  })

  it('select/focus: Tab gives the ring border and a soft ring of 3 px in the accent tint', async () => {
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).toBe('combobox')
    const t = '#focus [data-part="trigger"]'
    await page.waitForTimeout(250)
    expect(await style(page, t, 'border-top-color')).toBe(DARK.ring)
    expect(await style(page, t, 'box-shadow')).toBe('rgba(92, 163, 255, 0.14) 0px 0px 0px 3px')
    // The soft ring is the focus sign: the trigger has no outline.
    expect(await style(page, t, 'outline-style')).toBe('none')
  })

  it('select/hover: the border changes to the muted text color in 150 ms', async () => {
    const t = trigger('states', 'value')
    expect(await style(page, t, 'transition-property')).toBe('border-color, box-shadow')
    expect(await style(page, t, 'transition-duration')).toBe('0.15s')
    await page.locator(t).scrollIntoViewIfNeeded()
    await page.hover(t)
    await page.waitForTimeout(250)
    expect(await style(page, t, 'border-top-color')).toBe(DARK.muted)
    await page.mouse.move(0, 0)
  })

  it('select/error: the danger border, an icon of 14 px, and the error text in the danger text color', async () => {
    const t = trigger('states', 'error')
    expect(await style(page, t, 'border-top-color')).toBe(DARK.danger)
    expect(await style(page, at('states', 'error', 'error'), 'color')).toBe('rgb(255, 123, 127)')
    expect(await style(page, at('states', 'error', 'error'), 'font-size')).toBe('13px')
    const icon = await box(page, `${at('states', 'error', 'error')} svg`)
    expect([icon.width, icon.height]).toEqual([14, 14])
    const text = await box(page, `${at('states', 'error', 'error')} > span:last-child`)
    expect(text.x - (icon.x + icon.width)).toBe(6)
    const b = await box(page, t)
    expect((await box(page, at('states', 'error', 'error'))).y - (b.y + b.height)).toBe(6)
    expect(await style(page, trigger('light', 'error'), 'border-top-color')).toBe('rgb(217, 58, 64)')
  })

  it('select/error-motion: the error fades in for 150 ms with no shake; the focus keeps the danger border with the danger tint', async () => {
    const error = at('states', 'error', 'error')
    expect(await style(page, error, 'transition-property')).toBe('opacity')
    expect(await style(page, error, 'transition-duration')).toBe('0.15s')
    expect(await style(page, error, 'animation-name')).toBe('none')
    expect(await style(page, error, 'opacity')).toBe('1')
    await page.locator(trigger('states', 'error')).focus()
    await page.waitForTimeout(250)
    expect(await style(page, trigger('states', 'error'), 'border-top-color')).toBe(DARK.danger)
    expect(await style(page, trigger('states', 'error'), 'box-shadow')).toBe('rgba(242, 85, 90, 0.14) 0px 0px 0px 3px')
  })

  it('select/disabled: the disabled opacity and the background fill; the cause in the help text stays readable', async () => {
    const t = trigger('states', 'disabled')
    expect(await style(page, t, 'opacity')).toBe('0.4')
    expect(await style(page, t, 'background-color')).toBe('rgb(24, 24, 24)')
    expect(await style(page, t, 'cursor')).toBe('not-allowed')
    expect(await page.locator(at('states', 'disabled', 'help')).textContent()).toBe('Add a shop first')
    expect(await style(page, at('states', 'disabled', 'help'), 'opacity')).toBe('1')
    // The disabled select stays in the focus order.
    expect(await page.locator(t).getAttribute('tabindex')).toBe('0')
    expect(await page.locator(t).getAttribute('disabled')).toBeNull()
  })

  it('select/direction: in right-to-left, the value is at the right and the chevron at the left', async () => {
    const b = await box(page, '#rtl [data-part="trigger"]')
    const value = await box(page, '#rtl [data-part="value"]')
    const chevron = await box(page, '#rtl [data-part="chevron"]')
    expect(chevron.x - b.x).toBe(11)
    expect(b.x + b.width - (value.x + value.width)).toBe(11)
    expect(await style(page, '#rtl [data-part="value"]', 'text-align')).toBe('start')
  })

  it('select/language: the name in the trigger has the font of its language, and it starts at the start side', async () => {
    const value = '#language .own [data-part="value"]'
    expect(await style(page, value, 'font-family')).toBe(await style(page, '#language p', 'font-family'))
    expect(await style(page, '#language .own [data-part="label"]', 'font-family')).not.toBe(await style(page, '#language p', 'font-family'))
    expect(await style(page, `${value} bdi`, 'direction')).toBe('rtl')
    const b = await box(page, '#language .own [data-part="trigger"]')
    expect((await box(page, `${value} bdi`)).x - b.x).toBe(11)
    expect(b.height).toBe(32)
    expect(await style(page, '#language .native select', 'font-family')).toBe(await style(page, '#language p', 'font-family'))
  })

  it('select/language, select/direction: in the native select, a name in a different direction also starts at the start side', async () => {
    /** The space in px from the start edge of the control to its text. A native select has no element for its text. */
    const space = async (selector: string) => {
      const png = await page.locator(selector).screenshot()
      return page.locator(selector).evaluate(async (control, data) => {
        const image = new Image()
        image.src = `data:image/png;base64,${data}`
        await image.decode()
        const { width, height } = image
        const paint = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d') as CanvasRenderingContext2D
        paint.drawImage(image, 0, 0)
        const fromRight = getComputedStyle(control).direction === 'rtl'
        const column = (x: number) => paint.getImageData(fromRight ? width - 1 - x : x, height / 4, 1, height / 2).data
        // The fill of the control, between the border and the text.
        const fill = column(6)[0] as number
        for (let x = 6; x < width; x++) if (column(x).some((channel, i) => i % 4 === 0 && Math.abs(channel - fill) > 60)) return x
        return width
      }, png.toString('base64'))
    }
    for (const id of ['language', 'language-rtl']) {
      const [list, native] = [await space(trigger(id, 'own')), await space(trigger(id, 'native'))]
      expect(list).toBeGreaterThan(9)
      expect(list).toBeLessThan(16)
      expect([id, Math.abs(native - list) <= 2 ? 'at the start side' : native]).toEqual([id, 'at the start side'])
    }
  })

  it('select/system-picker: the native select keeps the look of the trigger, with the chevron at the end', async () => {
    const list = trigger('native', 'list')
    const native = trigger('native', 'native')
    expect(await page.locator(native).evaluate((el) => el.tagName)).toBe('SELECT')
    for (const prop of ['height', 'background-color', 'border-top-color', 'border-top-width', 'border-top-left-radius', 'font-size']) {
      expect([prop, await style(page, native, prop)]).toEqual([prop, await style(page, list, prop)])
    }
    expect(await style(page, native, 'appearance')).toBe('none')
    const b = await box(page, native)
    const chevron = await box(page, at('native', 'native', 'chevron'))
    expect([chevron.width, b.x + b.width - (chevron.x + chevron.width)]).toEqual([20, 11])
  })

  it('select/surfaces: the native mode has the same label, help text, and gaps as the list mode', async () => {
    for (const part of ['label', 'help']) {
      for (const prop of ['font-size', 'color']) {
        expect(await style(page, at('native', 'native', part), prop)).toBe(await style(page, at('native', 'list', part), prop))
      }
    }
    const gaps = async (field: string) => {
      const label = await box(page, at('native', field, 'label'))
      const t = await box(page, trigger('native', field))
      const help = await box(page, at('native', field, 'help'))
      return [t.y - (label.y + label.height), help.y - (t.y + t.height)]
    }
    expect(await gaps('native')).toEqual(await gaps('list'))
  })

  it('select/motion-reduced: with reduced motion, the change of color stays', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    expect(await style(page, trigger('states', 'value'), 'transition-property')).toBe('border-color, box-shadow')
    expect(await style(page, trigger('states', 'value'), 'transition-duration')).toBe('0.15s')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
  })
})

// The static page above has no script. These clauses need one.
describe('Select with a script in Chrome', () => {
  let client: Client
  beforeAll(async () => {
    const cell = 'data-density="pointer" style="width:320px"'
    client = await openClient(
      { ...atBlurCells('list', cell), ...atBlurCells('native', cell), dark: `${cell} data-theme="dark"`, light: `${cell} data-theme="light"` },
      `
import { useState } from 'react'
import { Select } from '@monorithm/react/components/select'
const options = [{ value: 'home', label: 'Home' }]
${AT_BLUR}
const described = [
  ...options,
  { value: 'garden', label: 'Garden', description: 'Plants, tools, and furniture' },
  { value: 'sport', label: 'Sport', description: 'Not available in your area at this time', disabled: true },
]
const shop = <Select label="Category" options={described} native={false} />
const cells = { ...atBlur('list', { of: Select, options, native: false }), ...atBlur('native', { of: Select, options, native: true }), dark: shop, light: shop }
`,
    )
  }, 60_000)
  afterAll(() => client?.browser.close())

  it.each(['list', 'native'])('select/error: an error that comes or goes away at the blur does not move a control during the press (%s)', async (mode) => {
    await expectOnePress(client, mode, '[data-part="trigger"]')
  })

  it.each([
    ['light', 'rgb(107, 107, 107)', 'rgb(82, 82, 82)'],
    ['dark', 'rgb(158, 158, 158)', 'rgb(176, 176, 176)'],
  ])('select/active-option: a description has the muted color, and the second text color on the active option; a contrast of 4.5 to 1 or more (%s)', async (theme, muted, second) => {
    const page = await client.open({ only: [theme] })
    await page.click(`#${theme} [data-part="trigger"]`)
    // The second one is a disabled option.
    for (const [name, other] of [['Garden', 'Sport'], ['Sport', 'Garden']]) {
      await page.hover(`[role="option"]:has-text("${name}")`)
      const active = `[role="option"][data-highlighted]:has-text("${name}") [data-part="description"]`
      const rest = `[role="option"]:not([data-highlighted]):has-text("${other}") [data-part="description"]`
      await page.waitForSelector(active)
      expect([await style(page, active, 'color'), await style(page, rest, 'color')]).toEqual([second, muted])
      expect(await contrast(page, active)).toBeGreaterThanOrEqual(4.5)
      expect(await contrast(page, rest)).toBeGreaterThanOrEqual(4.5)
    }
  })
})
