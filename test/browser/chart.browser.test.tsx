// @vitest-environment node
// The browser test of the Chart: the real CSS in a real Chrome. A client bundle renders the charts, thus the measured
// layout, the pointer, and the motion are real. Each name starts with the id of a clause of ir/contracts/chart.json.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, entrance, style } from './harness'

let client: Client

const code = `
import { useState } from 'react'
import { Chart } from '@monorithm/react/components/chart'
const months = (count) => Array.from({ length: count }, (_, i) => new Date(Date.UTC(2026, i, 1)))
const base = {
  title: 'Trips by month', summary: 'The trips increase.', locale: 'en-US', timeZone: 'UTC', categories: months(10), categoryLabel: 'Month',
  valueLabel: 'Trips', unit: 'trips',
  series: [
    { label: 'Bus', values: [32000, 34000, 33000, 38000, 41000, 44000, 43000, 47000, 48000, 56000] },
    { label: 'Train', values: [21000, 20000, 24000, 23000, 27000, 26000, 31000, 30000, 34000, 33000] },
  ],
}
const six = ['A', 'B', 'C', 'D', 'E', 'F'].map((label, i) => ({ label, values: months(10).map(() => 10 * (i + 1)) }))
const near = ['North', 'South', 'East'].map((label, i) => ({ label, values: months(10).map((_, k) => 40 + k + i) }))
const days = Array.from({ length: 90 }, (_, i) => new Date(Date.UTC(2026, 8, 1 + i)))
/** A chart that shows after a call of the test, with new values after each next call. */
function Live({ name }) {
  const [values, setValues] = useState(null)
  Object.assign(window, { [name]: setValues })
  return values ? <Chart {...base} categories={months(values.length)} series={[{ label: 'Bus', values }]} /> : null
}
function State() {
  const [status, setStatus] = useState('ready')
  Object.assign(window, { setStatus })
  return <Chart {...base} state={status} />
}
const cells = {
  dark: <Chart {...base} />,
  light: <Chart {...base} />,
  touch: <Chart {...base} />,
  rtl: <Chart {...base} projectedFrom={7} />,
  narrow: <Chart {...base} />,
  near: <Chart {...base} series={near} />,
  colors: <Chart {...base} series={six} />,
  'colors-light': <Chart {...base} series={six} />,
  bars: <Chart {...base} variant="bar" categories={months(4)} />,
  days: <Chart {...base} categories={days} series={[{ label: 'Bus', values: days.map((_, i) => i) }]} />,
  live: <Live name="show" />,
  reduced: <Live name="showReduced" />,
  state: <State />,
}
`

/** The sizes of the cells. The page of the harness has the dark theme and the pointer density. */
const size = (width: number) => `style="width:${width}px;padding:8px"`
const cells = {
  dark: size(700),
  light: `data-theme="light" ${size(700)}`,
  touch: `data-density="touch" ${size(700)}`,
  rtl: `dir="rtl" ${size(700)}`,
  narrow: `data-density="touch" ${size(340)}`,
  near: size(700),
  colors: size(700),
  'colors-light': `data-theme="light" ${size(700)}`,
  bars: size(700),
  days: size(420),
  live: size(700),
  reduced: `data-motion="reduced" ${size(700)}`,
  state: size(700),
}

/** A page with no motion: the marks are at their values when the test measures them. */
const still = (options: Parameters<Client['open']>[0] = {}) => client.open({ reducedMotion: 'reduce', ...options })

