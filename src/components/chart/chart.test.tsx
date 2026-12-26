// The tests of the Chart. Each name starts with the id of a clause of ir/contracts/chart.json. The browser test
// (test/browser/chart.browser.test.tsx) measures the clauses that jsdom cannot compute: sizes, colors, and motion.
import fs from 'node:fs'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { violations } from '@monorithm/react/test/axe'
import { type Clause, contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { Chart, type ChartProps, ChartShare, ChartSparkline, type ChartView } from '.'
import { clean, linesOf, plotSeries, scaleOf, spread, stackOf, sum } from './chart.data'
import type { Layout } from './chart.layout'
import { modelOf } from './chart.model'
import { easeOut, travelOf } from './chart.motion'
import { placesOf } from './chart.place'
import { chartMessages } from './chart.text'

const contract = loadContract('chart')
const sources = ['src/components/chart/chart.test.tsx', 'test/browser/chart.browser.test.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n')

const months = (count: number) => Array.from({ length: count }, (_, i) => new Date(Date.UTC(2026, i, 1)))
const base: ChartProps = {
  title: 'Trips by month',
  locale: 'en-US',
  timeZone: 'UTC',
  categories: months(4),
  categoryLabel: 'Month',
  valueLabel: 'Trips',
  unit: 'trips',
  series: [
    { label: 'Bus', values: [32000, 34000, 33000, 56000] },
    { label: 'Train', values: [21000, 20000, 24000, 23000] },
  ],
}
const point = (name: string) => screen.getByRole('button', { name })
const points = () => screen.getAllByRole('button').filter((b) => b.dataset.point)
const part = (name: string, root: ParentNode = document) => [...root.querySelectorAll<HTMLElement>(`[data-part=${name}]`)]
const label = () => part('value-label')[0]?.textContent ?? null
const cells = (row: HTMLElement) => within(row).getAllByRole('cell').map((c) => c.textContent)
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key })

afterEach(() => vi.unstubAllGlobals())

