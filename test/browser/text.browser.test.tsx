// @vitest-environment node
// The browser test of the Text in a real Chrome: the type scale of the densities, the colors of the themes, the links,
// the lines, and the direction. Each test name starts with the id of a clause of ir/contracts/text.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Heading, Text, TextLink, type TextColor, type TextVariant } from '@monorithm/react/components/text'
import { IconChevronRight } from '@monorithm/react/icons'
import { box, cell, openPage, style } from './harness'

let browser: Browser
let page: Page
const variants: TextVariant[] = ['display', 'title-1', 'title-2', 'title-3', 'body-strong', 'body', 'small', 'caption']
const colors: TextColor[] = ['default', 'strong', 'secondary', 'muted', 'success', 'warning', 'danger']
const long = 'averylongwordwithnobreak'.repeat(6)
const words = 'A text with many words. '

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
    <Text align="end" className="end">
      <span>End</span>
    </Text>
    <Heading level={3} align="center" className="center-title">
      <span>Center</span>
    </Heading>
    <Heading level={3} lines={1} className="one-title">
      {words.repeat(12)}
    </Heading>
    <Text>
      A text with{' '}
      <Text inline variant="caption" color="danger" className="part">
        a part
      </Text>{' '}
      and{' '}
      <TextLink href="#part" variant="caption" className="part-link">
        a link
      </TextLink>
    </Text>
    <TextLink href="#orders" standalone className="alone-words">
      View <Text inline>all</Text> orders
    </TextLink>
    <Text className="words">
      <span>View all orders</span>
    </Text>
    <TextLink href="#next" standalone className="alone-icon">
      <Text inline>Next page</Text> <IconChevronRight />
    </TextLink>
    {/* The address is the text of the link, in a paragraph of the app and alone. */}
    <p>
      <TextLink href="#address" className="address">
        {long}
      </TextLink>
    </p>
    <TextLink href="#address" standalone className="address-alone">
      {long}
    </TextLink>
    {/* A long word in a column and in a row that wraps, and the maximum width of an app. */}
    <div className="column flex flex-col items-start">
      <Text>{long}</Text>
      <Heading level={2}>{long}</Heading>
      <TextLink href="#address" standalone>
        {long}
      </TextLink>
    </div>
    <div className="wraps flex flex-wrap gap-3">
      <Heading level={2}>{long}</Heading>
      <Text>End</Text>
    </div>
    <div className="narrow">
      <Text className="max-w-40">{words.repeat(3)}</Text>
      <Heading level={3} className="max-w-40">
        {words.repeat(3)}
      </Heading>
      <TextLink href="#narrow" standalone className="max-w-40">
        {words.repeat(3)}
      </TextLink>
    </div>
    <TextLink href="#before" className="before">
      Before
    </TextLink>
    <Text lines={2} className="two-link">
      {words.repeat(12)}
      <TextLink href="#end">End</TextLink>
    </Text>
    <TextLink href="#after" className="after">
      After
    </TextLink>
    {/* The two texts end with a link that does not show: a long address in a row with a button, and a part of a line. */}
    <div className="row-link flex items-center gap-3">
      <Text lines={1}>
        <TextLink href="#order">{long}</TextLink>
      </Text>
      <span className="row-end size-8 shrink-0" />
    </div>
    <Text className="part-link-line">
      <Text inline lines={1} className="max-w-40">
        {words.repeat(3)}
        <TextLink href="#part-end">End</TextLink>
      </Text>
    </Text>
    {/* A row that is higher than its text, for example with an image. */}
    <div className="high flex h-30 gap-3">
      <Text lines={2}>{words.repeat(12)}</Text>
    </div>
    {/* A part of a line with a limit: in a sentence, in a row, and with the classes of an app. */}
    <Text className="part-short">
      Order{' '}
      <Text inline lines={1}>
        1234
      </Text>{' '}
      is ready.
    </Text>
    <Text className="part-caption">
      Order{' '}
      <Text inline lines={1} variant="caption">
        1234
      </Text>{' '}
      is ready.
    </Text>
    <Text className="part-long">
      <Text inline lines={1}>
        {words.repeat(12)}
      </Text>
    </Text>
    <Text className="part-address">
      <Text inline lines={1}>
        {long}
      </Text>
    </Text>
    <div className="part-row flex w-40">
      <Text inline lines={1}>
        {words.repeat(12)}
      </Text>
    </div>
    <Text className="part-narrow">
      <Text inline lines={1} className="max-w-40">
        {words.repeat(12)}
      </Text>
    </Text>
    <div className="not-visible">
      <Text lines={1} className="hidden">
        Hidden
      </Text>
      <Text inline lines={1} className="max-mono-desktop:hidden">
        Hidden
      </Text>
    </div>
    {/* The usual rows of an app, 240 px wide: a label and a value, a title and a link, and a table. */}
    <div className="rows" style={{ width: 240 }}>
      <div className="flex gap-3">
        <Text>Address</Text>
        <Text>Sam Rivera, 12 Sample street, third floor, second door at the left</Text>
      </div>
      <div className="flex gap-3">
        <Heading level={2}>Recommended for you this week, near your address</Heading>
        <TextLink href="#all" standalone>
          Alle anzeigen
        </TextLink>
      </div>
      <table>
        <tbody>
          <tr>
            <td>
              <Text>Order</Text>
            </td>
            <td>
              <Text>Deliver this order after six in the evening, the bell does not operate</Text>
            </td>
            <td>
              <Text>24.00</Text>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    {/* The three ways of an app to let a long word become narrower: a column of a grid, the text itself, and a cell. */}
    <div className="grid grid-cols-1">
      <Text className="fits">{long}</Text>
    </div>
    <div className="grid">
      <Heading level={2} className="fits min-w-0">
        {long}
      </Heading>
    </div>
    <table>
      <tbody>
        <tr>
          <td>
            <Text className="fits wrap-anywhere">{long}</Text>
          </td>
        </tr>
      </tbody>
    </table>
    {/* The other controls that can have the focus in a text with a limit, and a link below each text. */}
    {(['input', 'select', 'textarea', 'editor', 'video'] as const).map((kind) => (
      <div key={kind} className={`holds-${kind}`}>
        <Text lines={2}>
          {words.repeat(12)}
          {kind === 'input' ? <input aria-label="Amount" /> : null}
          {kind === 'select' ? <select aria-label="City" /> : null}
          {kind === 'textarea' ? <textarea aria-label="Note" /> : null}
          {kind === 'editor' ? <span contentEditable suppressContentEditableWarning role="textbox" aria-label="Story" /> : null}
          {kind === 'video' ? <video controls width={200} height={60} aria-label="Film" /> : null}
        </Text>
        <TextLink href={`#below-${kind}`} standalone>
          Below
        </TextLink>
      </div>
    ))}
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
    // A part of a line and a link in a text can have a style of their own.
    expect([await px('#pointer .part'), await px('#pointer .part-link')]).toEqual([[12, 15], [12, 15]])
  })

  it('text/user-size: at 200 % the texts have two times their size; a title grows by 60 % of the change, and it is not smaller than the body', async () => {
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
    try {
      const sizes = Object.fromEntries(await Promise.all(variants.map(async (v) => [v, (await px(`#pointer .${v}`))[0]] as const)))
      expect(sizes).toEqual({ display: 51.2, 'title-1': 38.4, 'title-2': 32, 'title-3': 28, 'body-strong': 28, body: 28, small: 26, caption: 24 })
      // The line height of the body text grows with the text.
      expect((await px('#pointer .body'))[1]).toBe(40)
      // The label of a bar with a fixed place stops at 130 %.
      const label = await page.evaluate(() => {
        const el = document.querySelector<HTMLElement>('#pointer .body')!.cloneNode(true) as HTMLElement
        el.className = ''
        el.style.fontSize = 'var(--mono-font-size-tab-label)'
        document.querySelector('#pointer')!.append(el)
        const size = getComputedStyle(el).fontSize
        el.remove()
        return size
      })
      expect(label).toBe('14.3px')
    } finally {
      await page.evaluate(() => (document.documentElement.style.fontSize = ''))
    }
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
    expect(await Promise.all(['display', 'title-2', 'title-3'].map((v) => style(page, `#pointer .${v}`, 'color')))).toEqual(Array(3).fill('rgb(245, 245, 245)'))
    expect(await style(page, '#pointer .part', 'color')).toBe('rgb(255, 123, 127)')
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
      // The spaces between the parts of a link stay.
      expect((await box(page, `#${id} .alone-words`)).width).toBeCloseTo((await box(page, `#${id} .words span`)).width, 0)
      // An icon is in the line of the words, after them, and the link does not become higher.
      const [text, icon, link] = [await box(page, `#${id} .alone-icon span span`), await box(page, `#${id} .alone-icon svg`), await box(page, `#${id} .alone-icon`)]
      expect([icon.x >= text.x + text.width, link.height]).toEqual([true, min])
      expect(Math.abs(icon.y + icon.height / 2 - (text.y + text.height / 2))).toBeLessThanOrEqual(1)
    }
  })

  it('text/lines: a long word continues on the next line; a limit of lines cuts the text with an ellipsis', async () => {
    for (const id of ['pointer', 'touch', 'rtl']) {
      const outer = await box(page, `#${id}`)
      for (const cls of ['long', 'long-title', 'address', 'address-alone']) {
        const inner = await box(page, `#${id} .${cls}`)
        expect(inner.width).toBeLessThanOrEqual(outer.width - 16)
        expect(await page.locator(`#${id} .${cls}`).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
      }
      // In a column and in a row that wraps, a text is not wider than its box. An app can give a smaller maximum width.
      const widths = (cls: string) => page.locator(`#${id} .${cls} > *`).evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().width)))
      expect(await widths('column')).toEqual(Array(3).fill(outer.width - 16))
      expect((await widths('wraps'))[0]).toBe(outer.width - 16)
      expect(await widths('narrow')).toEqual(Array(3).fill(160))
      for (const [cls, count] of [['two', 2], ['one-title', 1]] as const) {
        const [, line = 0] = await px(`#${id} .${cls}`)
        expect((await box(page, `#${id} .${cls}`)).height).toBe(count * line)
        expect(await page.locator(`#${id} .${cls}`).evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true)
      }
      // A higher row does not stretch the text: else a third line shows below the ellipsis.
      const [, line = 0] = await px(`#${id} .high p`)
      expect((await box(page, `#${id} .high p`)).height).toBe(2 * line)
    }
    expect(await page.locator('#pointer .two').ariaSnapshot()).toContain(words.repeat(12).trim())
  })

  it('text/lines: while a link in the text has the keyboard focus, all the lines show, and nothing cuts the ring', async () => {
    const text = page.locator('#pointer .two-link')
    const state = () => text.evaluate((el) => ({ lines: Math.round(el.getBoundingClientRect().height / 20), top: el.scrollTop, overflow: getComputedStyle(el).overflow }))
    expect(await state()).toEqual({ lines: 2, top: 0, overflow: 'hidden' })
    // A pointer press gives the focus with no ring, thus the lines stay. The next Tab goes to the link in the text.
    await page.locator('#pointer .before').click()
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('End')
    const open = await state()
    expect([open.lines > 2, open.top, open.overflow]).toEqual([true, 0, 'visible'])
    // A press on the link below the text takes the focus away. The lines stay until the release, thus the link gets the press.
    const after = await box(page, '#pointer .after')
    await page.mouse.move(after.x + 4, after.y + after.height / 2)
    await page.mouse.down()
    expect(await page.evaluate(() => document.activeElement?.textContent)).not.toBe('End')
    expect((await state()).lines).toBe(open.lines)
    await page.mouse.up()
    expect(await page.evaluate(() => location.hash)).toBe('#after')
    expect(await state()).toEqual({ lines: 2, top: 0, overflow: 'hidden' })
    // The row keeps its width at the focus, and a part of a line shows all its lines too.
    const end = await box(page, '#pointer .row-end')
    for (const cls of ['row-link', 'part-link-line']) {
      const before = (await box(page, `#pointer .${cls} [data-mono="text"]`)).height
      await page.keyboard.press('Tab')
      expect([cls, await page.evaluate((c) => document.activeElement?.closest(`.${c}`) !== null, cls)]).toEqual([cls, true])
      expect((await box(page, `#pointer .${cls} [data-mono="text"]`)).height).toBeGreaterThan(before)
      expect((await box(page, '#pointer .row-end')).x).toBe(end.x)
    }
  })

  it('text/lines: with the focus in a different control of the text, the lines also stay until the release', async () => {
    for (const kind of ['input', 'select', 'textarea', 'editor', 'video']) {
      const text = page.locator(`#pointer .holds-${kind} [data-mono="text"]`).first()
      const height = () => text.evaluate((el) => el.getBoundingClientRect().height)
      const closed = await height()
      // The focus of a script shows the ring after a key.
      await page.keyboard.press('Shift')
      await text.locator('input, select, textarea, [contenteditable], video').focus()
      const open = await height()
      const link = (await page.locator(`#pointer .holds-${kind} a`).boundingBox())!
      await page.mouse.move(link.x + 4, link.y + link.height / 2)
      await page.mouse.down()
      const during = await height()
      await page.mouse.up()
      expect([kind, open > closed, during, await page.evaluate(() => location.hash), await height()]).toEqual([kind, true, open, `#below-${kind}`, closed])
    }
  })

  it('text/lines: during a press, the app can hide a text with no link, and can change its limit', async () => {
    const text = page.locator('#pointer .two')
    const { height } = await box(page, '#pointer .two')
    await page.mouse.move(2, 2)
    await page.mouse.down()
    const seen = await text.evaluate(async (el: HTMLElement) => {
      const frame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      el.style.setProperty('--text-lines', '4')
      await frame()
      const more = el.getBoundingClientRect().height
      el.style.setProperty('--text-lines', '2')
      el.style.display = 'none'
      await frame()
      const { display } = getComputedStyle(el)
      el.style.removeProperty('display')
      return { more, display, down: document.documentElement.matches(':active') }
    })
    await page.mouse.up()
    expect(seen).toEqual({ more: height * 2, display: 'none', down: true })
  })

  it('text/lines: a part of a line with a limit stays in its line, and the classes of the app are stronger', async () => {
    for (const id of ['pointer', 'touch', 'rtl']) {
      for (const cls of ['part-short', 'part-long', 'part-address', 'part-row', 'part-narrow']) {
        const [, line] = await px(`#${id} .${cls} [data-mono="text"]`)
        expect([cls, (await box(page, `#${id} .${cls}`)).height]).toEqual([cls, line])
        const part = page.locator(`#${id} .${cls} [data-mono="text"]`)
        const cut = await part.evaluate((el) => el.scrollHeight > el.clientHeight)
        expect([cls, cut]).toEqual([cls, cls !== 'part-short'])
        expect((await box(page, `#${id} .${cls} [data-mono="text"]`)).width).toBeLessThanOrEqual((await box(page, `#${id} .${cls}`)).width)
      }
      expect((await box(page, `#${id} .part-narrow [data-mono="text"]`)).width).toBeLessThanOrEqual(160)
      // The words around the part have the same base line, also for a part of a different size. An empty box is on the base line.
      for (const cls of ['part-short', 'part-caption']) {
        const lines = await page.locator(`#${id} .${cls}`).evaluate((el) =>
          [el, el.querySelector('span')].map((parent) => {
            const mark = document.createElement('i')
            mark.style.display = 'inline-block'
            parent?.prepend(mark)
            const { bottom } = mark.getBoundingClientRect()
            mark.remove()
            return bottom
          }),
        )
        expect(lines[0]).toBeCloseTo(lines[1] ?? 0, 1)
      }
    }
    // From 1280 px to 900 px: the second text goes away.
    const heights: number[] = []
    for (const width of [900, 1280]) {
      await page.setViewportSize({ width, height: 720 })
      heights.push((await box(page, '#pointer .not-visible')).height)
    }
    expect(heights.map((height) => height > 0)).toEqual([false, true])
  })

  it('text/web-row: a row and a table do not divide a short word or a price', async () => {
    for (const id of ['pointer', 'touch', 'rtl']) {
      const divided = await page.locator(`#${id} .rows`).evaluate((root) => {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        const found: string[] = []
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          for (const { 0: word, index } of (node.textContent ?? '').matchAll(/\S+/g)) {
            const range = document.createRange()
            range.setStart(node, index)
            range.setEnd(node, index + word.length)
            if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) found.push(word)
          }
        }
        return found
      })
      expect(divided).toEqual([])
      // The app lets a text with a very long word become narrower.
      const widths = await page.locator(`#${id} .fits`).evaluateAll((all) => all.map((el) => el.getBoundingClientRect().width))
      expect([widths.length, Math.max(...widths) <= (await box(page, `#${id}`)).width - 16]).toEqual([3, true])
    }
  })

  it('text/direction: the start edge is the right edge in right-to-left, the end edge is the left edge, and the center stays', async () => {
    const outer = await box(page, '#rtl .start')
    const start = await box(page, '#rtl .start span')
    expect(start.x + start.width).toBeCloseTo(outer.x + outer.width, 0)
    expect((await box(page, '#pointer .start span')).x).toBeCloseTo((await box(page, '#pointer .start')).x, 0)
    expect((await box(page, '#rtl .end span')).x).toBeCloseTo(outer.x, 0)
    for (const cls of ['center', 'center-title']) {
      const middle = await box(page, `#rtl .${cls} span`)
      expect(middle.x + middle.width / 2).toBeCloseTo(outer.x + outer.width / 2, 0)
    }
  })
})
