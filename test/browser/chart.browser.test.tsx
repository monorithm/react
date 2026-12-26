// @vitest-environment node
// The browser test of the Chart: the real CSS in a real Chrome. A client bundle renders the charts, thus the measured
// layout, the pointer, and the motion are real. Each name starts with the id of a clause of ir/contracts/chart.json.
import type { Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Chart, type ChartProps } from '@monorithm/react/components/chart'
import { type Client, openClient } from './bundle'
import { box, entrance, style } from './harness'
import { forceColors } from './navigation'

let client: Client

/** One hundred bars. The test also renders them as a server does. */
const hundred: ChartProps = {
  title: 'Trips', locale: 'en-US', variant: 'bar', categoryLabel: 'Stop', valueLabel: 'Trips', unit: 'trips',
  categories: Array.from({ length: 100 }, (_, i) => `Stop ${i + 1}`),
  series: [{ label: 'Bus', values: Array.from({ length: 100 }, (_, i) => i + 10) }],
}

const code = `
import { useState } from 'react'
import { Chart, ChartShare, ChartSparkline } from '@monorithm/react/components/chart'
/**
 * Waits until a new size is in the page. The browser measures it in a frame, and React renders the result after that. On a
 * slow computer, two frames can come before this render, but the page is idle only after it. The new layout can change the
 * size one more time.
 */
const idle = window.requestIdleCallback ?? ((next) => setTimeout(next, 50))
async function settled() {
  for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(() => idle(next)))
}
Object.assign(window, { settled })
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
  const look = name === 'showBars' ? 'bar' : 'line'
  return values ? <Chart {...base} variant={look} categories={months(values.length)} series={[{ label: 'Bus', values }]} /> : null
}
function State() {
  const [status, setStatus] = useState('ready')
  Object.assign(window, { setStatus })
  return <Chart {...base} state={status} action={<button type="button" onClick={() => setStatus('loading')}>Try again</button>} />
}
/** A chart with one series, a projection, and a goal, with new values after each call. */
function Texts() {
  const [{ values, goal }, setTexts] = useState({ values: [10, 20, 30], goal: 20 })
  Object.assign(window, { setTexts })
  return <Chart {...base} variant="area" categories={months(values.length)} series={[{ label: 'Bus', values }]} projectedFrom={7} goal={{ label: 'Goal', value: goal }} />
}
function Both() {
  const [props, setBoth] = useState({})
  Object.assign(window, { setBoth })
  return <Chart {...base} view="both" {...props} />
}
/** Stacked bars with a new value of the second part, or a different variant, after each call. The first value is missing. */
function Parts() {
  const [{ train, variant }, set] = useState({ train: null, variant: 'stacked-bar' })
  Object.assign(window, { setParts: (next) => set((now) => ({ ...now, ...next })) })
  const series = [{ label: 'Bus', values: [30, 30, 30] }, { label: 'Train', values: [10, 10, train] }, { label: 'Tram', values: [20, 20, 20] }]
  return <Chart {...base} variant={variant} categories={months(3)} series={series} />
}
/** Two charts with their tables below them, next to an element with a height that the test sets. */
function Beside() {
  const [height, setHeight] = useState(1500)
  Object.assign(window, { setHeight })
  const chart = (count) => <Chart {...base} view="both" className="flex-[1_1_0]" categories={months(count)} series={[{ label: 'Bus', values: months(count).map((_, i) => i) }]} />
  return <>{chart(6)}{chart(14)}<div style={{ height, width: 20 }} /></>
}
const small = [500, 0.5, 0.5, 0.5, 300].map((value, i) => ({ label: 'Part ' + (i + 1), values: [value, value] }))
const stack = [
  { label: 'Bus', values: [10, 20, 30, 40, 20] },
  { label: 'Train', values: [20, 0.05, 0, 10, null] },
  { label: 'Tram', values: [10, 20, 10, 0.5, 20] },
  { label: 'Refunds', values: [-10, -5, null, -10, -10] },
]
const full = stack.map((s, i) => ({ ...s, values: Array.from({ length: 5 }, () => [50, 30, 20, -100][i]!) }))
const visits = [610, 640, 600, 700, 690, 820]
const three = ['A', 'B', 'C'].map((label, i) => ({ label, values: days.slice(0, 30).map((_, k) => 10 + i + k) }))
const numbered = (name, count) => Array.from({ length: count }, (_, i) => name + ' ' + (i + 1))
const types = ['Photos', 'Videos', 'Documents and spreadsheets', 'Music', 'Telecommunications', 'Files that the departments share with each other']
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
  'thin-bars': <Chart {...base} variant="bar" categories={days.slice(0, 30)} series={three} />,
  'many-bars': <Chart {...base} variant="bar" categories={days} series={[{ label: 'Bus', values: days.map((_, i) => i + 10) }]} />,
  'scroll-bars': <Chart {...base} variant="bar" categories={days} series={['A', 'B', 'C'].map((label, i) => ({ label, values: days.map((_, k) => 10 + i + k) }))} />,
  future: <Chart {...base} variant="bar" categories={days} projectedFrom={30} goal={{ label: 'Goal of the year', value: 60 }} series={['A', 'B', 'C'].map((label, i) => ({ label, values: days.map((_, k) => 10 + i + k) }))} />,
  zero: <Chart {...base} variant="bar" categories={['A', 'B', 'C', 'D', 'E']} series={['Bus', 'Train'].map((label) => ({ label, values: [0, 0.2, 100, -0.2, -100] }))} />,
  copy: <Chart {...base} defaultView="table" series={[{ label: 'Change', values: [-4, 0, 1234.5, -1234.5] }]} categories={['A', 'B', 'C', 'D']} />,
  total: <Chart {...base} categories={Array.from({ length: 730 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)))} series={[{ label: 'Bus', values: Array.from({ length: 730 }, (_, i) => i * 20) }]} />,
  hundred: <Chart {...${JSON.stringify(hundred)}} />,
  days: <Chart {...base} categories={days} series={[{ label: 'Bus', values: days.map((_, i) => i) }]} />,
  live: <Live name="show" />,
  'live-bars': <Live name="showBars" />,
  reduced: <Live name="showReduced" />,
  state: <State />,
  goal: <Chart {...base} variant="area" series={base.series.slice(0, 1)} projectedFrom={7} goal={{ label: 'Goal', value: 52000 }} />,
  'goal-rtl': <Chart {...base} summary={undefined} locale="en-GB" variant="area" series={base.series.slice(0, 1)} projectedFrom={7} goal={{ label: 'Goal', value: 70000 }} />,
  row: <><Chart {...base} className="flex-[2_1_0]" projectedFrom={7} /><Chart {...base} className="flex-[1_1_0]" variant="bar" categories={months(3)} series={base.series.slice(0, 1)} /></>,
  share: <ChartShare label="Sales by type" locale="en-US" parts={[{ label: 'Bus', value: 50 }, { label: 'Train', value: 30 }, { label: 'Tram', value: 20 }, { label: 'Walk', value: 0.01 }]} />,
  stack: <Chart {...base} variant="stacked-bar" categories={months(5)} series={stack} selected={{ series: 'Train', index: 3 }} />,
  'stack-full': <Chart {...base} variant="stacked-bar" categories={months(5)} series={full} />,
  'stack-full-rtl': <Chart {...base} variant="stacked-bar" categories={months(5)} series={full} />,
  'stack-many': <Chart {...base} variant="stacked-bar" categories={days} series={three.map((s) => ({ ...s, values: days.map((_, k) => 10 + k) }))} />,
  'stack-small': <Chart {...base} variant="stacked-bar" categories={['A', 'B']} series={small} />,
  'live-parts': <Parts />,
  both: <Both />,
  'both-row': <Beside />,
  'both-long': <Chart {...base} view="both" categories={days} series={[{ label: 'Bus', values: days.map((_, i) => i) }]} />,
  'both-six': <Chart {...base} view="both" series={six} />,
  texts: <Texts />,
  spark: <><ChartSparkline label="Default" values={visits} /><ChartSparkline label="Large" values={visits} className="h-12 w-80" /></>,
  'spark-narrow': <ChartSparkline label="Narrow" values={visits} />,
  'spark-rtl': <ChartSparkline label="Right" values={visits} />,
  arabic: <Chart {...base} locale="ar-EG" categories={months(90)} series={[{ label: 'Bus', values: months(90).map((_, i) => i) }]} />,
  names: <Chart {...base} variant="bar" categories={types} series={[{ label: 'Files', values: [48, 96, 12, 22, 7, 3] }]} />,
  stages: <Chart {...base} categories={types} series={[{ label: 'Files', values: [48, 96, 12, 22, 7, 3] }]} />,
  content: <Chart {...base} variant="bar" categories={[...types, 'Backups', 'Messages', 'Downloads', 'System']} series={[{ label: 'Files', values: [48, 96, 12, 22, 7, 3, 9, 20, 30, 40] }]} />,
  classes: <Chart {...base} variant="bar" categories={numbered('Primary school class', 6)} series={[{ label: 'Files', values: [48, 96, 12, 22, 7, 3] }]} />,
  regions: <Chart {...base} categories={numbered('Distribution center', 12)} series={[{ label: 'Files', values: [48, 96, 12, 22, 7, 3, 9, 20, 30, 40, 50, 60] }]} />,
  trades: <Chart {...base} variant="bar" categories={['Fishing', 'Wholesale and retail trade, repair of motor vehicles and motorcycles', 'Mining', 'Transport', 'Education', 'Water']} series={[{ label: 'Files', values: [48, 96, 12, 22, 7, 3] }]} />,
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
  'thin-bars': size(536),
  'many-bars': size(536),
  'scroll-bars': size(536),
  future: size(359),
  zero: size(700),
  total: size(359),
  hundred: size(359),
  copy: size(420),
  days: size(420),
  live: size(700),
  'live-bars': size(700),
  reduced: `data-motion="reduced" ${size(700)}`,
  state: size(700),
  goal: size(700),
  'goal-rtl': `dir="rtl" data-theme="light" ${size(700)}`,
  row: 'style="width:900px;padding:8px;display:flex;gap:16px"',
  share: size(420),
  stack: size(700),
  'stack-full': size(700),
  'stack-full-rtl': `dir="rtl" ${size(700)}`,
  'stack-many': size(359),
  'stack-small': `data-theme="light" ${size(500)}`,
  'live-parts': size(500),
  both: size(900),
  'both-row': 'style="width:860px;padding:8px;display:flex;gap:16px"',
  'both-long': size(900),
  'both-six': size(900),
  texts: `data-density="touch" ${size(700)}`,
  spark: size(700),
  'spark-narrow': 'style="width:24px"',
  'spark-rtl': `dir="rtl" data-theme="light" ${size(700)}`,
  arabic: `data-density="touch" ${size(390)}`,
  names: `data-density="touch" ${size(374)}`,
  stages: `data-density="touch" ${size(374)}`,
  content: size(1000),
  classes: `data-density="touch" ${size(374)}`,
  regions: size(520),
  trades: size(280),
}

/** The function of the page that waits until a new size is in the page. */
type Settled = { settled: () => Promise<void> }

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

// A computer with much other work is slow. The usual limit of one second is then too short.
const SLOW = { timeout: 10_000, interval: 50 }

// The tests run at the same time. A test with expect.poll thus uses the expect of its own context.
describe.concurrent('Chart in Chrome', () => {
  beforeAll(async () => {
    client = await openClient(cells, code)
  }, 60_000)
  afterAll(() => client?.browser.close())

  it('chart/target: when the frame has no space for all the bars, each bar is 2 px wide, and the plot scrolls along the axis', async ({ expect }) => {
    const page = await client.open({ only: ['thin-bars', 'scroll-bars'] })
    const read = () =>
      page.locator('#scroll-bars').evaluate((cell) => {
        const at = (part: string) => cell.querySelector(`[data-part=${part}]`)!.getBoundingClientRect()
        const along = cell.querySelector('[data-part=along]')!
        const [view, frame, focus] = [along.getBoundingClientRect(), at('frame'), document.activeElement!.getBoundingClientRect()]
        return {
          least: Math.min(...[...cell.querySelectorAll('[data-part=fill]')].map((fill) => (fill as HTMLElement).offsetWidth)),
          scrolls: [along.scrollWidth > along.clientWidth, along.scrollHeight - along.clientHeight],
          inFrame: view.left >= frame.left && view.right <= frame.right && document.documentElement.scrollWidth <= innerWidth,
          seen: focus.left >= view.left && focus.right <= view.right,
          axis: at('value-axis').left - frame.left,
          left: along.scrollLeft,
          label: [cell.querySelector('[data-part=value-label]')?.getBoundingClientRect()].every((b) => b && b.left >= view.left && b.right <= view.right),
        }
      })
    await page.locator('#scroll-bars [data-point="0-0"]').focus()
    const start = await read()
    expect(start).toMatchObject({ least: 2, scrolls: [true, 0], inFrame: true, seen: true, left: 0 })
    await page.keyboard.press('End')
    const end = await read()
    expect(end).toMatchObject({ seen: true, axis: start.axis })
    expect(end.left).toBeGreaterThan(300)
    // The value label stays in the part of the plot that shows.
    for (const index of [60, 45, 30]) {
      await page.locator(`#scroll-bars [data-point="1-${index}"]`).focus()
      await expect.poll(read, { ...SLOW, message: `${index}` }).toMatchObject({ seen: true, label: true })
    }
    // A chart with space for its bars does not scroll, and no part of it is cut.
    expect(await page.locator('#thin-bars [data-part=along]').evaluate((e) => getComputedStyle(e).overflowX)).toBe('visible')
  })

  it('chart/focus: when the width changes, the bar with the focus stays in the part that shows', async ({ expect }) => {
    const page = await still({ only: ['rtl', 'scroll-bars'] })
    for (const dir of ['ltr', 'rtl']) {
      const resize = (width: number) =>
        page.locator('#scroll-bars').evaluate((cell, [w, d]) => {
          cell.setAttribute('dir', d as string)
          cell.style.width = `${w}px`
        }, [width, dir] as const)
      await resize(900)
      await page.locator('#scroll-bars [data-point="0-89"]').focus()
      await resize(359)
      const seen = () =>
        page.locator('#scroll-bars').evaluate((cell) => {
          const [view, focus] = [cell.querySelector('[data-part=along]')!.getBoundingClientRect(), document.activeElement!.getBoundingClientRect()]
          return [document.activeElement!.getAttribute('data-point'), focus.left >= view.left && focus.right <= view.right]
        })
      await expect.poll(seen, { ...SLOW, message: dir }).toEqual(['0-89', true])
      await page.evaluate(() => (document.activeElement as HTMLElement).blur())
    }
  })

  it('chart/target: a page from the server is not wider than its box, and the bars do not move when the script starts', async ({ expect }) => {
    const page = await client.open({ only: ['hundred'] })
    const markup = renderToStaticMarkup(<Chart {...hundred} />)
    for (const width of [359, 900]) {
      await page.locator('#hundred').evaluate((cell, [w, html]) => {
        cell.style.width = `${w}px`
        document.getElementById('server')?.remove()
        const copy = cell.cloneNode(false) as HTMLElement
        copy.id = 'server'
        copy.innerHTML = html as string
        cell.before(copy)
      }, [width, markup] as const)
      const read = (id: string) =>
        page.locator(`#${id}`).evaluate((cell) => {
          const [own, plot] = [cell, cell.querySelector('[data-part=plot]')!].map((e) => e.getBoundingClientRect())
          return [cell.scrollWidth - cell.clientWidth, plot!.left - own!.left, plot!.width].map(Math.round)
        })
      const server = await read('server')
      expect(server[0], `${width}`).toBe(0)
      await expect.poll(() => read('hundred'), { ...SLOW, message: `${width}` }).toEqual(server)
    }
  })

  it('chart/target: with more points than pixels, the pointer selects the point that it is over', async () => {
    const page = await still({ only: ['total'] })
    await page.locator('#total [data-part=plot]').scrollIntoViewIfNeeded()
    const plot = await box(page, '#total [data-part=plot]')
    for (const [across, down] of [[0.02, 0.1], [0.3, 0.9], [0.6, 0.1], [0.9, 0.9]] as const) {
      const x = plot.x + 16 + (plot.width - 32) * across
      await page.mouse.move(x, plot.y + plot.height * down)
      expect(Math.abs((await center(page, '#total [data-active]')).x - x), `${across}`).toBeLessThan(2)
    }
  })

  it('chart/axis-labels: in a plot that scrolls, the dates, the label Projected, and the text of the goal are in the part that shows', async ({ expect }) => {
    const page = await still({ only: ['future'] })
    for (const left of [0, 200, 400, 600, 800]) {
      const read = await page.locator('#future').evaluate(async (cell, x) => {
        cell.scrollIntoView()
        const along = cell.querySelector('[data-part=along]')!
        along.scrollLeft = x
        await (window as unknown as Settled).settled()
        const view = along.getBoundingClientRect()
        const shows = (e: Element) => e.getBoundingClientRect().left >= view.left - 0.5 && e.getBoundingClientRect().right <= view.right + 0.5
        const goal = cell.querySelector<HTMLElement>('[data-part=goal-label]')!
        goal.style.pointerEvents = 'auto'
        const text = goal.getBoundingClientRect()
        const label = cell.querySelector<HTMLElement>('[data-part=projected]')!
        return {
          dates: [...cell.querySelectorAll('[data-part=category-axis] > div > span')].filter(shows).length,
          // With no projected bar in this part, the label has no width.
          projected: [[...cell.querySelectorAll('[data-fill=none]')].some(shows), shows(label) && label.offsetWidth > 0],
          // No bar is over the text.
          goal: shows(goal) && [0.1, 0.3, 0.5, 0.7, 0.9].every((f) => goal.contains(document.elementFromPoint(text.left + text.width * f, text.top + text.height / 2))),
        }
      }, left)
      expect(read, `${left}`).toMatchObject({ projected: [left > 0, left > 0], goal: true })
      expect([4, 5, 6], `${left}`).toContain(read.dates)
    }
    // The label Projected is complete each time that a projected bar shows.
    const cut = await page.locator('#future').evaluate(async (cell) => {
      const along = cell.querySelector('[data-part=along]')!
      const label = cell.querySelector<HTMLElement>('[data-part=projected]')!
      const wrong: number[] = []
      for (let x = 0; x <= 240; x += 4) {
        along.scrollLeft = x
        await (window as unknown as Settled).settled()
        const view = along.getBoundingClientRect()
        const shows = (e: Element) => e.getBoundingClientRect().left >= view.left - 0.5 && e.getBoundingClientRect().right <= view.right + 0.5
        const isComplete = shows(label) && label.offsetWidth > 0 && label.scrollWidth <= label.offsetWidth
        if ([...cell.querySelectorAll('[data-fill=none]')].some(shows) && !isComplete) wrong.push(x)
      }
      return wrong
    })
    expect(cut).toEqual([])
    // A long text of the goal ends with an ellipsis at the end of the part that shows.
    await page.locator('#future').evaluate((cell) => (cell.style.width = '150px'))
    const long = () =>
      page.locator('#future').evaluate((cell) => {
        const [goal, along] = [cell.querySelector('[data-part=goal-label]')!, cell.querySelector('[data-part=along]')!]
        return [goal.scrollWidth > goal.clientWidth, goal.getBoundingClientRect().width <= along.clientWidth]
      })
    await expect.poll(long, SLOW).toEqual([true, true])
  })

  it('chart/not-color: a thin bar has its color with no outline, and a thin projected bar is a dashed line', async () => {
    const page = await still({ only: ['bars', 'scroll-bars', 'future'] })
    const borders = (id: string) =>
      page.locator(`#${id} [data-part=plot] [data-part=fill]`).evaluateAll((all) => [...new Set(all.map((e) => (parseFloat(getComputedStyle(e).borderTopWidth) > 0 ? 'outline' : 'none')))].sort())
    expect(await borders('bars')).toEqual(['none', 'outline'])
    expect(await borders('scroll-bars')).toEqual(['none'])
    expect(await borders('future')).toEqual(['none'])
    const dashes = await page.locator('#future [data-fill=none] line').evaluateAll((all) => [all.length, ...new Set(all.map((e) => getComputedStyle(e).strokeDasharray))])
    expect(dashes).toEqual([180, expect.stringMatching(/^\d+px, \d+px$/)])
  })

  it('chart/not-color: a part of less than 4 px has its color with no pattern, also with forced colors', async () => {
    const page = await still({ only: ['stack'] })
    const paint = (series: number, index: number) => page.locator(`${point('stack', series, index)} [data-part=fill] rect`).getAttribute('fill')
    // 0.5 of 80 is less than 2 px. The first part is solid.
    expect([await paint(2, 3), await paint(1, 1), await paint(0, 0)]).toEqual(['currentColor', 'currentColor', 'currentColor'])
    for (const [series, index] of [[1, 0], [2, 0], [3, 0]] as const) expect(await paint(series, index)).toMatch(/^url\(#/)
    const own = await color(page, 'stack', '--mono-color-chart-c2')
    await forceColors(page)
    for (const index of [0, 1]) expect(await style(page, `${point('stack', 1, index)} [data-part=fill] svg`, 'color')).toBe(own)
  })

  it('chart/forced-colors: the marks keep their colors, and system colors show the lines, the selected parts, and the load', async () => {
    const page = await still({ only: ['dark', 'bars', 'goal', 'share', 'state', 'near'] })
    const colors = await Promise.all(['c1', 'c2'].map((name) => color(page, 'dark', `--mono-color-chart-${name}`)))
    const system = await forceColors(page)
    for (const [i, own] of colors.entries()) {
      expect(await style(page, `#dark [data-part=marks] g:nth-of-type(${i + 1}) path`, 'stroke')).toBe(own)
      expect(await style(page, `${point('bars', i, 0)} [data-part=fill] svg`, 'color')).toBe(own)
      expect(await style(page, `#share [data-part=share-bar] > :nth-child(${i + 1})`, 'background-color')).toBe(own)
    }
    for (const line of ['#dark [data-zero]', '#goal [data-part=goal]']) expect(await style(page, line, 'background-color'), line).toBe(system.CanvasText)
    expect(await style(page, '#dark [data-part=grid] > :not([data-zero])', 'background-color')).toBe(system.GrayText)
    expect(await style(page, '#near [data-part=leader] line', 'stroke')).toBe(system.CanvasText)
    // The ring between a marker and its line has the color of the page, and not the color of the dark theme.
    const canvas = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('i'))
      probe.style.color = 'Canvas'
      return getComputedStyle(probe).color
    })
    expect(await style(page, '#dark [data-part=marker] path', 'stroke')).toBe(canvas)
    // The selected view, the value label, and the selected point.
    expect(await style(page, '#dark button[aria-pressed=true]', 'border-top-color', '::before')).toBe(system.Highlight)
    await page.focus(point('dark', 0, 0))
    expect([await style(page, '#dark [data-part=value-label]', 'border-top-width'), await style(page, '#dark [data-part=value-label]', 'border-top-color')]).toEqual(['1px', system.CanvasText])
    await page.keyboard.press('Enter')
    await page.locator('#dark').getByRole('button', { name: 'Table' }).click()
    const outline = async (selector: string) => [await style(page, selector, 'outline-width'), await style(page, selector, 'outline-style'), await style(page, selector, 'outline-color')]
    expect(await outline('#dark tr[data-selected]')).toEqual(['2px', 'solid', system.Highlight])
    expect((await outline('#dark tr:not([data-selected])'))[1]).toBe('none')
    // During the load, an edge shows the place of the summary and of the plot. The focus ring takes its place.
    await page.evaluate(() => (window as unknown as { setStatus: (s: string) => void }).setStatus('loading'))
    await page.waitForSelector('#state [data-part=loading]')
    for (const part of ['[data-part=loading]', 'span.w-3\\/4']) expect(await outline(`#state ${part}`), part).toEqual(['1px', 'solid', system.GrayText])
    // A key comes before the focus. Thus the browser shows the ring.
    await page.keyboard.press('Tab')
    await page.focus('#state [data-part=loading]')
    expect((await outline('#state [data-part=loading]')).slice(0, 2)).toEqual(['2px', 'solid'])
  })

  it('chart/print: on paper, the grid, the baseline, the goal, and the parts of a share show also with no fills', async () => {
    const page = await still({ only: ['goal', 'share'] })
    await page.emulateMedia({ media: 'print' })
    for (const part of ['#goal [data-part=grid] > :not([data-zero])', '#goal [data-zero]', '#goal [data-part=goal]', '#share [data-part=share-bar] > *']) {
      expect(await style(page, part, 'print-color-adjust'), part).toBe('exact')
    }
  })

  it('chart/value-axis: a very small value starts at the baseline, and it goes in the direction of the value', async () => {
    const page = await still({ only: ['zero'] })
    const zero = await box(page, '#zero [data-zero]')
    for (const series of [0, 1]) {
      expect(await page.locator(`${point('zero', series, 0)} [data-part=fill]`).count()).toBe(0)
      const [above, below] = [await box(page, `${point('zero', series, 1)} [data-part=fill]`), await box(page, `${point('zero', series, 3)} [data-part=fill]`)]
      expect(above.y + above.height, `${series}`).toBeLessThanOrEqual(zero.y + 0.5)
      expect(below.y, `${series}`).toBeGreaterThanOrEqual(zero.y - 0.5)
    }
  })

  it('chart/focus: the focused point has the ring of 2 px, 2 px from the mark, and a marker of 14 px', async ({ expect }) => {
    const page = await still({ only: ['dark', 'bars'] })
    await page.locator('#dark').getByRole('button', { name: 'Table' }).focus()
    await page.keyboard.press('Tab')
    const mark = `${point('dark', 0, 0)} > span`
    const ring = await color(page, 'dark', '--mono-color-role-ring')
    expect([await style(page, mark, 'outline-style'), await style(page, mark, 'outline-width'), await style(page, mark, 'outline-offset')]).toEqual(['solid', '2px', '2px'])
    expect(await style(page, mark, 'outline-color')).toBe(ring)
    await expect.poll(async () => (await box(page, `${mark} svg`)).width, SLOW).toBeCloseTo(14, 1)
    expect((await box(page, `${point('dark', 0, 9)} svg`)).width).toBeCloseTo(10, 1)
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
    const page = await still({ only: ['dark', 'touch', 'bars', 'thin-bars', 'many-bars'] })
    const target = async (id: string) => {
      const b = await box(page, point(id, 0, 3))
      return [b.width, b.height]
    }
    expect(await target('dark')).toEqual([24, 24])
    expect(await target('touch')).toEqual([44, 44])
    const plot = await box(page, '#bars [data-part=plot]')
    const bar = await box(page, point('bars', 1, 0))
    expect([bar.width, bar.height]).toEqual([36, plot.height])
    const first = await box(page, point('bars', 0, 0))
    expect(bar.x - first.x - first.width).toBe(4)
    // With 90 bars in 520 px, the gaps are smaller. Each value has a visible bar, and the bars have the same width.
    for (const id of ['thin-bars', 'many-bars']) {
      const widths = await page.locator(`#${id} [data-part=mark]`).evaluateAll((all) => all.map((mark) => mark.getBoundingClientRect().width))
      expect(widths.length, id).toBe(90)
      expect(Math.min(...widths), id).toBeGreaterThan(2)
      expect(Math.max(...widths) - Math.min(...widths), id).toBeLessThan(0.1)
    }
    // 30 px above a point and 15 px beside it: no marker is there.
    const at = await center(page, point('dark', 1, 4))
    await page.mouse.click(at.x + 15, at.y + 30)
    expect(await page.locator(point('dark', 1, 4)).getAttribute('aria-pressed')).toBe('true')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-point'))).toBe('1-4')
  })

  it('chart/density: the texts are 11 px and 12 px for pointer, 12 px and 13 px for touch', async () => {
    const page = await still({ only: ['dark', 'touch'] })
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
    const page = await still({ height: 5200, only: ['dark', 'rtl', 'narrow', 'bars'] })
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
        // Safari sends the end of the hover with the next frame.
        await page.locator(`#${id} [data-part=value-label]`).waitFor({ state: 'detached' })
        await page.locator(point(id, series, index)).focus()
        expect(await page.locator(`#${id} [data-part=value-label]`).textContent(), name).toBe(text)
        await page.evaluate(() => (document.activeElement as HTMLElement).blur())
      }
    }
  })

  it('chart/value-label: in a plot that scrolls, the label is not cut, and it hides while its bar is out of view', async ({ expect }) => {
    const page = await still({ only: ['touch', 'scroll-bars'] })
    const label = '#scroll-bars [data-part=value-label]'
    const scroll = (left: number) => page.locator('#scroll-bars [data-part=along]').evaluate((e, x) => void (e.scrollLeft = x), left)
    await page.locator('#scroll-bars [data-point="1-8"]').focus()
    await expect.poll(() => style(page, label, 'visibility'), SLOW).toBe('visible')
    await scroll(400)
    await expect.poll(() => style(page, label, 'visibility'), SLOW).toBe('hidden')
    await scroll(0)
    await expect.poll(() => style(page, label, 'visibility'), SLOW).toBe('visible')
    // The mouse rests, and the wheel moves the plot. A different bar is then below the mouse.
    await page.evaluate(() => (document.activeElement as HTMLElement).blur())
    const at = await center(page, point('scroll-bars', 0, 12))
    await page.mouse.move(at.x, at.y)
    expect(await page.locator(label).count()).toBe(1)
    await page.mouse.wheel(200, 0)
    await expect.poll(() => page.locator(label).count(), SLOW).toBe(0)
    await page.mouse.move(0, 0)
    // In a small width, the text has more lines.
    await page.locator('#scroll-bars').evaluate((cell) => {
      cell.style.width = '256px'
      cell.dataset.density = 'touch'
    })
    for (const index of [10, 56, 62, 68, 72, 88]) {
      await page.locator(`#scroll-bars [data-point="2-${index}"]`).focus()
      const cut = () =>
        page.locator('#scroll-bars').evaluate((cell) => {
          const [view, text] = ['along', 'value-label'].map((part) => cell.querySelector(`[data-part=${part}]`)!.getBoundingClientRect())
          return [text!.top >= view!.top - 0.5, text!.bottom <= view!.bottom + 0.5, text!.left >= view!.left, text!.right <= view!.right]
        })
      await expect.poll(cut, { ...SLOW, message: `${index}` }).toEqual([true, true, true, true])
    }
  })

  it('chart/value-label: a scrub along the axis moves the label, and the last point keeps it', async ({ expect }) => {
    const page = await still({ width: 390, height: 900, hasTouch: true, isMobile: true, only: ['narrow'] })
    await page.locator('#narrow [data-part=plot]').scrollIntoViewIfNeeded()
    const touch = await page.context().newCDPSession(page)
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: { x: number; y: number }) =>
      touch.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] })
    const from = await center(page, point('narrow', 0, 2))
    const to = await center(page, point('narrow', 0, 6))
    await send('touchStart', from)
    for (let k = 1; k <= 8; k++) await send('touchMove', { x: from.x + ((to.x - from.x) * k) / 8, y: from.y + ((to.y - from.y) * k) / 8 })
    const label = page.locator('#narrow [data-part=value-label]')
    await expect.poll(() => label.textContent(), SLOW).toContain('July 2026')
    await send('touchEnd')
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('data-point')), SLOW).toBe('0-6')
    expect(await label.textContent()).toContain('43,000 trips')
  })

  it('chart/target: a plot that scrolls also scrolls with a touch', async ({ expect }) => {
    const page = await still({ width: 390, height: 900, hasTouch: true, isMobile: true, only: ['scroll-bars'] })
    const along = page.locator('#scroll-bars [data-part=along]')
    await along.scrollIntoViewIfNeeded()
    const { x, y, width, height } = await box(page, '#scroll-bars [data-part=plot]')
    const touch = await page.context().newCDPSession(page)
    // The movement is a scroll from its start: no value label shows, and no point gets the focus.
    await page.evaluate(() => {
      Object.assign(window, { labels: 0 })
      new MutationObserver(() => {
        if (document.querySelector('#scroll-bars [data-part=value-label]')) (window as unknown as { labels: number }).labels += 1
      }).observe(document.querySelector('#scroll-bars')!, { childList: true, subtree: true })
    })
    // Each event has its own time: on a slow computer, the finger moves with the same speed.
    const from = Math.max(x, 0) + Math.min(width, 300) / 2 + 75
    const start = Date.now() / 1000
    for (let k = 0; k <= 10; k++) {
      const touchPoints = [{ x: from - 15 * k, y: y + height / 2 }]
      await touch.send('Input.dispatchTouchEvent', { type: k === 0 ? 'touchStart' : 'touchMove', touchPoints, timestamp: start + k / 60 })
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: start + 11 / 60 })
    await expect.poll(() => along.evaluate((e) => e.scrollLeft), SLOW).toBeGreaterThan(50)
    expect(await page.evaluate(() => [(window as unknown as { labels: number }).labels, document.activeElement?.hasAttribute('data-point')])).toEqual([0, false])
  })

  it('chart/labels: the names are at the ends, do not overlap, and go to a legend in a small width', async ({ expect }) => {
    const page = await still({ only: ['dark', 'narrow', 'near'] })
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
    await expect.poll(() => page.locator('#narrow [data-part=legend]').count(), SLOW).toBe(0)
  })

  it('chart/axis-labels: the dates do not overlap in a small width, and the longest date fits', async ({ expect }) => {
    const page = await still({ only: ['dark', 'days'] })
    for (const [id, width] of [['days', 420], ['days', 260], ['dark', 260]] as const) {
      await page.locator(`#${id}`).evaluate((el, w) => (el.style.width = `${w}px`), width)
      const boxes = () =>
        page.locator(`#${id} [data-part=category-axis] > div > span`).evaluateAll((all) => all.map((el) => el.getBoundingClientRect()).map(({ left, right }) => ({ left, right })))
      await expect.poll(async () => (await boxes()).every((b, i, all) => i === 0 || b.left - all[i - 1]!.right >= 4), { ...SLOW, message: `${id} ${width}` }).toBe(true)
      expect((await boxes()).length).toBeGreaterThanOrEqual(3)
    }
  })

  /** The labels of the categories: their number, the ones that end with an ellipsis, the smallest space between two, and the scroll. */
  const labels = (page: Page, id: string, width?: number) =>
    page.locator(`#${id}`).evaluate(async (cell, w) => {
      if (w) cell.style.width = `${w}px`
      cell.scrollIntoView()
      await (window as unknown as Settled).settled()
      const all = [...cell.querySelectorAll<HTMLElement>('[data-part=category-axis] > div > span')]
      const boxes = all.map((e) => e.getBoundingClientRect())
      const along = cell.querySelector('[data-part=along]')!
      /** True when a word of the name has its last letters on the next line. */
      const isBroken = (e: HTMLElement) => {
        e.style.cssText += ';overflow-wrap:normal;hyphens:manual;overflow:auto'
        const isWide = e.scrollWidth > e.clientWidth + 1
        for (const name of ['overflow-wrap', 'hyphens', 'overflow']) e.style.removeProperty(name)
        return isWide
      }
      return {
        count: all.length,
        broken: all.filter(isBroken).map((e) => e.textContent),
        cut: all.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => e.textContent),
        space: Math.min(...boxes.slice(1).map((b, i) => b.left - boxes[i]!.right)),
        scrolls: along.scrollWidth > along.clientWidth && getComputedStyle(along).overflowX === 'auto',
        slot: cell.querySelector<HTMLElement>('[data-part=plot]')!.offsetWidth / cell.querySelectorAll('[data-point]').length,
      }
    }, width)

  it('chart/names: on a phone, the user sees six bars with their names at one time, and only a long word ends with an ellipsis', async ({ expect }) => {
    const page = await still({ only: ['names', 'stages'] })
    // On a line, each name that goes away is not known to the user. Thus a line keeps all its names while they have the space.
    expect(await labels(page, 'stages')).toMatchObject({ count: 6, cut: ['Documents and spreadsheets', 'Telecommunications', 'Files that the departments share with each other'], scrolls: false })
    // The charts of a phone of 390 px and of a phone of 360 px, with the margins of the page.
    for (const width of [374, 344]) expect(await labels(page, 'names', width), `${width}`).toMatchObject({ count: 6, cut: ['Documents and spreadsheets', 'Telecommunications', 'Files that the departments share with each other'], scrolls: false })
    // With less space, the plot scrolls, and each name shows in full. A very long word breaks.
    const small = await labels(page, 'names', 260)
    expect(small).toMatchObject({ count: 6, cut: [], broken: ['Telecommunications'], scrolls: true })
    expect(small.space).toBeGreaterThanOrEqual(4)
    expect(await labels(page, 'names', 900)).toMatchObject({ count: 6, cut: [], scrolls: false })
  })

  it('chart/names: in a sequence, each name that shows is complete, thus its number shows', async ({ expect }) => {
    const page = await still({ only: ['classes', 'regions'] })
    for (const id of ['classes', 'regions']) {
      for (const width of [320, 374, 520, 700]) {
        const read = await labels(page, id, width)
        expect(read, `${id} ${width}`).toMatchObject({ cut: [], broken: [], scrolls: false })
        expect(read.count, `${id} ${width}`).toBeGreaterThanOrEqual(2)
        expect(read.space, `${id} ${width}`).toBeGreaterThanOrEqual(3.5)
      }
    }
  })

  it('chart/names: when the plot scrolls, a name with many lines shows in full', async ({ expect }) => {
    const page = await still({ only: ['trades'] })
    expect(await labels(page, 'trades')).toMatchObject({ count: 6, cut: [], scrolls: true })
  })

  it('chart/names: in a parent that takes the width of its content, the chart keeps its width', async ({ expect }) => {
    const page = await still({ only: ['content'] })
    const parents = ['display:flex', 'display:flex;flex-direction:column;align-items:flex-start', 'display:grid;justify-items:start']
    for (const parent of parents) {
      const widths = await page.locator('#content').evaluate(async (cell, css) => {
        const chart = cell.querySelector<HTMLElement>('[data-mono=chart]')!
        cell.style.cssText = `width:1000px;${css}`
        const read: number[] = []
        for (let i = 0; i < 14; i++) {
          await (window as unknown as Settled).settled()
          read.push(Math.round(chart.offsetWidth))
        }
        return read
      }, parent)
      expect(new Set(widths.slice(4)).size, `${parent}: ${widths.join(' ')}`).toBe(1)
    }
  })

  it('chart/minus: a copy of the table has a hyphen as the sign of each number, as a text and as cells, and the screen keeps its sign', async () => {
    const page = await client.open({ only: ['copy'] })
    await page.evaluate(() => {
      const sink = document.body.appendChild(document.createElement('textarea'))
      sink.id = 'sink'
      sink.addEventListener('paste', ({ clipboardData }) => {
        const cells = new DOMParser().parseFromString(clipboardData?.getData('text/html') ?? '', 'text/html').querySelectorAll('tbody td')
        Object.assign(window, { pasted: [clipboardData?.getData('text/plain') ?? '', [...cells].map((cell) => cell.textContent)] })
      })
    })
    const texts = () => page.locator('#copy tbody td').allTextContents()
    const shown = ['\u22124', '0', '1,234.5', '\u22121,234.5']
    expect(await texts()).toEqual(shown)
    // From the first text to the last one, as a person selects it.
    await page.evaluate(() => {
      const [first, last] = [document.querySelector('#copy tbody th'), [...document.querySelectorAll('#copy tbody bdi')].at(-1)].map((cell) => cell?.firstChild as Text)
      getSelection()?.setBaseAndExtent(first as Text, 0, last as Text, (last as Text).length)
    })
    await page.keyboard.press('ControlOrMeta+c')
    await expect.poll(texts, SLOW).toEqual(shown)
    await page.locator('#sink').click()
    await page.keyboard.press('ControlOrMeta+v')
    const [text, cells] = await page.evaluate(() => (window as unknown as { pasted: [string, string[]] }).pasted)
    expect(cells).toEqual(shown.map((value) => value.replace('\u2212', '-')))
    expect(text).toContain('-1,234.5')
    expect(text).not.toContain('\u2212')
    // The selection can start before the table.
    await page.evaluate(() => {
      document.querySelector('#copy')?.insertAdjacentHTML('beforebegin', '<h2 id="title">Changes</h2>')
      const last = [...document.querySelectorAll('#copy tbody bdi')].at(-1)?.firstChild as Text
      ;(document.activeElement as HTMLElement).blur()
      getSelection()?.setBaseAndExtent(document.querySelector('#title')?.firstChild as Text, 0, last, last.length)
    })
    await page.keyboard.press('ControlOrMeta+c')
    await expect.poll(texts, SLOW).toEqual(shown)
    await page.locator('#sink').click()
    await page.keyboard.press('ControlOrMeta+v')
    const [more, same] = await page.evaluate(() => (window as unknown as { pasted: [string, string[]] }).pasted)
    expect([more.includes('Changes'), more.includes('\u2212'), same]).toEqual([true, false, cells])
  })

  it('chart/table: at two times the text size, the text of the view switch keeps a space above and below', async () => {
    const page = await still({ only: ['dark', 'touch'] })
    const space = (id: string) =>
      page.locator(`#${id} button[aria-pressed=true]`).evaluate((button) => {
        const text = document.createRange()
        text.selectNodeContents(button)
        const [own, line] = [button.getBoundingClientRect(), text.getBoundingClientRect()]
        return [own.height, Math.min(line.top - own.top, own.bottom - line.bottom)]
      })
    const usual = await Promise.all(['dark', 'touch'].map(space))
    expect(usual.map(([height]) => height)).toEqual([32, 44])
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
    for (const id of ['dark', 'touch']) expect((await space(id))[1], id).toBeGreaterThanOrEqual(4)
  })

  it('chart/names: at two times the text size, no name ends with an ellipsis, and names with a number have fewer labels', async ({ expect }) => {
    const page = await still({ only: ['hundred', 'names'] })
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
    for (const width of [260, 374, 700, 1400]) {
      const read = await labels(page, 'names', width)
      expect(read, `${width}`).toMatchObject({ count: 6, cut: [], scrolls: width < 1400 })
      expect(read.space, `${width}`).toBeGreaterThanOrEqual(4)
    }
    // One hundred stops: each bar keeps its width of 2 px, and the names do not make the plot wider.
    const stops = await labels(page, 'hundred')
    expect(stops).toMatchObject({ cut: [], slot: 4 })
    expect(stops.count).toBeGreaterThanOrEqual(4)
    expect(stops.count).toBeLessThan(20)
    expect(stops.space).toBeGreaterThanOrEqual(3.5)
  })

  it('chart/axis-labels: at two times the text size, the dates do not overlap, also at the two ends of the axis', async ({ expect }) => {
    const page = await still({ only: ['dark', 'many-bars', 'days', 'arabic'] })
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
    for (const id of ['days', 'many-bars', 'dark', 'arabic']) {
      for (const width of [300, 340, 390, 420, 460, 540, 620, 700]) {
        const read = await labels(page, id, width)
        expect(read.space, `${id} ${width}`).toBeGreaterThanOrEqual(7.5)
        expect(read.count, `${id} ${width}`).toBeGreaterThanOrEqual(2)
      }
    }
  })

  it('chart/series-limit: the two themes give the five colors and the color of Other, and the texts have no series color', async () => {
    const page = await still({ only: ['colors', 'colors-light'] })
    for (const id of ['colors', 'colors-light']) {
      const wanted = await Promise.all(['c1', 'c2', 'c3', 'c4', 'c5', 'c-other'].map((c) => color(page, id, `--mono-color-chart-${c}`)))
      expect(new Set(wanted).size).toBe(6)
      for (const [s, value] of wanted.entries()) {
        expect(await style(page, `#${id} [data-part=marks] g:nth-of-type(${s + 1}) path`, 'stroke')).toBe(value)
        expect(await style(page, `${point(id, s, 9)} path`, 'fill')).toBe(value)
      }
      expect(await style(page, `#${id} [data-part=names] > span`, 'color')).toBe(await color(page, id, '--mono-color-role-fg'))
    }
    expect(await color(page, 'colors', '--mono-color-chart-c1')).not.toBe(await color(page, 'colors-light', '--mono-color-chart-c1'))
  })

  it('chart/goal: the line is at its value, and its text and the last actual value are inside the plot and over no line', async () => {
    const page = await still({ only: ['goal', 'goal-rtl'] })
    for (const id of ['goal', 'goal-rtl']) {
      const plot = await box(page, `#${id} [data-part="plot"]`)
      const line = await box(page, `#${id} [data-part="goal"]`)
      const max = Number((await page.locator(`#${id} [data-part="value-axis"] span`).last().textContent())?.replace(/\D/g, ''))
      expect(line.y).toBeCloseTo(plot.y + plot.height * (1 - (id === 'goal' ? 52000 : 70000) / max), 0)
      expect([line.width, line.height]).toEqual([plot.width, 1])
      for (const name of ['goal-label', 'last-value']) {
        const text = await box(page, `#${id} [data-part="${name}"]`)
        expect([text.x >= plot.x - 0.5, text.x + text.width <= plot.x + plot.width + 0.5, text.y >= plot.y - 0.5], `${id} ${name}`).toEqual([true, true, true])
        // No point of the drawing is in the box of the text: the lines are a set of short steps.
        const hits = await page.locator(`#${id}`).evaluate((cell, part) => {
          const rect = cell.querySelector(`[data-part="${part}"]`)!.getBoundingClientRect()
          return [...cell.querySelectorAll<SVGPathElement>('path[data-part="mark"]')].flatMap((path) => {
            const matrix = path.getScreenCTM()!
            const length = path.getTotalLength()
            return Array.from({ length: 400 }, (_, i) => path.getPointAtLength((i / 399) * length).matrixTransform(matrix)).filter(
              (p) => p.x > rect.left && p.x < rect.right && p.y > rect.top && p.y < rect.bottom,
            )
          }).length
        }, name)
        expect([id, name, hits]).toEqual([id, name, 0])
      }
    }
  })

  it('chart/height: two charts in one row have the same height, and the plot uses the space', async () => {
    const page = await client.open({ only: ['dark', 'row'] })
    const boxes = async (part: string) => page.locator(`#row [data-part="${part}"]`).evaluateAll((els) => els.map((e) => ({ bottom: Math.round(e.getBoundingClientRect().bottom), height: Math.round(e.getBoundingClientRect().height) })))
    const [first, second] = await boxes('frame')
    expect(first?.bottom).toBe(second?.bottom)
    const plots = await boxes('plot')
    expect(plots[0]?.bottom).toBe(plots[1]?.bottom)
    expect(plots.map((p) => p.height >= 300)).toEqual([true, true])
    // Alone, a chart keeps the height of 300 px.
    expect((await box(page, '#dark [data-part="plot"]')).height).toBe(300)
  })

  it('chart/height: when the table is below the plot, the plot uses the remaining height, and it becomes smaller again', async ({ expect }) => {
    const page = await still({ height: 1700, only: ['both-row'] })
    /** The height of each plot, the space between the plot and its table, and the space below the table. */
    const read = (height: number) =>
      page.locator('#both-row').evaluate(async (cell, next) => {
        const { setHeight, settled } = window as unknown as Settled & { setHeight: (height: number) => void }
        setHeight(next)
        await settled()
        return [...cell.querySelectorAll<HTMLElement>('[data-mono=chart]')].map((chart) => {
          const [frame, plot, axis, table] = ['frame', 'plot', 'category-axis', 'table'].map((part) => chart.querySelector(`[data-part=${part}]`)!.getBoundingClientRect())
          return { plot: Math.round(plot!.height), between: Math.round(table!.top - axis!.bottom), below: Math.round(frame!.bottom - table!.bottom) }
        })
      }, height)
    const high = await read(1500)
    for (const { plot, between, below } of high) {
      expect(plot).toBeGreaterThan(600)
      // The gap of 16 px, and the padding of 16 px with the border of 1 px.
      expect([between, below]).toEqual([16, 17])
    }
    // The two frames have the same height, and the second table has eight more rows.
    expect(high[0]!.plot - high[1]!.plot).toBeGreaterThan(300)
    // The higher neighbor goes away: the chart with the long table gives the height of the row.
    const low = await read(100)
    expect(low[1]!.plot).toBe(300)
    expect(low.map(({ between, below }) => [between, below])).toEqual([[16, 17], [16, 17]])
  })

  it('chart/share: the bar is 6 px high, its parts are 2 px apart, and their widths are their shares', async () => {
    const page = await client.open({ only: ['share'] })
    const parts = await page.locator('#share [data-part="mark"]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map(({ left, right, width, height }) => ({ left, right, width, height })))
    expect(parts.map((p) => p.height)).toEqual([6, 6, 6, 6])
    expect(parts.slice(1).map((p, i) => Math.round((p.left - parts[i]!.right) * 10) / 10)).toEqual([2, 2, 2])
    expect(parts[0]!.width / parts[2]!.width).toBeCloseTo(2.5, 1)
    // A very small part is as wide as it is high.
    expect(parts[3]!.width).toBe(6)
    expect((await box(page, '#share li')).height).toBe(32)
  })

  it('chart/stacked: 2 px of the surface are between two parts, a very small part shows, and only the ends are round', async () => {
    const page = await still({ only: ['stack', 'stack-many'] })
    const fill = (series: number, index: number) => box(page, `${point('stack', series, index)} [data-part=fill]`)
    const zero = (await box(page, '#stack [data-zero]')).y
    const [bus, train, tram, refunds] = [await fill(0, 0), await fill(1, 0), await fill(2, 0), await fill(3, 0)]
    // From zero up: Bus, Train, and Tram. Refunds goes down.
    expect(bus.y + bus.height).toBeCloseTo(zero, 0)
    expect(bus.y - (train.y + train.height)).toBeCloseTo(2, 1)
    expect(train.y - (tram.y + tram.height)).toBeCloseTo(2, 1)
    expect(refunds.y).toBeCloseTo(zero, 0)
    expect([bus.width, new Set([bus.x, train.x, tram.x, refunds.x]).size]).toEqual([36, 1])
    // The end of the bar is at its sum: 40 of the axis from -20 to 60.
    const plot = await box(page, '#stack [data-part=plot]')
    expect(tram.y - plot.y).toBeCloseTo(plot.height / 4, 0)
    // 0.05 of 80 is less than half a pixel.
    expect((await fill(1, 1)).height).toBeGreaterThanOrEqual(1)
    const radius = (series: number, side: string) => style(page, `${point('stack', series, 0)} [data-part=mark]`, `border-${side}-left-radius`)
    expect([await radius(0, 'top'), await radius(1, 'top'), await radius(2, 'bottom'), await radius(3, 'top')]).toEqual(['0px', '0px', '0px', '0px'])
    expect([Number.parseFloat(await radius(2, 'top')), Number.parseFloat(await radius(3, 'bottom'))].every((r) => r > 0)).toBe(true)
    // With 90 bars, each bar is 2 px wide or more. The parts need no more width than one bar.
    const many = await page.locator('#stack-many').evaluate((cell) => ({
      least: Math.min(...[...cell.querySelectorAll<HTMLElement>('[data-part=fill]')].map((e) => e.offsetWidth)),
      slot: cell.querySelector<HTMLElement>('[data-part=plot]')!.offsetWidth / 90,
    }))
    expect(many.least).toBeGreaterThanOrEqual(2)
    expect(many.slot).toBeCloseTo(4, 0)
  })

  it('chart/stacked: very small parts next to each other can share one pixel, and the keyboard and the value label give each one', async () => {
    const page = await still({ only: ['stack-small'] })
    const part = (series: number) => box(page, `${point('stack-small', series, 0)} [data-part=fill]`)
    const small = [await part(1), await part(2), await part(3)]
    for (const { height } of small) expect(height).toBeCloseTo(1, 1)
    // 0.5 of 1000 is less than one pixel, thus the three parts are not 3 px high together.
    expect(small[0]!.y + 1 - small[2]!.y).toBeLessThan(2)
    await page.locator(point('stack-small', 0, 0)).focus()
    for (const name of ['Part 2', 'Part 3', 'Part 4', 'Part 5']) {
      await page.keyboard.press('ArrowUp')
      expect(await page.locator('#stack-small [data-part=value-label]').textContent()).toMatch(new RegExp(`^${name} `))
      // The active part is over the others, and it is larger.
      expect((await box(page, '#stack-small [data-active] [data-part=fill]')).height).toBeGreaterThanOrEqual(5)
    }
  })

  it('chart/target: in stacked bars, the pointer selects the part below it, and a very small part does not take its neighbor', async () => {
    const page = await still({ height: 2000, only: ['stack'] })
    const part = (series: number, index: number) => box(page, point('stack', series, index))
    const active = () => page.locator('#stack [data-active]').getAttribute('data-point')
    const [bus, tram] = [await part(0, 1), await part(2, 1)]
    const x = bus.x + bus.width / 2
    const plot = await box(page, '#stack [data-part=plot]')
    const places = [[bus.y + 4, '0-1'], [bus.y + bus.height - 2, '0-1'], [tram.y + tram.height - 4, '2-1'], [tram.y - 20, '2-1'], [plot.y + plot.height - 1, '3-1']] as const
    for (const [y, expected] of places) {
      await page.mouse.move(x, y)
      expect(await active(), `${y}`).toBe(expected)
    }
    // A press beside the bar selects the part at the same height.
    await page.mouse.click(x + 40, bus.y + bus.height / 2)
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-point'))).toBe('0-1')
  })

  it('chart/selected: in stacked bars, the surface color is around the selected part and around the focus ring', async () => {
    const page = await still({ only: ['stack'] })
    const surface = await color(page, 'stack', '--mono-color-role-surface')
    const halo = async (series: number, index: number) => {
      const mark = `${point('stack', series, index)} [data-part=mark]`
      return [await style(page, mark, 'background-color', '::before'), await style(page, mark, 'top', '::before')]
    }
    expect(await halo(1, 3)).toEqual([surface, '-4px'])
    expect(await page.locator('#stack [data-part=selected-ring]').count()).toBe(1)
    await page.locator('#stack').getByRole('button', { name: 'Table' }).focus()
    await page.keyboard.press('Tab')
    // The Tab stop is the selected part. The arrow key goes to the part below it.
    await page.keyboard.press('ArrowDown')
    const mark = `${point('stack', 0, 3)} [data-part=mark]`
    expect([await style(page, mark, 'outline-style'), await style(page, mark, 'outline-width'), await style(page, mark, 'outline-offset')]).toEqual(['solid', '2px', '4px'])
    // 4 px to the ring, 2 px of the ring, and 2 px of the surface.
    expect(await halo(0, 3)).toEqual([surface, '-8px'])
    expect(await page.locator('#stack [data-part=value-label]').textContent()).toContain('Total 40.5 trips')
  })

  it('chart/value-label: the label of a part of a stacked bar hides no part of this bar, and it stays inside the frame', async () => {
    const page = await still({ height: 2000, only: ['stack', 'stack-full', 'stack-full-rtl'] })
    // The bars of the second and the third chart have the full height of the plot: the label is next to the bar.
    for (const id of ['stack', 'stack-full', 'stack-full-rtl']) {
      const frame = await box(page, `#${id} [data-part=frame]`)
      for (const at of ['0-0', '3-0', '0-1', '2-2', '0-3', '3-4']) {
        const target = page.locator(`#${id} [data-point="${at}"]`)
        if (!(await target.count())) continue
        await target.focus()
        const label = await box(page, `#${id} [data-part=value-label]`)
        const hidden = await page.locator(`#${id} [data-part=fill]`).evaluateAll(
          (all, [index, b]) =>
            all.filter((e) => {
              const { left, right, top, bottom } = e.getBoundingClientRect()
              const isSameBar = e.closest<HTMLElement>('[data-point]')?.dataset.point?.endsWith(`-${index}`)
              return isSameBar && left < b.x + b.width && right > b.x && top < b.y + b.height && bottom > b.y
            }).length,
          [at.slice(2), label] as const,
        )
        expect(hidden, `${id} ${at}`).toBe(0)
        const isInside = [label.x >= frame.x, label.x + label.width <= frame.x + frame.width, label.y >= frame.y - 0.5, label.y + label.height <= frame.y + frame.height]
        expect(isInside, `${id} ${at}`).toEqual([true, true, true, true])
      }
    }
  })

  it('chart/both: the table is next to the chart when the two have the space, and below it in a small width or with a large text', async ({ expect }) => {
    const page = await still({ only: ['both', 'both-long', 'both-six'] })
    const read = (id: string, change: { width?: number; dir?: string; text?: string } = {}) =>
      page.locator(`#${id}`).evaluate(async (cell, { width, dir, text }) => {
        if (width) cell.style.width = `${width}px`
        if (dir) cell.setAttribute('dir', dir)
        if (text) document.documentElement.style.fontSize = text
        await (window as unknown as Settled).settled()
        const [frame, plot, axis, table] = ['frame', 'plot', 'category-axis', 'table'].map((part) => cell.querySelector(`[data-part=${part}]`)!.getBoundingClientRect())
        const place = table!.top >= axis!.bottom ? 'below' : table!.left >= plot!.right ? 'right' : table!.right <= plot!.left ? 'left' : 'over'
        return { place, inFrame: table!.right <= frame!.right && table!.left >= frame!.left, plot: Math.round(plot!.height), gap: Math.round(table!.bottom - axis!.bottom) }
      }, change)
    // Ten months are higher than 300 px: the plot uses the height of the table.
    const wide = await read('both')
    expect(wide).toMatchObject({ place: 'right', inFrame: true })
    expect(wide.plot).toBeGreaterThan(400)
    expect(Math.abs(wide.gap)).toBeLessThanOrEqual(1)
    expect(await read('both', { dir: 'rtl' })).toMatchObject({ place: 'left', inFrame: true })
    expect(await read('both', { dir: 'ltr', width: 390 })).toMatchObject({ place: 'below', inFrame: true, plot: 300 })
    // A table with many columns goes below in the same width. Next to a long table, the plot keeps its height.
    expect(await read('both', { width: 720 })).toMatchObject({ place: 'right' })
    expect(await read('both-six', { width: 720 })).toMatchObject({ place: 'below', plot: 300 })
    expect(await read('both-long')).toMatchObject({ place: 'right', plot: 300 })
    expect(await read('both', { width: 900, text: '200%' })).toMatchObject({ place: 'below', inFrame: true })
    // In a very small width, the table scrolls in its own box, and the page does not.
    await read('both', { width: 320 })
    expect(await page.locator('#both').evaluate((cell) => [cell.scrollWidth <= cell.clientWidth, cell.querySelector('[role=region]') !== null])).toEqual([true, true])
  })

  it('chart/states: the frame of the chart and its table keeps its height during a load', async ({ expect }) => {
    const page = await still({ only: ['both'] })
    const height = async () => (await box(page, '#both [data-part=frame]')).height
    const set = (props: object) => page.evaluate((p) => (window as unknown as { setBoth: (p: object) => void }).setBoth(p), props)
    await page.evaluate(() => (window as unknown as Settled).settled())
    const ready = await height()
    expect(ready).toBeGreaterThan(450)
    await set({ state: 'loading' })
    await page.waitForSelector('#both [data-part=loading]')
    expect(await height()).toBe(ready)
    await set({ state: 'ready' })
    await page.waitForSelector('#both [data-part=table]')
    await expect.poll(height, SLOW).toBe(ready)
  })

  it('chart/sparkline: it has 104 x 32 px or the size of the app, a line of 2 px, and a point of 8 px in its box', async () => {
    const page = await client.open({ only: ['spark', 'spark-narrow', 'spark-rtl'] })
    const read = (id: string, n = 1) =>
      page.locator(`#${id} > :nth-child(${n})`).evaluate((root) => {
        const [mark, last] = ['mark', 'last'].map((part) => getComputedStyle(root.querySelector(`[data-part=${part}]`)!))
        const outer = root.getBoundingClientRect()
        const inner = root.firstElementChild!.getBoundingClientRect()
        return {
          size: [outer.width, outer.height],
          room: [inner.left - outer.left, inner.top - outer.top, outer.right - inner.right, outer.bottom - inner.bottom],
          line: [mark!.strokeWidth, mark!.vectorEffect],
          dot: [last!.strokeWidth, last!.strokeLinecap, last!.vectorEffect],
          motion: root.getAnimations({ subtree: true }).length,
        }
      })
    const look = { room: [4, 4, 4, 4], line: ['2px', 'non-scaling-stroke'], dot: ['8px', 'round', 'non-scaling-stroke'], motion: 0 }
    expect(await read('spark')).toEqual({ size: [104, 32], ...look })
    expect(await read('spark', 2)).toEqual({ size: [320, 48], ...look })
    expect(await read('spark-narrow')).toEqual({ size: [24, 32], ...look })
    // chart/direction: the time goes from right to left, thus the last value is at the left side.
    const last = (id: string) =>
      page.locator(`#${id} [role=img]`).first().evaluate((root) => {
        const [box, dot] = [root.getBoundingClientRect(), root.querySelector('[data-part=last]')!.getBoundingClientRect()]
        return (dot.left + dot.width / 2 - box.left) / box.width
      })
    expect(await last('spark')).toBeGreaterThan(0.9)
    expect(await last('spark-rtl')).toBeLessThan(0.1)
    for (const id of ['spark', 'spark-rtl']) expect(await style(page, `#${id} [data-part=mark]`, 'stroke'), id).toBe(await color(page, id, '--mono-color-chart-c1'))
    const system = await forceColors(page)
    expect([await style(page, '#spark [data-part=mark]', 'stroke'), await style(page, '#spark [data-part=last]', 'stroke')]).toEqual([system.CanvasText, system.CanvasText])
  })

  it('chart/text-space: no text of the plot is on top of a different one, for each place of the goal and at two times the text size', async () => {
    const page = await still({ only: ['texts'] })
    const shapes = {
      rise: [21, 43, 61, 89, 112, 141, 184, 201, 216, 232],
      valley: [200, 180, 150, 120, 90, 70, 60, 90, 130, 190],
      flat: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
      low: [5, 4, 6, 5, 4, 6, 5, 180, 190, 200],
    }
    for (const [text, width] of [['100%', 320], ['200%', 320], ['200%', 700]] as const) {
      const wrong = await page.locator('#texts').evaluate(async (cell, [fontSize, w, all]) => {
        document.documentElement.style.fontSize = fontSize as string
        cell.style.width = `${w}px`
        const { setTexts, settled } = window as unknown as Settled & { setTexts: (props: { values: number[]; goal: number }) => void }
        const found: string[] = []
        for (const [shape, values] of Object.entries(all as Record<string, number[]>)) {
          // The goal is above, at, and a little below the last actual value.
          for (const move of [-20, -6, 0, 6, 20]) {
            setTexts({ values, goal: Math.max(values[6]! + move, 0) })
            await settled()
            const plot = cell.querySelector('[data-part=plot]')!.getBoundingClientRect()
            const nodes = cell.querySelectorAll<HTMLElement>(
              '[data-part=goal-label], [data-part=last-value], [data-part=projected], [data-part=axis-title], [data-part=value-axis] > span, [data-part=category-axis] > div > span, [data-part=names][data-shown] > span, [data-part=legend] li',
            )
            const texts = [...nodes].map((node) => ({ node, name: node.dataset.part ?? node.textContent, box: node.getBoundingClientRect() }))
            for (const [i, a] of texts.entries()) {
              for (const b of texts.slice(i + 1)) {
                const across = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left)
                const down = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)
                if (across > 0.5 && down > 0.5) found.push(`${shape} ${move}: ${a.name} and ${b.name}`)
              }
              const { left, right, top, bottom } = a.box
              const isInside = left >= plot.left - 0.5 && right <= plot.right + 0.5 && top >= plot.top - 0.5 && bottom <= plot.bottom + 0.5
              if (['goal-label', 'last-value'].includes(a.name!) && !isInside) found.push(`${shape} ${move}: ${a.name} is out of the plot`)
            }
            if (!cell.querySelector('[data-part=goal-label]') || !cell.querySelector('[data-part=last-value]')) found.push(`${shape} ${move}: a text is missing`)
          }
        }
        return found
      }, [text, width, shapes] as const)
      expect(wrong, `${text} ${width}`).toEqual([])
    }
    // With no projection, the title of the axis or the legend is directly above the highest label of the axis.
    const near = await still({ only: ['dark', 'touch', 'bars'] })
    for (const text of ['100%', '200%']) {
      const spaces = await near.evaluate(async (fontSize) => {
        document.documentElement.style.fontSize = fontSize
        await (window as unknown as Settled).settled()
        return [...document.querySelectorAll('[data-mono=chart]')].map((chart) => {
          const [above, labels] = ['top', 'value-axis'].map((part) => chart.querySelector(`[data-part=${part}]`)!)
          // The end of the last line of the texts. The box of an inline text has a different height in each browser.
          const end = above!.getBoundingClientRect().bottom - Number.parseFloat(getComputedStyle(above!).paddingBottom)
          return labels!.lastElementChild!.getBoundingClientRect().top - end
        })
      }, text)
      expect(spaces).toHaveLength(3)
      expect(Math.min(...spaces), text).toBeGreaterThanOrEqual(-0.5)
    }
    // While a different point is active, the last value does not show, and the text of the goal does not move.
    const goal = async () => {
      const [text, plot] = [await box(page, '#texts [data-part=goal-label]'), await box(page, '#texts [data-part=plot]')]
      return [text.x - plot.x, text.y - plot.y]
    }
    const before = await goal()
    await page.locator(point('texts', 0, 1)).focus()
    expect(await page.locator('#texts [data-part=last-value]').count()).toBe(0)
    expect(await goal()).toEqual(before)
  })

  it('chart/direction: in right-to-left, the time goes to the left and the value axis is at the right side', async () => {
    const page = await still({ only: ['rtl', 'goal-rtl'] })
    // The default summary is English: its last period is at the right end of the last word, also in this direction.
    const summary = await page.locator('#goal-rtl [data-part=summary]').evaluate((e) => {
      const node = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
      let last = node.nextNode() as Text
      for (let next = node.nextNode(); next; next = node.nextNode()) last = next as Text
      const at = (start: number) => {
        const range = document.createRange()
        range.setStart(last, start)
        range.setEnd(last, start + 1)
        return range.getBoundingClientRect().left
      }
      return { text: last.data, letter: at(last.length - 2), period: at(last.length - 1) }
    })
    expect(summary.text).toMatch(/^Bus .* trips\.$/)
    expect(summary.period).toBeGreaterThan(summary.letter)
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

  /**
   * Calls a function of the page, and gives the height of the first point in each frame: 100 is the baseline. It ends 300 ms
   * after the point is at its value. With more changes, each one comes when the one before it is at its value, and the
   * result has the heights of the last one. Thus the speed of the computer does not change the result.
   */
  const record = (page: Page, id: string, name: string, ...changes: number[][]) =>
    page.evaluate(
      ([cell, call, all]) =>
        new Promise<number[]>((resolve) => {
          const start = performance.now()
          let heights: number[] = []
          const change = ([values, ...rest]: number[][]) => {
            const goal = 100 - (100 * values![0]!) / Math.max(...values!)
            let there: number | undefined
            heights = []
            const look = () => {
              const y = document.querySelector(`#${cell} [data-part=mark]`)?.getAttribute('d')?.match(/^M0 ([\d.]+)/)?.[1]
              if (y !== undefined) heights.push(Number(y))
              if (Number(y) === goal) there ??= performance.now()
              if (there !== undefined && rest.length) change(rest)
              else if (performance.now() - (there ?? start) < (there ? 300 : 10_000)) requestAnimationFrame(look)
              else resolve(heights)
            }
            ;(window as unknown as Record<string, (v: number[]) => void>)[call]!(values!)
            queueMicrotask(look)
          }
          change(all)
        }),
      [id, name, changes] as [string, string, number[][]],
    )

  it('chart/motion: the marks start from the baseline, and new data moves them from their last values', async () => {
    const page = await client.open({ only: ['live'] })
    const first = await record(page, 'live', 'show', [40, 20, 30, 10])
    expect(first[0]).toBe(100)
    expect(first.at(-1)).toBe(0)
    expect(first.every((y, i) => i === 0 || y <= first[i - 1]!)).toBe(true)
    expect(new Set(first).size).toBeGreaterThan(3)
    // More than one second later, the next change moves from 0 to 50 and does not go back to the baseline.
    await page.waitForTimeout(1000)
    const next = await record(page, 'live', 'show', [20, 40, 30, 10])
    expect(next.at(-1)).toBe(50)
    expect(Math.max(...next)).toBe(50)
    expect(new Set(next).size).toBeGreaterThan(3)
    // chart/motion: one time. After the table, the marks show at their values.
    await page.locator('#live').getByRole('button', { name: 'Table' }).click()
    await page.locator('#live').getByRole('button', { name: 'Chart' }).click()
    expect(await page.locator('#live [data-part=mark]').getAttribute('d')).toMatch(/^M0 50L/)
  })

  it('chart/motion: a bar that changes to zero moves to the baseline', async ({ expect }) => {
    const page = await client.open({ only: ['live-bars'] })
    /** Shows new values, and gives the height of the second bar in each frame. It ends 10 frames after the last change. */
    const show = (values: number[]) =>
      page.evaluate(async (next) => {
        ;(window as unknown as { showBars: (values: number[]) => void }).showBars(next)
        const start = performance.now()
        const read: number[] = []
        while ((new Set(read).size < 2 || new Set(read.slice(-10)).size > 1) && performance.now() - start < 10_000) {
          await new Promise((done) => requestAnimationFrame(done))
          read.push(Math.round(document.querySelector('#live-bars [data-point="0-1"] [data-part=fill]')?.getBoundingClientRect().height ?? 0))
        }
        return read
      }, values)
    const high = Math.max(...(await show([80, 80, 80, 0])))
    // The motion of the marks shows only when the last change is more than one second ago.
    await page.waitForTimeout(1100)
    const heights = await show([40, 0, 80, 80])
    expect(heights.at(-1)).toBe(0)
    expect(heights.filter((height) => height > 0 && height < high).length, heights.join(' ')).toBeGreaterThan(1)
  })

  it('chart/motion: when a part of a stacked bar gets its first value, goes to zero, goes away, or changes its sign, the other parts move with it', async ({ expect }) => {
    const page = await client.open({ only: ['live-parts'] })
    /** Gives the second part a new value, and reads the first part and the third part in each frame. It ends 10 frames after the last change. */
    const change = async (value: number | null) => {
      // The motion of the marks shows only when the last change is more than one second ago.
      await page.waitForTimeout(1100)
      return page.evaluate(async (next) => {
        const read = () => {
          const [bus, train, tram] = [0, 1, 2].map((series) => document.querySelector(`#live-parts [data-point="${series}-2"]`)?.getBoundingClientRect())
          const hidden = Math.max(tram!.bottom - bus!.top, train && next! > 0 ? train.bottom - bus!.top : 0, 0)
          return { height: tram!.height, train: train?.height ?? 0, room: bus!.top - tram!.bottom, hidden }
        }
        const frames = [read()]
        ;(window as unknown as { setParts: (next: object) => void }).setParts({ train: next })
        const start = performance.now()
        const still = () => new Set(frames.slice(-10).map((f) => `${f.height} ${f.train} ${f.room}`)).size === 1
        while ((frames.length < 12 || new Set(frames.map((f) => f.train)).size < 2 || !still()) && performance.now() - start < 10_000) {
          await new Promise((done) => requestAnimationFrame(done))
          frames.push(read())
        }
        return frames
      }, value)
    }
    for (const value of [10, 0, 8, null, -8]) {
      const frames = await change(value)
      // A part with no value does not show. The room between its neighbors closes.
      expect(new Set(frames.map((f) => (value === null ? f.room : f.train))).size, `${value}`).toBeGreaterThan(3)
      if (!value) expect(frames.at(-1)!.room).toBeCloseTo(0, 0)
      // The third part keeps its height, or goes to its height on the new axis in one direction. It hides no part.
      const [first, last] = [frames[0]!.height, frames.at(-1)!.height]
      expect(Math.max(...frames.map((f) => f.height)), `${value}`).toBeLessThanOrEqual(Math.max(first, last) + 0.5)
      expect(Math.max(...frames.map((f) => f.hidden)), `${value}`).toBeLessThanOrEqual(0.5)
    }
  })

  it('chart/motion: when a chart changes to stacked bars, or from stacked bars, the marks show at their values', async ({ expect }) => {
    const page = await client.open({ only: ['live-parts'] })
    for (const variant of ['bar', 'stacked-bar', 'line', 'stacked-bar']) {
      // The motion of the marks shows only when the last change is more than one second ago.
      await page.waitForTimeout(1100)
      /** The marks in 12 frames, from the first frame with the new variant. */
      const frames = await page.evaluate(async (next) => {
        const read = () => {
          const { top } = document.querySelector('#live-parts [data-part=plot]')!.getBoundingClientRect()
          // The target of a single bar has the height of the plot. Its mark has the height of the value.
          const marks = [...document.querySelectorAll('#live-parts :is([data-point], [data-part=mark])')].map((mark) => mark.getBoundingClientRect())
          return marks.map((mark) => `${Math.round(mark.top - top)}-${Math.round(mark.bottom - top)}`).join(' ')
        }
        const [first, all, start] = [read(), [] as string[], performance.now()]
        ;(window as unknown as { setParts: (next: object) => void }).setParts({ variant: next })
        while (all.length < 12 && performance.now() - start < 10_000) {
          await new Promise((done) => requestAnimationFrame(done))
          if (all.length > 0 || read() !== first) all.push(read())
        }
        return all
      }, variant)
      expect(new Set(frames).size, `${variant}: ${frames[0]}, then ${frames.at(-1)}`).toBe(1)
    }
  })

  it('chart/motion-reduced: with reduced motion, and with frequent data, the marks show at their values', async () => {
    const page = await client.open({ only: ['live', 'reduced'] })
    expect(new Set(await record(page, 'reduced', 'showReduced', [40, 20, 30, 10]))).toEqual(new Set([0]))
    expect(await style(page, `${point('reduced', 0, 0)} svg`, 'transition-property')).toBe('none')
    // The second change is less than one second after the first one.
    const fast = await record(page, 'live', 'show', [40, 20, 30, 10], [20, 40, 30, 10])
    expect(fast.filter((y) => y !== 0 && y !== 50)).toEqual([])
    expect(fast.at(-1)).toBe(50)
    const system = await client.open({ reducedMotion: 'reduce', only: ['live', 'reduced'] })
    expect(new Set(await record(system, 'live', 'show', [40, 20, 30, 10]))).toEqual(new Set([0]))
  })

  it('chart/states: the frame keeps its size during the load, and the error text fades in for 150 ms', async ({ expect }) => {
    const page = await client.open({ only: ['state'] })
    // The entrance of the marks has no effect on the size of the frame.
    const height = async () => (await box(page, '#state [data-part=frame]')).height
    const ready = await height()
    const set = (status: string) => page.evaluate((s) => (window as unknown as { setStatus: (s: string) => void }).setStatus(s), status)
    await set('loading')
    await page.waitForSelector('#state [data-state=loading]')
    expect(Math.abs((await height()) - ready)).toBeLessThanOrEqual(1)
    // The same with a larger text.
    const textSize = (value: string) => page.evaluate((v) => void (document.documentElement.style.fontSize = v), value)
    await textSize('200%')
    const large = await height()
    await set('ready')
    await page.waitForSelector('#state [data-part=plot]')
    expect(Math.abs((await height()) - large)).toBeLessThanOrEqual(1)
    await textSize('')
    await set('loading')
    await page.waitForSelector('#state [data-state=loading]')
    expect((await entrance(page, '#state [data-part=message]', () => set('error'))).opacity).toBe('0')
    expect(Math.abs((await height()) - ready)).toBeLessThanOrEqual(1)
    expect(await style(page, '#state [data-part=message]', 'transition-duration')).toBe('0.15s')
    expect(await style(page, '#state [data-part=message] p', 'color')).toBe(await color(page, 'state', '--mono-color-role-danger-text'))
    // chart/focus-stays: the focus follows the state. After a press with a pointer, the point shows no value label.
    const active = () => page.evaluate(() => document.activeElement?.getAttribute('data-part') ?? document.activeElement?.getAttribute('data-point'))
    const again = page.locator('#state').getByRole('button', { name: 'Try again' })
    const label = page.locator('#state [data-part=value-label]')
    for (const [press, labels] of [[() => again.click(), 0], [() => again.press('Enter'), 1]] as const) {
      await press()
      expect(await active()).toBe('loading')
      expect(await style(page, '#state [data-part=loading]', 'outline-style')).toBe(labels ? 'solid' : 'none')
      await set('ready')
      await expect.poll(active, SLOW).toBe('0-0')
      expect(await label.count()).toBe(labels)
      await set('error')
      await expect.poll(active, SLOW).toBe('message')
    }
    // The table scrolls in a small width, and its region is a Tab stop. The region keeps the focus in a larger width.
    await set('ready')
    await page.locator('#state').getByRole('button', { name: 'Table' }).click()
    const width = (value: string) => page.locator('#state').evaluate((el, w) => void (el.style.width = w), value)
    await width('160px')
    const region = page.locator('#state [role=region]')
    await region.focus()
    await width('700px')
    await region.waitFor({ state: 'detached' })
    expect(await page.evaluate(() => document.activeElement?.firstElementChild?.getAttribute('data-part'))).toBe('table')
  })
})
