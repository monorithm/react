// @vitest-environment node
// The browser test of the Badge: the sizes, the colors, the contrast, and the direction in a real Chrome. Each test name
// starts with the id of a clause of ir/contracts/badge.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Badge, BadgeCount, type BadgeLook } from '@monorithm/react/components/badge'
import { contrast } from './contrast'
import { box, cell, openPage, style } from './harness'
import { forceColors, styles } from './navigation'
import { notAtSide, startShows } from './text'

let browser: Browser
let page: Page
/** The look of each variant of the contract. */
const looks = {
  neutral: { tone: 'neutral' },
  outline: { variant: 'outline' },
  info: { tone: 'info' },
  success: { tone: 'success' },
  warning: { tone: 'warning' },
  danger: { tone: 'danger' },
  highlight: { tone: 'highlight' },
} satisfies Record<string, BadgeLook>
const all = renderToStaticMarkup(
  <>
    {Object.entries(looks).map(([name, look]) => (
      <Badge key={name} className={name} {...look} dot>
        Status
      </Badge>
    ))}
    <BadgeCount className="count" value={3} />
    <BadgeCount className="more" value={12} />
    <BadgeCount className="quiet" value={24} max={99} variant="quiet" />
  </>,
)

beforeAll(async () => {
  const surface = 'background:var(--mono-color-role-surface)'
  ;({ browser, page } = await openPage(
    [
      cell('pointer', 'data-density="pointer"', all),
      cell('touch', 'data-density="touch"', all),
      cell('rtl', 'data-density="pointer" dir="rtl"', all),
      `<div id="long-rtl" dir="rtl" style="width:90px">${renderToStaticMarkup(<Badge>A long status of an item</Badge>)}</div>`,
      ...['dark', 'light'].map((t) => `<div id="${t}" data-theme="${t}" style="${surface}">${all}</div>`),
      // A selected row: the soft accent fill above the surface. The row gives the ground of its badges.
      ...['dark', 'light'].map(
        (t) =>
          `<div data-theme="${t}" style="${surface}"><div id="${t}-row" style="background:var(--mono-color-role-accent-soft);--badge-ground:var(--mono-color-role-surface)">${all}</div></div>`,
      ),
    ].join(''),
  ))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

/** The fill of a signal is one color: the two ends of its gradient are the same. */
const signalFill = async (selector: string) => [...new Set((await style(page, selector, 'background-image')).match(/rgba?\([^)]+\)/g))]

describe('Badge in Chrome', () => {
  it('badge/size: 22 px high for pointer, 26 px for touch, with the caption size and the strong weight', async () => {
    expect((await box(page, '#pointer .neutral')).height).toBe(22)
    expect((await box(page, '#touch .neutral')).height).toBe(26)
    expect(await style(page, '#pointer .neutral', 'font-size')).toBe('12px')
    expect(await style(page, '#touch .neutral', 'font-size')).toBe('13px')
    expect(await style(page, '#pointer .neutral', 'font-weight')).toBe('500')
    expect(await style(page, '#pointer .neutral', 'border-radius')).toBe('6px')
    // A label that is longer than the space goes to a second line.
    const long = '#long-rtl [data-mono="badge"]'
    const { width, height } = await box(page, long)
    expect([width <= 90, height > 22]).toEqual([true, true])
    expect(await page.locator(long).evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true)
  })

  it('badge/variant: the soft fill and the text color of the signal in each theme', async () => {
    expect(await signalFill('#dark .neutral')).toEqual(['rgb(37, 37, 37)'])
    expect(await style(page, '#dark .success', 'color')).toBe('rgb(47, 199, 156)')
    expect(await style(page, '#light .success', 'color')).toBe('rgb(8, 118, 88)')
    expect(await style(page, '#dark .highlight', 'color')).toBe('rgb(176, 142, 255)')
    expect(await style(page, '#light .highlight', 'color')).toBe('rgb(110, 70, 217)')
    expect(await signalFill('#dark .info')).toEqual(['rgba(92, 163, 255, 0.14)'])
    expect(await style(page, '#dark .info', 'background-color')).toBe('rgba(0, 0, 0, 0)')
  })

  it('badge/outline: no fill, an inset border of 1 px, and the same height', async () => {
    for (const row of ['#dark', '#dark-row']) {
      expect([await style(page, `${row} .outline`, 'background-color'), await style(page, `${row} .outline`, 'background-image')]).toEqual(['rgba(0, 0, 0, 0)', 'none'])
    }
    expect(await style(page, '#dark .outline', 'box-shadow')).toContain('0px 0px 0px 1px inset')
    expect((await box(page, '#pointer .outline')).height).toBe(22)
  })

  it('badge/contrast: each label has a contrast of 4.5 to 1 or more on its fill, also in a selected row', async () => {
    const low: string[] = []
    for (const t of ['dark', 'light', 'dark-row', 'light-row']) {
      for (const v of [...Object.keys(looks), 'count', 'quiet']) {
        const c = await contrast(page, `#${t} .${v}`)
        if (c < 4.5) low.push(`${t} ${v}: ${c.toFixed(2)}`)
      }
    }
    expect(low).toEqual([])
  })

  it('badge/dot: 6 px at the start side, in the color of the label', async () => {
    const dot = await box(page, '#pointer .success [data-part="dot"]')
    const badge = await box(page, '#pointer .success')
    expect([dot.width, dot.height]).toEqual([6, 6])
    expect(dot.x - badge.x).toBe(8)
    expect(await style(page, '#dark .success [data-part="dot"]', 'background-color')).toBe('rgb(47, 199, 156)')
  })

  it('badge/count: a round container of 18 px with the accent fill', async () => {
    const c = await box(page, '#pointer .count')
    expect([c.width, c.height]).toEqual([18, 18])
    expect((await box(page, '#pointer .more')).height).toBe(18)
    expect(await style(page, '#light .count', 'background-color')).toBe('rgb(31, 111, 224)')
    expect(await style(page, '#dark .quiet', 'background-color')).toBe('rgb(37, 37, 37)')
  })

  it('badge/direction: in right-to-left, the dot is at the right, and the count keeps its sequence', async () => {
    const dot = await box(page, '#rtl .success [data-part="dot"]')
    const label = await box(page, '#rtl .success [data-part="label"]')
    expect(dot.x).toBeGreaterThan(label.x + label.width)
    expect(await style(page, '#rtl .more [data-part="count"]', 'direction')).toBe('ltr')
    // A label keeps the direction of its script: the ellipsis does not take the start of a left-to-right label.
    expect(await startShows(page, '#long-rtl [data-part="label"]')).toBe(true)
    // The lines of a long label start at the side of the page.
    expect((await box(page, '#long-rtl [data-part="label"]')).height).toBeGreaterThan(24)
    expect(await notAtSide(page, '#long-rtl [data-part="label"]', 'right')).toEqual([])
  })

  // The last test: it changes the colors of the page.
  it('badge/forced-colors: a border shows the shape of a badge and of a count, and the dot has a system color', async () => {
    const { CanvasText } = await forceColors(page)
    for (const name of ['neutral', 'outline', 'danger', 'count', 'quiet']) {
      expect([name, ...(await styles(page, [`#dark .${name}`, 'border-top-width'], [`#dark .${name}`, 'border-top-color']))]).toEqual([name, '1px', CanvasText])
    }
    expect(await style(page, '#dark .danger [data-part="dot"]', 'background-color')).toBe(CanvasText)
    expect((await box(page, '#pointer .neutral')).height).toBe(22)
  })
})
