// @vitest-environment node
// The browser test of the Prose: the real CSS in a real Chrome. Each test name starts with the id of a clause of the
// contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, style } from './harness'
import { forceColors } from './navigation'

let client: Client

const cell = (attrs = 'data-density="pointer"') => `${attrs} style="width:400px;margin-bottom:24px"`

beforeAll(async () => {
  client = await openClient(
    {
      pointer: cell(),
      touch: cell('data-density="touch"'),
      light: cell('data-density="pointer" data-theme="light"'),
      rtl: cell('data-density="pointer" dir="rtl"'),
      elements: cell(),
      long: cell(),
      numbers: cell(),
      'numbers-touch': cell('data-density="touch"'),
      italic: cell(),
    },
    `
import { Prose } from '@monorithm/react/components/prose/prose'
const tick = String.fromCharCode(96)
const text = ['One **bold** and *italic* and ~~old~~ and ' + tick + 'code' + tick + '.', '- a\\n- b\\n  - c\\n  - d', '1. e\\n2. f', '> A quote with ' + tick + 'code' + tick, tick.repeat(3) + '\\nshort\\n' + tick.repeat(3)].join('\\n\\n')
const arabic = '\\u062d\\u0642\\u064a\\u0628\\u0629\\n\\n- \\u062e\\u0641\\u064a\\u0641\\u0629\\n\\n> \\u0643\\u0644 \\u064a\\u0648\\u0645'
const numbers = (
  <>
    <Prose markdown={'2026. One\\n2027. Two\\n      1. a\\n      2. b\\n\\nText\\n\\n98. One\\n99. Two\\n\\nText\\n\\n100. One\\n101. Two'} />
    <Prose><ol>{Array.from({ length: 12 }, (_, i) => <li key={i}>Step</li>)}</ol></Prose>
    <Prose><ol>{Array.from({ length: 100 }, (_, i) => <li key={i}>Step</li>)}</ol></Prose>
  </>
)
const word = { ar: '\u062d\u0642\u064a\u0628\u0629', he: '\u05ea\u05d9\u05e7', 'zh-Hans': '\u8f7b', 'zh-TW': '\u8f15', ja: '\u8efd\u3044', ko: '\uac00\ubc29', hi: '\u092c\u0948\u0917', en: 'bag' }
const italic = (
  <>
    {Object.entries(word).map(([lang, w]) => (
      <div key={lang} lang={lang} id={'in-' + lang}>
        <Prose markdown={w + ' *' + w + '* **' + w + '** ***' + w + '***'} />
      </div>
    ))}
    <div lang="ar" id="part-ar"><Prose><p>{word.ar} <em lang="en">bag</em> <i>{word.ar} <span lang="en">bag</span></i> <strong><i>{word.ar}</i></strong></p></Prose></div>
    <div lang="ar" id="part-class"><Prose><p><em lang="en">a <span lang="fr" className="not-italic">b</span></em> <i>{word.ar} <span lang="en" className="not-italic">bag</span></i></p></Prose></div>
    <div lang="en" id="part-en"><Prose><p>A <em lang="ja">{word.ja}</em> <i>small <span lang="ar">{word.ar}</span></i> <b><i>one <span lang="ar">{word.ar}</span></i></b></p></Prose></div>
  </>
)
const cells = {
  italic,
  pointer: <Prose markdown={text} />, touch: <Prose markdown={text} />, light: <Prose markdown={text} />, rtl: <Prose markdown={arabic} />,
  elements: <Prose><p>One <b>bold</b></p><ul><li>a</li><li>b<ul><li>c</li></ul></li></ul><pre><code>code</code></pre></Prose>,
  numbers: numbers, 'numbers-touch': numbers,
  long: <Prose markdown={'w'.repeat(200) + '\\n\\n' + tick.repeat(3) + '\\n' + 'x '.repeat(200) + '\\n' + tick.repeat(3)} />,
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const bottom = (b: { y: number; height: number }) => b.y + b.height
const right = (b: { x: number; width: number }) => b.x + b.width
/** The left side of the text of an element, without its padding. */
const textLeft = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return range.getClientRects()[0]?.left ?? 0
    })
const font = async (page: Page, selector: string) => [await style(page, selector, 'font-size'), await style(page, selector, 'line-height')]

// A computer with much other work is slow. The usual limit of one second is then too short.
const SLOW = { timeout: 10_000, interval: 50 }

// Each test has its own page. Thus the tests run at the same time.
describe.concurrent('Prose in Chrome', () => {
  it('prose/size: 14 px with 22 px for pointer, and 16 px with 24 px for touch; code is 13 px with 20 px, and 14 px with 21 px', async () => {
    const page = await client.open()
    expect(await font(page, '#pointer p')).toEqual(['14px', '22px'])
    expect(await font(page, '#touch p')).toEqual(['16px', '24px'])
    expect(await font(page, '#pointer pre code')).toEqual(['13px', '20px'])
    expect(await font(page, '#touch pre code')).toEqual(['14px', '21px'])
    expect((await box(page, '#pointer li')).height).toBe(22)
  })

  it('prose/gap: 12 px between two blocks, 4 px between two items, and no gap at the two ends', async () => {
    const page = await client.open()
    for (const id of ['pointer', 'touch', 'elements']) {
      const root = `#${id} [data-mono="prose"]`
      const blocks = await page.locator(`${root} > *`).evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map(({ top, bottom: end }) => [top, end]))
      const gaps = blocks.slice(1).map(([top], i) => Math.round(((top ?? 0) - (blocks[i]?.[1] ?? 0)) * 10) / 10)
      expect(new Set(gaps)).toEqual(new Set([12]))
      const all = await box(page, root)
      expect([blocks[0]?.[0], blocks[blocks.length - 1]?.[1]]).toEqual([all.y, bottom(all)])
    }
    const [first, second] = [await box(page, '#pointer ul > li'), await box(page, '#pointer ul > li:nth-child(2)')]
    expect(second.y - bottom(first)).toBeCloseTo(4, 1)
    // The list of the second level: 4 px below its text.
    expect((await box(page, '#pointer ul ul')).y - second.y).toBeCloseTo(22 + 4, 1)
  })

  it('prose/list: the text starts 24 px from the side, the second level has open circles, and the marks are muted', async () => {
    const page = await client.open()
    const left = (await box(page, '#pointer ul')).x
    expect(await textLeft(page, '#pointer ul > li')).toBeCloseTo(left + 24, 0)
    expect(await textLeft(page, '#pointer ul ul > li')).toBeCloseTo(left + 48, 0)
    expect(await textLeft(page, '#pointer ol > li')).toBeCloseTo(left + 24, 0)
    expect([await style(page, '#pointer ul > li', 'list-style-type'), await style(page, '#pointer ul ul > li', 'list-style-type'), await style(page, '#pointer ol > li', 'list-style-type')]).toEqual(['disc', 'circle', 'decimal'])
    expect(await style(page, '#elements ul ul > li', 'list-style-type')).toBe('circle')
    const muted = await page.locator('#pointer').evaluate((el) => {
      const probe = el.appendChild(document.createElement('i'))
      probe.style.color = 'var(--mono-color-role-fg-muted)'
      return getComputedStyle(probe).color
    })
    expect(await style(page, '#pointer ul > li', 'color', '::marker')).toBe(muted)
    expect(await style(page, '#pointer ol > li', 'color', '::marker')).toBe(muted)
  })

  it('prose/list: a list with long numbers has a wider indent, and the full number shows', async () => {
    const page = await client.open()
    const read = (id: string) =>
      page.locator(`#${id} ol`).evaluateAll((lists) =>
        lists.map((list) => {
          const { start, children } = list as HTMLOListElement
          const probe = children[0]!.appendChild(document.createElement('span'))
          probe.style.cssText = 'position:absolute;white-space:pre;font-variant-numeric:tabular-nums'
          probe.textContent = `${start + children.length - 1}. `
          const { width } = probe.getBoundingClientRect()
          probe.remove()
          return { indent: Number.parseFloat(getComputedStyle(list).paddingInlineStart), number: width }
        }),
      )
    for (const id of ['numbers', 'numbers-touch']) {
      const lists = await read(id)
      expect(lists, id).toHaveLength(6)
      for (const { indent, number } of lists) {
        expect(indent, id).toBeGreaterThanOrEqual(Math.floor(number * 10) / 10)
        expect(indent, id).toBeLessThan(Math.max(number, 24) + 12)
      }
    }
    // The list with less than ten items, at the second level, has the indent of 24 px. A list with more items has a wider indent
    // if the digits of the font need the space.
    const indents = (await read('numbers')).map((l) => l.indent)
    expect(indents[1]).toBe(24)
    expect(Math.max(...indents)).toBeGreaterThan(24)
  })

  it('prose/quote: a rule of 2 px at the start side, and the text 14 px from it', async () => {
    const page = await client.open()
    expect(await style(page, '#pointer blockquote', 'border-left-width')).toBe('2px')
    expect((await textLeft(page, '#pointer blockquote')) - (await box(page, '#pointer blockquote')).x).toBeCloseTo(16, 0)
  })

  it('prose/code: the lines do not wrap, and the keyboard scrolls a wide block', async ({ expect }) => {
    const page = await client.open()
    const wide = page.locator('#long pre')
    await page.waitForSelector('#long pre[tabindex="0"]')
    expect(await wide.evaluate((el) => [el.scrollWidth > el.clientWidth, el.getBoundingClientRect().height])).toEqual([true, 20 + 2 * 10])
    expect([await wide.getAttribute('role'), await wide.getAttribute('aria-label')]).toEqual(['region', 'Code'])
    // A block that does not scroll is not a stop of Tab.
    expect(await page.locator('#pointer pre').getAttribute('tabindex')).toBeNull()
    // In WebKit, the first key after a call of focus has no effect, also on a plain box.
    await wide.focus()
    const right = async () => {
      await page.keyboard.press('ArrowRight')
      return wide.evaluate((el) => el.scrollLeft)
    }
    await expect.poll(right, SLOW).toBeGreaterThan(0)
  })

  it('prose/code: on paper, the lines of a wide block wrap', async () => {
    const page = await client.open()
    await page.emulateMedia({ media: 'print' })
    expect(await page.locator('#long pre').evaluate((el) => [el.scrollWidth > el.clientWidth, el.getBoundingClientRect().height > 40])).toEqual([false, true])
  })

  it('prose/forced-colors: a system color shows the edge of a code block, and the focus ring takes its place', async () => {
    const page = await client.open()
    const system = await forceColors(page)
    await page.waitForSelector('#long pre[tabindex="0"]')
    const outline = async (selector: string) => [await style(page, selector, 'outline-width'), await style(page, selector, 'outline-style'), await style(page, selector, 'outline-color')]
    for (const block of ['#pointer pre', '#long pre']) expect(await outline(block), block).toEqual(['1px', 'solid', system.CanvasText])
    // A key comes before the focus. Thus the browser shows the ring.
    await page.keyboard.press('Shift')
    await page.focus('#long pre')
    expect((await outline('#long pre')).slice(0, 2)).toEqual(['2px', 'solid'])
  })

  it('prose/inline-code: 0.9 of the text size on the selected fill', async () => {
    const page = await client.open()
    expect(await style(page, '#pointer p code', 'font-size')).toBe('12.6px')
    expect(await style(page, '#touch p code', 'font-size')).toBe('14.4px')
    expect(await style(page, '#pointer p code', 'background-color')).toBe(await style(page, '#pointer pre', 'background-color'))
    // The code in a block has no second fill.
    expect(await style(page, '#pointer pre code', 'background-color')).toBe('rgba(0, 0, 0, 0)')
    // The fill does not change the height of the line.
    expect((await box(page, '#pointer p')).height).toBe(22)
  })

  it('prose/bold: the weight is 600, and the other text is 400', async () => {
    const page = await client.open()
    expect([await style(page, '#pointer strong', 'font-weight'), await style(page, '#elements b', 'font-weight'), await style(page, '#pointer p', 'font-weight')]).toEqual(['600', '600', '400'])
  })

  it('prose/italic: a script with no italic form stays upright with the weight 500, and the language of each part decides', async () => {
    const page = await client.open()
    /** The form and the weight of each element, in the sequence of the page. */
    const look = (selector: string) => page.locator(selector).evaluateAll((all) => all.map((el) => [getComputedStyle(el).fontStyle, getComputedStyle(el).fontWeight].join(' ')))
    for (const lang of ['ar', 'he', 'zh-Hans', 'zh-TW', 'ja', 'ko']) {
      expect(await look(`#in-${lang} em`), lang).toEqual(['normal 500', 'normal 600'])
      expect(await look(`#in-${lang} p`), lang).toEqual(['normal 400'])
    }
    for (const lang of ['en', 'hi']) expect(await look(`#in-${lang} em`), lang).toEqual(['italic 400', 'italic 600'])
    // An English part in an Arabic text, an English part in an Arabic emphasis, and an Arabic emphasis that is also bold.
    expect([await look('#part-ar em'), await look('#part-ar i'), await look('#part-ar i span')]).toEqual([['italic 400'], ['normal 500', 'normal 600'], ['italic 500']])
    // A Japanese emphasis in an English text, and an Arabic part in an English emphasis.
    expect([await look('#part-en em'), await look('#part-en i'), await look('#part-en i span')]).toEqual([['normal 500'], ['italic 400', 'italic 600'], ['normal 500', 'normal 600']])
    // A class of the app on a part is stronger.
    expect(await look('#part-class span')).toEqual(['normal 400', 'normal 500'])
  })

  it('prose/italic: with an app that makes each class important, a script with no italic form also stays upright', async () => {
    const page = await client.open()
    const look = () => page.locator(':is(#in-ja, #in-en) em').evaluateAll((all) => all.map((el) => getComputedStyle(el).fontStyle))
    // The option important of Tailwind.
    await page.addStyleTag({ content: '@layer utilities { [data-mono="prose"] em { font-style: italic !important } }' })
    expect(await look()).toEqual(['normal', 'normal', 'italic', 'italic'])
  })

  it('prose/wrap: a long word breaks at the end of the line', async () => {
    const page = await client.open()
    const word = await page.locator('#long p').evaluate((el) => [el.scrollWidth <= el.clientWidth, el.getBoundingClientRect().height > 22])
    expect(word).toEqual([true, true])
  })

  it('prose/contrast: in the two themes, the text, the quote, and the code have 4.5 to 1 or more', async () => {
    const page = await client.open()
    const ratios = await page.evaluate(() => {
      // A canvas gives the color as it shows, also a color with transparency on the surface below it.
      const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D
      const paint = (...colors: string[]) => {
        canvas.clearRect(0, 0, 1, 1)
        for (const color of colors) {
          canvas.fillStyle = color
          canvas.fillRect(0, 0, 1, 1)
        }
        return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3)
      }
      const light = (rgb: number[]) => rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * ([0.2126, 0.7152, 0.0722][i] ?? 0), 0)
      const out: Record<string, number> = {}
      for (const id of ['pointer', 'light']) {
        const root = document.getElementById(id) as HTMLElement
        root.style.background = 'var(--mono-color-role-surface)'
        const surface = getComputedStyle(root).backgroundColor
        for (const selector of ['p', 'blockquote', 'blockquote code', 'p code', 'pre code']) {
          const el = root.querySelector(selector) as HTMLElement
          const fill = getComputedStyle(selector === 'pre code' ? (el.parentElement as HTMLElement) : el).backgroundColor
          const [a = 0, b = 0] = [light(paint(surface, fill, getComputedStyle(el).color)), light(paint(surface, fill))].sort((x, y) => y - x)
          out[`${id} ${selector}`] = (a + 0.05) / (b + 0.05)
        }
      }
      return out
    })
    expect(Object.entries(ratios).filter(([, ratio]) => ratio < 4.5)).toEqual([])
    expect(Object.keys(ratios)).toHaveLength(10)
  })

  it('prose/direction: in a right-to-left text, the rule and the bullets are at the right', async () => {
    const page = await client.open()
    expect([await style(page, '#rtl blockquote', 'border-right-width'), await style(page, '#rtl blockquote', 'border-left-width')]).toEqual(['2px', '0px'])
    const list = await box(page, '#rtl ul')
    expect(right(list) - right(await box(page, '#rtl li'))).toBeCloseTo(24, 0)
    // A left-to-right text in a right-to-left layout keeps its own direction.
    await page.evaluate(() => document.getElementById('pointer')?.setAttribute('dir', 'rtl'))
    expect(await style(page, '#pointer blockquote', 'border-left-width')).toBe('2px')
  })
})