describe('Chart', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('chart/role: a group has the title as its name and the summary as its description, and the marks are hidden', async () => {
    const { container, rerender } = render(<Chart {...base} />)
    const group = screen.getByRole('group', { name: 'Trips by month' })
    expect(document.getElementById(group.getAttribute('aria-describedby')!)?.dataset.part).toBe('summary')
    expect(screen.getByRole('heading', { level: 2, name: 'Trips by month' })).toBeTruthy()
    for (const name of ['value-axis', 'category-axis', 'grid', 'marks', 'names', 'axis-title']) expect(part(name)[0]?.closest('[aria-hidden=true]'), name).toBeTruthy()
    expect(await violations(container)).toEqual([])
    rerender(<Chart {...base} variant="bar" view="table" headingLevel={3} selected={{ series: 'Bus', index: 1 }} projectedFrom={3} />)
    expect(screen.getByRole('heading', { level: 3 })).toBeTruthy()
    expect(await violations(container)).toEqual([])
    rerender(<Chart {...base} variant="bar" selected={{ series: 'Bus', index: 1 }} projectedFrom={3} />)
    expect(await violations(container)).toEqual([])
    for (const state of ['loading', 'error'] as const) {
      rerender(<Chart {...base} state={state} />)
      expect(await violations(container), state).toEqual([])
    }
  })

  it('chart/summary: the text above the chart tells the highest value and the lowest value, and for dates also the trend', () => {
    const { rerender } = render(<Chart {...base} />)
    const text = () => part('summary')[0]?.textContent
    expect(text()).toBe(
      'Bus increased from 32,000 trips (January 2026) to 56,000 trips (April 2026). The highest value is 56,000 trips: Bus, April 2026. The lowest value is 20,000 trips: Train, February 2026.',
    )
    rerender(<Chart {...base} projectedFrom={3} />)
    expect(text()).toContain('to 33,000 trips (March 2026). The highest value is 56,000 trips: Bus, April 2026, projected.')
    // Names of categories have no order in time. Thus there is no trend.
    rerender(<Chart {...base} categories={['A', 'B', 'C', 'D']} series={base.series.slice(0, 1)} />)
    expect(text()).toBe('The highest value is 56,000 trips: D. The lowest value is 32,000 trips: A.')
    rerender(<Chart {...base} series={[{ label: 'Bus', values: [5, 5, 5, 5] }]} />)
    expect(text()).toBe('Each value is 5 trips.')
    rerender(<Chart {...base} summary="Bus trips are at their highest level." />)
    expect(text()).toBe('Bus trips are at their highest level.')
  })

  it('chart/table: the user opens a table with the same data, and the choice stays when the data changes', async () => {
    const onViewChange = vi.fn()
    const { rerender } = render(<Chart {...base} onViewChange={onViewChange} />)
    const views = within(screen.getByRole('group', { name: 'View' }))
    expect(views.getByRole('button', { name: 'Chart' }).getAttribute('aria-pressed')).toBe('true')
    await userEvent.click(views.getByRole('button', { name: 'Table' }))
    expect(onViewChange).toHaveBeenCalledExactlyOnceWith('table')
    expect(views.getByRole('button', { name: 'Table' }).getAttribute('aria-pressed')).toBe('true')
    const table = screen.getByRole('table', { name: 'Trips by month' })
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Month', 'Bus', 'Train'])
    expect(within(table).getAllByRole('rowheader').map((h) => h.textContent)).toEqual(['January 2026', 'February 2026', 'March 2026', 'April 2026'])
    expect(cells(within(table).getAllByRole('row')[4]!)).toEqual(['56,000', '23,000'])
    rerender(<Chart {...base} onViewChange={onViewChange} series={[{ label: 'Bus', values: [1, 2, 3, 4] }]} />)
    expect(cells(screen.getAllByRole('row')[4]!)).toEqual(['4'])
    // The app can also control the view.
    rerender(<Chart {...base} view="chart" />)
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('chart/table: an app names the views of the switch with their type, and both is only a value of the props', () => {
    // The type check fails when a third view is in the type: the names are then not complete.
    const names: Record<ChartView, string> = { chart: 'Diagram', table: 'Values' }
    const views: ChartView[] = []
    const onViewChange = (view: ChartView) => void views.push(view)
    const { rerender } = render(<Chart {...base} onViewChange={onViewChange} />)
    for (const view of ['Table', 'Chart']) fireEvent.click(screen.getByRole('button', { name: view }))
    expect(views.map((view) => names[view])).toEqual(['Values', 'Diagram'])
    rerender(<Chart {...base} key="both" defaultView="both" onViewChange={onViewChange} />)
    expect([points().length, screen.queryAllByRole('table').length, views.length]).toEqual([8, 1, 2])
  })

  it('chart/table: small values keep their digits, and the digits of the app have priority', () => {
    const show = (values: number[], numberFormat?: Intl.NumberFormatOptions, view: ChartProps['view'] = 'table') => (
      <Chart {...base} view={view} numberFormat={numberFormat} series={[{ label: 'Bus', values }]} />
    )
    const texts = () => screen.getAllByRole('cell').map((c) => c.textContent)
    const small = [0.0004, 0.0012, 0.0014, 0.0031]
    const { rerender } = render(show(small))
    expect(texts()).toEqual(['0.0004', '0.0012', '0.0014', '0.0031'])
    expect(part('summary')[0]?.textContent).toContain('The lowest value is 0.0004 trips: January 2026.')
    const cases: [number[], Intl.NumberFormatOptions, string[]][] = [
      [[0.128, 0.131, 0.03, 0.2], { style: 'percent' }, ['12.8%', '13.1%', '3%', '20%']],
      [[0.128, 0.131, 0.03, 0.2], { style: 'percent', maximumFractionDigits: 0 }, ['13%', '13%', '3%', '20%']],
      // A currency keeps its own digits, until the axis needs more.
      [[1200.5, 800, 950, 1000], { style: 'currency', currency: 'JPY' }, ['\u00a51,201', '\u00a5800', '\u00a5950', '\u00a51,000']],
      [[1200.5, 800, 950, 1000], { style: 'currency', currency: 'EUR' }, ['\u20ac1,200.50', '\u20ac800.00', '\u20ac950.00', '\u20ac1,000.00']],
      [[0.0042, 0.0051, 0.004, 0.003], { style: 'currency', currency: 'EUR' }, ['\u20ac0.0042', '\u20ac0.0051', '\u20ac0.004', '\u20ac0.003']],
      [[1234567, 2e6, 3e6, 4e6], { notation: 'compact' }, ['1.2M', '2M', '3M', '4M']],
      // A value has its usual number of digits or more, also when the axis needs less.
      [[12.3456, 20, 35.5, 50], {}, ['12.346', '20', '35.5', '50']],
      // The noise of a calculation does not show.
      [[0.1 + 0.2, 0.1, 0.2, 0.7], {}, ['0.3', '0.1', '0.2', '0.7']],
    ]
    for (const [values, format, expected] of cases) {
      rerender(show(values, format))
      expect(texts(), JSON.stringify(format)).toEqual(expected)
    }
    // The name of a point and the change have the same digits.
    rerender(show(small, undefined, 'chart'))
    act(() => point('Bus, March 2026, 0.0014 trips').focus())
    expect(label()).toContain('+0.0002 from February 2026')
  })

  it('chart/point-name: the name of a point tells the series, the category, the value, and the unit', () => {
    const { rerender } = render(<Chart {...base} projectedFrom={3} />)
    expect(points().map((p) => p.getAttribute('aria-label')).slice(0, 2)).toEqual(['Bus, January 2026, 32,000 trips', 'Train, January 2026, 21,000 trips'])
    expect(point('Bus, April 2026, 56,000 trips, Projected')).toBeTruthy()
    rerender(<Chart {...base} messages={{ point: ({ series, value }) => `${value} / ${series}`, value: (value, unit) => `${unit} ${value}` }} />)
    expect(point('trips 32,000 / Bus')).toBeTruthy()
  })

  it('chart/keyboard: the points are one Tab stop, and the keys move between the points and between the series', async () => {
    render(<Chart {...base} />)
    expect(points().filter((p) => p.tabIndex === 0)).toHaveLength(1)
    // With its default setting, Safari goes past a native button with no tabindex.
    for (const view of ['Chart', 'Table']) expect(screen.getByRole('button', { name: view }).getAttribute('tabindex'), view).toBe('0')
    await userEvent.tab()
    await userEvent.tab()
    await userEvent.tab()
    const name = () => document.activeElement?.getAttribute('aria-label')
    expect(name()).toBe('Bus, January 2026, 32,000 trips')
    const moves: [string, string][] = [
      ['ArrowRight', 'Bus, February 2026, 34,000 trips'],
      ['ArrowDown', 'Train, February 2026, 20,000 trips'],
      ['ArrowDown', 'Train, February 2026, 20,000 trips'],
      ['End', 'Train, April 2026, 23,000 trips'],
      ['ArrowRight', 'Train, April 2026, 23,000 trips'],
      ['ArrowUp', 'Bus, April 2026, 56,000 trips'],
      ['ArrowLeft', 'Bus, March 2026, 33,000 trips'],
      ['Home', 'Bus, January 2026, 32,000 trips'],
    ]
    for (const [key, expected] of moves) {
      press(key)
      expect(name(), key).toBe(expected)
    }
    // The Tab stop is the last point with the focus. Then Tab leaves the chart.
    press('End')
    expect(points().filter((p) => p.tabIndex === 0).map((p) => p.getAttribute('aria-label'))).toEqual(['Bus, April 2026, 56,000 trips'])
    await userEvent.tab()
    expect(document.activeElement).toBe(document.body)
  })

  it('chart/selected: Enter and Space select the point, and its row in the table is a selected row', async () => {
    const onSelectedChange = vi.fn()
    render(<Chart {...base} onSelectedChange={onSelectedChange} />)
    act(() => point('Train, January 2026, 21,000 trips').focus())
    await userEvent.keyboard('{Enter}')
    expect(onSelectedChange).toHaveBeenLastCalledWith({ series: 'Train', index: 0 })
    expect(point('Train, January 2026, 21,000 trips').getAttribute('aria-pressed')).toBe('true')
    expect(part('selected-ring')).toHaveLength(1)
    press('ArrowRight')
    await userEvent.keyboard(' ')
    expect(onSelectedChange).toHaveBeenLastCalledWith({ series: 'Train', index: 1 })
    await userEvent.click(screen.getByRole('button', { name: 'Table' }))
    expect(screen.getAllByRole('row').map((r) => r.dataset.selected)).toEqual([undefined, undefined, '', undefined, undefined])
    await userEvent.click(screen.getByRole('button', { name: 'Chart' }))
    act(() => point('Train, February 2026, 20,000 trips').focus())
    await userEvent.keyboard('{Enter}')
    expect(onSelectedChange).toHaveBeenLastCalledWith(null)
    expect(part('selected-ring')).toHaveLength(0)
  })

  it('chart/value-label: the focus shows the series, the category, the value, and the change, and Escape hides them', () => {
    const { rerender } = render(<Chart {...base} />)
    expect(label()).toBeNull()
    act(() => point('Bus, January 2026, 32,000 trips').focus())
    // The first value has no previous value.
    expect(label()).toBe('Bus \u00b7 January 202632,000 trips')
    press('End')
    expect(label()).toBe('Bus \u00b7 April 202656,000 trips \u00b7 +23,000 from March 2026')
    expect(document.getElementById(document.activeElement!.getAttribute('aria-describedby')!)?.textContent).toBe('+23,000 from March 2026')
    const outer = vi.fn()
    document.body.addEventListener('keydown', outer)
    press('Escape')
    expect(label()).toBeNull()
    // The key does not close a dialog around the chart. A second Escape does.
    expect(outer).not.toHaveBeenCalled()
    press('Escape')
    expect(outer).toHaveBeenCalledOnce()
    document.body.removeEventListener('keydown', outer)
    press('ArrowLeft')
    expect(label()).toContain('\u22121,000 from February 2026')
    act(() => (document.activeElement as HTMLElement).blur())
    expect(label()).toBeNull()
    // Categories with names have no previous value.
    rerender(<Chart {...base} categories={['A', 'B', 'C', 'D']} />)
    act(() => point('Bus, B, 34,000 trips').focus())
    expect(label()).toBe('Bus \u00b7 B34,000 trips')
  })

  it('chart/series-limit: the sixth and later series go into Other, and the table shows them too', () => {
    const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
    const series = names.map((name, i) => ({ label: name, values: [i + 1, i === 5 ? null : 10, null, 1] }))
    const { rerender } = render(<Chart {...base} series={series} />)
    expect(part('names')[0]?.textContent).toBe('ABCDEOther')
    // 6 + 7, then 10 with no value of F, then no value.
    expect(point('Other, January 2026, 13 trips')).toBeTruthy()
    expect(point('Other, February 2026, 10 trips')).toBeTruthy()
    expect(points().filter((p) => p.getAttribute('aria-label')?.startsWith('Other, March'))).toHaveLength(0)
    rerender(<Chart {...base} series={series} view="table" />)
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Month', 'A', 'B', 'C', 'D', 'E', 'Other', 'F (Other)', 'G (Other)'])
    // Five series have no Other. A rate can have a different function.
    expect(plotSeries(series.slice(0, 5), 4, 'Other').series.map((s) => s.slot)).toEqual([0, 1, 2, 3, 4])
    expect(plotSeries(series, 4, 'Other', (values) => Math.max(...values)).series.at(-1)).toEqual({ id: null, label: 'Other', slot: 5, values: [7, 10, null, 1] })
  })

  it('chart/series-limit: a series of the app with the name Other goes into the group Other, thus each name is different', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const series = ['Bus', 'Train', 'Tram', 'Bicycle', 'Other', 'Ferry', 'Taxi'].map((name, i) => ({ label: name, values: [i + 1, 1, 1, 1] }))
    const onSelectedChange = vi.fn()
    const { rerender } = render(<Chart {...base} series={series} onSelectedChange={onSelectedChange} />)
    expect([...part('names')[0]!.children].map((n) => n.textContent)).toEqual(['Bus', 'Train', 'Tram', 'Bicycle', 'Ferry', 'Other'])
    // 5 (the series of the app) + 7 (Taxi).
    act(() => point('Other, January 2026, 12 trips').focus())
    await userEvent.keyboard('{Enter}')
    expect(onSelectedChange).toHaveBeenCalledExactlyOnceWith({ series: null, index: 0 })
    expect(points().filter((p) => p.getAttribute('aria-pressed') === 'true')).toEqual([document.activeElement])
    rerender(<Chart {...base} series={series} view="table" />)
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Month', 'Bus', 'Train', 'Tram', 'Bicycle', 'Ferry', 'Other', 'Other (Other)', 'Taxi (Other)'])
    // With five series or less, the name has no effect. React tells of no two elements with the same key.
    expect(plotSeries(series.slice(2), 4, 'Other')).toMatchObject({ series: ['Tram', 'Bicycle', 'Other', 'Ferry', 'Taxi'].map((name, slot) => ({ label: name, slot })), rest: [] })
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
  })

  it('chart/selected: the id of a series selects its point, and null selects a point of the group Other', () => {
    const series = ['Bus', 'Train', 'Tram', 'Bicycle', 'Ferry', 'Taxi', 'Walk'].map((name, i) => ({ id: `s${i}`, label: name, values: [1, 1, i, 1] }))
    const pressed = () => points().filter((p) => p.getAttribute('aria-pressed') === 'true').map((p) => p.getAttribute('aria-label'))
    const { rerender } = render(<Chart {...base} series={series} selected={{ series: 's1', index: 2 }} />)
    expect(pressed()).toEqual(['Train, March 2026, 1 trips'])
    // A new name, for example in a different language, keeps the selection.
    rerender(<Chart {...base} series={series.map((s) => (s.id === 's1' ? { ...s, label: 'Zug' } : s))} selected={{ series: 's1', index: 2 }} />)
    expect(pressed()).toEqual(['Zug, March 2026, 1 trips'])
    rerender(<Chart {...base} series={series} selected={{ series: null, index: 2 }} />)
    expect(pressed()).toEqual(['Other, March 2026, 11 trips'])
    rerender(<Chart {...base} series={series} selected={{ series: 'Train', index: 2 }} />)
    expect(pressed()).toEqual([])
    // The app gets the same ids.
    const onSelectedChange = vi.fn()
    rerender(<Chart {...base} series={series} selected={null} onSelectedChange={onSelectedChange} />)
    fireEvent.click(point('Train, March 2026, 1 trips'))
    fireEvent.click(point('Other, March 2026, 11 trips'))
    expect(onSelectedChange.mock.calls).toEqual([[{ series: 's1', index: 2 }], [{ series: null, index: 2 }]])
  })

  it('chart/not-color: with more than eight categories, only the last actual point, the end, and the active point show a marker', () => {
    const bus = (count: number) => ({ categories: months(count), series: [{ label: 'Bus', values: months(count).map((_, i) => i + 1) }] })
    const marked = (inside: string) => points().filter((p) => p.querySelector(inside)).map((p) => p.dataset.point)
    const { rerender } = render(<Chart {...base} {...bus(9)} />)
    expect(marked('[data-part=marker]')).toEqual(['0-8'])
    act(() => points()[3]!.focus())
    expect(marked('[data-part=marker]')).toEqual(['0-3', '0-8'])
    // The last actual point before a projection is a ring (chart/projected).
    rerender(<Chart {...base} {...bus(9)} projectedFrom={6} />)
    expect(marked('[data-part=marker]')).toEqual(['0-3', '0-5', '0-8'])
    expect(marked('circle')).toEqual(['0-5'])
    // The category before the projection has no value yet: the last actual point is the one before it.
    rerender(<Chart {...base} {...bus(9)} series={[{ label: 'Bus', values: [1, 2, 3, 4, 5, null, 7, 8, 9] }]} projectedFrom={6} />)
    expect([marked('[data-part=marker]'), marked('circle')]).toEqual([['0-3', '0-4', '0-8'], ['0-4']])
    rerender(<Chart {...base} {...bus(8)} />)
    expect(marked('[data-part=marker]')).toHaveLength(8)
  })

  it('chart/not-color: each series has its own shape of the marker, or its own fill of the bar', () => {
    const series = ['A', 'B', 'C', 'D', 'E', 'F'].map((name) => ({ label: name, values: [1, 2, 3, 4] }))
    const { rerender } = render(<Chart {...base} series={series} />)
    const drawings = part('marker').slice(0, 6).map((m) => m.innerHTML)
    expect(new Set(drawings).size).toBe(6)
    rerender(<Chart {...base} series={series} variant="bar" />)
    const fills = part('fill', part('plot')[0]).slice(0, 6)
    expect(fills.map((f) => f.dataset.fill)).toEqual(['0', '1', '2', '3', '4', '5'])
    const paints = fills.map((f) => f.querySelector('rect')?.getAttribute('fill'))
    expect(new Set(paints).size).toBe(5)
    for (const paint of paints.filter((p) => p?.startsWith('url'))) expect(document.getElementById(paint!.slice(5, -1))?.tagName).toBe('pattern')
  })

  it('chart/projected: the line is dashed after the last actual value, with a label, and a projected bar has no fill', () => {
    const { rerender } = render(<Chart {...base} projectedFrom={2} />)
    const lines = () => part('mark').map((m) => [m.dataset.line, m.getAttribute('d')?.match(/[ML]/g)?.length])
    // The dashed line starts at the last actual value: three points.
    expect(lines()).toEqual([['actual', 2], ['projected', 3], ['actual', 2], ['projected', 3]])
    expect(part('mark')[1]?.getAttribute('class')).toContain('stroke-dasharray')
    expect(part('mark')[0]?.getAttribute('class')).not.toContain('stroke-dasharray')
    expect(part('projected')[0]?.textContent).toBe('Projected')
    rerender(<Chart {...base} projectedFrom={3} variant="bar" />)
    expect(part('fill', part('plot')[0]).map((f) => f.dataset.fill)).toEqual(['0', '1', '0', '1', '0', '1', 'none', 'none'])
    rerender(<Chart {...base} projectedFrom={3} view="table" />)
    expect(screen.getAllByRole('rowheader').map((h) => h.textContent)).toEqual(['January 2026', 'February 2026', 'March 2026', 'April 2026 Projected'])
    rerender(<Chart {...base} />)
    expect(part('projected')).toHaveLength(0)
  })

  it('chart/projected: with one series, the last actual point shows its value until a different point is active', () => {
    const one: ChartProps = { ...base, series: base.series.slice(0, 1), projectedFrom: 3 }
    const text = () => part('last-value')[0]?.textContent
    const { rerender } = render(<Chart {...one} />)
    expect(text()).toBe('33,000 trips \u00b7 Mar')
    expect(part('last-value')[0]?.closest('[aria-hidden=true]')).toBeTruthy()
    act(() => points()[0]!.focus())
    expect([label() === null, text()]).toEqual([false, undefined])
    press('Escape')
    expect(text()).toBe('33,000 trips \u00b7 Mar')
    // The last actual category has no value: the last actual point is the last value before the projection.
    rerender(<Chart {...one} series={[{ label: 'Bus', values: [32000, 34000, null, 56000] }]} />)
    expect(text()).toBe('34,000 trips \u00b7 Feb')
    // Two series, bars, and a chart with only actual or only projected values do not have it.
    for (const props of [base, { ...one, variant: 'bar' }, { ...one, projectedFrom: undefined }, { ...one, projectedFrom: 0 }] as const) {
      rerender(<Chart {...props} {...(props === base ? { projectedFrom: 3 } : {})} />)
      expect([text(), part('plot')[0]!.querySelectorAll('circle').length]).toEqual([undefined, 0])
    }
  })

  it('chart/goal: the axis includes the goal, and its text, the table, and the summary tell it', async () => {
    const goal = { label: 'Goal', value: 70000 }
    const { container, rerender } = render(<Chart {...base} goal={goal} />)
    const text = part('goal-label')[0]!
    expect([text.textContent, text.closest('[aria-hidden=true]')]).toEqual(['Goal 70,000 trips', null])
    expect(part('value-axis')[0]?.textContent).toContain('80,000')
    expect(part('summary')[0]?.textContent).toMatch(/\. Goal: 70,000 trips\.$/)
    expect(await violations(container)).toEqual([])
    rerender(<Chart {...base} goal={goal} view="table" />)
    expect(within(part('goal-row')[0]!).getByRole('rowheader').textContent).toBe('Goal')
    expect(cells(part('goal-row')[0]!)).toEqual(['70,000 trips'])
    expect(await violations(container)).toEqual([])
    // A goal with no number does not show.
    rerender(<Chart {...base} goal={{ label: 'Goal', value: Number.NaN }} />)
    expect([part('goal').length, part('goal-label').length, part('summary')[0]?.textContent?.includes('Goal')]).toEqual([0, 0, false])
  })

  it('chart/share: a list gives the name, the value, and the percentage of each part, and the remaining parts go into Other', async () => {
    const rows = () => screen.getAllByRole('listitem').map((row) => row.textContent)
    const parts = [40, 25, 15, 10, 5, 3, 2].map((value, i) => ({ label: 'ABCDEFG'[i]!, value }))
    const { container, rerender } = render(<ChartShare label="Storage" locale="en-US" unit="GB" parts={parts} />)
    expect(screen.getByRole('group', { name: 'Storage' })).toBeTruthy()
    expect(rows()).toEqual(['A 40 GB 40%', 'B 25 GB 25%', 'C 15 GB 15%', 'D 10 GB 10%', 'E 5 GB 5%', 'Other 5 GB 5%'])
    const shapes = part('marker').map((m) => m.dataset.shape)
    expect(shapes).toEqual(['0', '1', '2', '3', '4', '5'])
    expect(part('share-bar')[0]?.getAttribute('aria-hidden')).toBe('true')
    expect(await violations(container)).toEqual([])
    // A part with the name of Other has the color of Other. A small part is not 0 %, and a part with no value is not in the bar.
    rerender(<ChartShare label="Storage" locale="en-US" messages={{ other: 'Other (5)' }} parts={[{ label: 'Other (5)', value: 1 }, { label: 'A', value: 999 }, { label: 'B', value: -4 }]} />)
    expect(rows()).toEqual(['A 999 100%', 'B 0 0%', 'Other (5) 1 <1%'])
    expect([part('marker').map((m) => m.dataset.shape), part('mark').length]).toEqual([['0', '1', '5'], 2])
    rerender(<ChartShare label="Storage" parts={[]} />)
    expect([part('mark').length, screen.queryAllByRole('listitem').length]).toEqual([0, 0])
  })

  /** The parts of a stacked bar, from the first series: their start and their end in percent of the plot, from the baseline side. */
  const parts = (index: number) =>
    points()
      .filter((p) => p.dataset.point?.endsWith(`-${index}`))
      .map((p) => [Number(p.dataset.point![0]), Math.round(Number.parseFloat(p.style.top) * 100) / 100, Math.round(Number.parseFloat(p.style.height) * 100) / 100])
  const stacked: ChartProps = {
    ...base,
    variant: 'stacked-bar',
    series: [
      { label: 'Bus', values: [10, 20, 30, 40] },
      { label: 'Train', values: [20, null, 0, 10] },
      { label: 'Tram', values: [10, 20, 10, 30] },
    ],
  }

  it('chart/stacked: the parts are on top of each other from the baseline up, and the axis comes from the sums', async () => {
    const { container, rerender } = render(<Chart {...stacked} />)
    // The highest sum is 80. The highest value is 40.
    expect([...part('value-axis')[0]!.children].map((t) => t.textContent)).toEqual(['0', '20', '40', '60', '80'])
    expect(parts(0)).toEqual([[0, 87.5, 12.5], [1, 62.5, 25], [2, 50, 12.5]])
    // A missing value has no part, and the next part takes its place. A zero has a point with no height.
    expect(parts(1)).toEqual([[0, 75, 25], [2, 50, 25]])
    expect(parts(2)).toEqual([[0, 62.5, 37.5], [1, 62.5, 0], [2, 50, 12.5]])
    expect(part('fill', points()[6])).toHaveLength(0)
    expect(point('Train, March 2026, 0 trips')).toBeTruthy()
    // The legend tells the names, and each series has its own fill.
    expect(within(screen.getByRole('list', { name: 'Series' })).getAllByRole('listitem').map((i) => i.textContent)).toEqual(['Bus', 'Train', 'Tram'])
    expect(part('fill', part('plot')[0]).slice(0, 3).map((f) => f.dataset.fill)).toEqual(['0', '1', '2'])
    expect(await violations(container)).toEqual([])
    // The sixth and later series are one part.
    rerender(<Chart {...stacked} series={['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((name) => ({ label: name, values: [1, 1, 1, 1] }))} />)
    expect(points().slice(0, 6).map((p) => p.getAttribute('aria-label'))).toEqual(['A', 'B', 'C', 'D', 'E', 'Other'].map((name) => `${name}, January 2026, ${name === 'Other' ? 2 : 1} trips`))
    // A projected part has no fill, as a projected bar has.
    rerender(<Chart {...stacked} projectedFrom={3} />)
    expect(part('fill', part('plot')[0]).slice(-3).map((f) => f.dataset.fill)).toEqual(['none', 'none', 'none'])
  })

  it('chart/stacked-total: the value label, the table, and the summary tell the total of the category', async () => {
    const { container, rerender } = render(<Chart {...stacked} />)
    expect(part('summary')[0]?.textContent).toBe('The total increased from 40 trips (January 2026) to 80 trips (April 2026). The highest total is 80 trips: April 2026. The lowest total is 40 trips: January 2026.')
    act(() => point('Tram, April 2026, 30 trips').focus())
    expect(label()).toBe('Tram \u00b7 April 202630 trips \u00b7 +20 from March 2026Total 80 trips')
    const about = document.activeElement!.getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)?.textContent)
    expect(about).toEqual(['+20 from March 2026', 'Total 80 trips'])
    // The first value has no change, and it has a total.
    press('Home')
    expect(document.getElementById(document.activeElement!.getAttribute('aria-describedby')!)?.textContent).toBe('Total 40 trips')
    rerender(<Chart {...stacked} view="table" messages={{ total: 'Sum' }} series={stacked.series.map((s) => ({ ...s, values: [...s.values.slice(0, 3), null] }))} />)
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Month', 'Bus', 'Train', 'Tram', 'Sum'])
    expect(screen.getAllByRole('row').slice(1).map((row) => cells(row).at(-1))).toEqual(['40', '40', '40', '\u2013No value'])
    expect(await violations(container)).toEqual([])
    // Only dates have a trend.
    rerender(<Chart {...stacked} categories={['Accra', 'Lagos', 'Dakar', 'Lome']} />)
    expect(part('summary')[0]?.textContent).toBe('The highest total is 80 trips: Lome. The lowest total is 40 trips: Accra.')
    // Bars side by side have no total.
    rerender(<Chart {...stacked} variant="bar" view="table" />)
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Month', 'Bus', 'Train', 'Tram'])
  })

  it('chart/stacked-total: equal sums are equal totals, and a sum of zero has no minus sign', () => {
    const money: ChartProps = { ...stacked, categories: months(2), unit: undefined, numberFormat: { style: 'currency', currency: 'EUR' } }
    const totals = () => screen.getAllByRole('row').slice(1).map((row) => cells(row).at(-1))
    // In the numbers of the computer, 10.1 + 20.2 is 30.299999999999997, and 0.3 - 0.1 - 0.2 is less than zero.
    const equal = [{ label: 'Shop', values: [10.1, 30.3] }, { label: 'Online', values: [20.2, 0] }]
    const balanced = [{ label: 'Sales', values: [0.3, 5] }, { label: 'Refunds', values: [-0.1, -1] }, { label: 'Fees', values: [-0.2, -1] }]
    const { rerender } = render(<Chart {...money} view="table" series={equal} />)
    expect([totals(), part('summary')[0]?.textContent]).toEqual([['\u20ac30.30', '\u20ac30.30'], 'Each total is \u20ac30.30.'])
    rerender(<Chart {...money} view="table" series={balanced} />)
    expect([totals(), part('summary')[0]?.textContent?.includes('\u2212')]).toEqual([['\u20ac0.00', '\u20ac3.00'], false])
    rerender(<Chart {...money} series={balanced} />)
    act(() => points()[0]!.focus())
    expect(label()).toContain('Total \u20ac0.00')
    // Other is also a sum.
    const five = ['A', 'B', 'C', 'D', 'E'].map((name) => ({ label: name, values: [1, 1] }))
    expect(plotSeries([...five, ...balanced], 2, 'Other').series.at(-1)?.values).toEqual([0, 3])
    // Shares of one, values with noise, one value only, and large and small values.
    const sums: [number[], number][] = [
      [[1 / 7, 2 / 7, 4 / 7], 1],
      [[0.1 * 3, -0.1, -0.2], 0],
      [[], 0],
      [[-0], 0],
      [[123456789012.34, 0.01], 123456789012.35],
      [[2 ** 53 - 2, 1], 2 ** 53 - 1],
      [[1e-120, 1e-120], 2e-120],
      [[1e22, 1], 1e22],
    ]
    for (const [values, expected] of sums) expect(sum(values), String(values)).toBe(expected)
  })

  it('chart/stacked-negative: a negative value goes down from the baseline, and the total has the sign of each value', () => {
    const series = [
      { label: 'Sales', values: [30, 20, null, -10] },
      { label: 'Refunds', values: [-10, -5, null, -10] },
      { label: 'Services', values: [30, null, null, null] },
      { label: 'Fees', values: [-10, -5, null, null] },
    ]
    const { rerender } = render(<Chart {...stacked} series={series} />)
    expect([...part('value-axis')[0]!.children].map((t) => t.textContent)).toEqual(['\u221220', '0', '20', '40', '60'])
    // The baseline is at 75 %. The two parts below zero start there, and no part is on top of a different one.
    expect(parts(0)).toEqual([[0, 37.5, 37.5], [1, 75, 12.5], [2, 0, 37.5], [3, 87.5, 12.5]])
    expect(parts(3)).toEqual([[0, 75, 12.5], [1, 87.5, 12.5]])
    rerender(<Chart {...stacked} series={series} view="table" />)
    expect(screen.getAllByRole('row').slice(1).map((row) => cells(row).at(-1))).toEqual(['40', '10', '\u2013No value', '\u221220'])
  })

  it('chart/minus: a negative value, change, and label of the axis have the true minus sign, with the marks of the locale', () => {
    const { rerender } = render(<Chart {...stacked} series={[{ label: 'Sales', values: [30, -10, null, 5] }]} />)
    const axis = () => [...part('value-axis')[0]!.children].map((t) => t.textContent)
    expect(axis().filter((t) => t?.includes('-'))).toEqual([])
    expect(axis()).toContain('\u221210')
    rerender(<Chart {...stacked} series={[{ label: 'Sales', values: [30, -10, null, 5] }]} view="table" />)
    expect(screen.getAllByRole('row').slice(1).map((row) => cells(row).at(-1))).toEqual(['30', '\u221210', '\u2013No value', '5'])
    rerender(<Chart {...stacked} locale="he" series={[{ label: 'Sales', values: [30, -10, null, 5] }]} view="table" />)
    expect(cells(screen.getAllByRole('row')[2]!).at(-1)).toBe('\u200e\u221210')
  })

  it('chart/keyboard: in stacked bars, the up and down arrow keys go to the part above and below', () => {
    render(<Chart {...stacked} series={[...stacked.series, { label: 'Refunds', values: [-5, -5, -5, -5] }, { label: 'Fees', values: [-5, -5, -5, -5] }]} />)
    act(() => points()[0]!.focus())
    const name = () => document.activeElement?.getAttribute('aria-label')?.split(',').slice(0, 2).join()
    const moves: [string, string][] = [
      ['ArrowUp', 'Train, January 2026'],
      ['ArrowUp', 'Tram, January 2026'],
      ['ArrowUp', 'Tram, January 2026'],
      ['ArrowRight', 'Tram, February 2026'],
      // The value of Train is missing in February.
      ['ArrowDown', 'Bus, February 2026'],
      ['ArrowDown', 'Refunds, February 2026'],
      ['ArrowDown', 'Fees, February 2026'],
      ['ArrowDown', 'Fees, February 2026'],
      ['End', 'Fees, April 2026'],
      ['ArrowUp', 'Refunds, April 2026'],
    ]
    for (const [i, [key, expected]] of moves.entries()) {
      press(key)
      expect(name(), `${i} ${key}`).toBe(expected)
    }
  })

  it('chart/both: the chart and its table show with one title, one summary, and no view switch, and the selected row is marked', async () => {
    const onViewChange = vi.fn()
    const { container, rerender } = render(<Chart {...base} view="both" onViewChange={onViewChange} />)
    expect(screen.getAllByRole('heading')).toHaveLength(1)
    expect(part('summary')).toHaveLength(1)
    expect(screen.queryByRole('group', { name: 'View' })).toBeNull()
    const table = screen.getByRole('table', { name: 'Trips by month' })
    // The plot has the summary as its description. The table does not repeat it.
    expect([screen.getByRole('group', { name: 'Trips by month' }).hasAttribute('aria-describedby'), table.hasAttribute('aria-describedby')]).toEqual([true, false])
    const rows = () => screen.getAllByRole('row').map((r) => r.dataset.selected)
    await userEvent.click(point('Train, March 2026, 24,000 trips'))
    expect(rows()).toEqual([undefined, undefined, undefined, '', undefined])
    expect(await violations(container)).toEqual([])
    // The row stays marked after new data. A second selection of the point removes the mark.
    rerender(<Chart {...base} view="both" series={[base.series[0]!, { label: 'Train', values: [1, 2, 3, 4] }]} />)
    expect(rows()).toEqual([undefined, undefined, undefined, '', undefined])
    await userEvent.click(point('Train, March 2026, 3 trips'))
    expect(rows().filter((row) => row === '')).toEqual([])
    // With no data, there is no plot and no table. The app can go back to one view.
    rerender(<Chart {...base} view="both" series={[]} />)
    expect([part('message').length, screen.queryByRole('table')]).toEqual([1, null])
    rerender(<Chart {...base} />)
    expect([screen.queryByRole('table'), screen.getByRole('group', { name: 'View' }) !== null]).toEqual([null, true])
    expect(onViewChange).not.toHaveBeenCalled()
  })

  it('chart/sparkline: the line goes from the lowest to the highest value, with gaps, and with a point at the last value', () => {
    const { rerender } = render(<ChartSparkline label="Trend" values={[10, 20, 15, 30]} />)
    const drawing = () => [...document.querySelectorAll('path')].map((p) => [p.dataset.part, p.getAttribute('d')])
    const show = (values: (number | null)[]) => {
      rerender(<ChartSparkline label="Trend" values={values} />)
      return drawing()
    }
    expect(drawing()).toEqual([['mark', 'M0 100L33.33 50L66.67 75L100 0'], ['last', 'M100 0h0']])
    // A missing value, and a value that is not a number. The point is at the last value, not at the end.
    expect(show([1, 3, null, 2, Number.NaN, 1, 2, null])).toEqual([['mark', 'M0 100L14.29 0'], ['mark', 'M42.86 50h0'], ['mark', 'M71.43 100L85.71 50'], ['last', 'M85.71 50h0']])
    // Equal values are at the center. One value is the point, at the end of the time.
    expect(show([4, 4, 4])).toEqual([['mark', 'M0 50L50 50L100 50'], ['last', 'M100 50h0']])
    expect(show([4])).toEqual([['mark', 'M100 50h0'], ['last', 'M100 50h0']])
    for (const values of [[], [null, null]]) expect(show(values)).toEqual([])
    expect(renderToStaticMarkup(<ChartSparkline label="Trend" values={[0, 1]} />)).toContain('M0 100L100 0')
  })

  it('chart/sparkline-name: assistive technology reads one image with the summary of the trend, and it has no focus stop', async () => {
    const { container } = render(<ChartSparkline label="Visits increased from 10 to 30" values={[10, 20, null, 30]} />)
    const image = screen.getByRole('img', { name: 'Visits increased from 10 to 30' })
    expect([...image.children].map((child) => child.getAttribute('aria-hidden'))).toEqual(['true'])
    expect(container.querySelectorAll('button, a, [tabindex]')).toHaveLength(0)
    await userEvent.tab()
    expect(document.activeElement).toBe(document.body)
    expect(await violations(container)).toEqual([])
  })

  it('chart/text-space: a text moves only when it has no space, and then to the free side or away from its point', () => {
    const places = (goal: number, sizes: Parameters<typeof placesOf>[2], values = [20, 40, 60, 80]) =>
      placesOf(
        modelOf({ variant: 'line', categories: months(4), series: [{ label: 'Bus', values }], projectedFrom: 3, goal: { label: 'Goal', value: goal }, axisStart: 'zero', text: chartMessages, mobile: false }),
        { width: 300, height: 300, inset: 16, near: 4, reach: 11 } as Layout,
        sizes,
      )
    const usual = { goal: { above: true, side: 'start' }, last: { above: true, side: 'before', push: 0 } }
    // Small texts, and a page from the server, have the usual places.
    expect(places(58, { goal: null, last: null })).toEqual(usual)
    expect(places(58, { goal: [40, 14], last: [40, 14] })).toEqual(usual)
    // The two texts are wide: the text of the goal goes below its line.
    expect(places(58, { goal: [120, 30], last: [200, 30] })).toEqual({ ...usual, goal: { above: false, side: 'start' } })
    // At the bottom of the plot, there is no space below the line. The text of the last value moves up.
    const low = places(1, { goal: [260, 30], last: [260, 30] }, [2, 3, 2, 80])
    expect([low.goal?.above, low.last?.above, low.last!.push > 0]).toEqual([true, true, true])
  })

  it('chart/labels: the names are at the lines, and a legend shows for two or more series of bars', () => {
    const { rerender } = render(<Chart {...base} />)
    expect(part('names')[0]?.dataset.shown).toBe('')
    expect(screen.queryByRole('list')).toBeNull()
    rerender(<Chart {...base} variant="bar" />)
    expect(within(screen.getByRole('list', { name: 'Series' })).getAllByRole('listitem').map((i) => i.textContent)).toEqual(['Bus', 'Train'])
    rerender(<Chart {...base} variant="bar" series={base.series.slice(0, 1)} />)
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('chart/labels: names that would overlap move apart, in their order and near their lines', () => {
    expect(spread([10, 100], [20, 20], 300)).toEqual([10, 100])
    expect(spread([100, 104, 102], [20, 20, 20], 300)).toEqual([82, 122, 102])
    // At an edge, the names stay in the plot. The first name can go half of its height out of it.
    expect(spread([300, 299], [20, 20], 300)).toEqual([300, 280])
    expect(spread([0, 2], [20, 20], 300)).toEqual([0, 20])
  })

  it('chart/value-axis: the steps are round, and bars and areas start at zero', () => {
    expect(scaleOf([20000, 56000], true).ticks).toEqual([0, 20000, 40000, 60000])
    // A call of Math.min with so many values stops the browser.
    expect(scaleOf(Array.from({ length: 300_000 }, (_, i) => i % 1000), true)).toMatchObject({ min: 0, max: 1000 })
    expect(scaleOf([0.1, 0.32], true).ticks).toEqual([0, 0.1, 0.2, 0.3, 0.4])
    expect(scaleOf([-900, 1600], true).ticks).toEqual([-1000, 0, 1000, 2000])
    expect(scaleOf([-5, -80], true).ticks).toEqual([-80, -60, -40, -20, 0])
    expect(scaleOf([96, 104], false).ticks).toEqual([96, 98, 100, 102, 104])
    for (const values of [[0], [7], [-3, -3], [1, 2], [0.0004], [1e9, 3e9], [5, 1234567]]) {
      for (const zero of [true, false]) {
        const { ticks, step, min, max } = scaleOf(values, zero)
        expect(ticks.length, String(values)).toBeGreaterThanOrEqual(4)
        expect(ticks.length, String(values)).toBeLessThanOrEqual(6)
        expect([1, 2, 5]).toContain(Number((step / 10 ** Math.floor(Math.log10(step) + 1e-9)).toFixed(6)))
        expect(min).toBeLessThanOrEqual(Math.min(...values))
        expect(max).toBeGreaterThanOrEqual(Math.max(...values))
        if (zero) expect(ticks).toContain(0)
      }
    }
    // The axis of a line can start at a different value. An area and bars do not.
    const near = [{ label: 'Bus', values: [96, 98, 104, 100] }]
    const { rerender } = render(<Chart {...base} series={near} axisStart="data" />)
    const ticks = () => [...part('value-axis')[0]!.children].map((t) => t.textContent)
    expect(ticks()).toEqual(['96', '98', '100', '102', '104'])
    for (const variant of ['area', 'bar'] as const) {
      rerender(<Chart {...base} series={near} axisStart="data" variant={variant} />)
      expect(ticks()[0]).toBe('0')
    }
  })

  it('chart/value-axis: a value of zero shows no bar, and its target and its name stay', () => {
    render(<Chart {...base} variant="bar" projectedFrom={3} series={['Bus', 'Train'].map((name) => ({ label: name, values: [0, 5, -5, 0] }))} />)
    expect(points()).toHaveLength(8)
    expect(points().map((p) => part('fill', p).length)).toEqual([0, 0, 1, 1, 1, 1, 0, 0])
    expect(point('Train, January 2026, 0 trips')).toBeTruthy()
  })

  it('chart/value-axis: large values that are near each other keep different labels, and the noise of a calculation adds none', () => {
    expect(scaleOf([1e12 + 1, 1e12 + 2, 1e12 + 3], false).ticks).toEqual([1e12 + 1, 1e12 + 2, 1e12 + 3, 1e12 + 4])
    // From 1e16, two numbers of the computer are 2 or more apart. From 1e17, they are 16 or more apart.
    const sets = [[1e15 + 1, 1e15 + 3], [1e15 + 1.5, 1e15 + 3], [-1e15 - 3, -1e15 - 1], [1e16, 1e16 + 2], [1e17, 1e17 + 32], [5e-7, 6e-7], [1e12 + 0.1, 1e12 + 0.3]]
    for (const values of sets) {
      const { ticks, min, max } = scaleOf(values, false)
      expect(new Set(ticks).size, String(values)).toBe(ticks.length)
      expect(min, String(values)).toBeLessThanOrEqual(values[0]!)
      expect(max, String(values)).toBeGreaterThanOrEqual(values[1]!)
    }
    expect(scaleOf([0.1 + 0.2], true).ticks).toEqual([0, 0.1, 0.2, 0.3])
    // A sum of many numbers, for example 60.00000000000057, is at the label 60.
    expect(scaleOf([60 + 5.7e-13], true).ticks).toEqual([0, 20, 40, 60])
    render(<Chart {...base} axisStart="data" series={[{ label: 'Bus', values: [1e12 + 1, 1e12 + 2, 1e12 + 3, 1e12 + 2] }]} />)
    expect(part('mark')[0]?.getAttribute('d')).toBe('M0 100L33.33 66.67L66.67 33.33L100 66.67')
  })

  it('chart/axis-labels: the axes have a small number of labels, and the unit is in the title of the axis', () => {
    const { rerender } = render(<Chart {...base} numberFormat={{ style: 'currency', currency: 'EUR' }} />)
    const ticks = () => [...part('value-axis')[0]!.children].map((t) => t.textContent)
    const dates = () => [...part('category-axis')[0]!.firstElementChild!.children].map((t) => t.textContent)
    expect(ticks()).toEqual(['0', '20,000', '40,000', '60,000'])
    expect(part('axis-title')[0]?.textContent).toBe('Trips')
    expect(dates()).toEqual(['Jan', 'Feb', 'Mar', 'Apr'])
    for (const count of [7, 12, 24, 31, 90]) {
      rerender(<Chart {...base} categories={months(count)} series={[{ label: 'Bus', values: months(count).map((_, i) => i) }]} />)
      expect(dates().length, String(count)).toBeGreaterThanOrEqual(4)
      expect(dates().length, String(count)).toBeLessThanOrEqual(6)
    }
    // The Mobile layout has 3 to 5 labels.
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('width'), addEventListener() {}, removeEventListener() {} }))
    rerender(<Chart {...base} key="mobile" categories={months(12)} series={[{ label: 'Bus', values: months(12).map((_, i) => i * 1000) }]} />)
    expect(dates()).toEqual(['Jan 1', 'Apr 1', 'Jul 1', 'Oct 1'].map((d) => d.slice(0, 3)))
    expect(ticks().length).toBeLessThanOrEqual(5)
    // A large value has the short form of the locale. A percentage keeps its sign.
    rerender(<Chart {...base} key="large" series={[{ label: 'Bus', values: [1e6, 2e6, 4e6, 5e6] }]} />)
    expect(ticks()).toEqual(['0', '2M', '4M', '6M'])
    rerender(<Chart {...base} key="percent" numberFormat={{ style: 'percent' }} series={[{ label: 'Bus', values: [0.02, 0.05, 0.1, 0.12] }]} />)
    expect(ticks()).toEqual(['0%', '5%', '10%', '15%'])
  })

  it('chart/names: a search for the name or for the date of a category finds only its label', () => {
    const { rerender } = render(<Chart {...base} variant="bar" summary="Three types." categories={['Photos', 'Documents and tables', 'Music']} series={[{ label: 'Files', values: [1, 2, 3] }]} />)
    for (const name of ['Photos', 'Documents and tables', 'Music']) expect(screen.getAllByText(name)).toHaveLength(1)
    rerender(<Chart {...base} summary="Four months." />)
    for (const date of ['Jan', 'Feb', 'Mar', 'Apr']) expect(screen.getAllByText(date)).toHaveLength(1)
  })

  it('chart/locale: the locale gives the digits, the separators, and the dates', () => {
    const { rerender } = render(<Chart {...base} locale="de-DE" />)
    expect(point('Bus, M\u00e4rz 2026, 33.000 trips')).toBeTruthy()
    rerender(<Chart {...base} locale="ar-EG" view="table" />)
    expect(cells(screen.getAllByRole('row')[1]!)).toEqual(['\u0663\u0662\u066c\u0660\u0660\u0660', '\u0662\u0661\u066c\u0660\u0660\u0660'])
    rerender(<Chart {...base} view="table" dateFormat={{ dateStyle: 'short' }} numberFormat={{ minimumFractionDigits: 1 }} />)
    expect(screen.getAllByRole('row')[1]?.textContent).toBe('1/1/2632,000.021,000.0')
  })

  it('chart/missing: a missing value makes a gap, has no point, and its cell tells that there is no value', () => {
    const gap = [{ label: 'Bus', values: [1, null, 3, Number.NaN] }]
    const { rerender } = render(<Chart {...base} series={gap} />)
    expect(points().map((p) => p.getAttribute('aria-label'))).toEqual(['Bus, January 2026, 1 trips', 'Bus, March 2026, 3 trips'])
    act(() => points()[0]!.focus())
    press('ArrowRight')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Bus, March 2026, 3 trips')
    // The previous value is missing, thus there is no change.
    expect(label()).toBe('Bus \u00b7 March 20263 trips')
    rerender(<Chart {...base} series={gap} view="table" />)
    expect(screen.getAllByRole('cell').map((c) => c.textContent)).toEqual(['1', '\u2013No value', '3', '\u2013No value'])
    expect(linesOf([10, 20, null, 30, null, 40, 50], 7).actual).toEqual([[[0, 10], [1, 20]], [[3, 30]], [[5, 40], [6, 50]]])
    // A zero is a value.
    rerender(<Chart {...base} series={[{ label: 'Bus', values: [0, 1, 2, 3] }]} variant="bar" />)
    expect(point('Bus, January 2026, 0 trips')).toBeTruthy()
  })

  it('chart/missing: a value that is too large for a calculation is a missing value, and a sum of large values does not stop the chart', () => {
    const large = (value: number) => ['Bus', 'Train', 'Tram'].map((name) => ({ label: name, values: [value, 1, 2, -value] }))
    // This is first: with an infinite sum, the search for the step of the axis has no end.
    expect([1.7e308, -1.7e308, Number.POSITIVE_INFINITY, Number.NaN, 1e300, -1e300].map(clean)).toEqual([null, null, null, null, 1e300, -1e300])
    const numbers = () => [...document.querySelectorAll('[style], [d]')].map((e) => `${e.getAttribute('style')} ${e.getAttribute('d')}`).join()
    const { rerender } = render(<Chart {...base} variant="stacked-bar" series={large(1.7e308)} />)
    expect(points().map((p) => p.dataset.point)).toEqual(['0-1', '1-1', '2-1', '0-2', '1-2', '2-2'])
    // This value is not too large, and its sum has a place on the axis.
    for (const variant of ['stacked-bar', 'line'] as const) {
      rerender(<Chart {...base} variant={variant} series={large(1e300)} />)
      expect(points()).toHaveLength(12)
      expect(numbers()).not.toMatch(/NaN|Infinity/)
    }
    rerender(<ChartSparkline label="Trend" values={[1.7e308, 1, -1.7e308, 2]} />)
    expect(numbers()).toContain('M33.33 100h0')
    expect(numbers()).not.toMatch(/NaN|Infinity/)
  })

  it('chart/area-fill: the fill is below the first line only, and not below the projected values', () => {
    const { rerender } = render(<Chart {...base} variant="area" projectedFrom={2} />)
    expect(part('area')).toHaveLength(1)
    // Two actual points, then the two corners at the baseline.
    expect(part('area')[0]?.getAttribute('d')).toMatch(/^M0 [\d.]+L33\.33 [\d.]+L33\.33 100L0 100Z$/)
    rerender(<Chart {...base} projectedFrom={2} />)
    expect(part('area')).toHaveLength(0)
  })

  it('chart/direction: in right-to-left, the left arrow key goes to the next point', () => {
    render(
      <div dir="rtl" style={{ direction: 'rtl' }}>
        <Chart {...base} />
      </div>,
    )
    act(() => point('Bus, January 2026, 32,000 trips').focus())
    press('ArrowLeft')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Bus, February 2026, 34,000 trips')
    press('ArrowRight')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Bus, January 2026, 32,000 trips')
  })

  it('chart/motion: the curve is ease-out, and a page from the server shows the marks at their values', () => {
    expect([easeOut(0), easeOut(1)]).toEqual([0, 1])
    expect(easeOut(0.25)).toBeGreaterThan(0.5)
    const html = renderToStaticMarkup(<Chart {...base} series={[{ label: 'Bus', values: [0, 20, 40, 30] }]} />)
    expect(html).toContain('M0 100L33.33 50L66.67 0L100 25')
    // A long list of values. A spread of the list into Math.max stops with a RangeError.
    const many = (y: number) => ({ base: 100, series: [Array.from({ length: 300_000 }, () => y)] })
    expect(travelOf(many(100), many(40))).toBe(60)
  })

  it('chart/motion: in each frame, the parts of a stacked bar are on top of each other, also when a value starts or changes its sign', () => {
    // The baseline is at 80 %. The second part has no height, then 10, and then 10 below the baseline.
    const at = (y: number) => stackOf({ base: 80, series: [[50], [y], [60]] }).map(([place]) => [place!.from, place!.to])
    expect(at(80)).toEqual([[80, 50], [50, 50], [50, 30]])
    expect(at(70)).toEqual([[80, 50], [50, 40], [40, 20]])
    expect(at(90)).toEqual([[80, 50], [80, 90], [50, 30]])
  })

  it('chart/states: the frame is busy during the load, and it tells that there is no data or that the load failed', () => {
    const action = <button type="button">Try again</button>
    const { rerender } = render(<Chart {...base} state="loading" />)
    expect(screen.getByRole('group', { name: 'Trips by month' }).getAttribute('aria-busy')).toBe('true')
    expect(screen.getByRole('status').textContent).toBe('Loading the chart')
    expect(points()).toHaveLength(0)
    rerender(<Chart {...base} state="error" action={action} />)
    expect(screen.getByRole('status').textContent).toBe('Cannot load the chartExamine the connection, and try again.Try again')
    // The last data does not show as current data: no point, no summary, and no table.
    expect(points()).toHaveLength(0)
    expect(part('summary')).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Table' })).toBeNull()
    for (const series of [[], [{ label: 'Bus', values: [null, null] }]]) {
      rerender(<Chart {...base} series={series} action={action} />)
      expect(part('message')[0]?.textContent).toBe('No data at this timeTry again')
    }
    rerender(<Chart {...base} categories={[]} series={[{ label: 'Bus', values: [] }]} />)
    expect(part('message')[0]?.textContent).toBe('No data at this time')
  })

  it('chart/focus-stays: a new state moves the focus to its text or to its busy frame, and then back to the point', () => {
    const events: MomentEvent[] = []
    const show = (props?: Partial<ChartProps>) => (
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Chart {...base} action={<button type="button">Try again</button>} {...props} />
        <button type="button">Next</button>
      </MomentProvider>
    )
    const { rerender } = render(show())
    const group = () => screen.getByRole('group', { name: 'Trips by month' })
    const button = (name: string) => screen.getByRole('button', { name })
    const march = 'Bus, March 2026, 33,000 trips'
    act(() => point(march).focus())
    rerender(show({ state: 'loading' }))
    expect(document.activeElement).toBe(group())
    rerender(show())
    expect(document.activeElement).toBe(point(march))
    // The action of an error goes away when the app loads the data again.
    for (const props of [{ state: 'error' }, { series: [] }] as const) {
      rerender(show(props))
      expect(document.activeElement).toBe(group())
      act(() => button('Try again').focus())
      rerender(show({ state: 'loading' }))
      expect(document.activeElement).toBe(group())
      rerender(show())
      expect(document.activeElement).toBe(point(march))
    }
    // The view switch goes away with an error. The table has no point.
    act(() => button('Chart').focus())
    rerender(show({ state: 'loading' }))
    expect(document.activeElement).toBe(button('Chart'))
    rerender(show({ state: 'error' }))
    expect(document.activeElement).toBe(group())
    rerender(show({ view: 'table' }))
    expect(document.activeElement).toBe(button('Table'))
    // A focus that is not in the chart does not move.
    act(() => button('Next').focus())
    for (const state of ['loading', 'error', 'ready'] as const) {
      rerender(show({ state }))
      expect(document.activeElement).toBe(button('Next'))
    }
    expect(new Set(events.map((e) => e.moment))).toEqual(new Set(['error']))
  })

  it('chart/focus-stays: when the point with the focus goes away, the focus goes to the nearest point of its series', () => {
    const events: MomentEvent[] = []
    const show = (values: (number | null)[]) => (
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Chart {...base} series={[{ label: 'Train', values: [5, 6, 7, 8] }, { label: 'Bus', values }]} />
      </MomentProvider>
    )
    const { rerender } = render(show([1, 2, 3, 4]))
    const moves: [(number | null)[], string][] = [
      [[1, 2, null, 4], 'Bus, February 2026, 2 trips'],
      [[null, null, null, 4], 'Bus, April 2026, 4 trips'],
      // With no value in the series, the focus goes to the first point of the chart.
      [[null, null, null, null], 'Train, January 2026, 5 trips'],
    ]
    act(() => point('Bus, March 2026, 3 trips').focus())
    for (const [values, expected] of moves) {
      rerender(show(values))
      expect(document.activeElement).toBe(point(expected))
      expect(points().filter((p) => p.tabIndex === 0)).toEqual([document.activeElement])
      expect(label()).toContain(expected.split(', ')[1])
    }
    expect(events).toEqual([])
  })

  it('chart/moment: a move to a different point, a selection, and a change of the view emit select, and an error one time', async () => {
    const events: MomentEvent[] = []
    const show = (props?: Partial<ChartProps>) => (
      <MomentProvider onMoment={(e) => events.push(e)}>
        <Chart {...base} {...props} />
      </MomentProvider>
    )
    const { rerender } = render(show())
    const plot = part('plot')[0]!
    fireEvent.pointerMove(plot, { pointerType: 'mouse' })
    act(() => point('Bus, January 2026, 32,000 trips').focus())
    expect(events).toEqual([])
    press('ArrowRight')
    expect(events.splice(0)).toEqual([{ moment: 'select', variant: undefined, source: 'chart' }])
    press('ArrowUp')
    expect(events).toEqual([])
    await userEvent.keyboard('{Enter}')
    expect(events.splice(0).map((e) => e.moment)).toEqual(['select'])
    await userEvent.click(screen.getByRole('button', { name: 'Table' }))
    await userEvent.click(screen.getByRole('button', { name: 'Table' }))
    expect(events.splice(0).map((e) => e.moment)).toEqual(['select'])
    rerender(show({ state: 'error' }))
    rerender(show({ state: 'error', title: 'Trips' }))
    expect(events.splice(0).map((e) => e.moment)).toEqual(['error'])
    rerender(show({ state: 'loading' }))
    rerender(show({ state: 'error' }))
    expect(events.map((e) => e.moment)).toEqual(['error'])
  })

  it('chart/no-direct-feedback: a selection, the keyboard, and an error start no haptic and no sound', async () => {
    const feedback = watchFeedback()
    const { rerender } = render(<Chart {...base} />)
    await userEvent.click(point('Bus, January 2026, 32,000 trips'))
    press('ArrowRight')
    await userEvent.keyboard('{Enter}')
    rerender(<Chart {...base} state="error" />)
    feedback.expectNone()
  })

  it('the attributes, the class, and the ref of the app arrive at the root', () => {
    const ref = createRef<HTMLDivElement>()
    render(<Chart {...base} ref={ref} id="trips" data-testid="chart" aria-describedby="note" className="mt-4" />)
    const root = screen.getByTestId('chart')
    expect(ref.current).toBe(root)
    expect([root.id, root.getAttribute('aria-describedby'), root.classList.contains('mt-4')]).toEqual(['trips', 'note', true])
  })

  it('chart/no-announcement: a change of the data puts no text in a live region', () => {
    const { container, rerender } = render(<Chart {...base} />)
    const live = () => [...container.querySelectorAll('[aria-live], [role=status], [role=alert], [role=log]')].map((e) => e.textContent).join('')
    act(() => point('Bus, January 2026, 32,000 trips').focus())
    expect(live()).toBe('')
    rerender(<Chart {...base} series={[{ label: 'Bus', values: [5, 6, 7, 8] }]} />)
    expect(live()).toBe('')
    rerender(<Chart {...base} series={[]} />)
    expect(live()).toBe('')
  })

  it('chart/car: chart/car, chart/tv, and chart/watch are for device classes that this package does not target (review)', () => {
    const classes = (id: string) => (contract.clauses.find((c) => c.id === id) as (Clause & { classes?: string[] }) | undefined)?.classes
    expect(classes('chart/car')).toEqual(['car'])
    expect(classes('chart/tv')).toEqual(['tv'])
    expect(classes('chart/watch')).toEqual(['watch'])
  })
})
