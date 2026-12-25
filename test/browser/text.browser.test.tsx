// @vitest-environment node
// The browser test of the Text in a real Chrome: the type scale of the densities, the colors of the themes, the links,
// the lines, and the direction. Each test name starts with the id of a clause of ir/contracts/text.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Heading, Text, TextLink, type TextColor, type TextVariant } from '@monorithm/react/components/text'
import { box, cell, openPage, style } from './harness'

let browser: Browser
let page: Page
const variants: TextVariant[] = ['display', 'title-1', 'title-2', 'title-3', 'body-strong', 'body', 'small', 'caption']
const colors: TextColor[] = ['default', 'strong', 'secondary', 'muted', 'success', 'warning', 'danger']
const long = 'averylongwordwithnobreak'.repeat(6)

const set = renderToStaticMarkup(
  <>
    {variants.map((v) => (
      <Text key={v} variant={v} className={v}>
        Text 1234
      </Text>
    ))}
    {colors.map((c) => (
      <Text key={c} color={c} className={`color-${c}`}>
        Text
      </Text>
    ))}
    <Heading level={1} className="h1">
      Overview
    </Heading>
    <Heading level={2} variant="body-strong" className="h2">
      Group
    </Heading>
    <Text variant="small" color="muted" className="with-link">
      Read the <TextLink href="#terms">terms</TextLink> and the{' '}
      <Text inline strong className="inner">
        price
      </Text>
      .
    </Text>
    <Text variant="small" color="muted" className="no-link">
      Read the terms and the price.
    </Text>
    <TextLink href="#all" standalone className="alone">
      All
    </TextLink>
    <TextLink href="#help" standalone color="secondary" className="help">
      Help
    </TextLink>
    <Text numeric className="n1">
      1,111
    </Text>
    <Text className="long">{long}</Text>
    <Heading level={2} className="long-title">
      {long}
    </Heading>
    <Text lines={2} className="two">
      {'A text with many words. '.repeat(12)}
    </Text>
    <Text align="center" className="center">
      <span>Center</span>
    </Text>
    <Text className="start">
      <span>Start</span>
    </Text>
  </>,
)

