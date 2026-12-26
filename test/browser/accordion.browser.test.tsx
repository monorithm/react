// @vitest-environment node
// The browser test of the Accordion: the real CSS in a real Chrome. Each test name starts with the id of a clause of the
// contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, style } from './harness'
import { forceColors } from './navigation'

let client: Client

const at = (left: number, top: number, attrs = 'data-density="pointer"') => `${attrs} style="position:absolute;left:${left}px;top:${top}px;width:280px"`

beforeAll(async () => {
  client = await openClient(
    {
      pointer: at(20, 20),
      touch: at(320, 20, 'data-density="touch"'),
      light: at(620, 20, 'data-density="pointer" data-theme="light"'),
      rtl: at(920, 20, 'data-density="pointer" dir="rtl"'),
      long: at(20, 380),
      reduced: at(320, 380, 'data-density="pointer" data-motion="reduced"'),
      tall: at(620, 380),
      tallReduced: at(920, 380, 'data-density="pointer" data-motion="reduced"'),
      steps: at(20, 560),
      long1: at(20, 760),
      late: at(320, 760),
      picks: at(20, 640),
      nested: at(620, 260),
      nestedMany: at(920, 260),
    },
    `
import { useState } from 'react'
import { Accordion } from '@monorithm/react/components/accordion/accordion'
import { Button } from '@monorithm/react/components/button/button'
import { Menu } from '@monorithm/react/components/menu/menu'
import { Select } from '@monorithm/react/components/select/select'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
window.log = []
const items = [
  { value: 'care', title: 'Materials', summary: 'Cotton, washable', panel: <Button>Copy</Button> },
  { value: 'delivery', title: 'Delivery', panel: <p>We send each package on the next work day. <a href="#part">Returns</a></p> },
  { value: 'returns', title: 'Returns', panel: <p id="part">You can send an item back in 30 days.</p> },
]
const long = [{ value: 'long', title: 'A long title that does not fit on one line of a narrow column', summary: 'A_long_word_with_no_space_in_it_that_is_wider_than_the_column', panel: 'Text' }]
const one = <Accordion items={items} defaultValue={['care']} />
const lines = (count) => Array.from({ length: count }, (_, i) => <p key={i}>Line {i + 1}</p>)
const tall = <Accordion defaultValue={['a']} items={['a', 'b', 'c'].map((value) => ({ value, title: 'Section ' + value, panel: lines(30) }))} />
// The app closes the first section. With "wait", it needs time for each change.
function Steps({ text = null, wait, make = (next) => <Button onClick={next}>Next</Button> }) {
  const [open, setOpen] = useState(['first'])
  const change = (next) => (wait === undefined ? setOpen(next) : setTimeout(() => setOpen(next), wait))
  return (
    <Accordion
      value={open}
      onValueChange={change}
      items={[
        { value: 'first', title: 'First', panel: <>{text}{make(() => change(['second']))}</> },
        { value: 'second', title: 'Second', panel: <>{text}<Button>Complete</Button></> },
      ]}
    />
  )
}
const options = [{ value: 'post', label: 'Post' }, { value: 'shop', label: 'Shop' }]
const picks = (next) => (
  <>
    <Menu label="Menu" items={options.map(({ label }) => ({ label, onSelect: next }))} />
    <Select label="Select" native={false} options={options} placeholder="None" onValueChange={next} />
  </>
)
const Nested = ({ id, ...props }) => (
  <MomentProvider onMoment={(e) => window.log.push(e.moment)}>
    <Accordion
      {...props}
      onValueChange={(v) => window.log.push('outer ' + v)}
      items={[
        { value: 'o1', title: 'Outer one', panel: <Accordion onValueChange={(v) => window.log.push('inner ' + v)} items={[{ value: 'i1', title: 'Inner one', panel: 'Text' }, { value: 'i2', title: 'Inner two', panel: <p id={id}>The text of the link</p> }]} /> },
        { value: 'o2', title: 'Outer two', panel: 'Text' },
      ]}
    />
  </MomentProvider>
)
const cells = {
  // Only one cell has the id of a part: a link needs one target.
  pointer: one,
  ...Object.fromEntries(['touch', 'light', 'rtl', 'reduced'].map((id) => [id, <Accordion items={items.map((i) => (i.value === 'returns' ? { ...i, panel: 'Text' } : i))} defaultValue={['care']} />])),
  long: <Accordion items={long} />,
  tall,
  tallReduced: tall,
  steps: <Steps />,
  long1: <Steps text={lines(24)} />,
  late: <Steps text={lines(24)} wait={150} />,
  picks: <Steps make={picks} />,
  nested: <Nested id="one" defaultValue={['o1']} />,
  nestedMany: <Nested id="many" multiple defaultValue={['o2']} />,
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const header = (id: string, n: number) => `#${id} [data-part="section"]:nth-child(${n}) [data-part="header"]`
const part = (id: string, n: number, name: string) => `#${id} [data-part="section"]:nth-child(${n}) [data-part="${name}"]`
const expanded = (page: Page, id: string) =>
  page.$$eval(`#${id} [data-part="header"]`, (all) => all.map((el) => el.getAttribute('aria-expanded') === 'true'))
const styles = (page: Page, selector: string, props: string[], pseudo?: string) => Promise.all(props.map((p) => style(page, selector, p, pseudo)))

// Each test has its own page. Thus the tests run at the same time.
describe.concurrent('Accordion in Chrome', () => {
  it('accordion/look, accordion/density, and accordion/header: the fill, the ring, the lines, the colors, the padding, and the sizes', async () => {
    const page = await client.open()
    const root = (id: string) => `#${id} [data-mono="accordion"]`
    expect(await styles(page, root('pointer'), ['background-color', 'border-radius'])).toEqual(['rgb(20, 20, 20)', '12px'])
    expect(await styles(page, root('light'), ['background-color', 'border-radius'])).toEqual(['rgb(255, 255, 255)', '12px'])
    expect(await styles(page, root('pointer'), ['border-top-width', 'border-top-color', 'pointer-events'], '::after')).toEqual(['1px', 'rgb(46, 46, 46)', 'none'])
    expect(await style(page, root('light'), 'border-top-color', '::after')).toBe('rgb(224, 224, 224)')
    const section = (n: number) => `#pointer [data-part="section"]:nth-child(${n})`
    expect(await style(page, section(1), 'border-top-width')).toBe('0px')
    expect(await styles(page, section(2), ['border-top-width', 'border-top-color'])).toEqual(['1px', 'rgb(37, 37, 37)'])
    expect(await style(page, '#light [data-part="section"]:nth-child(2)', 'border-top-color')).toBe('rgb(235, 235, 235)')
    expect((await box(page, header('pointer', 2))).height).toBe(52)
    expect((await box(page, header('touch', 2))).height).toBe(56)
    expect(await styles(page, part('pointer', 1, 'title'), ['font-size', 'line-height', 'font-weight'])).toEqual(['15px', '20px', '500'])
    expect(await styles(page, part('touch', 1, 'title'), ['font-size', 'line-height', 'font-weight'])).toEqual(['16px', '22px', '500'])
    expect(await styles(page, part('pointer', 1, 'summary'), ['font-size', 'line-height'])).toEqual(['13px', '16px'])
    expect(await styles(page, part('touch', 1, 'summary'), ['font-size', 'line-height'])).toEqual(['14px', '20px'])
    expect(await style(page, '#touch [data-mono="accordion"]', 'border-radius')).toBe('14px')
    const row = await box(page, header('pointer', 1))
    const title = await box(page, part('pointer', 1, 'title'))
    const summary = await box(page, part('pointer', 1, 'summary'))
    const chevron = await box(page, part('pointer', 1, 'chevron'))
    expect([title.x - row.x, title.y - row.y]).toEqual([16, 10])
    expect(summary.y - (title.y + title.height)).toBe(2)
    expect(row.y + row.height - (summary.y + summary.height)).toBe(10)
    expect([chevron.width, chevron.height]).toEqual([18, 18])
    expect(row.x + row.width - (chevron.x + chevron.width)).toBe(16)
    expect(chevron.x - (title.x + title.width)).toBe(12)
    expect(chevron.y + 9 - row.y).toBeCloseTo(row.height / 2, 0)
    expect(await style(page, part('pointer', 1, 'title'), 'color')).toBe('rgb(245, 245, 245)')
    expect(await style(page, part('pointer', 1, 'summary'), 'color')).toBe('rgb(158, 158, 158)')
    expect(await style(page, part('light', 1, 'summary'), 'color')).toBe('rgb(107, 107, 107)')
    expect(await style(page, part('pointer', 1, 'chevron'), 'color')).toBe('rgb(176, 176, 176)')
    const content = (id: string) => `${part(id, 1, 'content')} > div`
    expect(await styles(page, content('pointer'), ['padding', 'font-size', 'line-height', 'color'])).toEqual(['0px 16px 16px', '14px', '22px', 'rgb(176, 176, 176)'])
    expect(await styles(page, content('touch'), ['font-size', 'line-height'])).toEqual(['16px', '24px'])
  })

  it('accordion/target and accordion/header: a press at each corner of the row opens or closes, and the chevron points up when open', async () => {
    const page = await client.open()
    const row = await box(page, header('reduced', 2))
    const corners = [[1, 1], [row.width - 1, 1], [1, row.height - 1], [row.width - 1, row.height - 1]] as const
    let open = false
    for (const [x, y] of corners) {
      const now = await box(page, header('reduced', 2))
      await page.mouse.click(now.x + x, now.y + y)
      open = !open
      expect(await expanded(page, 'reduced')).toEqual([false, open, false])
      expect(await style(page, part('reduced', 2, 'chevron'), 'rotate')).toBe(open ? '180deg' : 'none')
    }
  })

  it('accordion/wrap and accordion/direction: a long title goes to more lines, and in right-to-left the chevron is at the left', async () => {
    const page = await client.open()
    expect((await box(page, header('long', 1))).height).toBeGreaterThan(52)
    expect((await box(page, part('long', 1, 'title'))).height).toBeGreaterThanOrEqual(40)
    expect((await box(page, part('long', 1, 'summary'))).height).toBeGreaterThanOrEqual(32)
    expect(await page.$eval('#long [data-mono="accordion"]', (el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    expect((await box(page, part('long', 1, 'chevron'))).width).toBe(18)
    const row = await box(page, header('rtl', 1))
    const title = await box(page, part('rtl', 1, 'title'))
    const chevron = await box(page, part('rtl', 1, 'chevron'))
    expect(row.x + row.width - (title.x + title.width)).toBe(16)
    expect(await style(page, part('rtl', 1, 'title'), 'text-align')).toBe('start')
    expect(chevron.x - row.x).toBe(16)
    // A text such as "30 days" keeps the order of its characters.
    for (const name of ['title', 'summary']) expect(await style(page, `${part('rtl', 1, name)} > bdi`, 'unicode-bidi')).toBe('isolate')
  })

  it('accordion/hover: the hover fill, the pressed fill, and with touch only the pressed fill', async () => {
    const page = await client.open()
    /** Waits for the end of the change of the fill. */
    const settle = (on: Page, color: string) =>
      on.waitForFunction(([s, c]) => getComputedStyle(document.querySelector(s as string) as Element).backgroundColor === c, [header('pointer', 2), color], { timeout: 2000 })
    await settle(page, 'rgba(0, 0, 0, 0)')
    await page.hover(header('pointer', 2))
    await settle(page, 'rgb(30, 30, 30)')
    await page.mouse.down()
    await settle(page, 'rgb(46, 46, 46)')
    await page.mouse.up()
    // The summary keeps its contrast on the pressed fill, which is the ground while a finger is down: 5.9 to 1 in light.
    expect(await style(page, part('light', 1, 'summary'), 'color')).toBe('rgb(107, 107, 107)')
    await page.hover(header('light', 1))
    await page.mouse.down()
    expect(await style(page, part('light', 1, 'summary'), 'color')).toBe('rgb(82, 82, 82)')
    await page.mouse.up()
    const phone = await client.open({ hasTouch: true, isMobile: true })
    await phone.tap(header('pointer', 2))
    expect(await expanded(phone, 'pointer')).toEqual([false, true, false])
    // The pressed fill goes away, and no hover fill stays after the tap.
    await settle(phone, 'rgba(0, 0, 0, 0)')
  })

  it('accordion/focus: a ring of 2 px on the inner side of the header, with the corners of the container, and none after a press', async () => {
    const page = await client.open()
    const ring = ['outline-style', 'outline-width', 'outline-offset', 'outline-color']
    await page.keyboard.press('Tab')
    expect(await styles(page, header('pointer', 1), ring)).toEqual(['solid', '2px', '-2px', 'rgb(92, 163, 255)'])
    expect(await style(page, header('pointer', 1), 'border-radius')).toBe('12px 12px 0px 0px')
    expect(await style(page, header('pointer', 3), 'border-radius')).toBe('0px 0px 12px 12px')
    // The ring of a control at the top of the content is not cut.
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Copy')
    expect(await style(page, part('pointer', 1, 'content'), 'overflow')).toBe('visible')
    await page.click(header('light', 2))
    expect(await style(page, header('light', 2), 'outline-style')).toBe('none')
    await page.focus(header('light', 1))
    await page.keyboard.press('Tab')
    expect(await style(page, header('light', 2), 'outline-color')).toBe('rgb(31, 111, 224)')
  })

  it('accordion/role and accordion/closed: the accessibility tree and the tab stops have the open content only', async () => {
    const page = await client.open()
    const cdp = await page.context().newCDPSession(page)
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#pointer' })
    const find = async (role: string) => {
      const { nodes } = await cdp.send('Accessibility.queryAXTree', { nodeId, role })
      return nodes.filter((n) => !n.ignored).map((n) => [n.name?.value, n.properties?.find((p) => p.name === 'expanded')?.value.value])
    }
    expect(await find('heading')).toHaveLength(3)
    expect(await find('region')).toEqual([['Materials Cotton, washable', undefined]])
    expect(await find('button')).toEqual([['Materials Cotton, washable', true], ['Copy', undefined], ['Delivery', false], ['Returns', false]])
    expect([await find('link'), await find('paragraph')]).toEqual([[], []])
    // A closed section has the height of its header and its line.
    expect((await box(page, `#pointer [data-part="section"]:nth-child(2)`)).height).toBe(53)
    const stops = []
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab')
      stops.push(await page.evaluate(() => document.activeElement?.textContent))
    }
    expect(stops).toEqual(['Materials Cotton, washable', 'Copy', 'Delivery', 'Returns'])
  })

  it('accordion/find: a link to a part of a closed section opens the section', async () => {
    const page = await client.open()
    expect(await expanded(page, 'pointer')).toEqual([true, false, false])
    await page.evaluate(() => void (location.hash = 'part'))
    await page.waitForFunction((s) => document.querySelector(s)?.getAttribute('aria-expanded') === 'true', header('pointer', 3))
    expect(await expanded(page, 'pointer')).toEqual([false, false, true])
    await page.waitForFunction((s) => (document.querySelector(s) as HTMLElement).offsetHeight > 30, part('pointer', 3, 'content'))
    // An accordion in a section: the section around it stays open, or opens with it. The app gets each change one time.
    const go = async (id: string) => {
      await page.evaluate((to) => void (location.hash = to), id)
      await page.waitForFunction((s) => document.querySelector(s)?.checkVisibility({ visibilityProperty: true }), `#${id}`)
      await page.waitForTimeout(300)
      return page.evaluate((s) => [document.querySelector(s)?.checkVisibility(), (window as unknown as { log: string[] }).log.splice(0)], `#${id}`)
    }
    expect(await go('one')).toEqual([true, ['open', 'inner i2']])
    const [shows, log] = await go('many')
    expect([shows, [...(log as string[])].sort()]).toEqual([true, ['inner i2', 'open', 'open', 'outer o2,o1']])
  })

  it('accordion/in-view: the header of the press stays in the window when a section above it closes, and else the page does not move', async () => {
    /** Presses the second header, and reads its place in each frame of the change. */
    const press = async (page: Page, id: string, key?: string) => {
      const target = header(id, 2)
      await page.addStyleTag({ content: 'body { min-height: 3000px }' })
      // The header is 300 px from the top of the window.
      await page.$eval(target, (el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 300))
      await page.evaluate(
        ([title, ...contents]) => {
          const get = (s: string | undefined) => document.querySelector(s as string) as HTMLElement
          const tops: number[] = []
          Object.assign(window, { tops })
          // The observer runs after the layout of a frame, and before the browser paints it.
          const sizes = new ResizeObserver(() => tops.push(get(title).getBoundingClientRect().top))
          for (const content of contents) sizes.observe(get(content))
        },
        [target, part(id, 1, 'content'), part(id, 2, 'content')],
      )
      if (key) {
        await page.focus(target)
        await page.keyboard.press(key)
      } else await page.click(target)
      await page.waitForFunction((s) => (document.querySelector(s) as HTMLElement).offsetHeight === 0, part(id, 1, 'content'), { timeout: 2000 })
      await page.waitForTimeout(100)
      const tops = await page.evaluate(() => (window as unknown as { tops: number[] }).tops)
      tops.push((await box(page, target)).y)
      // The browser scrolls in full pixels: a part of one pixel is correct. The sum with 0 removes the sign of -0.
      const [first, least, last] = [tops[0], Math.min(...tops), tops.at(-1)].map((top) => Math.round(top ?? Number.NaN) + 0)
      return { first, least, last }
    }
    const size = { width: 1280, height: 700 }
    expect(await press(await client.open(size), 'tall')).toEqual({ first: 300, least: 0, last: 0 })
    expect(await press(await client.open(size), 'tall', 'Enter')).toEqual({ first: 300, least: 0, last: 0 })
    expect(await press(await client.open(size), 'tallReduced')).toEqual({ first: 300, least: 0, last: 0 })
    // An app bar that stays at the top of the window does not cover the header.
    const shell = await client.open(size)
    await shell.addStyleTag({ content: 'html { scroll-padding-top: 56px }' })
    expect(await press(shell, 'tall')).toEqual({ first: 300, least: 56, last: 56 })
    // The page does not move when the header stays in the window.
    const page = await client.open(size)
    await page.click(header('pointer', 2))
    await page.waitForTimeout(400)
    expect(await page.evaluate(() => scrollY)).toBe(0)
    // The browser moves to the text that it found. The accordion does not move the page back to the header.
    await page.$eval(part('tall', 3, 'content'), (el) => el.dispatchEvent(new Event('beforematch', { bubbles: true })))
    await page.evaluate(() => scrollTo(0, 5000))
    const from = await page.evaluate(() => scrollY)
    await page.waitForFunction((s) => (document.querySelector(s) as HTMLElement).offsetHeight === 0, part('tall', 1, 'content'), { timeout: 2000 })
    await page.waitForTimeout(100)
    expect((await box(page, header('tall', 3))).y).toBeLessThan(0)
    expect(from).toBeGreaterThan(0)
  })

  it('accordion/in-view: the header of the section that the app closes comes into the window, also some time after the press', async () => {
    /** The top edge of the two headers after the change, with a first section that is higher than the window. */
    const after = async (id: string, act: (page: Page) => Promise<unknown>) => {
      const page = await client.open({ width: 1280, height: 600 })
      await page.addStyleTag({ content: 'body { min-height: 4000px }' })
      await page.$eval(`${part(id, 1, 'content')} button`, (el) => el.scrollIntoView({ block: 'center' }))
      expect((await box(page, header(id, 1))).y).toBeLessThan(0)
      await act(page)
      await page.waitForFunction((s) => (document.querySelector(s) as HTMLElement).offsetHeight === 0, part(id, 1, 'content'), { timeout: 5000 })
      await page.waitForTimeout(100)
      return [Math.round((await box(page, header(id, 1))).y) + 0, Math.round((await box(page, header(id, 2))).y) + 0]
    }
    const next = (id: string) => `${part(id, 1, 'content')} button`
    // With the keyboard, and with a press that does not move the focus, as in Safari.
    expect(await after('long1', async (page) => (await page.focus(next('long1')), page.keyboard.press('Enter')))).toEqual([0, 53])
    expect(await after('long1', (page) => page.$eval(next('long1'), (el) => (el as HTMLElement).click()))).toEqual([0, 53])
    // The app changes the section 150 ms after the press on the second header: this header stays at the top edge.
    expect(await after('late', (page) => page.click(header('late', 2)))).toEqual([-53, 0])
    // The user goes to a different place in this time: the page does not move. The two steps are one call: on a slow computer,
    // more than 150 ms can pass between two calls.
    const away = await after('late', (page) =>
      page.$eval(header('late', 2), (el) => {
        ;(el.closest('button') ?? el.querySelector('button'))?.click()
        scrollTo(0, 3000)
      }),
    )
    expect(away[0]).toBeLessThan(-1000)
  })

  it('accordion/focus-stays: when the section with the focus closes, its header gets the focus', async () => {
    const page = await client.open()
    await page.focus(`${part('steps', 1, 'content')} button`)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(400)
    expect(await expanded(page, 'steps')).toEqual([false, true])
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('First')
    // The keyboard continues from there.
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Complete')
    // A choice in a popup of the content closes the section: the popup cannot give the focus back to its control.
    const item = '[role="menuitem"], [role="option"]'
    for (const control of ['[aria-haspopup="menu"]', '[role="combobox"]']) {
      for (const choose of ['Enter', 'a press'] as const) {
        const other = await client.open()
        await other.focus(`#picks ${control}`)
        await other.keyboard.press('Enter')
        await other.waitForSelector(item)
        if (choose === 'Enter') {
          await other.waitForFunction((s) => document.activeElement?.matches(s), item)
          await other.keyboard.press('Enter')
        } else await other.click(item)
        await other.waitForSelector(item, { state: 'hidden' })
        await other.waitForFunction(() => document.activeElement !== document.body)
        expect([control, choose, await expanded(other, 'picks'), await other.evaluate(() => document.activeElement?.textContent)]).toEqual([control, choose, [false, true], 'First'])
      }
    }
  })

  it('accordion/motion: 200 ms with ease-in-out for the height and the chevron, and the content that closes gets no focus', async () => {
    const page = await client.open()
    for (const [name, prop] of [['content', 'height'], ['chevron', 'rotate']] as const) {
      expect(await styles(page, part('pointer', 2, name), ['transition-property', 'transition-duration', 'transition-timing-function'])).toEqual([prop, '0.2s', 'cubic-bezier(0.65, 0, 0.35, 1)'])
    }
    // Stops the two transitions at their center: each panel has approximately half of its height.
    const half = await page.evaluate(
      async ([press, opens, closes]) => {
        const get = (s: string) => document.querySelector(s) as HTMLElement
        const from = get(closes as string).offsetHeight
        get(press as string).click()
        while (get(opens as string).getAnimations().length === 0 || get(closes as string).getAnimations().length === 0) await new Promise(requestAnimationFrame)
        const share = (s: string) => {
          for (const a of get(s).getAnimations()) {
            a.pause()
            a.currentTime = 100
          }
          return get(s).getBoundingClientRect().height / (s === closes ? from : get(s).scrollHeight)
        }
        return { opens: share(opens as string), closes: share(closes as string), inert: get(closes as string).inert }
      },
      [header('pointer', 2), part('pointer', 2, 'content'), part('pointer', 1, 'content')],
    )
    expect(half.opens).toBeCloseTo(0.5, 1)
    expect(half.closes).toBeCloseTo(0.5, 1)
    expect(half.inert).toBe(true)
  })

  it('accordion/forced-colors: the chevron has the color of the text of its header, open and closed', async () => {
    const page = await client.open()
    await forceColors(page)
    for (const item of [1, 2]) expect(await style(page, part('pointer', item, 'chevron'), 'color')).toBe(await style(page, header('pointer', item), 'color'))
  })

  it('accordion/motion-reduced: no animation, with the attribute and with the option of the system', async () => {
    /** Presses the second header. Tells if an animation runs in one of the next frames, and if the change is then complete. */
    const press = (page: Page, id: string) =>
      page.evaluate(
        async ([button, closes, opens, chevron]) => {
          const get = (s: string | undefined) => document.querySelector(s as string) as HTMLElement
          get(button).click()
          let animated = false
          for (let i = 0; i < 4; i++) {
            await new Promise(requestAnimationFrame)
            if ([closes, opens, chevron].some((s) => get(s).getAnimations().length > 0)) animated = true
          }
          const height = get(opens).offsetHeight
          return { animated, complete: height > 30 && height === get(opens).scrollHeight && get(closes).offsetHeight === 0 && getComputedStyle(get(chevron)).rotate === '180deg' }
        },
        [header(id, 2), part(id, 1, 'content'), part(id, 2, 'content'), part(id, 2, 'chevron')],
      )
    const page = await client.open()
    // On a slow computer, the animation can be complete after these frames.
    expect(await press(page, 'pointer')).toMatchObject({ animated: true })
    expect(await press(page, 'reduced')).toEqual({ animated: false, complete: true })
    const system = await client.open({ reducedMotion: 'reduce' })
    expect(await press(system, 'pointer')).toEqual({ animated: false, complete: true })
  })
})
