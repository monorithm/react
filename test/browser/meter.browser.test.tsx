// @vitest-environment node
// The browser test of the meter: the real CSS in a real Chrome. It measures the clauses that jsdom cannot compute: the sizes
// of the densities, the colors of the themes, the line of the texts, the direction, the larger text, and the motion. Each test
// name starts with the id of a clause of ir/contracts/meter.json.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { misfits } from './fits'
import { box, style } from './harness'
import { forceColors } from './navigation'

let client: Client
let page: Page

const WIDTH = 'style="width:320px;padding:8px"'
const code = `
import { useState } from 'react'
import { Card, CardStat } from '@monorithm/react/components/card'
import { Meter } from '@monorithm/react/components/meter'
import { ProgressBar } from '@monorithm/react/components/progress'

const steps = (value, max) => value + ' of ' + max + ' steps'
const Steps = (props) => <Meter label="Steps today" value={8420} max={10000} valueText={steps} locale="en" {...props} />
function Live() {
  const [value, setValue] = useState(2000)
  window.setValue = setValue
  return <Steps value={value} />
}
const both = <><Steps /><ProgressBar label="Files" value={84.2} /></>
const cells = {
  pointer: <Steps />,
  touch: <Steps />,
  dark: both,
  light: both,
  above: <Steps value={12000} />,
  live: <Live />,
  still: <Steps />,
  rtl: <Meter label={'\\u062e\\u0637\\u0648\\u0627\\u062a \\u0627\\u0644\\u064a\\u0648\\u0645'} value={8420} max={10000} valueText={(value, max) => value + ' / ' + max} locale="en" />,
  long: <Steps label="Steps since the start of the week, with the steps of the watch and of the phone" />,
  word: <Steps label="Schrittzahlaufzeichnungsgeraeteverbindung" valueText="Schrittzahlaufzeichnungsgeraeteverbindung" />,
  card: <Card variant="stat"><CardStat label="Steps today" level={3} value="8,420" period="of 10,000 steps" /><Steps variant="bar" className="mt-(--mono-space-2)" /></Card>,
  row: <div className="flex items-center gap-2"><span>96 GB</span><Steps variant="bar" /></div>,
  center: <div className="flex flex-col items-center gap-2"><span>96 GB</span><Steps variant="bar" /></div>,
  narrow: <div className="flex items-center gap-2"><span>96 GB</span><Steps variant="bar" className="w-24" /></div>,
}
`

beforeAll(async () => {
  const cells = {
    pointer: 'data-density="pointer"',
    touch: 'data-density="touch"',
    dark: 'data-density="pointer" data-theme="dark"',
    light: 'data-density="pointer" data-theme="light"',
    above: 'data-density="pointer"',
    live: 'data-density="pointer"',
    still: 'data-density="pointer" data-motion="reduced"',
    rtl: 'data-density="pointer" dir="rtl" lang="ar"',
    long: 'data-density="pointer"',
    word: 'data-density="pointer"',
    card: 'data-density="pointer"',
    row: 'data-density="pointer"',
    center: 'data-density="pointer"',
    narrow: 'data-density="pointer"',
  }
  client = await openClient(Object.fromEntries(Object.entries(cells).map(([id, attrs]) => [id, `${attrs} ${WIDTH}`])), code)
  page = await client.open()
}, 60_000)
afterAll(async () => {
  await client?.browser.close()
})

const part = (cell: string, name: string) => `#${cell} [data-mono="meter"] [data-part="${name}"]`
const right = (b: { x: number; width: number }) => b.x + b.width