beforeAll(async () => {
  ;({ browser, page } = await openPage(
    [
      cell('pointer', 'data-density="pointer" data-theme="dark"', set),
      cell('touch', 'data-density="touch" data-theme="light"', set),
      cell('rtl', 'data-density="pointer" dir="rtl"', set),
    ].join(''),
  ))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

const px = async (selector: string) => [await style(page, selector, 'font-size'), await style(page, selector, 'line-height')].map(Number.parseFloat)

describe('Text in Chrome', () => {
  // The first test: the first link of the page gets the focus.
  it('text/focus: Tab shows the ring of 2 px in the ring color, 2 px from the link; a press shows no ring', async () => {
    const link = '#pointer .with-link a'
    await page.keyboard.press('Tab')
    expect(await style(page, link, 'outline-style')).toBe('solid')
    expect(await style(page, link, 'outline-width')).toBe('2px')
    expect(await style(page, link, 'outline-offset')).toBe('2px')
    expect(await style(page, link, 'outline-color')).toBe('rgb(92, 163, 255)')
    await page.locator('#touch .with-link a').click()
    expect(await style(page, '#touch .with-link a', 'outline-style')).toBe('none')
    // The app moves the focus to a heading after a key: the heading shows no ring.
    await page.keyboard.press('Tab')
    await page.locator('#touch .h1').evaluate((el: HTMLElement) => {
      el.tabIndex = -1
      el.focus()
    })
    expect(await page.locator('#touch .h1').evaluate((el) => el === document.activeElement)).toBe(true)
    expect(await style(page, '#touch .h1', 'outline-style')).toBe('none')
  })

  it('text/scale: the size and the line height of each style in the two densities', async () => {
    const sizes = async (id: string) => Object.fromEntries(await Promise.all(variants.map(async (v) => [v, await px(`#${id} .${v}`)] as const)))
    expect(await sizes('pointer')).toEqual({
      display: [32, 38],
      'title-1': [24, 29],
      'title-2': [20, 24],
      'title-3': [16, 20],
      'body-strong': [14, 17],
      body: [14, 20],
      small: [13, 16],
      caption: [12, 15],
    })
    expect(await sizes('touch')).toEqual({
      display: [30, 36],
      'title-1': [28, 34],
      'title-2': [22, 28],
      'title-3': [17, 22],
      'body-strong': [16, 22],
      body: [16, 22],
      small: [14, 20],
      caption: [13, 16],
    })
    expect(await px('#touch .h1')).toEqual([28, 34])
  })

  it('text/weight: the titles have 500, the other styles 400, and one value can have 500', async () => {
    const weights = await Promise.all([...variants, 'h1', 'h2', 'inner'].map((v) => style(page, `#pointer .${v}`, 'font-weight')))
    expect(weights).toEqual(['500', '500', '500', '500', '500', '400', '400', '400', '500', '500', '500'])
  })

  it('text/color: each text color in the dark theme and in the light theme', async () => {
    const all = (id: string) => Promise.all(colors.map((c) => style(page, `#${id} .color-${c}`, 'color')))
    expect(await all('pointer')).toEqual([
      'rgb(224, 224, 224)',
      'rgb(245, 245, 245)',
      'rgb(176, 176, 176)',
      'rgb(158, 158, 158)',
      'rgb(47, 199, 156)',
      'rgb(251, 184, 75)',
      'rgb(255, 123, 127)',
    ])
    expect(await all('touch')).toEqual([
      'rgb(30, 30, 30)',
      'rgb(10, 10, 10)',
      'rgb(82, 82, 82)',
      'rgb(107, 107, 107)',
      'rgb(8, 118, 88)',
      'rgb(138, 90, 0)',
      'rgb(196, 47, 53)',
    ])
    // A title has the strong text color. The name of a group and an inline value do not change the color.
    expect(await style(page, '#pointer .h1', 'color')).toBe('rgb(245, 245, 245)')
    expect(await style(page, '#pointer .h2', 'color')).toBe('rgb(224, 224, 224)')
    expect(await style(page, '#pointer .inner', 'color')).toBe('rgb(158, 158, 158)')
  })

  it('text/numbers: tabular figures', async () => {
    expect(await style(page, '#pointer .n1', 'font-variant-numeric')).toBe('tabular-nums')
  })

  it('text/link-sign: in a text, the accent text color and an underline; alone, an underline at hover', async () => {
    expect(await style(page, '#pointer .with-link a', 'color')).toBe('rgb(92, 163, 255)')
    expect(await style(page, '#touch .with-link a', 'color')).toBe('rgb(26, 98, 204)')
    expect(await style(page, '#pointer .help', 'color')).toBe('rgb(176, 176, 176)')
    expect(await style(page, '#pointer .with-link a', 'text-decoration-line')).toBe('underline')
    expect(await style(page, '#pointer .with-link a', 'text-underline-offset')).toBe('2px')
    expect(await style(page, '#pointer .alone', 'text-decoration-line')).toBe('none')
    await page.hover('#pointer .alone')
    expect(await style(page, '#pointer .alone', 'text-decoration-line')).toBe('underline')
    await page.mouse.down()
    expect(await style(page, '#pointer .alone', 'opacity')).toBe('0.8')
    await page.mouse.up()
  })

  it('text/link-target: a link alone has the minimum target; a link in a text does not change the line', async () => {
    for (const [id, min] of [['pointer', 24], ['touch', 44]] as const) {
      const alone = await box(page, `#${id} .alone`)
      expect(alone.height).toBeGreaterThanOrEqual(min)
      expect(alone.width).toBeGreaterThanOrEqual(min)
      expect((await box(page, `#${id} .with-link`)).height).toBe((await box(page, `#${id} .no-link`)).height)
    }
  })

  it('text/lines: a long word does not make the page wider; a limit of lines cuts the text with an ellipsis', async () => {
    for (const id of ['pointer', 'touch', 'rtl']) {
      const outer = await box(page, `#${id}`)
      for (const cls of ['long', 'long-title']) {
        const inner = await box(page, `#${id} .${cls}`)
        expect(inner.width).toBeLessThanOrEqual(outer.width - 16)
        expect(await page.locator(`#${id} .${cls}`).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
      }
      const [, line = 0] = await px(`#${id} .two`)
      expect((await box(page, `#${id} .two`)).height).toBe(2 * line)
      expect(await page.locator(`#${id} .two`).evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true)
    }
    expect(await page.locator('#pointer .two').ariaSnapshot()).toContain('A text with many words. '.repeat(12).trim())
  })

  it('text/direction: the start edge is the right edge in right-to-left; the center stays the center', async () => {
    const outer = await box(page, '#rtl .start')
    const start = await box(page, '#rtl .start span')
    expect(start.x + start.width).toBeCloseTo(outer.x + outer.width, 0)
    expect((await box(page, '#pointer .start span')).x).toBeCloseTo((await box(page, '#pointer .start')).x, 0)
    const middle = await box(page, '#rtl .center span')
    expect(middle.x + middle.width / 2).toBeCloseTo(outer.x + outer.width / 2, 0)
  })
})
