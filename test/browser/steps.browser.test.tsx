// @vitest-environment node
// The browser test of the Steps in a real Chrome: the marks, the lines, the narrow container, the direction, the motion,
// and the themes. Each test name starts with the id of a clause of ir/contracts/steps.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Steps } from '@monorithm/react/components/steps'
import { misfits } from './fits'
import { box, openPage, style } from './harness'
import { forceColors, styles } from './navigation'
import { startShows, withLargeText } from './text'

let browser: Browser
let page: Page
const three = renderToStaticMarkup(<Steps label="Steps" current={1} steps={[{ label: 'Delivery' }, { label: 'Payment' }, { label: 'Confirm' }]} />)
const five = renderToStaticMarkup(
  <Steps label="Steps" current={2} steps={['Account', 'Address', 'Delivery', 'Payment', 'Confirm'].map((label) => ({ label }))} />,
)
const words = renderToStaticMarkup(
  <Steps label="Steps" current={1} steps={['Your account', 'The delivery address', 'Payment method', 'Confirmation'].map((label) => ({ label }))} />,
)
const long = renderToStaticMarkup(<Steps label="Steps" current={1} steps={['Account', 'Lieferadressinformationsformular', 'Confirm'].map((label) => ({ label }))} />)
const at = (id: string, attrs: string, width: number, html: string) => `<div id="${id}" ${attrs} style="width:${width}px">${html}</div>`