describe('Meter in Chrome', () => {
  it('meter/bar: the track is 6 px high with the full radius, and it has the colors of a progress bar in each theme', async () => {
    for (const theme of ['dark', 'light']) {
      const other = (name: string) => `#${theme} [data-mono="progress"] [data-part="${name}"]`
      expect((await box(page, part(theme, 'track'))).height).toBe(6)
      expect(await style(page, part(theme, 'track'), 'border-top-left-radius')).toBe('999px')
      expect(await style(page, part(theme, 'fill'), 'border-top-left-radius')).toBe('999px')
      for (const name of ['track', 'fill']) {
        expect(await style(page, part(theme, name), 'background-color')).toBe(await style(page, other(name), 'background-color'))
      }
    }
    expect(await style(page, part('light', 'track'), 'background-color')).toBe('rgb(235, 235, 235)')
    expect(await style(page, part('light', 'fill'), 'background-color')).toBe('rgb(31, 111, 224)')
  })

  it('meter/width: next to a text and in a column that centers its items, the bar has the width that is there, and the app can change it', async () => {
    const [text, row, center, narrow] = await Promise.all([box(page, '#row span'), box(page, part('row', 'track')), box(page, part('center', 'track')), box(page, part('narrow', 'track'))])
    // The cell has 320 px, with a padding of 8 px on each side. The gap is 8 px.
    expect(row.width).toBeCloseTo(304 - 8 - text.width, 1)
    expect(center.width).toBe(304)
    expect(narrow.width).toBe(96)
  })

  it('meter/density: the track has one height, and the texts have the small size of the density', async () => {
    for (const [density, size] of [
      ['pointer', '13px'],
      ['touch', '14px'],
    ] as const) {
      expect((await box(page, part(density, 'track'))).height).toBe(6)
      expect(await style(page, part(density, 'label'), 'font-size')).toBe(size)
      expect(await style(page, part(density, 'value'), 'font-size')).toBe(size)
    }
  })

  it('meter/label: the two texts are on one line, at the two sides, 8 px above the track, with tabular figures', async () => {
    const [root, label, value, track] = await Promise.all([box(page, '#pointer [data-mono="meter"]'), box(page, part('pointer', 'label')), box(page, part('pointer', 'value')), box(page, part('pointer', 'track'))])
    expect(value.y).toBe(label.y)
    expect(track.y - (label.y + label.height)).toBeCloseTo(8, 1)
    expect(label.x).toBe(root.x)
    expect(right(value)).toBeCloseTo(right(root), 1)
    expect(track.width).toBe(root.width)
    expect(await style(page, part('pointer', 'value'), 'font-variant-numeric')).toBe('tabular-nums')
  })

  it('meter/label: with no space for the two, the value goes to the next line, and no text is cut', async () => {
    const [label, value, track] = await Promise.all([box(page, part('long', 'label')), box(page, part('long', 'value')), box(page, part('long', 'track'))])
    expect(value.y).toBeGreaterThanOrEqual(label.y + label.height)
    expect(value.x).toBe(label.x)
    expect(track.y - (value.y + value.height)).toBeCloseTo(8, 1)
    // A word that is wider than the meter goes to the next line too.
    const word = await box(page, part('word', 'label'))
    expect(right(word)).toBeLessThanOrEqual(right(await box(page, part('word', 'track'))) + 0.5)
  })

  it('meter/label: at a text size of 200 %, no text is cut, and no text goes out of the meter', async () => {
    const large = await client.open()
    await large.evaluate(() => {
      document.documentElement.style.fontSize = '200%'
    })
    expect(await style(large, part('pointer', 'label'), 'font-size')).toBe('26px')
    for (const cell of ['pointer', 'long', 'word', 'rtl', 'card']) {
      expect(await misfits(large, `#${cell}`)).toEqual([])
      expect(await large.locator(`#${cell} [data-mono="meter"]`).evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
    }
    await large.close()
  })

  it('meter/value-sign, meter/above-goal: the length of the fill is the part of the goal, and it is not longer than the track', async () => {
    const [track, fill] = await Promise.all([box(page, part('pointer', 'track')), box(page, part('pointer', 'fill'))])
    expect(fill.x).toBe(track.x)
    expect(fill.width / track.width).toBeCloseTo(0.842, 3)
    expect((await box(page, part('above', 'fill'))).width).toBe((await box(page, part('above', 'track'))).width)
  })

  it('meter/direction: in right-to-left, the fill starts at the right, the label is at the right, and the value is at the left', async () => {
    const [track, fill, label, value] = await Promise.all([box(page, part('rtl', 'track')), box(page, part('rtl', 'fill')), box(page, part('rtl', 'label')), box(page, part('rtl', 'value'))])
    expect(right(fill)).toBeCloseTo(right(track), 1)
    expect(fill.width / track.width).toBeCloseTo(0.842, 3)
    expect(right(label)).toBeCloseTo(right(track), 1)
    expect(value.x).toBeCloseTo(track.x, 1)
    // The value has its own direction: 8,420 is at the left of 10,000.
    const [start, end] = await page.locator(`${part('rtl', 'value')} bdi`).evaluate((e) => {
      const text = e.firstChild as Text
      const at = (from: number) => {
        const range = document.createRange()
        range.setStart(text, from)
        range.setEnd(text, from + 1)
        return range.getBoundingClientRect().x
      }
      return [at(0), at(text.length - 1)]
    })
    expect(start).toBeLessThan(end as number)
  })

  it('meter/motion: the fill goes to a new value with its scale, and with reduced motion at once', async () => {
    expect(await style(page, part('live', 'fill'), 'transition-property')).toBe('scale')
    expect(await style(page, part('live', 'fill'), 'transition-duration')).toBe('0.248s')
    const between = await page.evaluate(async (fill) => {
      const element = document.querySelector(fill) as HTMLElement
      ;(window as unknown as { setValue: (value: number) => void }).setValue(9000)
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const [move] = element.getAnimations()
      if (!move) return null
      move.pause()
      move.currentTime = 40
      const scale = Number.parseFloat(getComputedStyle(element).scale)
      move.finish()
      return scale
    }, part('live', 'fill'))
    expect(between).toBeGreaterThan(0.2)
    expect(between).toBeLessThan(0.9)
    expect(Number.parseFloat(await style(page, part('live', 'fill'), 'scale'))).toBeCloseTo(0.9, 3)
    expect(await style(page, part('still', 'fill'), 'transition-property')).toBe('none')
  })

  it('meter/print: on paper, the track and the fill show also with no background colors', async () => {
    const paper = await client.open({ only: ['pointer'] })
    await paper.emulateMedia({ media: 'print' })
    for (const name of ['track', 'fill']) expect(await style(paper, part('pointer', name), 'print-color-adjust')).toBe('exact')
    await paper.close()
  })

  it('meter/forced-colors: an edge shows the track, and the fill has the highlight color', async () => {
    const forced = await client.open()
    const system = await forceColors(forced)
    const edge = await Promise.all(['width', 'style', 'color'].map((name) => style(forced, part('pointer', 'track'), `outline-${name}`)))
    expect(edge).toEqual(['1px', 'solid', system.CanvasText])
    expect(await style(forced, part('pointer', 'fill'), 'background-color')).toBe(system.Highlight)
    await forced.close()
  })

  it('meter/only-bar: in a card, the meter is only its track', async () => {
    const [root, track] = await Promise.all([box(page, '#card [data-mono="meter"]'), box(page, part('card', 'track'))])
    expect(root.height).toBe(6)
    expect(track.width).toBe(root.width)
    expect(await page.locator(part('card', 'label')).isVisible()).toBe(false)
  })
})