const point = (id: string, series: number, index: number) => `#${id} [data-point="${series}-${index}"]`
const center = async (page: Page, selector: string) => {
  const b = await box(page, selector)
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
/** The value of a color token, as the browser writes it. */
const color = (page: Page, id: string, token: string) =>
  page.locator(`#${id}`).evaluate((el, name) => {
    const probe = el.appendChild(document.createElement('i'))
    probe.style.color = `var(${name})`
    const value = getComputedStyle(probe).color
    probe.remove()
    return value
  }, token)

describe.concurrent('Chart in Chrome', () => {
  beforeAll(async () => {
    client = await openClient(cells, code)
  }, 60_000)
  afterAll(() => client?.browser.close())

  it('chart/focus: the focused point has the ring of 2 px, 2 px from the mark, and a marker of 14 px', async () => {
    const page = await still()
    await page.locator('#dark').getByRole('button', { name: 'Table' }).focus()
    await page.keyboard.press('Tab')
    const mark = `${point('dark', 0, 0)} > span`
    const ring = await color(page, 'dark', '--mono-color-role-ring')
    expect([await style(page, mark, 'outline-style'), await style(page, mark, 'outline-width'), await style(page, mark, 'outline-offset')]).toEqual(['solid', '2px', '2px'])
    expect(await style(page, mark, 'outline-color')).toBe(ring)
    await expect.poll(async () => (await box(page, `${mark} svg`)).width).toBeCloseTo(14, 1)
    expect((await box(page, `${point('dark', 0, 1)} svg`)).width).toBeCloseTo(10, 1)
    // chart/selected: the ring of the selected point is between the mark and the focus ring.
    await page.keyboard.press('Enter')
    expect(await style(page, mark, 'outline-offset')).toBe('6px')
    expect(await style(page, `${mark} [data-part=selected-ring]`, 'border-top-color')).toBe(await color(page, 'dark', '--mono-color-role-fg-strong'))
    // A bar has the same ring at its mark, not at its target.
    await page.locator('#bars').getByRole('button', { name: 'Table' }).focus()
    await page.keyboard.press('Tab')
    const bar = `${point('bars', 0, 0)} [data-part=mark]`
    expect(await style(page, bar, 'outline-width')).toBe('2px')
    // The fill is 2 px larger at each side, and the ring stays 2 px from it.
    const grown = (await box(page, `${bar} [data-part=fill]`)).width - (await box(page, bar)).width
    expect([grown, await style(page, bar, 'outline-offset')]).toEqual([4, '4px'])
  })

  it('chart/target: the target is 24 px or 44 px, and the pointer selects the nearest point', async () => {
    const page = await still()
    const target = async (id: string) => {
      const b = await box(page, point(id, 0, 3))
      return [b.width, b.height]
    }
    expect(await target('dark')).toEqual([24, 24])
    expect(await target('touch')).toEqual([44, 44])
    const plot = await box(page, '#bars [data-part=plot]')
    const bar = await box(page, point('bars', 1, 0))
    expect([bar.width, bar.height]).toEqual([36, plot.height])
    // 30 px above a point and 15 px beside it: no marker is there.
    const at = await center(page, point('dark', 1, 4))
    await page.mouse.click(at.x + 15, at.y + 30)
    expect(await page.locator(point('dark', 1, 4)).getAttribute('aria-pressed')).toBe('true')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-point'))).toBe('1-4')
  })

  it('chart/density: the texts are 11 px and 12 px for pointer, 12 px and 13 px for touch', async () => {
    const page = await still()
    const sizes = async (id: string) => [
      await style(page, `#${id} [data-part=value-axis]`, 'font-size'),
      await style(page, `#${id} [data-part=category-axis]`, 'font-size'),
      await style(page, `#${id} [data-part=names] > span`, 'font-size'),
      `${(await box(page, `#${id} [data-part=view-switch]`)).height}px`,
    ]
    expect(await sizes('dark')).toEqual(['11px', '11px', '12px', '32px'])
    expect(await sizes('touch')).toEqual(['12px', '12px', '13px', '44px'])
    expect((await box(page, '#dark [data-part=plot]')).height).toBe(300)
  })

  it('chart/value-label: hover and focus show the same label, and it stays inside the frame', async () => {
    const page = await still({ height: 5200 })
    for (const id of ['dark', 'rtl', 'narrow', 'bars']) {
      const frame = await box(page, `#${id} [data-part=frame]`)
      const last = id === 'bars' ? 3 : 9
      for (const [series, index] of [[0, 0], [1, 1], [0, last]] as const) {
        const at = await center(page, point(id, series, index))
        await page.mouse.move(at.x, at.y)
        const text = await page.locator(`#${id} [data-part=value-label]`).textContent()
        const b = await box(page, `#${id} [data-part=value-label]`)
        const name = `${id} ${series}-${index}`
        expect(b.x, name).toBeGreaterThanOrEqual(frame.x)
        expect(b.x + b.width, name).toBeLessThanOrEqual(frame.x + frame.width)
        expect(b.y, name).toBeGreaterThanOrEqual(frame.y)
        expect(b.y + b.height, name).toBeLessThanOrEqual(frame.y + frame.height)
        await page.mouse.move(0, 0)
        expect(await page.locator(`#${id} [data-part=value-label]`).count(), name).toBe(0)
        await page.locator(point(id, series, index)).focus()
        expect(await page.locator(`#${id} [data-part=value-label]`).textContent(), name).toBe(text)
        await page.evaluate(() => (document.activeElement as HTMLElement).blur())
      }
    }
  })

  it('chart/value-label: a scrub along the axis moves the label, and the last point keeps it', async () => {
    const page = await still({ width: 390, height: 900, hasTouch: true, isMobile: true })
    await page.locator('#narrow [data-part=plot]').scrollIntoViewIfNeeded()
    const touch = await page.context().newCDPSession(page)
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: { x: number; y: number }) =>
      touch.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] })
    const from = await center(page, point('narrow', 0, 2))
    const to = await center(page, point('narrow', 0, 6))
    await send('touchStart', from)
    for (let k = 1; k <= 8; k++) await send('touchMove', { x: from.x + ((to.x - from.x) * k) / 8, y: from.y + ((to.y - from.y) * k) / 8 })
    const label = page.locator('#narrow [data-part=value-label]')
    await expect.poll(() => label.textContent()).toContain('July 2026')
    await send('touchEnd')
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('data-point'))).toBe('0-6')
    expect(await label.textContent()).toContain('43,000 trips')
  })

  it('chart/labels: the names are at the ends, do not overlap, and go to a legend in a small width', async () => {
    const page = await still()
    const name = (id: string, n: number) => box(page, `#${id} [data-part=names] > span:nth-child(${n})`)
    // 16 px after the last point, at its height.
    const end = await center(page, point('dark', 0, 9))
    const bus = await name('dark', 1)
    expect(bus.x - end.x).toBeCloseTo(16, 0)
    expect(Math.abs(bus.y + bus.height / 2 - end.y)).toBeLessThan(1)
    expect(await page.locator('#dark [data-part=leader]').count()).toBe(0)
    // The highest line has the last name of the data: the order on the screen is East, South, North.
    const [north, south, east] = [await name('near', 1), await name('near', 2), await name('near', 3)]
    expect(east.y + east.height).toBeLessThanOrEqual(south.y + 0.5)
    expect(south.y + south.height).toBeLessThanOrEqual(north.y + 0.5)
    expect(await page.locator('#near [data-part=leader]').count()).toBeGreaterThan(0)
    expect(await page.locator('#near [data-part=legend]').count()).toBe(0)
    expect(await page.locator('#narrow [data-part=legend] li').allTextContents()).toEqual(['Bus', 'Train'])
    expect(await style(page, '#narrow [data-part=names]', 'visibility')).toBe('hidden')
    // With more space, the names are back.
    await page.locator('#narrow').evaluate((el) => (el.style.width = '700px'))
    await expect.poll(() => page.locator('#narrow [data-part=legend]').count()).toBe(0)
  })

  it('chart/axis-labels: the dates do not overlap in a small width, and the longest date fits', async () => {
    const page = await still()
    for (const [id, width] of [['days', 420], ['days', 260], ['dark', 260]] as const) {
      await page.locator(`#${id}`).evaluate((el, w) => (el.style.width = `${w}px`), width)
      const boxes = () =>
        page.locator(`#${id} [data-part=category-axis] > div > span`).evaluateAll((all) => all.map((el) => el.getBoundingClientRect()).map(({ left, right }) => ({ left, right })))
      await expect.poll(async () => (await boxes()).every((b, i, all) => i === 0 || b.left - all[i - 1]!.right >= 4), { message: `${id} ${width}` }).toBe(true)
      expect((await boxes()).length).toBeGreaterThanOrEqual(3)
    }
  })

  it('chart/series-limit: the two themes give the five colors and the color of Other, and the texts have no series color', async () => {
    const page = await still()
    for (const id of ['colors', 'colors-light']) {
      const wanted = await Promise.all(['c1', 'c2', 'c3', 'c4', 'c5', 'c-other'].map((c) => color(page, id, `--mono-color-chart-${c}`)))
      expect(new Set(wanted).size).toBe(6)
      for (const [s, value] of wanted.entries()) {
        expect(await style(page, `#${id} [data-part=marks] g:nth-of-type(${s + 1}) path`, 'stroke')).toBe(value)
        expect(await style(page, `${point(id, s, 0)} path`, 'fill')).toBe(value)
      }
      expect(await style(page, `#${id} [data-part=names] > span`, 'color')).toBe(await color(page, id, '--mono-color-role-fg'))
    }
    expect(await color(page, 'colors', '--mono-color-chart-c1')).not.toBe(await color(page, 'colors-light', '--mono-color-chart-c1'))
  })

  it('chart/direction: in right-to-left, the time goes to the left and the value axis is at the right side', async () => {
    const page = await still()
    const plot = await box(page, '#rtl [data-part=plot]')
    expect((await center(page, point('rtl', 0, 0))).x).toBeCloseTo(plot.x + plot.width - 16, 0)
    expect((await center(page, point('rtl', 0, 9))).x).toBeCloseTo(plot.x + 16, 0)
    expect((await box(page, '#rtl [data-part=value-axis]')).x).toBeGreaterThanOrEqual(plot.x + plot.width - 1)
    const name = await box(page, '#rtl [data-part=names] > span')
    expect(name.x + name.width).toBeLessThanOrEqual(plot.x + 1)
    // The lines are a mirror image: the actual line ends at the point of July.
    const line = await box(page, '#rtl [data-line=actual]')
    // The box of the line includes the half of its stroke.
    expect(Math.abs(line.x - (await center(page, point('rtl', 0, 6))).x)).toBeLessThanOrEqual(1.5)
    // The label Projected is above the projected values, at the left side.
    expect((await center(page, '#rtl [data-part=projected]')).x).toBeLessThan(plot.x + plot.width / 2)
  })

  /** Calls a function of the page, and gives the height of the first point in each frame: 100 is the baseline. */
  const record = (page: Page, id: string, name: string, values: number[]) =>
    page.evaluate(
      ([cell, call, next]) =>
        new Promise<number[]>((resolve) => {
          const heights: number[] = []
          const start = performance.now()
          const look = () => {
            const y = document.querySelector(`#${cell} [data-part=mark]`)?.getAttribute('d')?.match(/^M0 ([\d.]+)/)?.[1]
            if (y !== undefined) heights.push(Number(y))
            if (performance.now() - start < 600) requestAnimationFrame(look)
            else resolve(heights)
          }
          ;(window as unknown as Record<string, (v: number[]) => void>)[call as string]!(next as number[])
          queueMicrotask(look)
        }),
      [id, name, values] as const,
    )

  it('chart/motion: the marks start from the baseline, and new data moves them from their last values', async () => {
    const page = await client.open()
    const first = await record(page, 'live', 'show', [40, 20, 30, 10])
    expect(first[0]).toBe(100)
    expect(first.at(-1)).toBe(0)
    expect(first.every((y, i) => i === 0 || y <= first[i - 1]!)).toBe(true)
    expect(new Set(first).size).toBeGreaterThan(3)
    // More than one second later, the next change moves from 0 to 50 and does not go back to the baseline.
    await page.waitForTimeout(500)
    const next = await record(page, 'live', 'show', [20, 40, 30, 10])
    expect(next.at(-1)).toBe(50)
    expect(Math.max(...next)).toBe(50)
    expect(new Set(next).size).toBeGreaterThan(3)
    // chart/motion: one time. After the table, the marks show at their values.
    await page.locator('#live').getByRole('button', { name: 'Table' }).click()
    await page.locator('#live').getByRole('button', { name: 'Chart' }).click()
    expect(await page.locator('#live [data-part=mark]').getAttribute('d')).toMatch(/^M0 50L/)
  })

  it('chart/motion-reduced: with reduced motion, and with frequent data, the marks show at their values', async () => {
    const page = await client.open()
    expect(new Set(await record(page, 'reduced', 'showReduced', [40, 20, 30, 10]))).toEqual(new Set([0]))
    expect(await style(page, `${point('reduced', 0, 0)} svg`, 'transition-property')).toBe('none')
    await record(page, 'live', 'show', [40, 20, 30, 10])
    // This change is less than one second after the last one.
    const fast = await record(page, 'live', 'show', [20, 40, 30, 10])
    expect(fast.filter((y) => y !== 0 && y !== 50)).toEqual([])
    expect(fast.at(-1)).toBe(50)
    const system = await client.open({ reducedMotion: 'reduce' })
    expect(new Set(await record(system, 'live', 'show', [40, 20, 30, 10]))).toEqual(new Set([0]))
  })

  it('chart/states: the frame keeps its size during the load, and the error text fades in for 150 ms', async () => {
    const page = await client.open()
    // The entrance of the marks has no effect on the size of the frame.
    const height = async () => (await box(page, '#state [data-part=frame]')).height
    const ready = await height()
    const set = (status: string) => page.evaluate((s) => (window as unknown as { setStatus: (s: string) => void }).setStatus(s), status)
    await set('loading')
    await page.waitForSelector('#state [data-state=loading]')
    expect(Math.abs((await height()) - ready)).toBeLessThanOrEqual(1)
    expect((await entrance(page, '#state [data-part=message]', () => set('error'))).opacity).toBe('0')
    expect(Math.abs((await height()) - ready)).toBeLessThanOrEqual(1)
    expect(await style(page, '#state [data-part=message]', 'transition-duration')).toBe('0.15s')
    expect(await style(page, '#state [data-part=message] p', 'color')).toBe(await color(page, 'state', '--mono-color-role-danger-text'))
  })
})