beforeAll(async () => {
  ;({ browser, page } = await openPage(
    [
      at('pointer', 'data-density="pointer"', 640, three),
      at('touch', 'data-density="touch"', 640, three),
      at('rtl', 'data-density="pointer" dir="rtl"', 640, three),
      at('light', 'data-theme="light"', 640, three),
      at('dark', 'data-theme="dark"', 640, three),
      at('reduced', 'data-motion="reduced"', 640, three),
      at('narrow', 'data-density="touch"', 288, three),
      at('narrow-five', 'data-density="touch"', 288, five),
      at('large-five', 'data-density="touch"', 342, five),
      at('long', 'data-density="touch"', 288, long),
      at('long-rtl', 'data-density="touch" dir="rtl"', 288, long),
      at('same-three', 'data-density="pointer"', 500, three),
      at('same-five', 'data-density="pointer"', 500, five),
      at('any-three', 'data-density="pointer"', 640, three),
      at('any-five', 'data-density="pointer"', 640, five),
      at('any-five-touch', 'data-density="touch"', 640, five),
      at('any-words', 'data-density="pointer"', 640, words),
    ].join(''),
  ))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

const part = (id: string, n: number, name: string) => `#${id} [data-part="step"]:nth-child(${n}) [data-part="${name}"]`

describe('Steps in Chrome', () => {
  it('steps/state-sign: a check on the accent fill, a ring of 2 px, and a ring of 1 px', async () => {
    expect((await box(page, `${part('dark', 1, 'mark')} svg`)).width).toBe(12)
    expect(await style(page, part('dark', 1, 'mark'), 'background-color')).toBe('rgb(92, 163, 255)')
    expect(await style(page, part('dark', 2, 'mark'), 'box-shadow')).toContain('rgb(92, 163, 255) 0px 0px 0px 2px inset')
    expect(await style(page, part('light', 3, 'mark'), 'box-shadow')).toContain('rgb(196, 196, 196) 0px 0px 0px 1px inset')
  })

  it('steps/style: a mark of 22 px, the small size, and the strong weight on the current label', async () => {
    const m = await box(page, part('pointer', 1, 'mark'))
    expect([m.width, m.height]).toEqual([22, 22])
    expect(await style(page, part('pointer', 1, 'label'), 'font-size')).toBe('13px')
    expect(await style(page, part('touch', 1, 'label'), 'font-size')).toBe('14px')
    expect(await style(page, part('pointer', 1, 'label'), 'font-weight')).toBe('400')
    expect(await style(page, part('pointer', 2, 'label'), 'font-weight')).toBe('500')
    expect(await style(page, part('light', 2, 'label'), 'color')).toBe('rgb(10, 10, 10)')
  })

  it('steps/style: with a text of 200 %, a number is 16 px and stays in its mark, and the label shows in full', async () => {
    const numbers = () => Promise.all(['pointer', 'touch'].map((id) => style(page, part(id, 2, 'mark'), 'font-size')))
    expect(await numbers()).toEqual(['12px', '13px'])
    await withLargeText(page, async () => {
      expect(await numbers()).toEqual(['16px', '16px'])
      expect(await style(page, part('touch', 2, 'label'), 'font-size')).toBe('28px')
      for (const id of ['pointer', 'touch', 'large-five']) expect([id, await misfits(page, `#${id}`)]).toEqual([id, []])
      expect([(await box(page, part('large-five', 3, 'mark'))).width, await page.locator('#large-five').evaluate((el) => el.scrollWidth - el.clientWidth)]).toEqual([22, 0])
    })
  })

  it('steps/line: 1 px high, 24 px long or more, with the accent color after a completed step', async () => {
    const line = await box(page, part('pointer', 2, 'line'))
    expect(line.height).toBe(1)
    expect(line.width).toBeGreaterThanOrEqual(24)
    expect(await style(page, part('dark', 2, 'line'), 'background-color')).toBe('rgb(92, 163, 255)')
    expect(await style(page, part('dark', 3, 'line'), 'background-color')).toBe('rgb(46, 46, 46)')
  })

  it('steps/narrow: only the current label shows, and no step goes out of the container', async () => {
    for (const [id, now, all] of [['narrow', 2, 3], ['narrow-five', 3, 5]] as const) {
      const outer = await box(page, `#${id}`)
      const last = await box(page, part(id, all, 'mark'))
      expect(last.x + last.width).toBeLessThanOrEqual(outer.x + outer.width + 0.5)
      expect(await page.locator(`#${id}`).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
      for (let n = 1; n <= all; n++) {
        const { width } = await box(page, part(id, n, 'label'))
        if (n === now) expect(width).toBeGreaterThan(40)
        else expect(width).toBe(1)
      }
      // The current label stays on one line.
      expect((await box(page, part(id, now, 'label'))).height).toBe(20)
    }
  })

  it('steps/narrow: five steps need a wider container than three, and a word that is too long ends with an ellipsis', async () => {
    const shown = (id: string) => page.locator(`#${id} [data-part="label"]`).evaluateAll((all) => all.filter((el) => el.getBoundingClientRect().width > 1).map((el) => el.textContent))
    expect([await shown('same-three'), await shown('same-five')]).toEqual([['Delivery', 'Payment', 'Confirm'], ['Delivery']])
    expect(await page.locator(part('long', 2, 'label')).evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
    expect(await style(page, part('long', 2, 'label'), 'text-overflow')).toBe('ellipsis')
    // steps/line: in a narrow container, the lines give their space to the label.
    expect([(await box(page, part('long', 2, 'line'))).width, (await box(page, part('long', 3, 'line'))).width]).toEqual([8, 8])
  })

  it('steps/narrow: at each width, the steps stay in the container and no label covers a line or breaks a word', async () => {
    const wrong: string[] = []
    for (const id of ['any-three', 'any-five', 'any-five-touch', 'any-words']) {
      for (const width of [280, 320, 400, 447, 448, 460, 500, 540, 564, 575, 576, 590, 600, 607, 608, 640]) {
        const seen = await page.locator(`#${id}`).evaluate((el, w) => {
          ;(el as HTMLElement).style.width = `${w}px`
          const steps = [...el.querySelectorAll('[data-part="step"]')]
          const labels = steps.map((step) => step.querySelector('[data-part="label"]')!).filter((label) => label.getBoundingClientRect().width > 1)
          const lines = [...el.querySelectorAll('[data-part="line"]')].map((line) => line.getBoundingClientRect())
          return {
            out: el.scrollWidth - el.clientWidth,
            // Each mark is in its step, and it does not cover the line of the next step.
            marks: steps.filter((step) => step.querySelector('[data-part="mark"]')!.getBoundingClientRect().right > step.getBoundingClientRect().right + 0.5).length,
            // From 320 px, the short names of the five steps show in full.
            cut: el.id.startsWith('any-five') && w >= 320 ? labels.filter((label) => label.scrollWidth > label.clientWidth).length : 0,
            // A label with one word has one line of text.
            broken: labels.filter((label) => !label.textContent!.includes(' ') && label.getBoundingClientRect().height > 20).length,
            covered: labels.filter((label) => {
              const range = document.createRange()
              range.selectNodeContents(label)
              const [box, text] = [label.getBoundingClientRect(), range.getBoundingClientRect()]
              const right = getComputedStyle(label).overflowX === 'hidden' ? box.right : text.right
              return lines.some((line) => line.left < right - 0.5 && line.right > box.left + 0.5)
            }).length,
          }
        }, width)
        if (seen.out > 0 || seen.marks || seen.cut || seen.broken || seen.covered) wrong.push(`${id} ${width}: ${JSON.stringify(seen)}`)
      }
    }
    expect(wrong).toEqual([])
  })

  it('steps/direction: in right-to-left, the first step is at the right and the check does not mirror', async () => {
    expect((await box(page, part('rtl', 1, 'mark'))).x).toBeGreaterThan((await box(page, part('rtl', 3, 'mark'))).x)
    expect(await style(page, `${part('rtl', 1, 'mark')} svg`, 'scale')).toBe('none')
    // A label keeps the direction of its script: the ellipsis does not take the start of a left-to-right word.
    expect(await startShows(page, part('long-rtl', 2, 'label'))).toBe(true)
  })

  it('steps/motion: only the colors change in 150 ms, also with reduced motion', async () => {
    for (const id of ['pointer', 'reduced']) {
      expect(await style(page, part(id, 1, 'mark'), 'transition-property')).toBe('background-color, box-shadow, color')
      expect(await style(page, part(id, 1, 'mark'), 'transition-duration')).toBe('0.15s')
    }
  })

  // The last test: it changes the colors of the page.
  it('steps/forced-colors: system colors show the marks, their rings, and the lines', async () => {
    const system = await forceColors(page)
    const [done, current, upcoming] = [part('dark', 1, 'mark'), part('dark', 2, 'mark'), part('dark', 3, 'mark')]
    const look = () => styles(page, [done, 'background-color'], [done, 'color'], [part('dark', 2, 'line'), 'background-color'], [part('dark', 3, 'line'), 'background-color'])
    // The colors change in 150 ms.
    await expect.poll(look, { timeout: 10_000 }).toEqual([system.Highlight, system.HighlightText, system.Highlight, system.CanvasText])
    expect(await styles(page, [current, 'border-top-width'], [current, 'border-top-color'])).toEqual(['2px', system.Highlight])
    expect(await styles(page, [upcoming, 'border-top-width'], [upcoming, 'border-top-color'])).toEqual(['1px', system.CanvasText])
    expect((await box(page, current)).width).toBe(22)
  })
})
